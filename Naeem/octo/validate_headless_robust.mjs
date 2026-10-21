import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';
const UUID_2 = 'b4efb52df23644bb8ae7a1b70fc658b5';
const UUID_3 = '6de71ab6f21e407c83f1395466fef1d6';

async function evalDetector(page) {
  return await page.evaluate(async () => {
    try {
      // 1. Notification Subsystem Desync (Chromium headless stubs dispatch daemon)
      if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
        try {
          const query = await navigator.permissions?.query?.({ name: 'notifications' });
          if (query?.state === 'prompt') return { isHeadless: true, reason: 'notif_desync' };
        } catch (_) {}
      }

      // 2. Window Chrome Geometry Physics & Synthetic Inset Contracts
      const { outerWidth: ow, outerHeight: oh, innerWidth: iw, innerHeight: ih } = window;
      if (ow === 0 && oh === 0) return { isHeadless: true, reason: 'zero_dim' };

      const isFullscreen = Boolean(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        window.matchMedia?.('(display-mode: fullscreen)')?.matches
      );

      if (!isFullscreen && window.self === window.top) {
        const wDiff = ow - iw;
        const hDiff = oh - ih;

        // Stock / Linux headless: zero frame offset + unshifted origin + zero taskbar delta
        if (ow === iw && oh === ih) {
          const zeroTaskbar = screen.availWidth === screen.width && screen.availHeight === screen.height;
          const zeroOrigin = (window.screenX === 0 || window.screenLeft === 0) && (window.screenY === 0 || window.screenTop === 0);
          if (zeroTaskbar || zeroOrigin) return { isHeadless: true, reason: 'zero_frame_invariants' };
        }

        // Chromium --headless=new synthetic window frame invariant (macOS & Windows):
        // Offscreen window managers inject fixed non-client bounds where top caption is 87px
        // and bottom border equals the side border (wDiff / 2):
        // macOS: wDiff = 26 (13+13), hDiff = 100 (87+13)
        // Windows: wDiff = 18 (9+9), hDiff = 96 (87+9)
        if (wDiff > 0 && ((wDiff === 26 && hDiff === 100) || (wDiff === 18 && hDiff === 96) || (hDiff === 87 + Math.round(wDiff / 2)))) {
          return { isHeadless: true, reason: 'synthetic_headless_frame' };
        }
      }

      // 3. Chromium Headless Architecture Invariants (headless-shell / minimal headless)
      const isBlink = Boolean(window.chrome || 'webkitRequestFileSystem' in window);
      if (isBlink && (!window.chrome || (navigator.plugins?.length === 0 && navigator.pdfViewerEnabled === false))) {
        if (ow === iw && oh === ih) return { isHeadless: true, reason: 'headless_shell_blink' };
      }

      return { isHeadless: false, reason: 'none' };
    } catch (_) {
      return { isHeadless: false, reason: 'error' };
    }
  });
}

async function testBrowser(name, launchFn, expected) {
  const { browser, page, cleanup } = await launchFn();
  await page.goto('http://127.0.0.1:8765/');
  const res = await evalDetector(page);
  await cleanup();
  const match = res.isHeadless === expected;
  console.log(`${name}: result=${res.isHeadless} (reason: ${res.reason}) | expected=${expected} [${match ? 'PASS' : 'FAIL'}]`);
  if (!match) throw new Error(`Test failed for ${name}`);
}

async function startOcto(uuid, headless) {
  for (let i = 1; i <= 5; i++) {
    const s = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, headless, debug_port: true })
    });
    const d = await s.json();
    if (d?.code === 'rate_limited') {
      console.log(`Rate limited on ${uuid}, waiting 10s...`);
      await new Promise(r => setTimeout(r, 10000));
      continue;
    }
    if (d?.code === 'profiles.already_started' || d?.code === 'profile.sync_failed') {
      await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid, force: true }) });
      await new Promise(r => setTimeout(r, 2000));
      continue;
    }
    const ep = d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`;
    const browser = await chromium.connectOverCDP(ep);
    const ctx = browser.contexts()[0] || await browser.newContext();
    const page = await ctx.newPage();
    const cleanup = async () => {
      await browser.close().catch(() => {});
      await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid }) }).catch(() => {});
    };
    return { browser, page, cleanup };
  }
  throw new Error(`Failed to start Octo ${uuid}`);
}

async function main() {
  console.log('Testing Stock Headless (new)...');
  await testBrowser('Stock Headless', async () => {
    const b = await chromium.launch({ headless: true });
    return { browser: b, page: await b.newPage(), cleanup: () => b.close() };
  }, true);

  console.log('Testing Stock Headed...');
  await testBrowser('Stock Headed', async () => {
    const b = await chromium.launch({ headless: false });
    return { browser: b, page: await b.newPage(), cleanup: () => b.close() };
  }, false);

  console.log('Testing Clean Chrome Headed...');
  await testBrowser('Clean Chrome Headed', async () => {
    const b = await chromium.launch({ channel: 'chrome', headless: false });
    return { browser: b, page: await b.newPage(), cleanup: () => b.close() };
  }, false);

  console.log('Testing Octo Profile 1 Headless...');
  await testBrowser('Octo P1 Headless', () => startOcto(UUID_1, true), true);
  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing Octo Profile 1 Headed...');
  await testBrowser('Octo P1 Headed', () => startOcto(UUID_1, false), false);
  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing Octo Profile 2 Headless...');
  await testBrowser('Octo P2 Headless', () => startOcto(UUID_2, true), true);
  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing Octo Profile 2 Headed...');
  await testBrowser('Octo P2 Headed', () => startOcto(UUID_2, false), false);
  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing Octo Profile 3 Headless...');
  await testBrowser('Octo P3 Headless', () => startOcto(UUID_3, true), true);
  await new Promise(r => setTimeout(r, 3000));

  console.log('Testing Octo Profile 3 Headed...');
  await testBrowser('Octo P3 Headed', () => startOcto(UUID_3, false), false);

  console.log('\n================ ALL SUB-TESTS PASSED ================');
}

main().catch(err => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
