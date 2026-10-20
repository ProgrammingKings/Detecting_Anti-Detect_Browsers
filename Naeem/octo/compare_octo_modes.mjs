import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const PROFILE_UUID = '422d1df421d54496ad7fcdf851259899';

async function probeMode(headlessMode) {
  console.log(`\n========================================`);
  console.log(`Starting Octo with headless: ${headlessMode}...`);
  console.log(`========================================`);

  const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uuid: PROFILE_UUID,
      headless: headlessMode,
      debug_port: true
    })
  });
  const startData = await startRes.json();
  if (!startRes.ok) throw new Error(`Octo start failed: ${JSON.stringify(startData)}`);

  const endpoint = startData.ws_endpoint || `http://127.0.0.1:${startData.debug_port}`;
  console.log(`Connected over CDP: ${endpoint}`);

  const browser = await chromium.connectOverCDP(endpoint);
  const context = browser.contexts()[0] || await browser.newContext();
  const page = await context.newPage();

  await page.goto('http://127.0.0.1:8765/');
  await page.waitForFunction(() => window.__BROWSER_RESEARCH_RESULT__);
  const researchResult = await page.evaluate(() => window.__BROWSER_RESEARCH_RESULT__);

  const detailedProbe = await page.evaluate(async () => {
    // Collect animation frame intervals
    const rafIntervals = await new Promise(resolve => {
      const times = [];
      function step(t) {
        times.push(t);
        if (times.length < 5) requestAnimationFrame(step);
        else resolve(times.slice(1).map((t2, i) => Math.round(t2 - times[i])));
      }
      requestAnimationFrame(step);
    });

    let notifPerm = 'undefined';
    let notifQuery = 'undefined';
    try { notifPerm = Notification.permission; } catch(e) { notifPerm = e.message; }
    try {
      const q = await navigator.permissions?.query?.({ name: 'notifications' });
      notifQuery = q?.state;
    } catch(e) { notifQuery = e.message; }

    return {
      windowDims: {
        ow: window.outerWidth,
        oh: window.outerHeight,
        iw: window.innerWidth,
        ih: window.innerHeight,
        diffW: window.outerWidth - window.innerWidth,
        diffH: window.outerHeight - window.innerHeight
      },
      screenCoords: {
        screenX: window.screenX,
        screenY: window.screenY,
        screenLeft: window.screenLeft,
        screenTop: window.screenTop,
        availLeft: window.screen?.availLeft,
        availTop: window.screen?.availTop,
        availWidth: window.screen?.availWidth,
        availHeight: window.screen?.availHeight,
        width: window.screen?.width,
        height: window.screen?.height
      },
      mediaQueries: {
        pointerFine: window.matchMedia?.('(pointer: fine)')?.matches,
        pointerCoarse: window.matchMedia?.('(pointer: coarse)')?.matches,
        pointerNone: window.matchMedia?.('(pointer: none)')?.matches,
        hoverHover: window.matchMedia?.('(hover: hover)')?.matches,
        hoverNone: window.matchMedia?.('(hover: none)')?.matches,
        fullscreenMedia: window.matchMedia?.('(display-mode: fullscreen)')?.matches
      },
      visibility: {
        visibilityState: document.visibilityState,
        hidden: document.hidden
      },
      notifications: {
        notifPerm,
        notifQuery
      },
      raf: {
        intervals: rafIntervals
      },
      dpr: window.devicePixelRatio,
      pluginsLength: navigator.plugins?.length
    };
  });

  await browser.close();

  console.log(`Stopping profile...`);
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: PROFILE_UUID })
  });
  console.log(`Profile stopped.`);

  return {
    headlessMode,
    researchResult: {
      octo: researchResult.results.octo,
      headless: researchResult.results.headless
    },
    detailedProbe
  };
}

async function main() {
  const headlessResult = await probeMode(true);
  // Wait a few seconds between stop and start
  await new Promise(r => setTimeout(r, 4000));
  const headedResult = await probeMode(false);

  console.log('\n========================================');
  console.log('COMPARISON: OCTO HEADLESS vs OCTO HEADED');
  console.log('========================================');
  console.log(JSON.stringify({ headlessResult, headedResult }, null, 2));
}

main().catch(console.error);
