import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(() => !!window.__BROWSER_RESEARCH_RESULT__);
  
  const result = await page.evaluate(async () => {
    return {
      window_result: window.__BROWSER_RESEARCH_RESULT__.results.headless,
      call_now: await window.detect_headless()
    };
  });
  console.log('Result comparison:\n', JSON.stringify(result, null, 2));
  await browser.close();
}

main().catch(console.error);
