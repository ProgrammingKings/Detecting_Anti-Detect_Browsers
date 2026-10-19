import { readFile } from 'node:fs/promises';
import { args, assertOptions, required, expectedContext, saveJson } from './shared.mjs';

try {
  const options = args();
  assertOptions(options, ['input','out','product','mode','interaction','split','os','version','profile','notes']);
  const observation = JSON.parse(await readFile(required(options, 'input'), 'utf8'));
  if (!observation.results || observation.schema_version !== 1 || observation.observation) throw new Error('Input must be a raw observation from the lab.');
  const context = { ...expectedContext({ ...options, interaction: options.interaction || 'manual' }),
    os: required(options, 'os'), engine_version: required(options, 'version'),
    profile_label: required(options, 'profile'), notes: options.notes || '',
    launch_method: 'operator-recorded', ground_truth_source: 'operator annotation after observation' };
  await saveJson(required(options, 'out'), { schema_version:1, context, observation });
  console.log('Saved annotated observation. It remains a local, operator-labelled result.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
