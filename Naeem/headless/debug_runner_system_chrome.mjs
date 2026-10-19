import { chromium } from 'playwright';

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function testSystemChrome(headless) {
  const browser = await chromium.launch({
    headless,
    executablePath: chromePath
  });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(() => !!window.__BROWSER_RESEARCH_RESULT__);
  
  const result = await page.evaluate(async () => {
    return {
      window_result: window.__BROWSER_RESEARCH_RESULT__.results.headless,
      call_now: await window.detect_headless()
    };
  });
  console.log(`System Chrome (headless=${headless}) Result:`, JSON.stringify(result, null, 2));
  await browser.close();
}

async function main() {
  await testSystemChrome(true);
  await testSystemChrome(false);
}

main().catch(console.error);
