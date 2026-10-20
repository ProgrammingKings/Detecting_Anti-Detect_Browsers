import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const PROFILE_UUID = '422d1df421d54496ad7fcdf851259899';

async function inspectProfile(headless) {
  const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uuid: PROFILE_UUID,
      headless,
      debug_port: true
    })
  });
  const startData = await startRes.json();
  const endpoint = startData.ws_endpoint || `http://127.0.0.1:${startData.debug_port}`;

  const browser = await chromium.connectOverCDP(endpoint);
  const context = browser.contexts()[0] || await browser.newContext();
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(() => window.__BROWSER_RESEARCH_RESULT__);

  const data = await page.evaluate(async () => {
    const res = {};

    // 1. Focus & Visibility
    res.hasFocus = document.hasFocus();
    res.visibilityState = document.visibilityState;
    res.hidden = document.hidden;

    // 2. Window & Frame geometry
    res.ow = window.outerWidth;
    res.oh = window.outerHeight;
    res.iw = window.innerWidth;
    res.ih = window.innerHeight;
    res.diffW = window.outerWidth - window.innerWidth;
    res.diffH = window.outerHeight - window.innerHeight;
    res.sx = window.screenX;
    res.sy = window.screenY;
    res.sLeft = window.screenLeft;
    res.sTop = window.screenTop;

    // 3. Screen object
    res.screen = {
      availTop: window.screen.availTop,
      availLeft: window.screen.availLeft,
      availWidth: window.screen.availWidth,
      availHeight: window.screen.availHeight,
      width: window.screen.width,
      height: window.screen.height,
      colorDepth: window.screen.colorDepth,
      pixelDepth: window.screen.pixelDepth,
      orientation: window.screen.orientation ? {
        angle: window.screen.orientation.angle,
        type: window.screen.orientation.type
      } : null
    };

    // 4. CSS Media queries
    const queries = [
      '(display-mode: browser)',
      '(display-mode: fullscreen)',
      '(display-mode: minimal-ui)',
      '(display-mode: standalone)',
      '(pointer: none)',
      '(pointer: coarse)',
      '(pointer: fine)',
      '(any-pointer: none)',
      '(any-pointer: coarse)',
      '(any-pointer: fine)',
      '(hover: none)',
      '(hover: hover)',
      '(any-hover: none)',
      '(any-hover: hover)',
      '(update: none)',
      '(update: slow)',
      '(update: fast)',
      '(overflow-block: none)',
      '(overflow-block: scroll)',
      '(overflow-inline: none)',
      '(overflow-inline: scroll)',
      '(color-gamut: srgb)',
      '(color-gamut: p3)',
      '(color-gamut: rec2020)',
      '(inverted-colors: none)',
      '(inverted-colors: inverted)',
      '(prefers-reduced-motion: no-preference)',
      '(prefers-reduced-motion: reduce)'
    ];
    res.media = {};
    for (const q of queries) {
      res.media[q] = window.matchMedia(q).matches;
    }

    // 5. Speech synthesis
    res.speechVoicesCount = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices().length : -1;

    // 6. Permissions
    const permNames = ['notifications', 'geolocation', 'persistent-storage', 'push'];
    res.permissions = {};
    for (const name of permNames) {
      try {
        const q = await navigator.permissions.query({ name });
        res.permissions[name] = q.state;
      } catch (e) {
        res.permissions[name] = e.message;
      }
    }

    // 7. requestAnimationFrame vs setTimeout timing
    res.rafTiming = await new Promise(resolve => {
      let frames = 0;
      const start = performance.now();
      function f() {
        frames++;
        if (frames < 10) requestAnimationFrame(f);
        else resolve({ elapsed: performance.now() - start, avgPerFrame: (performance.now() - start) / 10 });
      }
      requestAnimationFrame(f);
    });

    // 8. VisualViewport
    if (window.visualViewport) {
      res.visualViewport = {
        width: window.visualViewport.width,
        height: window.visualViewport.height,
        offsetLeft: window.visualViewport.offsetLeft,
        offsetTop: window.visualViewport.offsetTop,
        pageLeft: window.visualViewport.pageLeft,
        pageTop: window.visualViewport.pageTop,
        scale: window.visualViewport.scale
      };
    }

    // 9. MatchMedia display-mode and window offset consistency
    res.scrollbarsVisible = (window.innerWidth < document.documentElement.clientWidth);

    return res;
  });

  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: PROFILE_UUID })
  });

  return data;
}

async function run() {
  console.log('Inspecting Octo Headless...');
  const headlessData = await inspectProfile(true);
  await new Promise(r => setTimeout(r, 3000));
  console.log('Inspecting Octo Headed...');
  const headedData = await inspectProfile(false);

  console.log('\n--- DIFF OF PROPERTIES ---');
  function diff(h, hd, prefix = '') {
    for (const key of Object.keys(h)) {
      const p = prefix ? `${prefix}.${key}` : key;
      if (typeof h[key] === 'object' && h[key] !== null && typeof hd[key] === 'object' && hd[key] !== null) {
        diff(h[key], hd[key], p);
      } else if (h[key] !== hd[key]) {
        console.log(`DIFF [${p}]: Headless = ${JSON.stringify(h[key])}  vs  Headed = ${JSON.stringify(hd[key])}`);
      }
    }
  }
  diff(headlessData, headedData);
}

run().catch(console.error);
