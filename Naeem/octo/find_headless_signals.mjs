import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function probePage(page) {
  return await page.evaluate(async () => {
    const data = {};

    // 1. Geometry physics
    data.outerWidth = window.outerWidth;
    data.outerHeight = window.outerHeight;
    data.innerWidth = window.innerWidth;
    data.innerHeight = window.innerHeight;
    data.screenX = window.screenX;
    data.screenY = window.screenY;
    data.screenLeft = window.screenLeft;
    data.screenTop = window.screenTop;

    // 2. Screen metrics
    data.availWidth = window.screen.availWidth;
    data.availHeight = window.screen.availHeight;
    data.availLeft = window.screen.availLeft;
    data.availTop = window.screen.availTop;
    data.width = window.screen.width;
    data.height = window.screen.height;

    // 3. Screen Orientation
    data.screenOrientationAngle = window.screen.orientation ? window.screen.orientation.angle : -1;
    data.screenOrientationType = window.screen.orientation ? window.screen.orientation.type : '';

    // 4. Document / Visual state
    data.hasFocus = document.hasFocus();
    data.visibilityState = document.visibilityState;
    data.hidden = document.hidden;

    // 5. Visual Viewport
    if (window.visualViewport) {
      data.vvWidth = window.visualViewport.width;
      data.vvHeight = window.visualViewport.height;
      data.vvScale = window.visualViewport.scale;
    }

    // 6. Notifications & Permissions
    data.notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'none';
    try {
      const q = await navigator.permissions.query({ name: 'notifications' });
      data.notifQuery = q.state;
    } catch (e) {
      data.notifQuery = e.message;
    }

    // 7. Media query tests
    data.pointerFine = window.matchMedia('(pointer: fine)').matches;
    data.hoverHover = window.matchMedia('(hover: hover)').matches;
    data.displayModeBrowser = window.matchMedia('(display-mode: browser)').matches;
    data.displayModeFullscreen = window.matchMedia('(display-mode: fullscreen)').matches;
    data.colorGamutSrgb = window.matchMedia('(color-gamut: srgb)').matches;
    data.forcedColors = window.matchMedia('(forced-colors: active)').matches;

    // 8. Timers & rAF
    const start = performance.now();
    await new Promise(resolve => requestAnimationFrame(resolve));
    data.firstRafDelta = performance.now() - start;

    // 9. Speech synthesis
    data.speechVoices = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices().length : -1;

    // 10. WebGL vendor/renderer - wait, forbidden surface, do not inspect.

    // 11. CSS System font
    const el = document.createElement('div');
    el.style.font = 'caption';
    document.body.appendChild(el);
    data.captionFont = window.getComputedStyle(el).fontFamily;
    el.style.font = 'status-bar';
    data.statusBarFont = window.getComputedStyle(el).fontFamily;
    el.remove();

    // 12. Client Hints (for Octo vs non-Octo)
    if (navigator.userAgentData) {
      data.platform = navigator.userAgentData.platform;
    }

    // 13. Screen details / window manager
    // In headless-new, is screen.isExtended supported?
    data.isExtended = typeof window.screen.isExtended !== 'undefined' ? window.screen.isExtended : 'missing';

    // 14. Document fullscreenElement
    data.fullscreenElement = Boolean(document.fullscreenElement);

    // 15. Check window outer vs inner ratios
    data.ratioW = data.outerWidth / (data.innerWidth || 1);
    data.ratioH = data.outerHeight / (data.innerHeight || 1);
    data.diffW = data.outerWidth - data.innerWidth;
    data.diffH = data.outerHeight - data.innerHeight;

    return data;
  });
}

async function run() {
  const results = {};

  // 1. Stock Chromium Headless
  console.log('Testing Stock Chromium Headless...');
  const bStockHl = await chromium.launch({ headless: true });
  const pStockHl = await bStockHl.newPage();
  await pStockHl.goto('http://127.0.0.1:8765/');
  results.stockHeadless = await probePage(pStockHl);
  await bStockHl.close();

  // 2. Stock Chromium Headed
  console.log('Testing Stock Chromium Headed...');
  const bStockHd = await chromium.launch({ headless: false });
  const pStockHd = await bStockHd.newPage();
  await pStockHd.goto('http://127.0.0.1:8765/');
  results.stockHeaded = await probePage(pStockHd);
  await bStockHd.close();

  // 3. Octo Headless
  console.log('Testing Octo Headless...');
  const startHl = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: true, debug_port: true })
  });
  const dataHl = await startHl.json();
  const bOctoHl = await chromium.connectOverCDP(dataHl.ws_endpoint || `http://127.0.0.1:${dataHl.debug_port}`);
  const pOctoHl = await (bOctoHl.contexts()[0] || await bOctoHl.newContext()).newPage();
  await pOctoHl.goto('http://127.0.0.1:8765/');
  results.octoHeadless = await probePage(pOctoHl);
  await bOctoHl.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  await new Promise(r => setTimeout(r, 3000));

  // 4. Octo Headed
  console.log('Testing Octo Headed...');
  const startHd = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: false, debug_port: true })
  });
  const dataHd = await startHd.json();
  const bOctoHd = await chromium.connectOverCDP(dataHd.ws_endpoint || `http://127.0.0.1:${dataHd.debug_port}`);
  const pOctoHd = await (bOctoHd.contexts()[0] || await bOctoHd.newContext()).newPage();
  await pOctoHd.goto('http://127.0.0.1:8765/');
  results.octoHeaded = await probePage(pOctoHd);
  await bOctoHd.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  console.log('\n================ ALL FOUR ENVIRONMENTS ================');
  console.log(JSON.stringify(results, null, 2));
}

run().catch(console.error);
