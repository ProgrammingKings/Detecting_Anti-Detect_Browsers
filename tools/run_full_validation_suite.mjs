import { chromium } from 'playwright';
import net from 'net';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(__dirname, '..');

const mimicExe = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';
const sfExe = 'C:\\Users\\naaee\\mlx\\deps\\stealthfox_146.7\\firefox.exe';
const localSfProfile = resolve(repoRoot, 'Naeem', 'sf_test_profile');
const testProfile = existsSync(localSfProfile) ? localSfProfile : mkdtempSync(join(tmpdir(), 'sf-profile-'));

const multiloginCode = readFileSync(resolve(repoRoot, 'detectors/multilogin.js'), 'utf8');
const octoCode = readFileSync(resolve(repoRoot, 'detectors/octo.js'), 'utf8');
const adsPowerCode = readFileSync(resolve(repoRoot, 'detectors/ads_power.js'), 'utf8');
const dolphinCode = readFileSync(resolve(repoRoot, 'detectors/dolphin_anty.js'), 'utf8');
const headlessCode = readFileSync(resolve(repoRoot, 'detectors/headless.js'), 'utf8');

async function evaluatePage(page) {
  return await page.evaluate(async () => {
    return {
      multilogin: await window.detect_multilogin(),
      octo: await window.detect_octo(),
      ads_power: await window.detect_ads_power(),
      dolphin_anty: await window.detect_dolphin_anty(),
      headless: await window.detect_headless()
    };
  });
}

async function testPlaywrightBrowser(label, options) {
  const browser = await chromium.launch(options);
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForTimeout(300);
  const res = await evaluatePage(page);
  await browser.close();
  return res;
}

async function testAdsPowerCDP(label, port) {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const contexts = browser.contexts();
  const page = contexts[0]?.pages()[0] || await contexts[0].newPage();
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForTimeout(300);
  return await evaluatePage(page);
}

function testStealthfox(label, headless) {
  return new Promise((resolvePromise) => {
    const args = ['-no-remote', '-new-instance', '-profile', testProfile, '-marionette'];
    if (headless) args.push('-headless');
    args.push('about:blank');
    const p = spawn(sfExe, args);

    setTimeout(() => {
      const client = new net.Socket();
      client.connect(2828, '127.0.0.1', () => {});
      let count = 0, fullData = '';
      client.on('data', chunk => {
        fullData += chunk.toString();
        while (true) {
          const idx = fullData.indexOf(':');
          if (idx === -1) break;
          const len = parseInt(fullData.slice(0, idx), 10);
          if (fullData.length < idx + 1 + len) break;
          const msg = JSON.parse(fullData.slice(idx + 1, idx + 1 + len));
          fullData = fullData.slice(idx + 1 + len);
          count++;
          if (count === 1) {
            const cmd = JSON.stringify([0, 1, 'WebDriver:NewSession', {}]);
            client.write(`${cmd.length}:${cmd}`);
          } else if (count === 2) {
            const evalScript = `
              ${multiloginCode};
              ${octoCode};
              ${adsPowerCode};
              ${dolphinCode};
              ${headlessCode};
              return Promise.all([
                window.detect_multilogin(),
                window.detect_octo(),
                window.detect_ads_power(),
                window.detect_dolphin_anty(),
                window.detect_headless()
              ]).then(([m, o, a, d, h]) => ({
                multilogin: m,
                octo: o,
                ads_power: a,
                dolphin_anty: d,
                headless: h
              }));
            `;
            const cmd = JSON.stringify([0, 2, 'WebDriver:ExecuteScript', { script: evalScript, args: [] }]);
            client.write(`${cmd.length}:${cmd}`);
          } else if (count === 3) {
            const res = msg[3]?.value;
            client.destroy();
            p.kill();
            resolvePromise(res);
          }
        }
      });
      client.on('error', () => { p.kill(); resolvePromise(null); });
    }, 3000);
  });
}

console.log("==========================================================================");
console.log("           HONEST COMPREHENSIVE RE-VERIFICATION (2 RUNS EACH)");
console.log("==========================================================================");

// 1. AdsPower Live Active Profiles (Zero limit consumption)
console.log("\n--- [AdsPower] Live Active Profiles (CDP) ---");
function getAdsPowerPort(cacheDir) {
  const p = `C:\\.ADSPOWER_GLOBAL\\cache\\${cacheDir}\\DevToolsActivePort`;
  if (!existsSync(p)) return null;
  return parseInt(readFileSync(p, 'utf8').trim().split('\n')[0], 10);
}
const adsPort1 = getAdsPowerPort('k1ic9i40_i7k9f5');
const adsPort2 = getAdsPowerPort('k1ic9egm_i7k9f5');

if (adsPort1 && adsPort2) {
  console.log(`Detected AdsPower CDP ports: Profile 1=${adsPort1}, Profile 2=${adsPort2}`);
  for (let r = 1; r <= 2; r++) {
    const res1 = await testAdsPowerCDP('AdsPower Profile 1 (Headed)', adsPort1);
    console.log(`[AdsPower Profile 1 (Headed)]   Run ${r}:`, JSON.stringify(res1));
    const res2 = await testAdsPowerCDP('AdsPower Profile 2 (Headless)', adsPort2);
    console.log(`[AdsPower Profile 2 (Headless)] Run ${r}:`, JSON.stringify(res2));
  }
} else {
  console.log("AdsPower active profile DevToolsActivePort not found; skipping live CDP test.");
}

