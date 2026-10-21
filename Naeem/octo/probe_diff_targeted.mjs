import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function probeComprehensive(page) {
  return await page.evaluate(async () => {
    const res = {};

    // 1. Permissions API across ALL known permission names
    const perms = [
      'geolocation', 'notifications', 'push', 'midi', 'camera', 'microphone',
      'background-fetch', 'background-sync', 'persistent-storage', 'ambient-light-sensor',
      'accelerometer', 'gyroscope', 'magnetometer', 'clipboard-read', 'clipboard-write',
      'display-capture', 'nfc', 'idle-detection', 'periodic-background-sync',
      'system-wake-lock', 'storage-access', 'window-management', 'local-fonts',
      'screen-wake-lock'
    ];
    res.perms = {};
    for (const name of perms) {
      try {
        const q = await navigator.permissions.query({ name });
        res.perms[name] = q.state;
      } catch (e) {
        res.perms[name] = 'error';
      }
    }

    // 2. Notification object
    res.notif = {
      permission: typeof Notification !== 'undefined' ? Notification.permission : 'missing',
      maxActions: typeof Notification !== 'undefined' ? Notification.maxActions : 'missing'
    };

    // 3. Screen & Display metrics
    res.screen = {
      availHeight: screen.availHeight,
      availWidth: screen.availWidth,
      availLeft: screen.availLeft,
      availTop: screen.availTop,
      colorDepth: screen.colorDepth,
      pixelDepth: screen.pixelDepth,
      height: screen.height,
      width: screen.width,
      isExtended: screen.isExtended,
      orientationType: screen.orientation?.type,
      orientationAngle: screen.orientation?.angle
    };

    // 4. Window geometry & devicePixelRatio
    res.geom = {
      ow: window.outerWidth,
      oh: window.outerHeight,
      iw: window.innerWidth,
      ih: window.innerHeight,
      diffW: window.outerWidth - window.innerWidth,
      diffH: window.outerHeight - window.innerHeight,
      sx: window.screenX,
      sy: window.screenY,
      sLeft: window.screenLeft,
      sTop: window.screenTop,
      dpr: window.devicePixelRatio,
      scrollX: window.scrollX,
      scrollY: window.scrollY
    };

    // 5. VisualViewport
    if (window.visualViewport) {
      res.vv = {
        width: visualViewport.width,
        height: visualViewport.height,
        scale: visualViewport.scale,
        offsetLeft: visualViewport.offsetLeft,
        offsetTop: visualViewport.offsetTop,
        pageLeft: visualViewport.pageLeft,
        pageTop: visualViewport.pageTop
      };
    }

    // 6. Media queries (hover, pointer, display-mode, update, etc.)
    const mqs = [
      '(hover: hover)', '(hover: none)',
      '(pointer: fine)', '(pointer: coarse)', '(pointer: none)',
      '(any-hover: hover)', '(any-hover: none)',
      '(any-pointer: fine)', '(any-pointer: coarse)', '(any-pointer: none)',
      '(update: fast)', '(update: slow)', '(update: none)',
      '(display-mode: browser)', '(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)',
      '(color-gamut: srgb)', '(color-gamut: p3)', '(color-gamut: rec2020)',
      '(inverted-colors: none)', '(inverted-colors: inverted)',
      '(forced-colors: none)', '(forced-colors: active)',
      '(dynamic-range: standard)', '(dynamic-range: high)',
      '(monochrome: 0)'
    ];
    res.mq = {};
    for (const q of mqs) {
      res.mq[q] = window.matchMedia(q).matches;
    }

    // 7. Document state
    res.doc = {
      hasFocus: document.hasFocus(),
      hidden: document.hidden,
      visibilityState: document.visibilityState,
      fullscreenEnabled: document.fullscreenEnabled,
      fullscreenElement: Boolean(document.fullscreenElement),
      designMode: document.designMode,
      compatMode: document.compatMode
    };

    // 8. Timers / requestAnimationFrame / requestIdleCallback
    const t0 = performance.now();
    await new Promise(r => requestAnimationFrame(r));
    res.rafDelta = performance.now() - t0;

    if (typeof requestIdleCallback !== 'undefined') {
      res.idle = await new Promise(resolve => {
        requestIdleCallback(deadline => {
          resolve({ didTimeout: deadline.didTimeout, timeRemaining: Math.round(deadline.timeRemaining()) });
        }, { timeout: 300 });
      });
    }

    // 9. Canvas 2D Text Metrics (Standard 2D Canvas text metrics across various font sizes and families)
    const cvs = document.createElement('canvas');
    const ctx = cvs.getContext('2d');
    if (ctx) {
      ctx.font = '16px sans-serif';
      const m1 = ctx.measureText('test text 123');
      ctx.font = '24px serif';
      const m2 = ctx.measureText('test text 123');
      res.canvas2d = {
        m1Width: m1.width,
        m1Ascent: m1.actualBoundingBoxAscent,
        m1Descent: m1.actualBoundingBoxDescent,
        m2Width: m2.width,
        m2Ascent: m2.actualBoundingBoxAscent,
        m2Descent: m2.actualBoundingBoxDescent
      };
    }

    // 10. Web Workers execution
    try {
      const code = `
        self.onmessage = () => {
          self.postMessage({
            screen: typeof screen,
            window: typeof window,
            document: typeof document,
            dpr: self.devicePixelRatio
          });
        };
      `;
      const blob = new Blob([code], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const w = new Worker(url);
      res.worker = await new Promise(resolve => {
        w.onmessage = e => {
          w.terminate();
          URL.revokeObjectURL(url);
          resolve(e.data);
        };
        w.postMessage(1);
        setTimeout(() => resolve('timeout'), 500);
      });
    } catch (e) {
      res.worker = 'err:' + e.message;
    }

    // 11. CSS System Fonts computed metrics
    const fonts = ['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar'];
    res.systemFonts = {};
    const div = document.createElement('div');
    document.body.appendChild(div);
    for (const f of fonts) {
      div.style.font = f;
      const s = window.getComputedStyle(div);
      res.systemFonts[f] = { family: s.fontFamily, size: s.fontSize, lineHeight: s.lineHeight };
    }
    div.remove();

    // 12. Audio latency
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const a = new AC();
        res.audio = {
          state: a.state,
          sampleRate: a.sampleRate,
          baseLatency: a.baseLatency,
          outputLatency: a.outputLatency
        };
        await a.close();
      }
    } catch (e) {
      res.audio = 'err:' + e.message;
    }

    // 13. Popups (window.open about:blank)
    try {
      const pop = window.open('about:blank', '_blank', 'width=300,height=200');
      if (pop) {
        res.popup = {
          ow: pop.outerWidth,
          oh: pop.outerHeight,
          iw: pop.innerWidth,
          ih: pop.innerHeight,
          diffW: pop.outerWidth - pop.innerWidth,
          diffH: pop.outerHeight - pop.innerHeight,
          dpr: pop.devicePixelRatio
        };
        pop.close();
      } else {
        res.popup = 'blocked';
      }
    } catch (e) {
      res.popup = 'err:' + e.message;
    }

    // 14. Performance memory (Chromium specific)
    if (performance.memory) {
      res.perfMemory = {
        jsHeapSizeLimit: performance.memory.jsHeapSizeLimit > 0
      };
    }

    return res;
  });
}

