import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

const profiles = ['Linux', 'Mac', 'Windows'];

for (const p of profiles) {
  const browser = await chromium.launch({
    executablePath: mimicPath,
    headless: false,
    args: ['--no-first-run']
  });
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  const res = await page.evaluate(() => {
    return {
      pasteAsHuman: document.queryCommandSupported('pasteAsHuman'),
      PasteAsHuman: document.queryCommandSupported('PasteAsHuman')
    };
  });
  console.log(`Profile ${p} pasteAsHuman:`, res);
  await browser.close();
}
