import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

async function inspect(channelOrPath, isPath) {
  const opts = isPath 
    ? { executablePath: channelOrPath, headless: false, args: ['--no-first-run', '--ch-add-brand-google-chrome', '--add-google-voices'] }
    : { channel: channelOrPath, headless: false };
    
  const browser = await chromium.launch(opts);
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');

  const data = await page.evaluate(async () => {
    // Compare UA and appVersion
    const ua = navigator.userAgent;
    const appVersion = navigator.appVersion;
    
    // Check prototype descriptors on Navigator
    const proto = Object.getPrototypeOf(navigator);
    const descriptors = {};
    for (const name of Object.getOwnPropertyNames(proto)) {
      const desc = Object.getOwnPropertyDescriptor(proto, name);
      descriptors[name] = {
        configurable: desc.configurable,
        enumerable: desc.enumerable,
        hasGetter: typeof desc.get === 'function',
        hasSetter: typeof desc.set === 'function'
      };
    }

    // Check navigator own properties
    const ownProps = Object.getOwnPropertyNames(navigator);

    // Check window own properties
    const windowChromeDesc = Object.getOwnPropertyDescriptor(window, 'chrome');

    // Check Client Hints
    let hints = null;
    if (navigator.userAgentData?.getHighEntropyValues) {
      hints = await navigator.userAgentData.getHighEntropyValues([
        'brands', 'fullVersionList', 'platform', 'platformVersion', 'uaFullVersion'
      ]);
    }

    return {
      ua,
      appVersion,
      ownProps,
      windowChromeDesc: {
        configurable: windowChromeDesc?.configurable,
        enumerable: windowChromeDesc?.enumerable,
        writable: windowChromeDesc?.writable
      },
      hints
    };
  });

  await browser.close();
  return data;
}

const mimic = await inspect(mimicPath, true);
const stock = await inspect('chrome', false);

console.log('=== COMPARISON ===');
console.log('Mimic UA:', mimic.ua);
console.log('Stock UA:', stock.ua);
console.log('---');
console.log('Mimic Hints:', JSON.stringify(mimic.hints, null, 2));
console.log('Stock Hints:', JSON.stringify(stock.hints, null, 2));
console.log('---');
console.log('Mimic Own Props on navigator:', mimic.ownProps);
console.log('Stock Own Props on navigator:', stock.ownProps);
