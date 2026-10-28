import { chromium, firefox } from 'playwright';
import { mkdtempSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(__dirname, '..');
const TARGET_URL = new URL('../offline_lab.html', import.meta.url).href;

const BROWSERS = [
  {
    name: 'Stock Chrome (Headless)',
    channel: 'chrome',
    type: 'chromium'
  },
  {
    name: 'Stock Firefox (Headless)',
    type: 'firefox'
  },
  {
    name: 'Multilogin Mimic 155.5 (Headless)',
    executablePath: 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe',
    type: 'chromium'
  },
  {
    name: 'Octo Browser Octium 156 (Headless)',
    executablePath: 'C:\\Users\\naaee\\AppData\\Roaming\\Octo Browser\\bin\\Octium\\156.2613.4\\Octium.exe',
    type: 'chromium'
  },
  {
    name: 'AdsPower SunBrowser 155 (Headless)',
    executablePath: 'C:\\Users\\naaee\\AppData\\Roaming\\adspower_global\\cwd_global\\chrome_155\\SunBrowser.exe',
    type: 'chromium'
  },
  {
    name: 'Dolphin{anty} 156 (Headless)',
    executablePath: 'C:\\Users\\naaee\\AppData\\Roaming\\dolphin_anty\\browser\\1520-mini_installer\\anty.exe',
    type: 'chromium'
  }
];

async function runTest(bConfig) {
  if (bConfig.executablePath && !existsSync(bConfig.executablePath)) {
    return { skipped: true, reason: `Binary not found at ${bConfig.executablePath}` };
  }

  const tmpDir = mkdtempSync(join(tmpdir(), 'hl-test-'));
  let context;
  try {
    const launchOptions = {
      headless: true,
      args: ['--headless=new']
    };
    if (bConfig.executablePath) {
      launchOptions.executablePath = bConfig.executablePath;
    }
    if (bConfig.channel) {
      launchOptions.channel = bConfig.channel;
    }

    if (bConfig.type === 'chromium') {
      context = await chromium.launchPersistentContext(tmpDir, launchOptions);
    } else {
      const browser = await firefox.launch({ headless: true });
      context = await browser.newContext();
    }

    const page = context.pages()[0] || await context.newPage();
    await page.goto(TARGET_URL);
    await page.waitForTimeout(500);

    const result = await page.evaluate(async () => {
      const headless = typeof window.detect_headless === 'function' ? await window.detect_headless() : null;
      const mlx = typeof window.detect_multilogin === 'function' ? await window.detect_multilogin() : null;
      const octo = typeof window.detect_octo === 'function' ? await window.detect_octo() : null;
      const ads = typeof window.detect_ads_power === 'function' ? await window.detect_ads_power() : null;
      const dolphin = typeof window.detect_dolphin_anty === 'function' ? await window.detect_dolphin_anty() : null;

      // Extract raw metrics from the offline lab UI table
      const rows = Array.from(document.querySelectorAll('#metrics-table tbody tr')).map(tr => {
        const key = tr.children[0]?.textContent?.trim();
        const val = tr.children[1]?.textContent?.trim();
        return [key, val];
      });

      return {
        detectors: {
          headless,
          multilogin: mlx,
          octo,
          ads_power: ads,
          dolphin_anty: dolphin
        },
        metrics: Object.fromEntries(rows)
      };
    });

    await context.close();
    return result;
  } catch (err) {
    if (context) {
      try { await context.close(); } catch {}
    }
    return { error: err.message };
  }
}

async function main() {
  console.log("==========================================================================");
  console.log("       HEADLESS DETECTION MATRIX ACROSS ALL 6 BROWSERS");
  console.log("==========================================================================\n");

  for (const b of BROWSERS) {
    process.stdout.write(`Testing ${b.name}... `);
    const res = await runTest(b);
    if (res.skipped) {
      console.log(`[SKIPPED] ${res.reason}`);
    } else if (res.error) {
      console.log(`[ERROR] ${res.error}`);
    } else {
      const d = res.detectors;
      console.log(`\n  Detectors: headless=${d.headless}, mlx=${d.multilogin}, octo=${d.octo}, ads=${d.ads_power}, dolphin=${d.dolphin_anty}`);
      const m = res.metrics;
      console.log(`  Metrics  : Notification.permission=${m['Notification.permission']}, plugins.length=${m['navigator.plugins.length']}, webgl_vendor=${m['webgl_unmasked_vendor']}`);
      console.log(`             userAgentData=${m['navigator.userAgentData']}, chrome=${m['window.chrome']}, outerDimensions=${m['outerWidth / outerHeight']}\n`);
    }
  }
}

main().catch(console.error);
