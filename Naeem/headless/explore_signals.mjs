import { chromium } from 'playwright';

async function probeEnvironment(page) {
  return await page.evaluate(async () => {
    const results = {};

    // 1. Geometry physics
    results.outerWidth = window.outerWidth;
    results.outerHeight = window.outerHeight;
    results.innerWidth = window.innerWidth;
    results.innerHeight = window.innerHeight;
    results.screenX = window.screenX;
    results.screenY = window.screenY;
    results.screenAvailWidth = window.screen.availWidth;
    results.screenAvailHeight = window.screen.availHeight;
    results.screenAvailTop = window.screen.availTop;
    results.screenAvailLeft = window.screen.availLeft;

    // 2. Interaction & Media Queries
    results.pointerFine = window.matchMedia('(pointer: fine)').matches;
    results.pointerNone = window.matchMedia('(pointer: none)').matches;
    results.pointerCoarse = window.matchMedia('(pointer: coarse)').matches;
    results.hoverHover = window.matchMedia('(hover: hover)').matches;
    results.hoverNone = window.matchMedia('(hover: none)').matches;
    results.anyPointerFine = window.matchMedia('(any-pointer: fine)').matches;
    results.anyHover = window.matchMedia('(any-hover: hover)').matches;

    // 3. Notification permissions & Desync
    results.notificationPermission = typeof Notification !== 'undefined' ? Notification.permission : 'missing';
    results.notificationMaxActions = typeof Notification !== 'undefined' ? ('maxActions' in Notification ? Notification.maxActions : 'missing') : 'missing';
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const queryRes = await navigator.permissions.query({ name: 'notifications' });
        results.permissionQueryState = queryRes.state;
      } else {
        results.permissionQueryState = 'unsupported';
      }
    } catch (e) {
      results.permissionQueryState = 'error: ' + e.message;
    }

    // 4. Plugins & MimeTypes
    results.pluginsLength = navigator.plugins ? navigator.plugins.length : 0;
    results.pluginsNamedItem = navigator.plugins && typeof navigator.plugins.namedItem === 'function';

    // 5. Chrome runtime properties
    results.hasChrome = 'chrome' in window;
    results.hasChromeCsi = Boolean(window.chrome && typeof window.chrome.csi === 'function');
    results.hasChromeApp = Boolean(window.chrome && typeof window.chrome.app === 'object');
    results.hasChromeRuntime = Boolean(window.chrome && typeof window.chrome.runtime === 'object');

    // 6. Automation flags
    results.webdriver = navigator.webdriver;

    return results;
  });
}

async function run() {
  console.log('--- Probing Headed Browser ---');
  let headedBrowser;
  try {
    headedBrowser = await chromium.launch({ headless: false });
    const headedPage = await headedBrowser.newPage();
    const headedResults = await probeEnvironment(headedPage);
    console.log('Headed Results:', JSON.stringify(headedResults, null, 2));
    await headedBrowser.close();
  } catch (err) {
    console.log('Headed launch failed (e.g. no display):', err.message);
  }

  console.log('\n--- Probing Unified Headless Browser (headless: true) ---');
  const headlessBrowser = await chromium.launch({ headless: true });
  const headlessPage = await headlessBrowser.newPage();
  const headlessResults = await probeEnvironment(headlessPage);
  console.log('Headless Results:', JSON.stringify(headlessResults, null, 2));
  await headlessBrowser.close();
}

run().catch(console.error);
