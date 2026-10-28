import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

const mimicArgs = [
  '--no-first-run',
  '--platform=Win32',
  '--platform_version=19.0.0',
  '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.8059.13 Safari/537.36',
  '--ozone-override-screen-size=1280,720',
  '--add-google-voices',
  '--ch-add-brand-google-chrome',
  '--disable-quic',
  '--disable-features=ExtensionsToolbarMenu,ReadLater,TriggerNetworkDataMigration,ViewportHeightClientHintHeader,LensOverlay,PrintCompositorLPAC,ChromeWhatsNewUI'
];

async function inspect(browser) {
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  return await page.evaluate(async () => {
    // 1. Voices
    let v = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    if (!v.length && window.speechSynthesis) {
      await new Promise(r => {
        window.speechSynthesis.onvoiceschanged = r;
        setTimeout(r, 500);
      });
      v = window.speechSynthesis.getVoices();
    }
    const voiceNames = v.map(x => x.name);

    // 2. Client hints
    let hints = null;
    if (navigator.userAgentData?.getHighEntropyValues) {
      hints = await navigator.userAgentData.getHighEntropyValues([
        'architecture', 'bitness', 'model', 'platform', 'platformVersion',
        'uaFullVersion', 'fullVersionList', 'wow64'
      ]);
    }

    // 3. Screen and Window metrics
    const metrics = {
      dpr: window.devicePixelRatio,
      sw: screen.width,
      sh: screen.height,
      saw: screen.availWidth,
      sah: screen.availHeight,
      ow: window.outerWidth,
      oh: window.outerHeight,
      iw: window.innerWidth,
      ih: window.innerHeight
    };

    // 4. Chrome object
    const chrome = {
      keys: Object.keys(window.chrome || {}),
      appKeys: window.chrome?.app ? Object.keys(window.chrome.app) : null
    };

    // 5. Plugins
    const plugins = Array.from(navigator.plugins || []).map(p => p.name);

    // 6. WebGL
    const cvs = document.createElement('canvas');
    const gl = cvs.getContext('webgl');
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    const webgl = {
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null
    };

    return { voiceNames, hints, metrics, chrome, plugins, webgl };
  });
}

const bMimic = await chromium.launch({ executablePath: mimicPath, headless: false, args: mimicArgs });
const mimicData = await inspect(bMimic);
await bMimic.close();

const bStock = await chromium.launch({ channel: 'chrome', headless: false });
const stockData = await inspect(bStock);
await bStock.close();

console.log('=== MIMIC WIN ===');
console.log(JSON.stringify(mimicData, null, 2));
console.log('=== STOCK CHROME ===');
console.log(JSON.stringify(stockData, null, 2));
