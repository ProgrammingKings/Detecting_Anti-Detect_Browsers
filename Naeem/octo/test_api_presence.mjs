import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function probeApis(page) {
  return await page.evaluate(() => {
    const apis = [
      'showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker',
      'EyeDropper', 'BarcodeDetector', 'documentPictureInPicture',
      'queryLocalFonts', 'getScreenDetails'
    ];
    const navApis = [
      'share', 'canShare', 'contacts', 'keyboard', 'virtualKeyboard',
      'windowControlsOverlay', 'wakeLock', 'bluetooth', 'usb', 'hid',
      'serial', 'presentation', 'xr', 'devicePosture', 'getInstalledRelatedApps'
    ];
    const res = {};
    for (const a of apis) res[a] = typeof window[a];
    for (const na of navApis) res['navigator.' + na] = typeof navigator[na];
    return res;
  });
}

async function run() {
  // Stock Headless
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  await p1.goto('http://127.0.0.1:8765/');
  const stockHl = await probeApis(p1);
  await b1.close();

  // Stock Headed
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  await p2.goto('http://127.0.0.1:8765/');
  const stockHd = await probeApis(p2);
  await b2.close();

  // Octo Headless
  const s3 = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: true, debug_port: true })
  });
  const d3 = await s3.json();
  const b3 = await chromium.connectOverCDP(d3.ws_endpoint || `http://127.0.0.1:${d3.debug_port}`);
  const p3 = await (b3.contexts()[0] || await b3.newContext()).newPage();
  await p3.goto('http://127.0.0.1:8765/');
  const octoHl = await probeApis(p3);
  await b3.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  await new Promise(r => setTimeout(r, 2000));

  // Octo Headed
  const s4 = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: false, debug_port: true })
  });
  const d4 = await s4.json();
  const b4 = await chromium.connectOverCDP(d4.ws_endpoint || `http://127.0.0.1:${d4.debug_port}`);
  const p4 = await (b4.contexts()[0] || await b4.newContext()).newPage();
  await p4.goto('http://127.0.0.1:8765/');
  const octoHd = await probeApis(p4);
  await b4.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  console.log('Stock Headless:', stockHl);
  console.log('Stock Headed:', stockHd);
  console.log('Octo Headless:', octoHl);
  console.log('Octo Headed:', octoHd);
}

run().catch(console.error);
