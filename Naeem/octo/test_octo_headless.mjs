// test_octo_headless.mjs
import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const PROFILE_UUID = '422d1df421d54496ad7fcdf851259899'; // Replace with target UUID

async function run() {
    console.log(`Starting Octo profile ${PROFILE_UUID} in headless mode...`);

    // 1. Request Octo API to start profile headlessly
    const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            uuid: PROFILE_UUID,
            headless: true,
            debug_port: true
        })
    });
    const startData = await startRes.json();
    if (!startRes.ok) throw new Error(`Octo start failed: ${JSON.stringify(startData)}`);

    const endpoint = startData.ws_endpoint || `http://127.0.0.1:${startData.debug_port}`;
    console.log(`Connected to Octo headless CDP endpoint: ${endpoint}`);

    // 2. Connect Playwright over CDP to the headless Octo instance
    const browser = await chromium.connectOverCDP(endpoint);
    const context = browser.contexts()[0] || await browser.newContext();
    const page = await context.newPage();

    // 3. Navigate to the research lab
    console.log('Navigating to http://127.0.0.1:8765/ ...');
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(() => window.__BROWSER_RESEARCH_RESULT__);
    const results = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__);

    console.log('\n=== OCTO HEADLESS DETECTION RESULTS ===');
    console.log(`detect_octo:     ${results.results.octo.value}`);
    console.log(`detect_headless: ${results.results.headless.value}`);
    console.log('=======================================\n');

    await browser.close();

    // 4. Cleanly stop the Octo profile
    console.log('Stopping Octo profile...');
    await fetch(`${OCTO_API}/api/profiles/stop`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uuid: PROFILE_UUID })
    });
    console.log('Profile stopped successfully.');
}

run().catch(console.error);
