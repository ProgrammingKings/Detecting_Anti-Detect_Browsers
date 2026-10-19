import { chromium } from 'playwright';

async function testWithWindowSize() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--window-size=1920,1080']
  });
  const page = await browser.newPage();
  const data = await page.evaluate(async () => {
    return {
      outerWidth: window.outerWidth,
      outerHeight: window.outerHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      diffW: window.outerWidth - window.innerWidth,
      diffH: window.outerHeight - window.innerHeight
    };
  });
  console.log('Headless with custom window-size:', data);
  await browser.close();
}

testWithWindowSize().catch(console.error);
