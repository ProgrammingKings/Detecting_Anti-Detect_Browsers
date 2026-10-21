import { createRequire } from 'node:module';
import { platform, release } from 'node:os';
import { args, assertOptions, required, expectedContext, saveJson } from './shared.mjs';

const require = createRequire(import.meta.url);
async function localOcto(base, operation, body, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch(new URL('/api/profiles/' + operation, base), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(90000)
    });
    const data = await response.json();
    if (data.code === 'rate_limited' && attempt < retries) {
      await new Promise(r => setTimeout(r, 6000));
      continue;
    }
    if (!response.ok || data.error || data.code) throw new Error(`Octo ${operation} failed: ${data.code || data.error || response.status}`);
    return data;
  }
}

try {
  const options = args();
  assertOptions(options, ['browser','product','mode','split','profile','runs','url','out','cdp-url','notes']);
  const kind = required(options, 'browser');
  if (!['chromium','chromium-shell','chrome','msedge','firefox','cdp','octo'].includes(kind)) throw new Error('Unsupported browser choice');
  const expected = expectedContext(options);
  if (kind === 'octo' && expected.expected_product !== 'octo') throw new Error('Octo launch must have --product octo');
  if (!['octo','cdp'].includes(kind) && expected.expected_product !== 'none') throw new Error('Stock browser launch must have --product none');
  if (kind === 'chromium-shell' && !expected.expected_headless) throw new Error('chromium-shell has no headed mode');
  const count = Number(options.runs || 3);
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error('--runs must be 1..100');
  const target = new URL(options.url || 'http://127.0.0.1:8765/');
  if (!['http:', 'https:'].includes(target.protocol) || target.search || target.hash) throw new Error('Use a plain lab URL without labels in query/hash');
  const out = required(options, 'out');
  let playwright;
  try { playwright = require('playwright'); } catch { throw new Error('Optional dependency missing: npm install --no-save --package-lock=false playwright@1.62.1'); }
  const records = [];
  const octoBase = process.env.OCTO_LOCAL_URL || 'http://127.0.0.1:58888';
  if (kind === 'octo') {
    const octoUrl = new URL(octoBase);
    if (!['127.0.0.1','localhost','[::1]'].includes(octoUrl.hostname)) throw new Error('Octo API must remain on loopback');
    if (!process.env.OCTO_PROFILE_UUID) throw new Error('Set OCTO_PROFILE_UUID to a dedicated test profile.');
  }
  for (let index = 0; index < count; index++) {
    let browser, page, startedOcto = false;
    const context = { ...expected, os: `${platform()} ${release()}`, engine_version:'unavailable',
      launch_method:kind, framework:'playwright', framework_version:require('playwright/package.json').version,
      profile_label:options.profile || (kind === 'octo' || kind === 'cdp' ? 'operator-test-profile' : `fresh-context-${index + 1}`),
      repeat_index:index + 1, notes:options.notes || '',
      session_policy:['octo','cdp'].includes(kind) ? 'persistent profile; not a newly created identity' : 'new browser process and context',
      ground_truth_source:kind === 'cdp' ? 'operator launch declaration; not independently verified' : 'launcher settings' };
    let observation;
    try {
      if (kind === 'octo') {
        const started = await localOcto(octoBase, 'start', { uuid:process.env.OCTO_PROFILE_UUID,
          headless:expected.expected_headless, debug_port:true, only_local:true, timeout:60 });
        startedOcto = true;
        if (typeof started.headless === 'boolean' && started.headless !== expected.expected_headless) throw new Error('Octo returned an unexpected mode');
        const endpoint = started.ws_endpoint || (started.debug_port ? `http://127.0.0.1:${started.debug_port}` : null);
        if (!endpoint) throw new Error('Octo did not return a debug endpoint; verify the installed API version.');
        browser = await playwright.chromium.connectOverCDP(endpoint, { timeout:30000 });
      } else if (kind === 'cdp') {
        browser = await playwright.chromium.connectOverCDP(required(options, 'cdp-url'), {timeout:30000});
      } else {
        const type = kind === 'firefox' ? playwright.firefox : playwright.chromium;
        const launch = { headless:expected.expected_headless };
        if (kind === 'chromium') launch.channel = 'chromium';
        if (kind === 'chrome' || kind === 'msedge') launch.channel = kind;
        browser = await type.launch(launch);
      }
      context.engine_version = browser.version();
      const browserContext = ['octo','cdp'].includes(kind) ? browser.contexts()[0] : await browser.newContext();
      if (!browserContext) throw new Error('No existing product browser context; refusing an unconfigured replacement context.');
      page = await browserContext.newPage();
      await page.goto(target.href, {waitUntil:'domcontentloaded',timeout:30000});
      await page.waitForFunction(() => !!window.__BROWSER_RESEARCH_RESULT__, null, {timeout:35000});
      observation = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__);
    } catch (error) {
      observation = { schema_version:1, status:'failed', results:{}, error:String(error.message).slice(0,300) };
    } finally {
      if (page) await page.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
      if (startedOcto) {
        try { await localOcto(octoBase, 'stop', {uuid:process.env.OCTO_PROFILE_UUID}); }
        catch { context.cleanup_warning = 'Could not confirm Octo profile stopped; inspect the client before another run.'; }
      }
    }
    records.push({ schema_version:1, context, observation });
    console.log(`Run ${index + 1}/${count}: ${observation.status}`);
    if (context.cleanup_warning) { console.error(context.cleanup_warning); break; }
    if (kind === 'octo' && index + 1 < count) await new Promise(r => setTimeout(r, 4000));
  }
  await saveJson(out, {schema_version:1, records});
  console.log(`Saved ${records.length} local observations to ${out}`);
  if (records.some(r => r.observation.status !== 'complete' || r.context.cleanup_warning)) process.exitCode = 2;
} catch (error) { console.error(error.message); process.exitCode = 1; }
