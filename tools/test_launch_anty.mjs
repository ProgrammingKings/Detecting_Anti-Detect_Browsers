import { chromium } from 'playwright';

const antyPath = 'C:\\Users\\naaee\\AppData\\Roaming\\dolphin_anty\\browser\\1520-mini_installer\\anty.exe';

console.log('Launching Dolphin Anty binary via Playwright...');
try {
  const browser = await chromium.launch({
    executablePath: antyPath,
    headless: false,
    args: ['--no-first-run']
  });
  console.log('Successfully launched Dolphin Anty!');
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  const env = await page.evaluate(async () => {
    let v = window.speechSynthesis.getVoices();
    if (!v.length) {
      await new Promise(r => {
        window.speechSynthesis.onvoiceschanged = r;
        setTimeout(r, 1000);
      });
      v = window.speechSynthesis.getVoices();
    }
    const hints = navigator.userAgentData?.getHighEntropyValues ? await navigator.userAgentData.getHighEntropyValues(['fullVersionList', 'uaFullVersion', 'platform', 'platformVersion']) : null;
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      devicePixelRatio: window.devicePixelRatio,
      voicesCount: v.length,
      voices: v.map(x => ({ name: x.name, localService: x.localService })),
      brands: navigator.userAgentData?.brands,
      hints
    };
  });
  console.log('Dolphin Anty Data:', JSON.stringify(env, null, 2));
  await browser.close();
} catch (e) {
  console.error('Launch failed:', e);
}