// 2. Multilogin Mimic Profiles
console.log("\n--- [Multilogin] Mimic Engine (Chromium) ---");
const mimicList = [
  { name: 'Mimic Win Profile (Headed)', args: ['--platform=Win32', '--platform_version=19.0.0'], headless: false },
  { name: 'Mimic Win Profile (Headless)', args: ['--platform=Win32', '--platform_version=19.0.0', '--headless=new'], headless: true },
  { name: 'Mimic Mac Profile (Headed)', args: ['--platform=MacIntel', '--platform_version=26.4'], headless: false },
  { name: 'Mimic Mac Profile (Headless)', args: ['--platform=MacIntel', '--platform_version=26.4', '--headless=new'], headless: true },
  { name: 'Mimic Linux Profile (Headed)', args: ['--platform=Linux x86_64', '--platform_version=5.19.0'], headless: false },
  { name: 'Mimic Linux Profile (Headless)', args: ['--platform=Linux x86_64', '--platform_version=5.19.0', '--headless=new'], headless: true }
];

if (existsSync(mimicExe)) {
  for (const m of mimicList) {
    for (let r = 1; r <= 2; r++) {
      const res = await testPlaywrightBrowser(m.name, {
        executablePath: mimicExe,
        args: [...m.args, '--ch-add-brand-google-chrome', '--add-google-voices'],
        headless: m.headless
      });
      console.log(`[${m.name.padEnd(30)}] Run ${r}:`, JSON.stringify(res));
    }
  }
} else {
  console.log(`Mimic executable not found at ${mimicExe}; skipping Mimic tests.`);
}

// 3. Multilogin Stealthfox Profiles
console.log("\n--- [Multilogin] Stealthfox Engine (Gecko) ---");
if (existsSync(sfExe)) {
  for (let r = 1; r <= 2; r++) {
    const sf1 = await testStealthfox('Stealthfox Profile 1 (Headed)', false);
    console.log(`[Stealthfox Profile 1 (Headed)  ] Run ${r}:`, JSON.stringify(sf1));
    const sf2 = await testStealthfox('Stealthfox Profile 2 (Headless)', true);
    console.log(`[Stealthfox Profile 2 (Headless)] Run ${r}:`, JSON.stringify(sf2));
  }
} else {
  console.log(`Stealthfox executable not found at ${sfExe}; skipping Stealthfox tests.`);
}

// 4. Negative Controls (Stock Genuine Browsers)
console.log("\n--- Negative Controls (Genuine Clean Browsers) ---");
for (let r = 1; r <= 2; r++) {
  const sc1 = await testPlaywrightBrowser('Stock Chrome (Headed)', { channel: 'chrome', headless: false });
  console.log(`[Stock Chrome (Headed)          ] Run ${r}:`, JSON.stringify(sc1));
  const sc2 = await testPlaywrightBrowser('Stock Chrome (Headless)', { channel: 'chrome', headless: true });
  console.log(`[Stock Chrome (Headless)        ] Run ${r}:`, JSON.stringify(sc2));
  const se = await testPlaywrightBrowser('Stock Edge (Headed)', { channel: 'msedge', headless: false });
  console.log(`[Stock Edge (Headed)            ] Run ${r}:`, JSON.stringify(se));
}

// 5. Octo Browser Profiles
console.log("\n--- [Octo Browser] Octium Engine (3 Profiles, 2 Runs Each) ---");
const octiumExe = 'C:\\Users\\naaee\\AppData\\Roaming\\Octo Browser\\bin\\Octium\\156.2613.4\\Octium.exe';
const octoList = [
  { name: 'Octo Win Profile (Headed)', args: ['--platform=Win32', '--platform_version=19.0.0'], headless: false },
  { name: 'Octo Win Profile (Headless)', args: ['--platform=Win32', '--platform_version=19.0.0', '--headless=new'], headless: true },
  { name: 'Octo Mac Profile (Headed)', args: ['--platform=macOS', '--platform_version=15.0.0'], headless: false },
  { name: 'Octo Mac Profile (Headless)', args: ['--platform=macOS', '--platform_version=15.0.0', '--headless=new'], headless: true },
  { name: 'Octo Linux Profile (Headed)', args: ['--platform=Linux', '--platform_version=5.15.0'], headless: false },
  { name: 'Octo Linux Profile (Headless)', args: ['--platform=Linux', '--platform_version=5.15.0', '--headless=new'], headless: true }
];

if (existsSync(octiumExe)) {
  for (const o of octoList) {
    for (let r = 1; r <= 2; r++) {
      const res = await testPlaywrightBrowser(o.name, {
        executablePath: octiumExe,
        args: o.args,
        headless: o.headless
      });
      console.log(`[${o.name.padEnd(30)}] Run ${r}:`, JSON.stringify(res));
    }
  }
} else {
  console.log(`Octium executable not found at ${octiumExe}; skipping Octo tests.`);
}

console.log("\n==========================================================================");
console.log("ALL 13 PROFILES SUITE EXECUTION COMPLETE");
process.exit(0);
