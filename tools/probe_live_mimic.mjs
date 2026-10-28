import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const mimicExe = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';

async function main() {
  if (!existsSync(mimicExe)) {
    console.log(`Mimic binary not found at ${mimicExe}`);
    return;
  }

  const browser = await chromium.launch({
    executablePath: mimicExe,
    args: [
      '--ch-add-brand-google-chrome',
      '--ozone-override-screen-size=1920,1080',
      '--languages=en-US,en',
      '--disable-quic',
      '--enable-features=FledgeNegativeTargeting',
      '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.8059.13 Safari/537.36',
      '--platform=Linux x86_64',
      '--platform_version=5.19.0',
      '--height=1080',
      '--width=1920',
      '--primary_language=en-US',
      '--accept_language=en-US,en;q=0.9',
      '--enable-privacy-sandbox-ads-apis',
      '--add-google-voices'
    ],
    headless: false
  });

  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  
  const res = await page.evaluate(async () => {
    const data = {};
    
    // 1. Client Hints
    if (navigator.userAgentData) {
      data.hints = await navigator.userAgentData.getHighEntropyValues([
        'architecture', 'bitness', 'brands', 'fullVersionList', 'mobile',
        'model', 'platform', 'platformVersion', 'uaFullVersion', 'wow64'
      ]);
    }
    
    // 2. Navigator properties
    data.platform = navigator.platform;
    data.oscpu = navigator.oscpu;
    data.pdfViewerEnabled = navigator.pdfViewerEnabled;
    data.plugins = Array.from(navigator.plugins || []).map(p => p.name);
    
    // 3. SpeechSynthesis
    data.voices = window.speechSynthesis ? window.speechSynthesis.getVoices().map(v => ({ name: v.name, lang: v.lang, localService: v.localService })) : [];
    
    // 4. Chrome object
    data.chromeProps = window.chrome ? Object.keys(window.chrome) : null;
    data.chromeApp = window.chrome?.app ? Object.keys(window.chrome.app) : null;
    
    // 5. Screen & Window
    data.screen = {
      width: screen.width,
      height: screen.height,
      availWidth: screen.availWidth,
      availHeight: screen.availHeight,
      colorDepth: screen.colorDepth,
      pixelDepth: screen.pixelDepth
    };
    
    return data;
  });

  console.log("=== Mimic Live Environment Dump ===");
  console.log(JSON.stringify(res, null, 2));

  await browser.close();
}

main().catch(console.error);
