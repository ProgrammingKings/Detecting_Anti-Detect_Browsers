import { chromium } from 'playwright';

const mimicPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

const profiles = [
  {
    name: 'Linux',
    args: [
      '--no-first-run',
      '--platform=Linux x86_64',
      '--platform_version',
      '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.8059.13 Safari/537.36',
      '--ozone-override-screen-size=1920,1080',
      '--add-google-voices',
      '--ch-add-brand-google-chrome'
    ]
  },
  {
    name: 'Mac',
    args: [
      '--no-first-run',
      '--platform=MacIntel',
      '--platform_version=26.4',
      '--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.8059.13 Safari/537.36',
      '--ozone-override-screen-size=1920,1080',
      '--add-google-voices',
      '--ch-add-brand-google-chrome'
    ]
  },
  {
    name: 'Windows',
    args: [
      '--no-first-run',
      '--platform=Win32',
      '--platform_version=19.0.0',
      '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.8059.13 Safari/537.36',
      '--ozone-override-screen-size=1280,720',
      '--add-google-voices',
      '--ch-add-brand-google-chrome'
    ]
  }
];

for (const p of profiles) {
  const browser = await chromium.launch({
    executablePath: mimicPath,
    headless: false,
    args: p.args
  });
  const page = await browser.newPage();
  await page.goto('file:///e:/Workplace/Browsers/Anti-Fingerprint/Detect/Anti-Detect-Browser-Detection/offline_lab.html');
  
  const data = await page.evaluate(async () => {
    let hints = null;
    if (navigator.userAgentData?.getHighEntropyValues) {
      hints = await navigator.userAgentData.getHighEntropyValues([
        'brands', 'fullVersionList', 'platform', 'platformVersion', 'uaFullVersion'
      ]);
    }
    return {
      ua: navigator.userAgent,
      platform: navigator.platform,
      brands: navigator.userAgentData?.brands,
      hints
    };
  });
  console.log(`=== PROFILE: ${p.name} ===`);
  console.log(JSON.stringify(data, null, 2));
  await browser.close();
}
