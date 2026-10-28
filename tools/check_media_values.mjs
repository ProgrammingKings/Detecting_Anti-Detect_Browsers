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

async function checkMedia(browser) {
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  return await page.evaluate(() => {
    return {
      dw_1280: window.matchMedia('(device-width: 1280px)').matches,
      dh_720: window.matchMedia('(device-height: 720px)').matches,
      w_1280: window.matchMedia('(width: 1280px)').matches,
      h_720: window.matchMedia('(height: 720px)').matches,
      screen_w: screen.width,
      screen_h: screen.height,
      screen_aw: screen.availWidth,
      screen_ah: screen.availHeight,
      dpr: window.devicePixelRatio,
      media_dpr: window.matchMedia(`(-webkit-device-pixel-ratio: ${window.devicePixelRatio})`).matches,
      resolution: window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).matches
    };
  });
}

const bMimic = await chromium.launch({ executablePath: mimicPath, headless: false, args: mimicArgs });
const mMedia = await checkMedia(bMimic);
await bMimic.close();

const bStock = await chromium.launch({ channel: 'chrome', headless: false });
const sMedia = await checkMedia(bStock);
await bStock.close();

console.log('Mimic Media Values:', JSON.stringify(mMedia, null, 2));
console.log('Stock Media Values:', JSON.stringify(sMedia, null, 2));
