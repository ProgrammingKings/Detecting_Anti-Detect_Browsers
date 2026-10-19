import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(() => !!window.__BROWSER_RESEARCH_RESULT__);
  
  const debug = await page.evaluate(async () => {
    let permState = 'none';
    try {
      const p = await navigator.permissions.query({ name: 'notifications' });
      permState = p.state;
    } catch (e) {
      permState = e.message;
    }

    const outerW = window.outerWidth;
    const outerH = window.outerHeight;
    const innerW = window.innerWidth;
    const innerH = window.innerHeight;
    const isZeroBounds = outerW === 0 && outerH === 0;
    const isExactMatch = outerW === innerW && outerH === innerH;
    const isFullscreen = Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      (window.screen && innerH === window.screen.height && innerW === window.screen.width)
    );

    return {
      outerW,
      outerH,
      innerW,
      innerH,
      screenH: screen.height,
      screenW: screen.width,
      isZeroBounds,
      isExactMatch,
      isFullscreen,
      isTop: window.self === window.top,
      notifPerm: typeof Notification !== 'undefined' ? Notification.permission : 'none',
      permState,
      hasChrome: typeof window.chrome !== 'undefined',
      pluginsLen: navigator.plugins.length,
      res: await window.detect_headless()
    };
  });
  console.log('Harness debug in Playwright headless:\n', JSON.stringify(debug, null, 2));
  await browser.close();
}

main().catch(console.error);
