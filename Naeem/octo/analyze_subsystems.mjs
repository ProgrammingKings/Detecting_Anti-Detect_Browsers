import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';

async function testSubsystems(page) {
  return await page.evaluate(async () => {
    const res = {};

    // 1. Notification Subsystem
    res.notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'undefined';
    try {
      const q = await navigator.permissions?.query?.({ name: 'notifications' });
      res.notifQuery = q?.state;
    } catch (e) {
      res.notifQuery = 'err:' + e.message;
    }

    // 2. Speech Synthesis
    if ('speechSynthesis' in window) {
      res.speechImmediate = speechSynthesis.getVoices().length;
      res.speechAsync = await new Promise(r => {
        if (speechSynthesis.getVoices().length > 0) return r(speechSynthesis.getVoices().length);
        const t = setTimeout(() => r(speechSynthesis.getVoices().length), 300);
        speechSynthesis.onvoiceschanged = () => {
          clearTimeout(t);
          r(speechSynthesis.getVoices().length);
        };
      });
    }

    // 3. Screen vs Avail metrics
    res.screen = {
      w: screen.width,
      h: screen.height,
      aw: screen.availWidth,
      ah: screen.availHeight,
      al: screen.availLeft,
      at: screen.availTop,
      hasTaskbarDelta: (screen.width !== screen.availWidth) || (screen.height !== screen.availHeight)
    };

    // 4. Window Geometry & Coordinates
    res.geom = {
      ow: window.outerWidth,
      oh: window.outerHeight,
      iw: window.innerWidth,
      ih: window.innerHeight,
      sx: window.screenX,
      sy: window.screenY,
      sLeft: window.screenLeft,
      sTop: window.screenTop
    };

    // 5. Plugins & MimeTypes
    res.plugins = {
      len: navigator.plugins?.length,
      pdf: navigator.pdfViewerEnabled,
      hasPdfPlugin: Boolean(navigator.plugins?.['Chrome PDF Viewer'] || navigator.plugins?.namedItem?.('Chrome PDF Viewer'))
    };

    // 6. window.chrome
    res.chrome = {
      present: Boolean(window.chrome),
      keys: window.chrome ? Object.keys(window.chrome) : [],
      hasCsi: Boolean(window.chrome?.csi),
      hasLoadTimes: Boolean(window.chrome?.loadTimes),
      hasApp: Boolean(window.chrome?.app)
    };

    // 7. Visual Viewport & Scale
    if (window.visualViewport) {
      res.vv = {
        w: visualViewport.width,
        h: visualViewport.height,
        scale: visualViewport.scale,
        pageTop: visualViewport.pageTop,
        offsetTop: visualViewport.offsetTop
      };
    }

    // 8. Document & Focus
    res.doc = {
      hasFocus: document.hasFocus(),
      hidden: document.hidden,
      visibilityState: document.visibilityState
    };

    // 9. MatchMedia
    res.mq = {
      hover: matchMedia('(hover: hover)').matches,
      pointer: matchMedia('(pointer: fine)').matches,
      standalone: matchMedia('(display-mode: standalone)').matches,
      browser: matchMedia('(display-mode: browser)').matches,
      fullscreen: matchMedia('(display-mode: fullscreen)').matches
    };

    return res;
  });
}

async function main() {
  console.log('--- 1. Stock Chromium Headless (New) ---');
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  await p1.goto('http://127.0.0.1:8765/');
  const r1 = await testSubsystems(p1);
  await b1.close();
  console.log(JSON.stringify(r1, null, 2));

  console.log('\n--- 2. Stock Chromium Headed ---');
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  await p2.goto('http://127.0.0.1:8765/');
  const r2 = await testSubsystems(p2);
  await b2.close();
  console.log(JSON.stringify(r2, null, 2));

  console.log('\n--- 3. Octo Headless ---');
  let s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless: true, debug_port: true })
  });
  let d = await s.json();
  const b3 = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  const p3 = await (b3.contexts()[0] || await b3.newContext()).newPage();
  await p3.goto('http://127.0.0.1:8765/');
  const r3 = await testSubsystems(p3);
  await b3.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid: UUID_1 }) });
  console.log(JSON.stringify(r3, null, 2));

  console.log('\n--- 4. Octo Headed ---');
  await new Promise(r => setTimeout(r, 2000));
  s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless: false, debug_port: true })
  });
  d = await s.json();
  const b4 = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  const p4 = await (b4.contexts()[0] || await b4.newContext()).newPage();
  await p4.goto('http://127.0.0.1:8765/');
  const r4 = await testSubsystems(p4);
  await b4.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid: UUID_1 }) });
  console.log(JSON.stringify(r4, null, 2));
}

main().catch(console.error);
