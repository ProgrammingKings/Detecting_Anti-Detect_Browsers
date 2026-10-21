import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';
const UUID_2 = 'b4efb52df23644bb8ae7a1b70fc658b5';

async function probeDeep(page) {
  return await page.evaluate(async () => {
    const res = {};

    // 1. AudioContext
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        res.audio = {
          state: ctx.state,
          sampleRate: ctx.sampleRate,
          baseLatency: ctx.baseLatency,
          outputLatency: ctx.outputLatency,
          maxChannelCount: ctx.destination.maxChannelCount,
          channelCount: ctx.destination.channelCount
        };
        await ctx.close();
      }
    } catch (e) {
      res.audioError = e.message;
    }

    // 2. Performance & Timing
    res.perf = {
      timeOrigin: performance.timeOrigin,
      navigationTiming: performance.getEntriesByType('navigation')[0]?.toJSON?.()
    };

    // 3. Document / UI state
    res.doc = {
      hasFocus: document.hasFocus(),
      hidden: document.hidden,
      visibilityState: document.visibilityState,
      compatMode: document.compatMode,
      designMode: document.designMode,
      fullscreenEnabled: document.fullscreenEnabled,
      pictureInPictureEnabled: document.pictureInPictureEnabled
    };

    // 4. Media & Codecs
    const v = document.createElement('video');
    res.codecs = {
      mp4: v.canPlayType('video/mp4; codecs="avc1.42E01E"'),
      webm: v.canPlayType('video/webm; codecs="vp8, vorbis"'),
      ogg: v.canPlayType('video/ogg; codecs="theora"'),
      h265: v.canPlayType('video/mp4; codecs="hevc"'),
      aac: v.canPlayType('audio/aac'),
      mp3: v.canPlayType('audio/mpeg')
    };

    // 5. Canvas 2D Text Metrics (Not WebGL/GPU!)
    const canvas = document.createElement('canvas');
    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      ctx2d.font = '16px Arial';
      const m1 = ctx2d.measureText('M');
      ctx2d.font = '16px "Times New Roman"';
      const m2 = ctx2d.measureText('M');
      ctx2d.font = '16px monospace';
      const m3 = ctx2d.measureText('M');
      res.canvasText = {
        m1: { w: m1.width, fa: m1.fontBoundingBoxAscent, fd: m1.fontBoundingBoxDescent, aa: m1.actualBoundingBoxAscent, ad: m1.actualBoundingBoxDescent },
        m2: { w: m2.width, fa: m2.fontBoundingBoxAscent, fd: m2.fontBoundingBoxDescent, aa: m2.actualBoundingBoxAscent, ad: m2.actualBoundingBoxDescent },
        m3: { w: m3.width, fa: m3.fontBoundingBoxAscent, fd: m3.fontBoundingBoxDescent, aa: m3.actualBoundingBoxAscent, ad: m3.actualBoundingBoxDescent }
      };
    }

    // 6. SpeechSynthesis
    if ('speechSynthesis' in window) {
      res.speech = {
        pending: speechSynthesis.pending,
        speaking: speechSynthesis.speaking,
        paused: speechSynthesis.paused,
        voicesLen: speechSynthesis.getVoices().length
      };
    }

    // 7. Navigator connection
    if (navigator.connection) {
      res.connection = {
        effectiveType: navigator.connection.effectiveType,
        rtt: navigator.connection.rtt,
        downlink: navigator.connection.downlink,
        saveData: navigator.connection.saveData
      };
    }

    // 8. Error stack formatting
    try {
      throw new Error('test');
    } catch (e) {
      res.errorStack = e.stack.split('\n')[0];
    }

    // 9. Frame request callback & timer drift
    res.rafTiming = await new Promise(resolve => {
      const start = performance.now();
      requestAnimationFrame(t1 => {
        requestAnimationFrame(t2 => {
          resolve({ dt: t2 - t1, total: performance.now() - start });
        });
      });
    });

    // 10. CSS computed cursor
    const el = document.createElement('div');
    el.style.cursor = 'pointer';
    document.body.appendChild(el);
    res.computedCursor = window.getComputedStyle(el).cursor;
    el.remove();

    return res;
  });
}

async function runProfile(uuid, headless) {
  let startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid, headless, debug_port: true })
  });
  let data = await startRes.json();
  if (data?.code === 'profiles.already_started') {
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
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const res = await probeDeep(page);
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid })
  });
  return res;
}

async function main() {
  console.log('Testing Profile 1 Headless...');
  const p1Hl = await runProfile(UUID_1, true);
  await new Promise(r => setTimeout(r, 2000));
  console.log('Testing Profile 1 Headed...');
  const p1Hd = await runProfile(UUID_1, false);

  console.log('\n--- DIFF PROFILE 1 (Headless vs Headed) ---');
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
  compare(p1Hl, p1Hd);
}

main().catch(console.error);
