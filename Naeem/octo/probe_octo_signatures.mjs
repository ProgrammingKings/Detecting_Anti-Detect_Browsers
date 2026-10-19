import { chromium } from 'playwright';

const cleanChromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const octiumPath = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function scanPage(page) {
  return await page.evaluate(async () => {
    const s = {};

    // 1. Chrome internals
    s.chromeKeys = window.chrome ? Object.getOwnPropertyNames(window.chrome) : [];
    if (window.chrome && window.chrome.loadTimes) {
      try {
        const lt = window.chrome.loadTimes();
        s.loadTimesKeys = Object.keys(lt);
        s.wasFetchedViaSpdy = lt.wasFetchedViaSpdy;
        s.wasNpnNegotiated = lt.wasNpnNegotiated;
        s.npnNegotiatedProtocol = lt.npnNegotiatedProtocol;
        s.connectionInfo = lt.connectionInfo;
      } catch (e) {
        s.loadTimesError = e.message;
      }
    }
    if (window.chrome && window.chrome.csi) {
      try {
        const csi = window.chrome.csi();
        s.csiKeys = Object.keys(csi);
      } catch (e) {
        s.csiError = e.message;
      }
    }
    if (window.chrome && window.chrome.app) {
      s.appKeys = Object.getOwnPropertyNames(window.chrome.app);
    }

    // 2. Client Hints & userAgentData
    if (navigator.userAgentData) {
      s.hasUserAgentData = true;
      s.brands = navigator.userAgentData.brands;
      s.mobile = navigator.userAgentData.mobile;
      s.platform = navigator.userAgentData.platform;
      try {
        s.highEntropy = await navigator.userAgentData.getHighEntropyValues([
          'architecture', 'bitness', 'model', 'platform', 'platformVersion',
          'fullVersionList', 'wow64'
        ]);
      } catch (e) {
        s.highEntropyError = e.message;
      }
    } else {
      s.hasUserAgentData = false;
    }

    // 3. Permissions
    s.permissions = {};
    if (navigator.permissions && navigator.permissions.query) {
      const names = ['geolocation', 'notifications', 'camera', 'microphone'];
      for (const name of names) {
        try {
          const q = await navigator.permissions.query({ name });
          s.permissions[name] = q.state;
        } catch (e) {
          s.permissions[name] = 'error: ' + e.message;
        }
      }
    }

    // 4. Speech Synthesis
    if (typeof speechSynthesis !== 'undefined') {
      s.hasSpeech = true;
      s.voicesCount = speechSynthesis.getVoices ? speechSynthesis.getVoices().length : -1;
    }

    // 5. Intl & Locales
    s.intl = {
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      calendar: Intl.DateTimeFormat().resolvedOptions().calendar,
      numberGrouping: new Intl.NumberFormat().resolvedOptions().useGrouping
    };

    // 6. Symbols on globalThis, window, document, navigator
    s.globalSymbols = Object.getOwnPropertySymbols(globalThis).map(sym => sym.toString());
    s.windowSymbols = Object.getOwnPropertySymbols(window).map(sym => sym.toString());
    s.navSymbols = Object.getOwnPropertySymbols(navigator).map(sym => sym.toString());
    s.docSymbols = Object.getOwnPropertySymbols(document).map(sym => sym.toString());

    // 7. Check for getOctoProfile methods
    s.hasGetOctoProfile = 'getOctoProfileID' in window || (window.chrome && 'getOctoProfileID' in window.chrome);
    if (window.cookieStore) {
      s.hasCookieStore = true;
      s.cookieStoreKeys = Object.getOwnPropertyNames(Object.getPrototypeOf(window.cookieStore));
      s.hasOctoInCookieStore = s.cookieStoreKeys.some(k => k.toLowerCase().includes('octo'));
    } else {
      s.hasCookieStore = false;
    }

    // 8. Custom elements / tags
    s.customElementsDefined = typeof customElements !== 'undefined';

    // 9. Navigator properties iteration order
    s.navPropOrder = Object.keys(Object.getOwnPropertyDescriptors(Navigator.prototype));

    // 10. WebGL / Canvas context attributes if any (probe safely)
    return s;
  });
}

async function main() {
  console.log('Scanning Clean Chrome...');
  const cleanB = await chromium.launch({ headless: false, executablePath: cleanChromePath });
  const cleanP = await cleanB.newPage();
  const cleanScan = await scanPage(cleanP);
  await cleanB.close();

  console.log('Scanning Octium...');
  const octoB = await chromium.launch({ headless: false, executablePath: octiumPath });
  const octoP = await octoB.newPage();
  const octoScan = await scanPage(octoP);
  await octoB.close();

  console.log('\n--- SCAN COMPARISON ---');
  for (const k of Object.keys(cleanScan)) {
    const cStr = JSON.stringify(cleanScan[k]);
    const oStr = JSON.stringify(octoScan[k]);
    if (cStr !== oStr) {
      console.log(`\n[DIFFERENCE] ${k}:`);
      console.log('  Clean:', cStr);
      console.log('  Octo: ', oStr);
    }
  }
}

main().catch(console.error);
