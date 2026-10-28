import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

const browser = await chromium.launch({
  executablePath: mimicPath,
  headless: false,
  args: [
    '--no-first-run',
    '--ch-add-brand-google-chrome',
    '--add-google-voices',
    '--platform=Win32',
    '--ozone-override-screen-size=1920,1080'
  ]
});

const page = await browser.newPage();
await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');

const diff = await page.evaluate(async () => {
  const hints = await navigator.userAgentData?.getHighEntropyValues([
    'architecture', 'bitness', 'brands', 'fullVersionList', 'mobile',
    'model', 'platform', 'platformVersion', 'uaFullVersion', 'wow64', 'formFactors'
  ]);

  const navProps = Object.getOwnPropertyNames(Object.getPrototypeOf(navigator));
  const screenProps = Object.getOwnPropertyNames(Object.getPrototypeOf(screen));
  
  // Check WebGL parameters
  const cvs = document.createElement('canvas');
  const gl = cvs.getContext('webgl');
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  const webglVendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null;
  const webglRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null;
  
  // AudioContext attributes
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const audioInfo = {
    sampleRate: ac.sampleRate,
    baseLatency: ac.baseLatency,
    state: ac.state
  };
  await ac.close();

  // Screen and window
  const screenInfo = {
    width: screen.width,
    height: screen.height,
    availWidth: screen.availWidth,
    availHeight: screen.availHeight,
    colorDepth: screen.colorDepth,
    pixelDepth: screen.pixelDepth
  };

  // Check Intl
  const intlInfo = {
    locale: Intl.DateTimeFormat().resolvedOptions().locale,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
  };

  return {
    hints,
    webglVendor,
    webglRenderer,
    audioInfo,
    screenInfo,
    intlInfo,
    chrome: {
      keys: Object.keys(window.chrome || {}),
      app: typeof window.chrome?.app,
      csi: typeof window.chrome?.csi,
      loadTimes: typeof window.chrome?.loadTimes
    }
  };
});

console.log('MIMIC FULL DETAILS:');
console.log(JSON.stringify(diff, null, 2));

await browser.close();
