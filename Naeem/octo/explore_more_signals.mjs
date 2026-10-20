import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function probe(page) {
  return await page.evaluate(async () => {
    const res = {};

    // 1. System CSS colors (no canvas, just computedStyle on system color keywords)
    const el = document.createElement('div');
    el.style.color = 'ActiveText';
    el.style.backgroundColor = 'ButtonFace';
    document.body.appendChild(el);
    const style = window.getComputedStyle(el);
    res.systemColorActiveText = style.color;
    res.systemColorButtonFace = style.backgroundColor;
    el.remove();

    // 2. Element from point (0, 0)
    const elemAt0 = document.elementFromPoint(0, 0);
    res.elemAt0 = elemAt0 ? elemAt0.tagName : 'none';

    // 3. Selection
    res.hasSelection = Boolean(window.getSelection);

    // 4. Caret position / point
    res.hasCaretPosition = Boolean(document.caretPositionFromPoint || document.caretRangeFromPoint);

    // 5. Speech voices async loading
    if (typeof speechSynthesis !== 'undefined') {
      res.speechVoicesImmediate = speechSynthesis.getVoices().length;
      res.speechVoicesAsync = await new Promise(resolve => {
        if (speechSynthesis.getVoices().length > 0) return resolve(speechSynthesis.getVoices().length);
        const timeout = setTimeout(() => resolve(speechSynthesis.getVoices().length), 500);
        speechSynthesis.onvoiceschanged = () => {
          clearTimeout(timeout);
          resolve(speechSynthesis.getVoices().length);
        };
      });
    }

    // 6. Idle callback
    if (typeof requestIdleCallback !== 'undefined') {
      res.idleCallback = await new Promise(resolve => {
        requestIdleCallback(deadline => {
          resolve({ didTimeout: deadline.didTimeout, timeRemaining: Math.round(deadline.timeRemaining()) });
        }, { timeout: 500 });
      });
    }

    // 7. Navigation timing load events
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav) {
      res.navType = nav.type;
      res.navDomComplete = nav.domComplete;
    }

    // 8. Geometry physics
    res.diffW = window.outerWidth - window.innerWidth;
    res.diffH = window.outerHeight - window.innerHeight;
    res.ow = window.outerWidth;
    res.oh = window.outerHeight;
    res.iw = window.innerWidth;
    res.ih = window.innerHeight;
    res.sx = window.screenX;
    res.sy = window.screenY;

    // 9. MatchMedia display-mode
    res.displayMode = {
      browser: window.matchMedia('(display-mode: browser)').matches,
      fullscreen: window.matchMedia('(display-mode: fullscreen)').matches,
      minimalUi: window.matchMedia('(display-mode: minimal-ui)').matches,
      standalone: window.matchMedia('(display-mode: standalone)').matches
    };

    // 10. Pointer & Hover capabilities
    res.interaction = {
      pointerFine: window.matchMedia('(pointer: fine)').matches,
      pointerCoarse: window.matchMedia('(pointer: coarse)').matches,
      pointerNone: window.matchMedia('(pointer: none)').matches,
      hoverHover: window.matchMedia('(hover: hover)').matches,
      hoverNone: window.matchMedia('(hover: none)').matches,
      anyPointerFine: window.matchMedia('(any-pointer: fine)').matches,
      anyHoverHover: window.matchMedia('(any-hover: hover)').matches
    };

    // 11. Plugins / MimeTypes
    res.pluginsLength = navigator.plugins ? navigator.plugins.length : -1;
    res.pdfViewer = navigator.pdfViewerEnabled;

    return res;
  });
}

async function run() {
  const envs = {};

  // Stock Headless
  const bHl = await chromium.launch({ headless: true });
  const pHl = await bHl.newPage();
  await pHl.goto('http://127.0.0.1:8765/');
  envs.stockHeadless = await probe(pHl);
  await bHl.close();

  // Stock Headed
  const bHd = await chromium.launch({ headless: false });
  const pHd = await bHd.newPage();
  await pHd.goto('http://127.0.0.1:8765/');
  envs.stockHeaded = await probe(pHd);
  await bHd.close();

  // Octo Headless
  const sHl = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: true, debug_port: true })
  });
  const dHl = await sHl.json();
  const bOctoHl = await chromium.connectOverCDP(dHl.ws_endpoint || `http://127.0.0.1:${dHl.debug_port}`);
  const pOctoHl = await (bOctoHl.contexts()[0] || await bOctoHl.newContext()).newPage();
  await pOctoHl.goto('http://127.0.0.1:8765/');
  envs.octoHeadless = await probe(pOctoHl);
  await bOctoHl.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  await new Promise(r => setTimeout(r, 3000));

  // Octo Headed
  const sHd = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: false, debug_port: true })
  });
  const dHd = await sHd.json();
  const bOctoHd = await chromium.connectOverCDP(dHd.ws_endpoint || `http://127.0.0.1:${dHd.debug_port}`);
  const pOctoHd = await (bOctoHd.contexts()[0] || await bOctoHd.newContext()).newPage();
  await pOctoHd.goto('http://127.0.0.1:8765/');
  envs.octoHeaded = await probe(pOctoHd);
  await bOctoHd.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  console.log('\n================ EXPLORATION RESULTS ================');
  console.log(JSON.stringify(envs, null, 2));
}

run().catch(console.error);
