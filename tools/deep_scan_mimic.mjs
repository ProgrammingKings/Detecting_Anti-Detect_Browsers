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
  '--client-port=6271',
  '--port_whitelist=[6271]',
  '--disable-features=ExtensionsToolbarMenu,ReadLater,TriggerNetworkDataMigration,ViewportHeightClientHintHeader,LensOverlay,PrintCompositorLPAC,ChromeWhatsNewUI'
];

async function scan(opts) {
  const b = await chromium.launch(opts);
  const p = await b.newPage();
  await p.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  const d = await p.evaluate(async () => {
    return {
      // Hardware
      hc: navigator.hardwareConcurrency,
      dm: navigator.deviceMemory,
      mtp: navigator.maxTouchPoints,
      pdf: navigator.pdfViewerEnabled,
      webDriver: navigator.webdriver,
      cookieEnabled: navigator.cookieEnabled,
      doNotTrack: navigator.doNotTrack,

      // Screen
      availTop: screen.availTop,
      availLeft: screen.availLeft,
      colorDepth: screen.colorDepth,
      pixelDepth: screen.pixelDepth,
      orientation: screen.orientation?.type,

      // Intl
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
      calendar: Intl.DateTimeFormat().resolvedOptions().calendar,
      numberFormat: Intl.NumberFormat().resolvedOptions().locale,

      // Font faces
      fontFaces: document.fonts ? document.fonts.size : null,

      // Permissions
      notificationPermission: typeof Notification !== 'undefined' ? Notification.permission : null,

      // Chrome
      chromeKeys: Object.keys(window.chrome || {}),
      appKeys: window.chrome?.app ? Object.keys(window.chrome.app) : null,

      // WebGL parameters
      webgl: (() => {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl');
        if (!gl) return null;
        return {
          maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
          maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
          aliasedLineWidth: Array.from(gl.getParameter(gl.ALIASED_LINE_WIDTH_RANGE) || []),
          aliasedPointSize: Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) || []),
          depthBits: gl.getParameter(gl.DEPTH_BITS),
          stencilBits: gl.getParameter(gl.STENCIL_BITS)
        };
      })()
    };
  });
  await b.close();
  return d;
}

const m = await scan({ executablePath: mimicPath, headless: false, args: mimicArgs });
const s = await scan({ channel: 'chrome', headless: false });

console.log('=== DIFFS (Mimic vs Stock) ===');
for (const k of Object.keys(m)) {
  const mv = JSON.stringify(m[k]);
  const sv = JSON.stringify(s[k]);
  if (mv !== sv) {
    console.log(`[DIFF] ${k}:`);
    console.log('  Mimic:', mv);
    console.log('  Stock:', sv);
  }
}
