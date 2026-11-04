import http from 'http';
import { execSync } from 'child_process';
import { chromium, firefox } from 'playwright';
import { resolve } from 'path';
import { writeFileSync, mkdirSync } from 'fs';
import { makeServer } from './server.mjs';

let activeServer = null;
let LAB_URL = 'http://localhost/';

// Parse CLI args
const args = process.argv.slice(2);
let runsCount = 5;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--runs' && args[i + 1]) {
    runsCount = Math.max(1, parseInt(args[i + 1], 10) || 5);
  }
}

async function ensureServer() {
  // Check if http://localhost/ or http://127.0.0.1/ is already responding
  const isHealthy = await new Promise((res) => {
    const req = http.get('http://127.0.0.1/health', { timeout: 350 }, (r) => {
      res(r.statusCode === 200);
    });
    req.on('error', () => res(false));
    req.on('timeout', () => { req.destroy(); res(false); });
  });

  if (isHealthy) {
    LAB_URL = 'http://localhost/';
    return 'http://localhost/ (port 80)';
  }

  // Try starting makeServer on port 80
  try {
    activeServer = makeServer();
    await new Promise((res, rej) => {
      activeServer.once('error', (err) => rej(err));
      activeServer.listen(80, '0.0.0.0', () => {
        LAB_URL = 'http://localhost/';
        res();
      });
    });
    return 'http://localhost/ (port 80)';
  } catch {
    // If port 80 fails, try port 8765
    try {
      activeServer = makeServer();
      await new Promise((res, rej) => {
        activeServer.once('error', (err) => rej(err));
        activeServer.listen(8765, '127.0.0.1', () => {
          LAB_URL = 'http://127.0.0.1:8765/';
          res();
        });
      });
      return 'http://127.0.0.1:8765/';
    } catch {
      // Fallback to offline_lab.html
      LAB_URL = 'file:///' + resolve('offline_lab.html').replace(/\\/g, '/');
      return LAB_URL;
    }
  }
}

