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

async function measureFonts(browser) {
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  return await page.evaluate(() => {
    const fonts = [
      'Arial', 'Calibri', 'Cambria', 'Comic Sans MS', 'Consolas', 'Courier New',
      'Georgia', 'Impact', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS',
      'Verdana', 'MS Gothic', 'MS PGothic', 'SimSun', 'Malgun Gothic', 'Meiryo',
      'NonExistentFontFooBar123'
    ];
    
    const cvs = document.createElement('canvas');
    const ctx = cvs.getContext('2d');
    const testText = 'mmmmmmmmmmlliWWWWWWWWW1234567890';
    
    ctx.font = '72px monospace';
    const baseMono = ctx.measureText(testText).width;
    ctx.font = '72px sans-serif';
    const baseSans = ctx.measureText(testText).width;

    const widths = {};
    for (const f of fonts) {
      ctx.font = `72px "${f}", monospace`;
      const wMono = ctx.measureText(testText).width;
      ctx.font = `72px "${f}", sans-serif`;
      const wSans = ctx.measureText(testText).width;
      widths[f] = { wMono, wSans, present: (wMono !== baseMono || wSans !== baseSans) };
    }
    return widths;
  });
}

const bMimic = await chromium.launch({ executablePath: mimicPath, headless: false, args: mimicArgs });
const mFonts = await measureFonts(bMimic);
await bMimic.close();

const bStock = await chromium.launch({ channel: 'chrome', headless: false });
const sFonts = await measureFonts(bStock);
await bStock.close();

console.log('Font comparison:');
for (const [f, d] of Object.entries(mFonts)) {
  const s = sFonts[f];
  if (d.wMono !== s?.wMono || d.wSans !== s?.wSans) {
    console.log(`[DIFF FONT] ${f}: Mimic=(${d.wMono}, ${d.wSans}), Stock=(${s?.wMono}, ${s?.wSans})`);
  }
}
console.log('Done font check.');
