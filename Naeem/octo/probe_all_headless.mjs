import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const PROFILES = [
  '422d1df421d54496ad7fcdf851259899',
  'b4efb52df23644bb8ae7a1b70fc658b5',
  '6de71ab6f21e407c83f1395466fef1d6'
];

async function collectSignals(page) {
  return await page.evaluate(async () => {
    const s = {};

    // 1. Basic window / screen geometry
    s.ow = window.outerWidth;
    s.oh = window.outerHeight;
    s.iw = window.innerWidth;
    s.ih = window.innerHeight;
    s.diffW = window.outerWidth - window.innerWidth;
    s.diffH = window.outerHeight - window.innerHeight;
    s.sx = window.screenX;
    s.sy = window.screenY;
    s.sLeft = window.screenLeft;
    s.sTop = window.screenTop;

    s.sw = window.screen.width;
    s.sh = window.screen.height;
    s.saw = window.screen.availWidth;
    s.sah = window.screen.availHeight;
    s.sal = window.screen.availLeft;
    s.sat = window.screen.availTop;

    // 2. Document state
    s.hasFocus = document.hasFocus();
    s.hidden = document.hidden;
    s.visibilityState = document.visibilityState;
    s.fullscreenElement = Boolean(document.fullscreenElement);

    // 3. Media queries
    const mqs = [
      '(hover: hover)', '(hover: none)',
      '(pointer: fine)', '(pointer: coarse)', '(pointer: none)',
      '(any-hover: hover)', '(any-hover: none)',
      '(any-pointer: fine)', '(any-pointer: coarse)', '(any-pointer: none)',
      '(update: fast)', '(update: slow)', '(update: none)',
      '(display-mode: browser)', '(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)',
      '(color-gamut: srgb)', '(color-gamut: p3)', '(color-gamut: rec2020)',
      '(prefers-reduced-motion: no-preference)', '(prefers-reduced-motion: reduce)'
    ];
    s.mq = {};
    for (const q of mqs) {
      s.mq[q] = window.matchMedia(q).matches;
    }

    // 4. Notifications & permissions
    s.notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'undefined';
    try {
      const q = await navigator.permissions?.query?.({ name: 'notifications' });
      s.notifQuery = q ? q.state : 'null';
    } catch (e) {
      s.notifQuery = 'err:' + e.message;
    }

    // 5. Speech synthesis
    if ('speechSynthesis' in window) {
      s.speechVoices = speechSynthesis.getVoices().length;
      s.speechPaused = speechSynthesis.paused;
      s.speechPending = speechSynthesis.pending;
      s.speechSpeaking = speechSynthesis.speaking;
    } else {
      s.speech = 'missing';
    }

    // 6. Visual Viewport
    if (window.visualViewport) {
      s.vvWidth = window.visualViewport.width;
      s.vvHeight = window.visualViewport.height;
      s.vvScale = window.visualViewport.scale;
      s.vvOffsetLeft = window.visualViewport.offsetLeft;
      s.vvOffsetTop = window.visualViewport.offsetTop;
      s.vvPageLeft = window.visualViewport.pageLeft;
      s.vvPageTop = window.visualViewport.pageTop;
    }

    // 7. Navigator properties
    s.webdriver = navigator.webdriver;
    s.pdfViewerEnabled = navigator.pdfViewerEnabled;
    s.pluginsLen = navigator.plugins?.length;
    s.mimeTypesLen = navigator.mimeTypes?.length;
    s.maxTouchPoints = navigator.maxTouchPoints;

    // 8. Timers / rAF drift
    const t0 = performance.now();
    await new Promise(r => requestAnimationFrame(r));
    s.rafTime = performance.now() - t0;

    // 9. Screen orientation
    if (window.screen.orientation) {
      s.screenOrientationType = window.screen.orientation.type;
      s.screenOrientationAngle = window.screen.orientation.angle;
    }

    // 10. Check results from current detectors
    s.currentOctoResult = typeof window.detect_octo === 'function' ? await window.detect_octo() : null;
    s.currentHeadlessResult = typeof window.detect_headless === 'function' ? await window.detect_headless() : null;

    return s;
  });
}

async function startOcto(uuid, headless) {
  let startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid, headless, debug_port: true })
  });
  let data = await startRes.json();
  if (data?.code === 'profiles.already_started' || data?.code === 'profile.sync_failed') {
    await fetch(`${OCTO_API}/api/profiles/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, force: true })
    });
    await new Promise(r => setTimeout(r, 2000));
    startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid, headless, debug_port: true })
    });
    data = await startRes.json();
  }
  if (!startRes.ok || !data.debug_port) {
    throw new Error(`Start failed: ${JSON.stringify(data)}`);
  }
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  return { browser, uuid };
}

async function stopOcto(uuid) {
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid })
  }).catch(() => {});
}

async function main() {
  const summary = {};

  console.log('1. Stock Headless');
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  await p1.goto('http://127.0.0.1:8765/');
  summary.stockHeadless = await collectSignals(p1);
  await b1.close();

  console.log('2. Stock Headed');
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  await p2.goto('http://127.0.0.1:8765/');
  summary.stockHeaded = await collectSignals(p2);
  await b2.close();

  for (let i = 0; i < PROFILES.length; i++) {
    const uuid = PROFILES[i];
    const name = `Profile_${i+1}_${uuid.slice(0,6)}`;

    console.log(`3.${i+1} ${name} Headless`);
    try {
      const { browser } = await startOcto(uuid, true);
      const ctx = browser.contexts()[0] || await browser.newContext();
      const page = await ctx.newPage();
      await page.goto('http://127.0.0.1:8765/');
      summary[`${name}_Headless`] = await collectSignals(page);
      await browser.close();
      await stopOcto(uuid);
    } catch (e) {
      summary[`${name}_Headless`] = { error: e.message };
      await stopOcto(uuid);
    }

    await new Promise(r => setTimeout(r, 2000));

    console.log(`4.${i+1} ${name} Headed`);
    try {
      const { browser } = await startOcto(uuid, false);
      const ctx = browser.contexts()[0] || await browser.newContext();
      const page = await ctx.newPage();
      await page.goto('http://127.0.0.1:8765/');
      summary[`${name}_Headed`] = await collectSignals(page);
      await browser.close();
      await stopOcto(uuid);
    } catch (e) {
      summary[`${name}_Headed`] = { error: e.message };
      await stopOcto(uuid);
    }

    await new Promise(r => setTimeout(r, 2000));
  }

  console.log('\n================ COMPLETE SUMMARY ================');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch(console.error);
