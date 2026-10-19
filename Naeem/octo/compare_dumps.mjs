import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function main() {
  const cleanPath = resolve('Naeem/octo/clean_chrome_dump.json');
  const octoPath = resolve('Naeem/octo/live_octo_dump.json');

  let clean, octo;
  try {
    clean = JSON.parse(await readFile(cleanPath, 'utf8'));
  } catch (e) {
    console.error('Missing clean baseline dump. Run capture_clean_baseline.mjs first.');
    return;
  }
  try {
    octo = JSON.parse(await readFile(octoPath, 'utf8'));
  } catch (e) {
    console.error('Waiting for live Octo dump... Please open http://127.0.0.1:8766/ in your Octo Browser.');
    return;
  }

  console.log('===============================================================');
  console.log('=== LIVE OCTO PROFILE VS CLEAN CHROME DISCOVERY REPORT ===');
  console.log('===============================================================\n');

  // 1. Check Navigator Props
  console.log('--- 1. Navigator Properties & Descriptors ---');
  let navDiffs = 0;
  for (const [prop, octoProp] of Object.entries(octo.navigatorProps)) {
    const cleanProp = clean.navigatorProps[prop];
    if (!cleanProp) {
      console.log(`[NEW PROPERTY ON OCTO] navigator.${prop}:`, octoProp);
      navDiffs++;
      continue;
    }
    const diffs = [];
    if (octoProp.onInstance !== cleanProp.onInstance) diffs.push(`onInstance: octo=${octoProp.onInstance} vs clean=${cleanProp.onInstance}`);
    if (octoProp.onProto !== cleanProp.onProto) diffs.push(`onProto: octo=${octoProp.onProto} vs clean=${cleanProp.onProto}`);
    if (octoProp.hasValueInstance !== cleanProp.hasValueInstance) diffs.push(`hasValueInstance: octo=${octoProp.hasValueInstance} vs clean=${cleanProp.hasValueInstance}`);
    if (octoProp.illegalInvocation !== cleanProp.illegalInvocation) diffs.push(`illegalInvocation: octo="${octoProp.illegalInvocation}" vs clean="${cleanProp.illegalInvocation}"`);
    if (octoProp.getterStr !== cleanProp.getterStr) diffs.push(`getterStr: octo="${octoProp.getterStr}" vs clean="${cleanProp.getterStr}"`);
    if (diffs.length > 0) {
      console.log(`[SEAM] navigator.${prop}:`);
      diffs.forEach(d => console.log(`   - ${d}`));
      navDiffs++;
    }
  }
  if (navDiffs === 0) console.log('  No descriptor discrepancies detected on checked properties.');

  // 2. Check Iframe Divergence
  console.log('\n--- 2. Ephemeral Iframe Execution Context Divergence ---');
  let iframeDiffs = 0;
  for (const [prop, octoDiv] of Object.entries(octo.iframeDivergence)) {
    if (!octoDiv.match) {
      console.log(`[OCTO IFRAME LEAK] navigator.${prop}: top=${octoDiv.top} vs iframe=${octoDiv.sub}`);
      iframeDiffs++;
    }
  }
  if (iframeDiffs === 0) console.log('  No iframe context leaks detected.');

  // 3. Screen Properties
  console.log('\n--- 3. Screen Properties & Descriptors ---');
  for (const [prop, octoProp] of Object.entries(octo.screenProps)) {
    const cleanProp = clean.screenProps[prop];
    if (!cleanProp) {
      console.log(`[NEW SCREEN PROPERTY ON OCTO] screen.${prop}`);
      continue;
    }
    if (octoProp.onInstance !== cleanProp.onInstance || octoProp.onProto !== cleanProp.onProto) {
      console.log(`[SEAM] screen.${prop}: onInstance octo=${octoProp.onInstance} vs clean=${cleanProp.onInstance}`);
    }
  }

  // 4. Chrome object
  console.log('\n--- 4. Chrome Runtime & Internals ---');
  console.log('Clean chrome keys:', clean.chromeProps);
  console.log('Octo chrome keys: ', octo.chromeProps);
  if (JSON.stringify(clean.appProps) !== JSON.stringify(octo.appProps)) {
    console.log('[DIFF] chrome.app keys: octo=', octo.appProps, 'vs clean=', clean.appProps);
  }

  // 5. Client hints & userAgentData
  console.log('\n--- 5. UserAgentData & High Entropy Hints ---');
  if (octo.userAgentData) {
    console.log('Octo userAgentData:', JSON.stringify(octo.userAgentData));
    console.log('Octo highEntropy:', JSON.stringify(octo.highEntropy));
  }

  // 6. Intl vs Date
  console.log('\n--- 6. Intl vs Date Subsystem ---');
  console.log('Clean Date:', clean.date);
  console.log('Octo Date: ', octo.date);
}

main().catch(console.error);
