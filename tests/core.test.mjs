import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { MODULES, KEYS, expectedContext } from '../tools/shared.mjs';
import { inspect } from '../tools/validate.mjs';
import { makeServer } from '../tools/server.mjs';
import { assess, summarize } from '../tools/report.mjs';

function fixture(product='none',headless=false,interaction='manual') {
  return {schema_version:1,context:{expected_product:product,expected_headless:headless,interaction,split:'holdout',os:'test-os',engine_version:'test-version',profile_label:'fixture'},
    observation:{schema_version:1,status:'complete',detector_set_id:'test-set',source_changed:false,
      results:Object.fromEntries(KEYS.map(key=>[key,{value:key==='headless'?headless:key===product,error:null,placeholder:false,duration_ms:1}]))}};
}
async function sourceDir(t) {
  const dir=await mkdtemp(resolve(tmpdir(),'browser-kit-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  for(const m of MODULES) await writeFile(resolve(dir,m.file),`window.${m.fn} = () => false;\n`);
  return dir;
}
test('a headless miss cannot be reported as clean',()=>{
  const record=fixture('octo',true,'automated'); record.observation.results.headless.value=false;
  const report=summarize([fixture(),record]);
  assert.equal(report.headless_misses,1); assert.equal(report.local_gate_status,'failures_observed');
});
test('ordinary human false positives are distinct from headed automation errors',()=>{
  const human=fixture();human.observation.results.octo.value=true;
  const automated=fixture('none',false,'automated');automated.observation.results.headless.value=true;
  const report=summarize([human,automated]);
  assert.equal(report.human_false_positives,1);assert.equal(report.headed_false_positives,1);
});
test('collisions are not correct vendor matches',()=>{
  const record=fixture('octo',false,'automated');record.observation.results.gologin.value=true;
  assert.equal(assess(record).collision,true);assert.equal(assess(record).exact_match,false);
});
test('incomplete placeholders and non-booleans are not clean negatives',()=>{
  const placeholder=fixture();placeholder.observation.results.octo.placeholder=true;
  const nonboolean=fixture();nonboolean.observation.results.headless.value='false';
  const report=summarize([placeholder,nonboolean]);
  assert.equal(report.valid,0);assert.equal(report.invalid,2);assert.equal(report.local_gate_status,'incomplete');
});
test('Octo scope reports four unmeasured products without pretending full coverage',()=>{
  const record=fixture('octo',true,'automated');record.observation.status='incomplete';
  for(const key of KEYS.filter(k=>!['octo','headless'].includes(k))) record.observation.results[key].placeholder=true;
  assert.equal(assess(record).valid,false);
  const report=summarize([record],['octo']);
  assert.equal(report.valid,1);assert.equal(report.unmeasured_targets.length,4);assert.equal(report.official_score,null);
  assert.equal(report.local_gate_status,'insufficient_evidence');
});
test('missing context and mixed revisions cannot produce a valid report',()=>{
  const a=fixture();delete a.context.engine_version;assert.equal(assess(a).valid,false);
  const b=fixture();b.observation.detector_set_id='different';
  assert.throws(()=>summarize([fixture(),b]),/Mixed detector/);
});
test('empty runs are insufficient evidence',()=>assert.equal(summarize([]).local_gate_status,'insufficient_evidence'));
test('unknown labels and manual-headless combinations are rejected',()=>{
  assert.throws(()=>expectedContext({product:'bad',mode:'headed'}),/Unknown/);
  assert.throws(()=>expectedContext({product:'none',mode:'headless',interaction:'manual'}),/Manual headless/);
});
test('validator rejects line overflow, wrong exports, syntax errors and extra files',async t=>{
  const dir=await sourceDir(t); assert.equal((await inspect(dir)).ok,true);
  await writeFile(resolve(dir,'octo.js'),'window.detect_octo = () => false;\n'+'// line\n'.repeat(500));
  assert.equal((await inspect(dir)).ok,false);
  await writeFile(resolve(dir,'octo.js'),'window.wrong = () => false;');assert.equal((await inspect(dir)).ok,false);
  await writeFile(resolve(dir,'octo.js'),'window.detect_octo = (');assert.equal((await inspect(dir)).ok,false);
  await writeFile(resolve(dir,'octo.js'),'window.detect_octo = () => false;');
  await writeFile(resolve(dir,'extra.js'),'');assert.equal((await inspect(dir)).ok,false);
});
test('release refuses starter placeholders',async t=>{
  const dir=await sourceDir(t);
  await writeFile(resolve(dir,'octo.js'),'// STARTER_PLACEHOLDER\nwindow.detect_octo = () => false;');
  const result=await inspect(dir);assert.equal(result.ok,true);assert.equal(result.files.find(f=>f.key==='octo').placeholder,true);
  assert.equal((await inspect(dir,true)).ok,false);
});
test('HTTP server serves probes but not config or source directories',async t=>{
  const server=makeServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  const base=`http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base+'/')).status,200);
  const metadata=await (await fetch(base+'/meta.json')).json();assert.equal(metadata.files.length,6);
  assert.equal((await fetch(base+'/detectors/octo.js')).status,200);
  for(const path of ['/package.json','/.env','/tools/server.mjs','/detectors/../package.json','/results/private.json']) assert.equal((await fetch(base+path)).status,404);
  assert.equal((await fetch(base+'/',{method:'POST',body:'test'})).status,405);
  assert.equal(JSON.stringify(metadata).includes('expected_product'),false);
});
