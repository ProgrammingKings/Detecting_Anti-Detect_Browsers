import { chromium } from 'playwright';

const octiumPath = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function testOctium(headless) {
  let browser;
  try {
    browser = await chromium.launch({
      headless,
      executablePath: octiumPath
    });
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForFunction(() => !!window.__BROWSER_RESEARCH_RESULT__);

    const evalResult = await page.evaluate(async () => {
      const obs = window.__BROWSER_RESEARCH_RESULT__;
      return {
        headlessResult: obs.results.headless,
        callDirect: await window.detect_headless(),
        geometry: {
          outerW: window.outerWidth,
          outerH: window.outerHeight,
          innerW: window.innerWidth,
          innerH: window.innerHeight,
          diffW: window.outerWidth - window.innerWidth,
          diffH: window.outerHeight - window.innerHeight,
          screenX: window.screenX,
          screenY: window.screenY
        },
        notification: {
          perm: typeof Notification !== 'undefined' ? Notification.permission : 'none'
        },
        chrome: {
          hasChrome: 'chrome' in window,
          pluginsLen: navigator.plugins.length
        }
      };
    });

    console.log(`\n=== Octium (headless=${headless}) ===`);
    console.log('Result from detect_headless():', evalResult.headlessResult);
    console.log('Details:', JSON.stringify(evalResult, null, 2));
    return evalResult;
  } catch (err) {
    console.error(`Error running Octium (headless=${headless}):`, err.message);
  } finally {
    if (browser) await browser.close();
  }
}

async function main() {
  console.log('Testing detect_headless() on Octium (Octo Browser Engine)...');
  await testOctium(true);
  await testOctium(false);
}

main().catch(console.error);
