import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function probeEnvironment(page) {
  return await page.evaluate(async () => {
    const data = {};

    // 1. Geometry & Window
    data.ow = window.outerWidth;
    data.oh = window.outerHeight;
    data.iw = window.innerWidth;
    data.ih = window.innerHeight;
    data.diffW = window.outerWidth - window.innerWidth;
    data.diffH = window.outerHeight - window.innerHeight;
    data.sx = window.screenX;
    data.sy = window.screenY;
    data.sLeft = window.screenLeft;
    data.sTop = window.screenTop;

    // 2. Screen & Display
    data.screen = {
      w: window.screen.width,
      h: window.screen.height,
      availW: window.screen.availWidth,
      availH: window.screen.availHeight,
      availLeft: window.screen.availLeft,
      availTop: window.screen.availTop,
      colorDepth: window.screen.colorDepth,
      pixelDepth: window.screen.pixelDepth,
      isExtended: window.screen.isExtended,
      orientationType: window.screen.orientation?.type,
      orientationAngle: window.screen.orientation?.angle
    };

    // 3. Document & Viewport
    data.hasFocus = document.hasFocus();
    data.hidden = document.hidden;
    data.visibilityState = document.visibilityState;
    if (window.visualViewport) {
      data.vv = {
        w: window.visualViewport.width,
        h: window.visualViewport.height,
        scale: window.visualViewport.scale,
        pageLeft: window.visualViewport.pageLeft,
        pageTop: window.visualViewport.pageTop
      };
    }

    // 4. CSS Media Queries
    const queries = [
      '(pointer: fine)', '(pointer: coarse)', '(pointer: none)',
      '(hover: hover)', '(hover: none)',
      '(any-pointer: fine)', '(any-pointer: coarse)', '(any-pointer: none)',
      '(any-hover: hover)', '(any-hover: none)',
      '(display-mode: browser)', '(display-mode: fullscreen)',
      '(display-mode: minimal-ui)', '(display-mode: standalone)',
      '(update: fast)', '(update: slow)', '(update: none)',
      '(overflow-block: scroll)', '(overflow-block: paged)', '(overflow-block: none)',
      '(overflow-inline: scroll)', '(overflow-inline: none)',
      '(color-gamut: srgb)', '(color-gamut: p3)', '(color-gamut: rec2020)',
      '(dynamic-range: standard)', '(dynamic-range: high)',
      '(inverted-colors: none)', '(inverted-colors: inverted)',
      '(prefers-reduced-motion: no-preference)', '(prefers-reduced-motion: reduce)',
      '(prefers-contrast: no-preference)', '(prefers-contrast: more)',
      '(forced-colors: none)', '(forced-colors: active)',
      '(monochrome: 0)'
    ];
    data.media = {};
    for (const q of queries) {
      data.media[q] = window.matchMedia(q).matches;
    }

    // 5. System UI Fonts
    const fontNames = ['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar'];
    data.fonts = {};
    const div = document.createElement('div');
    document.body.appendChild(div);
    for (const f of fontNames) {
      div.style.font = f;
      const cs = window.getComputedStyle(div);
      data.fonts[f] = { family: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight };
    }
    div.remove();

    // 6. Permissions
    const permNames = ['notifications', 'geolocation', 'camera', 'microphone', 'clipboard-read'];
    data.permissions = {};
    for (const p of permNames) {
      try {
        const q = await navigator.permissions.query({ name: p });
        data.permissions[p] = q.state;
      } catch (e) {
        data.permissions[p] = e.message;
      }
    }
    data.notifPermission = typeof Notification !== 'undefined' ? Notification.permission : 'undefined';

    // 7. Navigator & Chrome
    data.pluginsLen = navigator.plugins ? navigator.plugins.length : -1;
    data.mimeTypesLen = navigator.mimeTypes ? navigator.mimeTypes.length : -1;
    data.pdfViewer = navigator.pdfViewerEnabled;
    data.webdriver = navigator.webdriver;
    data.cookieEnabled = navigator.cookieEnabled;
    data.onLine = navigator.onLine;

    // 8. Speech
    data.speechVoices = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices().length : -1;

    // 9. Window Methods Behavior
    // Test window.resizeTo behavior
    const origOw = window.outerWidth;
    try {
      window.resizeTo(1000, 800);
      data.resizeToChanged = (window.outerWidth !== origOw);
      window.resizeTo(origOw, window.outerHeight);
    } catch (e) {
      data.resizeToError = e.message;
    }

    // 10. Worker thread
    try {
      const workerCode = `
        self.onmessage = async () => {
          let notif = 'none';
          try { notif = typeof Notification !== 'undefined' ? Notification.permission : 'undefined'; } catch(e){ notif = e.message; }
          let q = 'none';
          try { const r = await navigator.permissions.query({ name: 'notifications' }); q = r.state; } catch(e){ q = e.message; }
          self.postMessage({
            notif,
            q,
            webdriver: navigator.webdriver,
            languages: navigator.languages,
            plugins: typeof navigator.plugins !== 'undefined' ? navigator.plugins.length : 'undefined'
          });
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const w = new Worker(url);
      data.worker = await new Promise(res => {
        w.onmessage = e => {
          w.terminate();
          URL.revokeObjectURL(url);
          res(e.data);
        };
        w.postMessage(1);
        setTimeout(() => res('timeout'), 1000);
      });
    } catch (e) {
      data.workerError = e.message;
    }

    return data;
  });
}

async function runFor(headless) {
  let startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless, debug_port: true })
  });
  let data = await startRes.json();
  if (data?.code === 'profiles.already_started' || data?.code === 'profile.sync_failed') {
    await fetch(`${OCTO_API}/api/profiles/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: UUID, force: true })
    });
    await new Promise(r => setTimeout(r, 2000));
    startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: UUID, headless, debug_port: true })
    });
    data = await startRes.json();
  }
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const context = browser.contexts()[0] || await browser.newContext();
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const res = await probeEnvironment(page);
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });
  return res;
}

async function main() {
  console.log('--- Probing Octo Headless ---');
  const hl = await runFor(true);
  await new Promise(r => setTimeout(r, 3000));
  console.log('--- Probing Octo Headed ---');
  const hd = await runFor(false);

  console.log('\n================ DIFF (HEADLESS vs HEADED) ================');
  function compare(a, b, prefix = '') {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
      const path = prefix ? `${prefix}.${k}` : k;
      const v1 = a ? a[k] : undefined;
      const v2 = b ? b[k] : undefined;
      if (typeof v1 === 'object' && v1 !== null && typeof v2 === 'object' && v2 !== null) {
        compare(v1, v2, path);
      } else if (v1 !== v2) {
        console.log(`[DIFF] ${path}: Headless = ${JSON.stringify(v1)}  |  Headed = ${JSON.stringify(v2)}`);
      }
    }
  }
  compare(hl, hd);
}

main().catch(console.error);
