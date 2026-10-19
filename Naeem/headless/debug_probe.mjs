import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  
  const res = await page.evaluate(() => {
    return {
      hasChrome: Boolean(window.chrome),
      hasWebkitReq: 'webkitRequestFileSystem' in window,
      hasHyphens: typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-webkit-hyphens', 'none'),
      isChromiumEval: Boolean(
        window.chrome ||
        'webkitRequestFileSystem' in window ||
        (typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-webkit-hyphens', 'none'))
      ),
      notifPerm: typeof Notification !== 'undefined' ? Notification.permission : 'none'
    };
  });
  console.log('Evaluation details in headless:', res);
  await browser.close();
}

main().catch(console.error);
