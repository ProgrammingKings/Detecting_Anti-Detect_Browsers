import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const antyExe = 'C:\\Users\\naaee\\AppData\\Roaming\\dolphin_anty\\browser\\1520-mini_installer\\anty.exe';

async function testAnty(name, args, headless) {
  if (!existsSync(antyExe)) {
    console.log(`[SKIPPED] Dolphin{anty} executable not found at ${antyExe}`);
    return null;
  }
  try {
    const browser = await chromium.launch({
      executablePath: antyExe,
      args: [...args, headless ? '--headless=new' : ''],
      headless
    });
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForTimeout(500);
    const result = await page.evaluate(async () => {
      return {
        dolphin_anty: await window.detect_dolphin_anty(),
        multilogin: await window.detect_multilogin(),
        octo: await window.detect_octo(),
        ads_power: await window.detect_ads_power(),
        headless: await window.detect_headless()
      };
    });
    console.log(`[Dolphin ${name} (${headless ? 'Headless' : 'Headed'})] =>`, JSON.stringify(result));
    await browser.close();
    return result;
  } catch (e) {
    console.error(`Dolphin ${name} error:`, e.message);
  }
}

console.log("=== Testing Dolphin{anty} Playwright Suite ===");
await testAnty('Windows', ['--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'], false);
await testAnty('Windows', ['--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'], true);
await testAnty('Mac', ['--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'], false);
await testAnty('Linux', ['--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36'], false);
