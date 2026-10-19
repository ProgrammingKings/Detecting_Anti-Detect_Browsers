import { chromium } from 'playwright';

async function testShell() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: '/Users/n/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell'
  });
  const page = await browser.newPage();
  const results = await page.evaluate(async () => {
    let permQueryState = 'unsupported';
    try {
      const q = await navigator.permissions.query({ name: 'notifications' });
      permQueryState = q.state;
    } catch (e) {
      permQueryState = 'error';
    }

    return {
      outerWidth: window.outerWidth,
      outerHeight: window.outerHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      screenX: window.screenX,
      screenY: window.screenY,
      hasChrome: 'chrome' in window,
      pluginsLength: navigator.plugins ? navigator.plugins.length : 0,
      notifPermission: typeof Notification !== 'undefined' ? Notification.permission : 'none',
      permQueryState,
      webdriver: navigator.webdriver
    };
  });
  console.log('Headless-Shell Results:', JSON.stringify(results, null, 2));
  await browser.close();
}

testShell().catch(console.error);
