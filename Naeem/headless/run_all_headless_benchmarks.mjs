import { chromium } from 'playwright';

const shellPath = '/Users/n/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const octiumPath = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function testTarget(name, launchOptions, expected) {
  let browser;
  try {
    browser = await chromium.launch(launchOptions);
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!window.__BROWSER_RESEARCH_RESULT__);
    
    const obs = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__.results.headless);
    const pass = obs.value === expected && !obs.error;
    const mark = pass ? 'PASS' : 'FAIL';
    console.log(`[${mark}] ${name}`);
    console.log(`       Result: ${obs.value} | Expected: ${expected} | Duration: ${obs.duration_ms} ms | Error: ${obs.error}`);
    return pass;
  } catch (err) {
    console.log(`[ERROR] ${name}: ${err.message}`);
    return false;
  } finally {
    if (browser) await browser.close();
  }
}

async function main() {
  console.log('=== COMPREHENSIVE HEADLESS DETECTOR VERIFICATION ===\n');

  let allPass = true;

  // 1. Playwright Chromium Headless
  allPass = await testTarget('Playwright Chromium (Headless)', { headless: true }, true) && allPass;

  // 2. Playwright Chromium Headed Control
  allPass = await testTarget('Playwright Chromium (Headed Control)', { headless: false }, false) && allPass;

  // 3. Playwright Chromium Headless Shell
  allPass = await testTarget('Playwright Headless-Shell', { headless: true, executablePath: shellPath }, true) && allPass;

  // 4. System Google Chrome Headless
  allPass = await testTarget('System Google Chrome (Headless)', { headless: true, executablePath: chromePath }, true) && allPass;

  // 5. System Google Chrome Headed Control
  allPass = await testTarget('System Google Chrome (Headed Control)', { headless: false, executablePath: chromePath }, false) && allPass;

  // 6. Octium (Octo Browser) Headless
  allPass = await testTarget('Octium / Octo Engine (Headless)', { headless: true, executablePath: octiumPath }, true) && allPass;

  // 7. Octium (Octo Browser) Headed Control
  allPass = await testTarget('Octium / Octo Engine (Headed Control)', { headless: false, executablePath: octiumPath }, false) && allPass;

  console.log('\n====================================================');
  console.log(`OVERALL STATUS: ${allPass ? 'ALL 7 TARGETS PASSED PERFECTLY' : 'SOME TESTS FAILED'}`);
  console.log('====================================================\n');

  process.exit(allPass ? 0 : 1);
}

main().catch(console.error);
