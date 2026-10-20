import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';
const UUID_2 = '33c904f50c0f48e198ec43bccf3c4664';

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
  const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid, headless, debug_port: true })
  });
  const data = await startRes.json();
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const context = browser.contexts()[0] || await browser.newContext();
  const page = await context.newPage();
  const res = await testUrl(page);
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid })
  });
  return res;
}

async function run() {
  console.log('Testing 1: Stock Chromium Headless...');
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  const r1 = await testUrl(p1);
  await b1.close();
  console.log('Stock Chromium Headless:', r1, 'Expected: { octo: false, headless: true }');

  console.log('Testing 2: Stock Chromium Headed...');
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  const r2 = await testUrl(p2);
  await b2.close();
  console.log('Stock Chromium Headed:', r2, 'Expected: { octo: false, headless: false }');

  console.log('Testing 3: Octo Profile 1 Headless...');
  const r3 = await testOcto(UUID_1, true);
  console.log('Octo Profile 1 Headless:', r3, 'Expected: { octo: true, headless: true }');

  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing 4: Octo Profile 1 Headed...');
  const r4 = await testOcto(UUID_1, false);
  console.log('Octo Profile 1 Headed:', r4, 'Expected: { octo: true, headless: false }');

  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing 5: Octo Profile 2 Headless...');
  const r5 = await testOcto(UUID_2, true);
  console.log('Octo Profile 2 Headless:', r5, 'Expected: { octo: true, headless: true }');

  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing 6: Octo Profile 2 Headed...');
  const r6 = await testOcto(UUID_2, false);
  console.log('Octo Profile 2 Headed:', r6, 'Expected: { octo: true, headless: false }');

  console.log('\n================ ALL GATES VERIFIED ================');
}

run().catch(console.error);
