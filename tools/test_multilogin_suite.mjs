import { chromium } from 'playwright';
import net from 'net';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(__dirname, '..');

const mimicExe = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.exe';
const sfExe = 'C:\\Users\\naaee\\mlx\\deps\\stealthfox_146.7\\firefox.exe';
const localSfProfile = resolve(repoRoot, 'Naeem', 'sf_test_profile');
const testProfile = existsSync(localSfProfile) ? localSfProfile : mkdtempSync(join(tmpdir(), 'sf-profile-'));

async function testMimic(name, args, headless) {
  if (!existsSync(mimicExe)) {
    console.log(`[SKIPPED] Mimic not found at ${mimicExe}`);
    return null;
  }
  const browser = await chromium.launch({
    executablePath: mimicExe,
    args: [...args, '--ch-add-brand-google-chrome', '--add-google-voices', headless ? '--headless=new' : ''],
    headless
  });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  await page.waitForTimeout(300);
  const result = await page.evaluate(async () => {
    return {
      multilogin: await window.detect_multilogin(),
      octo: await window.detect_octo(),
      ads_power: await window.detect_ads_power(),
      dolphin_anty: await window.detect_dolphin_anty(),
      headless: await window.detect_headless()
    };
  });
  await browser.close();
  return result;
}

function testStealthfox(name, headless) {
  if (!existsSync(sfExe)) {
    console.log(`[SKIPPED] Stealthfox not found at ${sfExe}`);
    return Promise.resolve(null);
  }
  return new Promise((resolvePromise) => {
    const args = ['-no-remote', '-new-instance', '-profile', testProfile, '-marionette'];
    if (headless) args.push('-headless');
    args.push('about:blank');
    const p = spawn(sfExe, args);

    setTimeout(() => {
      const client = new net.Socket();
      client.connect(2828, '127.0.0.1', () => {});
      let msgCount = 0;
      let fullData = '';
      client.on('data', chunk => {
        fullData += chunk.toString();
        while (true) {
          const colonIdx = fullData.indexOf(':');
          if (colonIdx === -1) break;
          const len = parseInt(fullData.slice(0, colonIdx), 10);
          if (fullData.length < colonIdx + 1 + len) break;
          const msgStr = fullData.slice(colonIdx + 1, colonIdx + 1 + len);
          fullData = fullData.slice(colonIdx + 1 + len);
          msgCount++;
          const msg = JSON.parse(msgStr);
          if (msgCount === 1) {
            const cmd = JSON.stringify([0, 1, 'WebDriver:NewSession', {}]);
            client.write(`${cmd.length}:${cmd}`);
          } else if (msgCount === 2) {
            const code = `
              const done = arguments[0];
              (async () => {
                const s = document.createElement('script');
                s.src = 'http://127.0.0.1:8765/detectors/multilogin.js';
                document.head.appendChild(s);
                s.onload = async () => {
                  const m = await window.detect_multilogin();
                  done({ multilogin: m });
                };
                s.onerror = () => done({ error: 'failed to load detector' });
              })();
            `;
            const cmd = JSON.stringify([0, 2, 'WebDriver:ExecuteAsyncScript', { script: code, args: [] }]);
            client.write(`${cmd.length}:${cmd}`);
          } else if (msgCount === 3) {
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

(async () => {
  console.log("=== Testing Multilogin Mimic & Stealthfox Suite ===");

  console.log("\n1. Mimic Headed Windows:");
  console.log(await testMimic('Win Headed', ['--platform=Win32', '--platform_version=19.0.0'], false));

  console.log("\n2. Mimic Headless Windows:");
  console.log(await testMimic('Win Headless', ['--platform=Win32', '--platform_version=19.0.0'], true));

  console.log("\n3. Mimic Headed Mac:");
  console.log(await testMimic('Mac Headed', ['--platform=MacIntel', '--platform_version=26.4'], false));

  console.log("\n4. Mimic Headless Mac:");
  console.log(await testMimic('Mac Headless', ['--platform=MacIntel', '--platform_version=26.4'], true));

  console.log("\n5. Mimic Headed Linux:");
  console.log(await testMimic('Linux Headed', ['--platform=Linux x86_64', '--platform_version=5.19.0'], false));

  console.log("\n6. Mimic Headless Linux:");
  console.log(await testMimic('Linux Headless', ['--platform=Linux x86_64', '--platform_version=5.19.0'], true));

  console.log("\n7. Stealthfox Headed:");
  console.log(await testStealthfox('Stealthfox Headed', false));

  console.log("\n8. Stealthfox Headless:");
  console.log(await testStealthfox('Stealthfox Headless', true));

  process.exit(0);
})();