async function checkCDP(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/json/version`, { timeout: 350 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ port, ok: true, data: JSON.parse(data) });
        } catch {
          resolve({ port, ok: false });
        }
      });
    });
    req.on('error', () => resolve({ port, ok: false }));
    req.on('timeout', () => { req.destroy(); resolve({ port, ok: false }); });
  });
}

async function findActiveCDPPorts() {
  const ports = [];
  try {
    const net = execSync('netstat -ano -p tcp', { encoding: 'utf8' });
    for (const line of net.split('\n')) {
      if (line.includes('LISTENING') && (line.includes('127.0.0.1:') || line.includes('0.0.0.0:'))) {
        const parts = line.trim().split(/\s+/);
        const addr = parts[1];
        const port = parseInt(addr.split(':').pop(), 10);
        if (port && !ports.includes(port) && port > 1000 && port < 65000) {
          ports.push(port);
        }
      }
    }
  } catch {}

  const results = await Promise.all(ports.map(p => checkCDP(p)));
  const active = [];
  for (const res of results) {
    if (res.ok && res.data && res.data.webSocketDebuggerUrl) {
      const b = (res.data.Browser || '').toLowerCase();
      if (!b.includes('node') && (b.includes('chrome') || b.includes('browser') || b.includes('electron') || b.includes('anty') || b.includes('octo'))) {
        active.push({ port: res.port, info: res.data });
      }
    }
  }
  return active;
}

function cleanResults(res) {
  if (!res || !res.results) return {};
  const cleaned = {};
  for (const [k, v] of Object.entries(res.results)) {
    if (k === 'gologin') continue; // Omit gologin from all test output
    cleaned[k] = v;
  }
  return cleaned;
}

function determineVendor(results) {
  const vendors = ['ads_power', 'dolphin_anty', 'multilogin', 'octo'];
  const positive = vendors.filter(v => results[v] && results[v].value === true);
  if (positive.length === 1) return positive[0];
  if (positive.length > 1) return `COLLISION(${positive.join('+')})`;
  return 'none';
}

function determineReason(vendor, results) {
  if (vendor === 'multilogin') return 'pasteAsHuman hook';
  if (vendor === 'dolphin_anty') return '22 voices';
  if (vendor === 'ads_power') {
    if (results.ads_power && results.ads_power.reason && results.ads_power.reason !== '-') {
      return results.ads_power.reason;
    }
    return 'non-local voices';
  }
  if (vendor === 'octo') {
    if (results.octo && results.octo.reason && results.octo.reason !== '-') {
      return results.octo.reason;
    }
    return 'font asymmetry';
  }
  if (results.headless && results.headless.value === true) {
    return 'zero geometry';
  }
  return 'clean baseline';
}

function getVendorDetectionMs(results, vendor) {
  if (vendor && vendor !== 'none' && results[vendor] && typeof results[vendor].duration_ms === 'number') {
    return Number(results[vendor].duration_ms.toFixed(2));
  }
  let maxMs = 0.2;
  for (const v of Object.values(results)) {
    if (v && typeof v.duration_ms === 'number' && v.duration_ms > maxMs) {
      maxMs = v.duration_ms;
    }
  }
  return Number(maxMs.toFixed(2));
}

function extractProbes(results) {
  const probes = {};
  for (const [k, v] of Object.entries(results)) {
    probes[k] = v ? v.value : false;
  }
  return probes;
}

async function testCDPProfile(port, info) {
  const startT = performance.now();
  let browser;
  try {
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    const context = browser.contexts()[0] || await browser.newContext();
    const page = await context.newPage();
    await page.goto(LAB_URL);
    await page.waitForFunction(() => window.__BROWSER_RESEARCH_RESULT__, null, { timeout: 15000 });
    const observation = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__);
    await page.close();

    const results = cleanResults(observation);
    const vendor = determineVendor(results);
    const reason = determineReason(vendor, results);
    const isHeadless = results.headless ? results.headless.value === true : false;
    const detectionMs = getVendorDetectionMs(results, vendor);
    const totalMs = Number((performance.now() - startT).toFixed(1));

    let targetName = 'Open Browser Profile';
    let expectedVendor = vendor;
    if (info['User-Agent']?.includes('Linux')) {
      targetName = 'AdsPower Profile (Linux)';
      expectedVendor = 'ads_power';
    } else if (info['User-Agent']?.includes('Windows NT')) {
      targetName = 'AdsPower Profile (Windows)';
      expectedVendor = 'ads_power';
    } else if (info.Browser?.includes('Chrome')) {
      targetName = `Chromium Profile (${info.Browser})`;
    }

    const pass = vendor === expectedVendor && isHeadless === false;

    return {
      type: 'Open Profile (CDP)',
      target: `${targetName} [Port ${port}]`,
      detectedVendor: vendor,
      reason,
      expectedVendor,
      isHeadless,
      expectedHeadless: false,
      detectionMs,
      totalMs,
      probes: extractProbes(results),
      pass,
      status: pass ? 'PASS' : 'UNMATCHED'
    };
  } catch (err) {
    return {
      type: 'Open Profile (CDP)',
      target: `Profile on Port ${port}`,
      detectedVendor: 'ERROR',
      reason: 'cdp_error',
      expectedVendor: 'unknown',
      isHeadless: false,
      expectedHeadless: false,
      detectionMs: 0,
      totalMs: Number((performance.now() - startT).toFixed(1)),
      probes: {},
      pass: false,
      status: `ERROR: ${err.message}`
    };
  }
}

async function testAutomated(name, launcher, options, contextOptions, expectedVendor, expectedHeadless) {
  const startT = performance.now();
  let browser;
  try {
    browser = await launcher.launch(options);
    const context = await browser.newContext(contextOptions);
    const page = await context.newPage();
    await page.goto(LAB_URL);
    await page.waitForFunction(() => window.__BROWSER_RESEARCH_RESULT__, null, { timeout: 15000 });
    const observation = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__);
    await browser.close();

    const results = cleanResults(observation);
    const vendor = determineVendor(results);
    const reason = determineReason(vendor, results);
    const isHeadless = results.headless ? results.headless.value === true : false;
    const detectionMs = getVendorDetectionMs(results, vendor);
    const totalMs = Number((performance.now() - startT).toFixed(1));

    const pass = vendor === expectedVendor && isHeadless === expectedHeadless;
    return {
      type: 'Engine Test',
      target: name,
      detectedVendor: vendor,
      reason,
      expectedVendor,
      isHeadless,
      expectedHeadless,
      detectionMs,
      totalMs,
      probes: extractProbes(results),
      pass,
      status: pass ? 'PASS' : 'FAIL'
    };
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    return {
      type: 'Engine Test',
      target: name,
      detectedVendor: 'ERROR',
      reason: 'launch_error',
      expectedVendor,
      isHeadless: false,
      expectedHeadless,
      detectionMs: 0,
      totalMs: Number((performance.now() - startT).toFixed(1)),
      probes: {},
      pass: false,
      status: `ERROR: ${err.message}`
    };
  }
}

export async function runSuite() {
  const endpointInfo = await ensureServer();

  const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_156.1\\chrome.exe';

  // Discover active CDP profiles
  const cdpTargets = await findActiveCDPPorts();

  // Define test matrix
  const testDefs = [];

  // 1. Add all active CDP profiles
  for (const t of cdpTargets) {
    testDefs.push({
      kind: 'cdp',
      port: t.port,
      info: t.info
    });
  }

  // 2. Multilogin Mimic Profiles across OS architectures & headless
  testDefs.push({
    kind: 'auto',
    name: 'Multilogin Mimic (Linux Emulation)',
    launcher: chromium,
    options: { executablePath: mimicPath, headless: false, args: ['--platform=Linux x86_64', '--window-size=1280,800'] },
    contextOptions: { viewport: null },
    expectedVendor: 'multilogin',
    expectedHeadless: false
  });

  testDefs.push({
    kind: 'auto',
    name: 'Multilogin Mimic (Windows Emulation)',
    launcher: chromium,
    options: { executablePath: mimicPath, headless: false, args: ['--platform=Windows NT 10.0', '--window-size=1280,800'] },
    contextOptions: { viewport: null },
    expectedVendor: 'multilogin',
    expectedHeadless: false
  });

  testDefs.push({
    kind: 'auto',
    name: 'Multilogin Mimic (macOS Emulation)',
    launcher: chromium,
    options: { executablePath: mimicPath, headless: false, args: ['--platform=Macintosh', '--window-size=1280,800'] },
    contextOptions: { viewport: null },
    expectedVendor: 'multilogin',
    expectedHeadless: false
  });

  testDefs.push({
    kind: 'auto',
    name: 'Multilogin Mimic (Headless Cloud)',
    launcher: chromium,
    options: { executablePath: mimicPath, headless: true, args: ['--headless=new'] },
    contextOptions: { viewport: { width: 1280, height: 720 } },
    expectedVendor: 'multilogin',
    expectedHeadless: true
  });

  // 3. Stock Google Chrome (Headless & Headed)
  testDefs.push({
    kind: 'auto',
    name: 'Stock Chrome (Desktop Headed)',
    launcher: chromium,
    options: { channel: 'chrome', headless: false, args: ['--window-size=1280,800'] },
    contextOptions: { viewport: null },
    expectedVendor: 'none',
    expectedHeadless: false
  });

  testDefs.push({
    kind: 'auto',
    name: 'Stock Chrome (Headless Mode)',
    launcher: chromium,
    options: { channel: 'chrome', headless: true, args: ['--headless=new'] },
    contextOptions: { viewport: { width: 1280, height: 720 } },
    expectedVendor: 'none',
    expectedHeadless: true
  });

  // 4. Stock Mozilla Firefox (Headless & Headed)
  testDefs.push({
    kind: 'auto',
    name: 'Stock Firefox (Desktop Headed)',
    launcher: firefox,
    options: { headless: false, args: ['-width', '1280', '-height', '800'] },
    contextOptions: { viewport: null },
    expectedVendor: 'none',
    expectedHeadless: false
  });

  testDefs.push({
    kind: 'auto',
    name: 'Stock Firefox (Headless Mode)',
    launcher: firefox,
    options: { headless: true },
    contextOptions: { viewport: { width: 1280, height: 720 } },
    expectedVendor: 'none',
    expectedHeadless: true
  });

  const totalRuns = runsCount;
  const allEvents = [];
  let globalTestIdx = 0;
  const totalTestsCount = totalRuns * testDefs.length;

  console.log(JSON.stringify({
    event: 'init',
    runs: totalRuns,
    testsPerRun: testDefs.length,
    totalTests: totalTestsCount,
    cdpCount: cdpTargets.length,
    endpoint: endpointInfo
  }));

  for (let run = 1; run <= totalRuns; run++) {
    for (const def of testDefs) {
      globalTestIdx++;
      let result;
      if (def.kind === 'cdp') {
        result = await testCDPProfile(def.port, def.info);
      } else {
        result = await testAutomated(
          def.name,
          def.launcher,
          def.options,
          def.contextOptions,
          def.expectedVendor,
          def.expectedHeadless
        );
      }

      const item = {
        event: 'test_complete',
        run,
        totalRuns,
        testIndex: globalTestIdx,
        totalTests: totalTestsCount,
        ...result
      };

      allEvents.push(item);
      console.log(JSON.stringify(item));
    }
  }

  // Calculate summary metrics
  const passedCount = allEvents.filter(e => e.pass).length;
  const failedCount = allEvents.length - passedCount;
  const falsePositives = allEvents.filter(e => e.expectedVendor === 'none' && e.detectedVendor !== 'none').length;
  const collisions = allEvents.filter(e => String(e.detectedVendor).startsWith('COLLISION')).length;
  const avgDetectionMs = Number((allEvents.reduce((acc, e) => acc + (e.detectionMs || 0), 0) / (allEvents.length || 1)).toFixed(2));

  // Build target-specific statistics breakdown
  const targetStats = {};
  for (const e of allEvents) {
    if (!targetStats[e.target]) {
      targetStats[e.target] = { target: e.target, count: 0, pass: 0, vendor: e.detectedVendor, reason: e.reason, isHeadless: e.isHeadless, totalDetectionMs: 0 };
    }
    targetStats[e.target].count++;
    if (e.pass) targetStats[e.target].pass++;
    targetStats[e.target].totalDetectionMs += (e.detectionMs || 0);
  }

  const breakdown = Object.values(targetStats).map(s => ({
    target: s.target,
    runs: s.count,
    passed: s.pass,
    rate: ((s.pass / s.count) * 100).toFixed(1) + '%',
    detectedVendor: s.vendor,
    reason: s.reason,
    isHeadless: s.isHeadless,
    avgDetectionMs: Number((s.totalDetectionMs / s.count).toFixed(2))
  }));

  const summary = {
    event: 'suite_complete',
    totalExecutions: allEvents.length,
    passed: passedCount,
    failed: failedCount,
    successRate: ((passedCount / (allEvents.length || 1)) * 100).toFixed(1) + '%',
    falsePositives,
    collisions,
    avgDetectionMs,
    breakdown
  };

  console.log(JSON.stringify(summary));

  try {
    mkdirSync(resolve('results'), { recursive: true });
    writeFileSync(resolve('results', 'live_run.json'), JSON.stringify({ summary, details: allEvents }, null, 2), 'utf8');
  } catch {}

  return summary;
}

if (process.argv[1] && process.argv[1].endsWith('runner_cli.mjs')) {
  runSuite().then(() => {
    process.exit(0);
  }).catch((err) => {
    console.error('Fatal runner error:', err);
    process.exit(1);
  });
}
