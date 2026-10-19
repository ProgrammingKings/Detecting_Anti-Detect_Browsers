import playwright from 'playwright';

const OCTIUM_BIN = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function probeBrowser(name, launchOptions) {
  console.log(`\n================== PROBING: ${name} ==================`);
  const browser = await playwright.chromium.launch(launchOptions);
  const context = await browser.newContext();
  const page = await context.newPage();

  const results = await page.evaluate(async () => {
    const out = {};

    // 1. Encrypted Media
    out.hasRequestMediaKeySystemAccess = 'requestMediaKeySystemAccess' in navigator;
    try {
      const access = await navigator.requestMediaKeySystemAccess('org.w3.clearkey', [{
        initDataTypes: ['cenc'],
        audioCapabilities: [{ contentType: 'audio/mp4;codecs="mp4a.40.2"' }]
      }]);
      out.clearKeySupported = Boolean(access);
    } catch (e) {
      out.clearKeySupported = e.name + ': ' + e.message;
    }

    // 2. Client Hints & High Entropy
    if (navigator.userAgentData) {
      try {
        out.highEntropy = await navigator.userAgentData.getHighEntropyValues([
          'architecture', 'bitness', 'model', 'platform', 'platformVersion', 'fullVersionList'
        ]);
      } catch (e) {
        out.highEntropy = e.message;
      }
    }

    // 3. Screen properties & screen.color / isColorFromColorDepth
    out.screen = {
      width: screen.width,
      height: screen.height,
      availWidth: screen.availWidth,
      availHeight: screen.availHeight,
      colorDepth: screen.colorDepth,
      pixelDepth: screen.pixelDepth,
      isExtended: screen.isExtended,
      hasColor: 'color' in screen,
      hasIsColorFromColorDepth: 'isColorFromColorDepth' in screen
    };

    // 4. Permissions query
    try {
      const p = await navigator.permissions.query({ name: 'notifications' });
      out.notificationPermission = p.state;
    } catch(e) {
      out.notificationPermission = e.message;
    }

    // 5. AbortController / AbortSignal traces
    try {
      const ac = new AbortController();
      const proto = Object.getPrototypeOf(ac);
      const signalProto = Object.getPrototypeOf(ac.signal);
      out.abortControllerKeys = Object.getOwnPropertyNames(proto);
      out.abortSignalKeys = Object.getOwnPropertyNames(signalProto);
    } catch(e) {
      out.abortError = e.message;
    }

    // 6. MediaDevices & VideoCapture
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        const devs = await navigator.mediaDevices.enumerateDevices();
        out.devices = devs.map(d => ({ kind: d.kind, label: d.label, deviceId: d.deviceId }));
      } catch(e) {
        out.devices = e.message;
      }
    }

    // 7. Chrome object
    out.hasChrome = 'chrome' in window;
    out.chromeKeys = window.chrome ? Object.getOwnPropertyNames(window.chrome) : [];

    // 8. Error stacks
    try {
      null.f();
    } catch(e) {
      out.errorStack = e.stack;
    }

    return out;
  });

  await browser.close();
  return results;
}

async function main() {
  const cleanResults = await probeBrowser('Stock Chromium', { channel: 'chromium', headless: true });
  console.log('Stock Chromium results:', JSON.stringify(cleanResults, null, 2));

  const octiumResults = await probeBrowser('Octium (Raw Binary Headless)', { executablePath: OCTIUM_BIN, headless: true });
  console.log('Octium results:', JSON.stringify(octiumResults, null, 2));
}

main().catch(console.error);
