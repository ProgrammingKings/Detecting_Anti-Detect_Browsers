import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

async function test(opts) {
  const b = await chromium.launch(opts);
  const p = await b.newPage();
  await p.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  const res = await p.evaluate(() => {
    const csi = window.chrome?.csi ? window.chrome.csi() : null;
    const loadTimes = window.chrome?.loadTimes ? window.chrome.loadTimes() : null;
    const app = window.chrome?.app ? Object.keys(window.chrome.app) : null;
    const perf = {
      navKeys: Object.keys(Object.getPrototypeOf(performance)),
      memory: performance.memory ? {
        jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
        totalJSHeapSize: performance.memory.totalJSHeapSize
      } : null
    };
    return { csi, loadTimes, app, perf };
  });
  await b.close();
  return res;
}

const mimic = await test({ executablePath: mimicPath, headless: false, args: ['--no-first-run'] });
const stock = await test({ channel: 'chrome', headless: false });

console.log('Mimic Chrome Internals:', JSON.stringify(mimic, null, 2));
console.log('Stock Chrome Internals:', JSON.stringify(stock, null, 2));
