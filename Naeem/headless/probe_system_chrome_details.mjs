import { chromium } from 'playwright';

async function testMode(headless) {
  const browser = await chromium.launch({
    headless,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  const page = await browser.newPage();
  const data = await page.evaluate(async () => {
    return {
      outerWidth: window.outerWidth,
      outerHeight: window.outerHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      diffW: window.outerWidth - window.innerWidth,
      diffH: window.outerHeight - window.innerHeight,
      screenX: window.screenX,
      screenY: window.screenY,
      screenAvailTop: window.screen.availTop,
      screenAvailHeight: window.screen.availHeight,
      screenHeight: window.screen.height,
      fullscreen: Boolean(document.fullscreenElement || document.webkitFullscreenElement)
    };
  });
  console.log(`System Chrome (headless=${headless}):`, JSON.stringify(data, null, 2));
  await browser.close();
}

async function main() {
  await testMode(true);
  await testMode(false);
}

main().catch(console.error);