async function runSession(uuid, headless) {
  let s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid, headless, debug_port: true })
  });
  let d = await s.json();
  if (d?.code === 'profiles.already_started' || d?.code === 'profile.sync_failed') {
    await fetch(`${OCTO_API}/api/profiles/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, force: true })
    });
    await new Promise(r => setTimeout(r, 2000));
    s = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, headless, debug_port: true })
    });
    d = await s.json();
  }
  const ep = d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`;
  const browser = await chromium.connectOverCDP(ep);
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const probe = await probeComprehensive(page);
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid })
  });
  return probe;
}

async function main() {
  console.log('Probing Profile 1 Headless...');
  const hl = await runSession(UUID, true);
  await new Promise(r => setTimeout(r, 3000));
  console.log('Probing Profile 1 Headed...');
  const hd = await runSession(UUID, false);

  console.log('\n================ EXACT DIFF HEADLESS vs HEADED ================');
  function diff(a, b, prefix = '') {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
      const p = prefix ? `${prefix}.${k}` : k;
      const v1 = a ? a[k] : undefined;
      const v2 = b ? b[k] : undefined;
      if (typeof v1 === 'object' && v1 !== null && typeof v2 === 'object' && v2 !== null) {
        diff(v1, v2, p);
      } else if (v1 !== v2) {
        console.log(`[DIFF] ${p}: Headless=${JSON.stringify(v1)}  |  Headed=${JSON.stringify(v2)}`);
      }
    }
  }
  diff(hl, hd);
}

main().catch(console.error);
