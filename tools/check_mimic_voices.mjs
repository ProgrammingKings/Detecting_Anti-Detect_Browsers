import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

const mimicArgs = [
  '--no-first-run',
  '--platform=Win32',
  '--platform_version=19.0.0',
  '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.8059.13 Safari/537.36',
  '--ozone-override-screen-size=1280,720',
  '--add-google-voices',
  '--ch-add-brand-google-chrome'
];

const browser = await chromium.launch({ executablePath: mimicPath, headless: false, args: mimicArgs });
const page = await browser.newPage();
await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');

const voices = await page.evaluate(async () => {
  let v = window.speechSynthesis.getVoices();
  if (!v.length) {
    await new Promise(r => {
      window.speechSynthesis.onvoiceschanged = r;
      setTimeout(r, 1000);
    });
    v = window.speechSynthesis.getVoices();
  }
  return v.map(x => ({ name: x.name, lang: x.lang, localService: x.localService }));
});

console.log('Mimic voices length:', voices.length);
console.log('Mimic voices sample:', voices.slice(0, 5));
const hasGoogleCloudNBSP = voices.some(v => v.name && v.name.includes('Google\u00a0\u666e\u901a\u8bdd'));
console.log('Has Google Cloud NBSP:', hasGoogleCloudNBSP);

await browser.close();
