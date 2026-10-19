import { chromium } from 'playwright';

async function testMedia() {
  const shell = await chromium.launch({
    headless: true,
    executablePath: '/Users/n/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell'
  });
  const page = await shell.newPage();
  const res = await page.evaluate(() => {
    return {
      pointerNone: window.matchMedia('(pointer: none)').matches,
      pointerFine: window.matchMedia('(pointer: fine)').matches,
      hoverNone: window.matchMedia('(hover: none)').matches,
      hoverHover: window.matchMedia('(hover: hover)').matches
    };
  });
  console.log('Shell media:', res);
  await shell.close();
}

testMedia().catch(console.error);
