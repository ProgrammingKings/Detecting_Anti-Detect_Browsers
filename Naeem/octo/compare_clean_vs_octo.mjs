import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';

async function scan(page) {
  return await page.evaluate(async () => {
    const o = {};

    // 1. window.chrome
    o.hasChrome = 'chrome' in window;
    o.chromeKeys = window.chrome ? Object.keys(window.chrome) : [];
    if (window.chrome && window.chrome.csi) {
      try {
        const csi = window.chrome.csi();
        o.csi = Object.keys(csi);
      } catch (e) { o.csi = e.message; }
    }
    if (window.chrome && window.chrome.loadTimes) {
      try {
        const lt = window.chrome.loadTimes();
        o.loadTimes = Object.keys(lt);
      } catch (e) { o.loadTimes = e.message; }
    }
    if (window.chrome && window.chrome.app) {
      o.app = Object.keys(window.chrome.app);
      o.appIsInstalled = window.chrome.app.isInstalled;
    }

    // 2. Navigator prototype descriptors
    o.navProtoProps = Object.getOwnPropertyNames(Navigator.prototype);
    o.screenProtoProps = Object.getOwnPropertyNames(Screen.prototype);

    // 3. Fonts
    const el = document.createElement('div');
    el.style.display = 'none';
    document.body.appendChild(el);
    const fonts = ['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar'];
    o.fonts = {};
    for (const f of fonts) {
      el.style.font = f;
      const cs = window.getComputedStyle(el);
      o.fonts[f] = { family: cs.fontFamily, size: cs.fontSize };
    }
    el.remove();

    // 4. Permissions query
    try {
      const q = await navigator.permissions.query({ name: 'notifications' });
      o.notifState = q.state;
    } catch (e) { o.notifState = e.message; }

    // 5. Speech synthesis
    if ('speechSynthesis' in window) {
      o.voices = speechSynthesis.getVoices().length;
    }

    // 6. UserAgentData
    if (navigator.userAgentData) {
      o.uachBrands = navigator.userAgentData.brands;
      o.uachPlatform = navigator.userAgentData.platform;
      try {
        o.highEntropy = await navigator.userAgentData.getHighEntropyValues(['platform', 'platformVersion', 'fullVersionList']);
      } catch (e) { o.highEntropy = e.message; }
    }

    // 7. Error stack
    try { null.f(); } catch (e) { o.stack = e.stack.split('\n')[0]; }

    return o;
  });
}

async function main() {
  console.log('Scanning Clean Chrome on Windows...');
  const bClean = await chromium.launch({ channel: 'chrome', headless: false });
  const pClean = await bClean.newPage();
  await pClean.goto('http://127.0.0.1:8765/');
  const cleanData = await scan(pClean);
  await bClean.close();

  console.log('Scanning Octo Profile on Windows...');
  let s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless: false, debug_port: true })
  });
  let d = await s.json();
  const bOcto = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  const pOcto = await (bOcto.contexts()[0] || await bOcto.newContext()).newPage();
  await pOcto.goto('http://127.0.0.1:8765/');
  const octoData = await scan(pOcto);
  await bOcto.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid: UUID_1 }) });

  console.log('\n================ DIFFERENCES (Clean Chrome vs Octo) ================');
  function diff(a, b, prefix = '') {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
      const p = prefix ? `${prefix}.${k}` : k;
      const v1 = a ? a[k] : undefined;
      const v2 = b ? b[k] : undefined;
      if (typeof v1 === 'object' && v1 !== null && typeof v2 === 'object' && v2 !== null) {
        diff(v1, v2, p);
      } else if (v1 !== v2) {
        console.log(`[DIFF] ${p}:\n  Clean = ${JSON.stringify(v1)}\n  Octo  = ${JSON.stringify(v2)}`);
      }
    }
  }
  diff(cleanData, octoData);
}

main().catch(console.error);
