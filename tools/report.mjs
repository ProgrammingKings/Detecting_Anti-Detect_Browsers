import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PRODUCTS, KEYS, args, assertOptions, required, saveJson, isMain } from './shared.mjs';

export function assess(record, targets = PRODUCTS) {
  const c = record.context, o = record.observation;
  const invalid = reason => ({ valid:false, reason });
  if (!c || !['none', ...PRODUCTS].includes(c.expected_product) || typeof c.expected_headless !== 'boolean') return invalid('missing_or_invalid_expected_labels');
  if (!['manual','automated'].includes(c.interaction) || !['discovery','holdout'].includes(c.split)) return invalid('missing_or_invalid_run_context');
  if (!c.os || !c.engine_version || !c.profile_label || (c.interaction === 'manual' && c.expected_headless)) return invalid('incomplete_run_context');
  if (!o || o.schema_version !== 1 || !['complete','incomplete'].includes(o.status) || o.source_changed || !o.detector_set_id) return invalid('incomplete_observation');
  for (const key of [...targets, 'headless']) {
    const row = o.results?.[key];
    if (!row || row.error || row.placeholder || typeof row.value !== 'boolean' || !Number.isFinite(row.duration_ms) || row.duration_ms < 0) return invalid(`invalid_${key}`);
  }
  const positives = targets.filter(key => o.results[key].value);
  const mode = o.results.headless.value;
  const vendorCorrect = !targets.includes(c.expected_product) ? positives.length === 0 : positives.length === 1 && positives[0] === c.expected_product;
  return {valid:true, positives, collision:positives.length > 1, vendor_correct:vendorCorrect,
    headless_correct:mode === c.expected_headless, exact_match:vendorCorrect && mode === c.expected_headless,
    human_control:c.expected_product === 'none' && !c.expected_headless && c.interaction === 'manual',
    human_false_positive:c.expected_product === 'none' && !c.expected_headless && c.interaction === 'manual' && (positives.length > 0 || mode),
    headed_false_positive:!c.expected_headless && mode,
    headless_miss:c.expected_headless && !mode };
}
export function summarize(records, targets = PRODUCTS) {
  if (!targets.length || targets.some(t=>!PRODUCTS.includes(t)) || new Set(targets).size !== targets.length) throw new Error('Invalid report scope');
  const hashes = new Set(records.map(r => r.observation?.detector_set_id).filter(Boolean));
  if (hashes.size > 1) throw new Error('Mixed detector revisions: report one unchanged detector set at a time.');
  const summary = {kind:'local_research_report', official_score:null, measured_targets:targets,
    unmeasured_targets:PRODUCTS.filter(t=>!targets.includes(t)), detector_set_id:[...hashes][0] || null,
    attempted:records.length, valid:0, invalid:0, exact_matches:0, collisions:0,
    human_controls:0, human_false_positives:0, headless_runs:0, headless_misses:0,
    headed_runs:0, headed_false_positives:0, local_gate_status:'insufficient_evidence',
    per_product:Object.fromEntries(targets.map(k => [k,{positive_runs:0,detected:0,negative_runs:0,false_positives:0}])),
    by_configuration:{}, invalid_reasons:{}, runtime_ms:{},
    coverage_note:'Only recorded configurations are measured. Repeated runs are not independent users or profiles. No official score or generalization guarantee.'};
  const timings = Object.fromEntries(KEYS.map(k=>[k,[]]));
  for (const record of records) {
    const result = assess(record, targets), c = record.context || {};
    const group = JSON.stringify([c.os,c.engine_version,c.expected_product,c.expected_headless,c.interaction,c.split]);
    const bucket = summary.by_configuration[group] ||= {attempted:0,valid:0,exact_matches:0,invalid:0};
    bucket.attempted++;
    if (!result.valid) { summary.invalid++; bucket.invalid++; summary.invalid_reasons[result.reason] = (summary.invalid_reasons[result.reason] || 0) + 1; continue; }
    summary.valid++; bucket.valid++;
    if (result.exact_match) {summary.exact_matches++; bucket.exact_matches++;}
    if (result.collision) summary.collisions++;
    if (result.human_control) summary.human_controls++;
    if (result.human_false_positive) summary.human_false_positives++;
    if (c.expected_headless) summary.headless_runs++; else summary.headed_runs++;
    if (result.headless_miss) summary.headless_misses++;
    if (result.headed_false_positive) summary.headed_false_positives++;
    for (const key of targets) {
      const p = summary.per_product[key], value = record.observation.results[key].value;
      if (c.expected_product === key) {p.positive_runs++; if (value) p.detected++;}
      else {p.negative_runs++; if (value) p.false_positives++;}
    }
    for (const key of [...targets,'headless']) timings[key].push(record.observation.results[key].duration_ms);
  }
  for (const [key, values] of Object.entries(timings)) {
    values.sort((a,b)=>a-b);
    summary.runtime_ms[key] = values.length ? {n:values.length,mean:values.reduce((a,b)=>a+b,0)/values.length,p95:values[Math.ceil(values.length*.95)-1]} : null;
  }
  if (summary.human_false_positives || summary.headless_misses || summary.headed_false_positives) summary.local_gate_status = 'failures_observed';
  else if (summary.invalid) summary.local_gate_status = 'incomplete';
  else if (summary.human_controls && summary.headless_runs) summary.local_gate_status = 'no_scoped_gate_failures_in_recorded_runs';
  return summary;
}
if (isMain(import.meta.url)) {
  try {
    const options = args(); assertOptions(options,['dir','out','scope']);
    const dir = required(options,'dir');
    const records = [];
    for (const name of (await readdir(dir)).filter(n=>n.endsWith('.json')).sort()) {
      const value = JSON.parse(await readFile(resolve(dir,name),'utf8'));
      if (value.kind === 'local_research_report') continue;
      if (value.records) records.push(...value.records);
      else if (value.observation) records.push(value);
      else throw new Error(`${name}: raw/unrecognized result; annotate it first or move it outside the report directory.`);
    }
    const summary = summarize(records, options.scope ? options.scope.split(',') : PRODUCTS);
    if (options.out) await saveJson(options.out,summary);
    console.log(JSON.stringify(summary,null,2));
    if (summary.local_gate_status !== 'no_scoped_gate_failures_in_recorded_runs') process.exitCode=2;
  } catch(error) {console.error(error.message);process.exitCode=1;}
}
