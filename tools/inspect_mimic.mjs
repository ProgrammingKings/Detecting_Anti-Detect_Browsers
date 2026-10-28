import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';
console.log('Testing launch of Mimic binary:', mimicPath);

try {
  const browser = await chromium.launch({
    executablePath: mimicPath,
    headless: false,
    args: [
      '--no-first-run',
      '--ch-add-brand-google-chrome',
      '--add-google-voices',
      '--platform=Win32'
    ]
  });
  console.log('Successfully launched Mimic!');
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  const env = await page.evaluate(async () => {
    let hints = null;
    try {
      if (navigator.userAgentData?.getHighEntropyValues) {
        hints = await navigator.userAgentData.getHighEntropyValues([
          'brands',
          'fullVersionList',
          'platform',
          'platformVersion',
          'uaFullVersion'
        ]);
      }
    } catch (e) {
      hints = { error: e.message };
    }

    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      isSecureContext: window.isSecureContext,
      hasUAD: typeof navigator.userAgentData !== 'undefined',
      brands: navigator.userAgentData?.brands,
      hints,
      voices: window.speechSynthesis ? window.speechSynthesis.getVoices().map(v => v.name) : [],
      chromeKeys: Object.keys(window.chrome || {}),
      plugins: Array.from(navigator.plugins || []).map(p => p.name)
    };
  });
  console.log('Mimic Environment Dump:');
  console.log(JSON.stringify(env, null, 2));
  await browser.close();
} catch (e) {
  console.error('Launch failed:', e.message);
}
