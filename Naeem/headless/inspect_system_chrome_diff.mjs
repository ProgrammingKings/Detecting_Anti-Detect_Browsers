import { chromium } from 'playwright';

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function getProps(headless) {
  const browser = await chromium.launch({
    headless,
    executablePath: chromePath
  });
  const page = await browser.newPage();
  const data = await page.evaluate(async () => {
    const diff = {};
    
    // Geometry
    diff.outerW = window.outerWidth;
    diff.outerH = window.outerHeight;
    diff.innerW = window.innerWidth;
    diff.innerH = window.innerHeight;
    diff.diffW = window.outerWidth - window.innerWidth;
    diff.diffH = window.outerHeight - window.innerHeight;
    diff.screenX = window.screenX;
    diff.screenY = window.screenY;
    
    // Screen & Display
    diff.screenW = screen.width;
    diff.screenH = screen.height;
    diff.availW = screen.availWidth;
    diff.availH = screen.availHeight;
    diff.availTop = screen.availTop;
    diff.availLeft = screen.availLeft;
    diff.colorDepth = screen.colorDepth;
    diff.pixelDepth = screen.pixelDepth;
    
    // MatchMedia
    diff.displayModeBrowser = window.matchMedia('(display-mode: browser)').matches;
    diff.displayModeStandalone = window.matchMedia('(display-mode: standalone)').matches;
    diff.displayModeFullscreen = window.matchMedia('(display-mode: fullscreen)').matches;
    
    // Fullscreen API
    diff.fullscreenElement = document.fullscreenElement;
    
    // Intl
    diff.resolvedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Permissions
    diff.notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'none';
    if (navigator.permissions && navigator.permissions.query) {
      try {
        const q = await navigator.permissions.query({ name: 'notifications' });
        diff.permQueryState = q.state;
      } catch (e) {
        diff.permQueryState = e.message;
      }
    }
    
    // Chrome
    diff.hasChrome = Boolean(window.chrome);
    diff.hasCsi = Boolean(window.chrome && typeof window.chrome.csi === 'function');
    diff.hasApp = Boolean(window.chrome && typeof window.chrome.app === 'object');
    diff.appIsInstalled = window.chrome && window.chrome.app ? window.chrome.app.isInstalled : null;

    // Webdriver
    diff.webdriver = navigator.webdriver;

    return diff;
  });
  await browser.close();
  return data;
}

async function main() {
  const headless = await getProps(true);
  const headed = await getProps(false);

  console.log('--- SYSTEM CHROME HEADLESS ---');
  console.log(JSON.stringify(headless, null, 2));

  console.log('\n--- SYSTEM CHROME HEADED ---');
  console.log(JSON.stringify(headed, null, 2));

  console.log('\n--- DIFFERENCES ---');
  for (const k of Object.keys(headless)) {
    if (JSON.stringify(headless[k]) !== JSON.stringify(headed[k])) {
      console.log(`  ${k}: headless = ${JSON.stringify(headless[k])} vs headed = ${JSON.stringify(headed[k])}`);
    }
  }
}

main().catch(console.error);
