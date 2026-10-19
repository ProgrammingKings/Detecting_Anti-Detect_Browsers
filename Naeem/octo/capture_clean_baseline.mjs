import { chromium } from 'playwright';
import { copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const cleanChromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function main() {
  const browser = await chromium.launch({ headless: false, executablePath: cleanChromePath });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8766/');
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('DONE'));
  await browser.close();

  // Copy live_octo_dump.json to clean_chrome_dump.json
  await copyFile(resolve('Naeem/octo/live_octo_dump.json'), resolve('Naeem/octo/clean_chrome_dump.json'));
  console.log('Clean Chrome baseline saved to Naeem/octo/clean_chrome_dump.json');
}

main().catch(console.error);
