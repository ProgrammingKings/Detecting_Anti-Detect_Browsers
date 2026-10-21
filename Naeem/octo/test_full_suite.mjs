import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const KNOWN_UUIDS = [
  '422d1df421d54496ad7fcdf851259899',
  'b4efb52df23644bb8ae7a1b70fc658b5',
  '6de71ab6f21e407c83f1395466fef1d6'
];

async function getTargetProfiles() {
  const list = [];
  try {
    const res = await fetch(`${OCTO_API}/api/profiles/active`);
    if (res.ok) {
      const active = await res.json();
      if (Array.isArray(active)) {
        for (const p of active) {
          if (p.uuid && !list.includes(p.uuid)) {
            list.push(p.uuid);
          }
        }
      }
    }
  } catch (e) {
    console.warn(`[INFO] Could not fetch active profiles: ${e.message}`);
  }

  // Ensure all known profiles are included
  for (const u of KNOWN_UUIDS) {
    if (!list.includes(u)) {
      list.push(u);
    }
  }

  return list;
}

async function testUrl(page) {
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(() => window.__BROWSER_RESEARCH_RESULT__);
  const res = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__);
  return {
    octo: res.results.octo.value,
    headless: res.results.headless.value
  };
}

async function testOcto(uuid, headless) {
  let startRes;
  let data;

  for (let attempt = 1; attempt <= 5; attempt++) {
    startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, headless, debug_port: true })
    });
    data = await startRes.json();

    if (data?.code === 'rate_limited') {
      const waitSec = attempt * 10;
      console.log(`Profile ${uuid} hit Octo API rate limit (attempt ${attempt}/5). Waiting ${waitSec}s for quota replenishment...`);
      await new Promise(r => setTimeout(r, waitSec * 1000));
      continue;
    }

    if (data?.code === 'profiles.already_started' || data?.code === 'profile.sync_failed') {
      console.log(`Profile ${uuid} was already started/locked. Force stopping...`);
      await fetch(`${OCTO_API}/api/profiles/stop`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid, force: true })
      });
      await new Promise(r => setTimeout(r, 2500));
      continue;
    }

    break;
  }

  if (!startRes?.ok || !data?.debug_port) {
    throw new Error(`Octo start failed for ${uuid}: ${JSON.stringify(data)}`);
  }

  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  let browser;
  try {
    browser = await chromium.connectOverCDP(endpoint);
    const context = browser.contexts()[0] || await browser.newContext();
    const page = await context.newPage();
    const res = await testUrl(page);
    return res;
  } finally {
    if (browser) await browser.close().catch(() => {});
    await fetch(`${OCTO_API}/api/profiles/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid })
    }).catch(() => {});
  }
}

function verify(name, actual, expected) {
  const match = actual.octo === expected.octo && actual.headless === expected.headless;
  const status = match ? 'PASS' : 'FAIL';
  console.log(`${name}: ${JSON.stringify(actual)} Expected: ${JSON.stringify(expected)} [${status}]`);
  if (!match) {
    throw new Error(`Gate verification failed for ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  }
}

async function run() {
  console.log('Testing 1: Stock Chromium Headless...');
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  const r1 = await testUrl(p1);
  await b1.close();
  verify('Stock Chromium Headless', r1, { octo: false, headless: true });

  console.log('Testing 2: Stock Chromium Headed...');
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  const r2 = await testUrl(p2);
  await b2.close();
  verify('Stock Chromium Headed', r2, { octo: false, headless: false });

  const profiles = await getTargetProfiles();
  console.log(`\nDiscovered ${profiles.length} Octo profile(s) for testing:`, profiles);

  let testStep = 3;
  for (let i = 0; i < profiles.length; i++) {
    const uuid = profiles[i];
    const profileLabel = `Octo Profile ${i + 1} (${uuid.slice(0, 8)})`;

    console.log(`\nTesting ${testStep++}: ${profileLabel} Headless...`);
    const rHl = await testOcto(uuid, true);
    verify(`${profileLabel} Headless`, rHl, { octo: true, headless: true });

    await new Promise(r => setTimeout(r, 3000));

    console.log(`Testing ${testStep++}: ${profileLabel} Headed...`);
    const rHd = await testOcto(uuid, false);
    verify(`${profileLabel} Headed`, rHd, { octo: true, headless: false });

    await new Promise(r => setTimeout(r, 3000));
  }

  console.log('\n================ ALL GATES VERIFIED ================');
}

run().catch(err => {
  console.error('\n[SUITE ERROR]', err.message);
  process.exit(1);
});
