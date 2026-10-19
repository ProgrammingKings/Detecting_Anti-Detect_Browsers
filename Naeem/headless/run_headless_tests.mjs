import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function testDetector(browserType, launchOptions, label) {
  let browser;
  try {
    browser = await browserType.launch(launchOptions);
    const page = await browser.newPage();
    const detectorCode = await readFile(resolve('detectors/headless.js'), 'utf8');
    await page.addScriptTag({ content: detectorCode });
    const isHeadless = await page.evaluate(async () => {
      if (typeof window.detect_headless !== 'function') {
        throw new Error('detect_headless is not a function');
      }
      return await window.detect_headless();
    });
    console.log(`[${label}] detect_headless() returned: ${isHeadless} (type: ${typeof isHeadless})`);
    return { label, success: true, isHeadless };
  } catch (err) {
    console.error(`[${label}] Error:`, err.message);
    return { label, success: false, error: err.message };
  } finally {
    if (browser) await browser.close();
  }
}

async function main() {
  console.log('Testing detectors/headless.js against multiple browser configurations...\n');

  // 1. Playwright Headless (unified headless)
  await testDetector(chromium, { headless: true }, 'Playwright Chromium Headless');

  // 2. Playwright Headed (Crucial control: MUST RETURN FALSE!)
  await testDetector(chromium, { headless: false }, 'Playwright Chromium Headed');

  // 3. Playwright Headless-shell
  try {
    await testDetector(chromium, { headless: true, channel: 'chromium-shell' }, 'Playwright Headless-Shell');
  } catch (e) {
    console.log('[Playwright Headless-Shell] Not available or not installed');
  }

  // 4. System Google Chrome Headless (using installed Chrome)
  try {
    await testDetector(chromium, { headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }, 'System Chrome Headless');
  } catch (e) {
    console.log('[System Chrome Headless] skipped:', e.message);
  }

  // 5. System Google Chrome Headed (Crucial control: MUST RETURN FALSE!)
  try {
    await testDetector(chromium, { headless: false, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }, 'System Chrome Headed');
  } catch (e) {
    console.log('[System Chrome Headed] skipped:', e.message);
  }
}

main().catch(console.error);
