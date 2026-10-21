import { chromium } from 'playwright';

async function test(name, launchOptions) {
  const browser = await chromium.launch(launchOptions);
  const page = await browser.newPage();
  const data = await page.evaluate(() => ({
    ow: window.outerWidth,
    oh: window.outerHeight,
    iw: window.innerWidth,
    ih: window.innerHeight,
    diffW: window.outerWidth - window.innerWidth,
    diffH: window.outerHeight - window.innerHeight,
    sx: window.screenX,
    sy: window.screenY,
    screenW: window.screen.width,
    screenH: window.screen.height,
    availW: window.screen.availWidth,
    availH: window.screen.availHeight,
    devicePixelRatio: window.devicePixelRatio
  }));
  await browser.close();
  console.log(`${name}:`, data);
  return data;
}

async function main() {
  await test('Stock Headless (shell)', { headless: true });
  await test('Stock Headless (new)', { headless: true, args: ['--headless=new'] });
  await test('Stock Headed', { headless: false });
}

main().catch(console.error);
