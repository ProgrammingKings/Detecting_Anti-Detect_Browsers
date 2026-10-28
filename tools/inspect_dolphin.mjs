import { spawn } from 'child_process';
import { chromium } from 'playwright';

const antyPath = 'C:\\Users\\naaee\\AppData\\Roaming\\dolphin_anty\\browser\\1520-mini_installer\\anty.exe';
const dataDir = 'C:\\Users\\naaee\\AppData\\Local\\Temp\\dolphin_test_' + Date.now();

console.log('Spawning anty.exe with CDP on port 9222...');
const proc = spawn(antyPath, [
  '--remote-debugging-port=9222',
  `--user-data-dir=${dataDir}`,
  '--no-first-run',
  '--new-extensions',
  'about:blank'
], { detached: true, stdio: 'ignore' });

// Wait 2 seconds for CDP to bind
await new Promise(r => setTimeout(r, 2000));

try {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  console.log('Connected to Dolphin Anty over CDP!');
  const context = browser.contexts()[0];
  const page = context.pages()[0] || await context.newPage();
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
      voices: v.map(x => ({ name: x.name, localService: x.localService })),
      chromeKeys: Object.keys(window.chrome || {}),
      plugins: Array.from(navigator.plugins).map(p => p.name),
      hints
    };
  });
  console.log('Dolphin Anty Environment:', JSON.stringify(env, null, 2));
  await browser.close();
} catch (e) {
  console.error('Error connecting:', e.message);
} finally {
  proc.kill();
}
