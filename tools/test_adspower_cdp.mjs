import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// If ports are supplied as CLI arguments, use them:
const cliPorts = process.argv.slice(2).map(p => parseInt(p, 10)).filter(p => !isNaN(p));

function findActivePortsFromCache() {
  const cacheBase = 'C:\\.ADSPOWER_GLOBAL\\cache';
  const found = [];
  if (existsSync(cacheBase)) {
    try {
      const entries = readdirSync(cacheBase, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const devPortFile = join(cacheBase, entry.name, 'DevToolsActivePort');
          if (existsSync(devPortFile)) {
            const port = parseInt(readFileSync(devPortFile, 'utf8').trim().split('\n')[0], 10);
            if (!isNaN(port)) {
              found.push({ port, dir: entry.name });
            }
          }
        }
      }
    } catch {}
  }
  return found;
}

const targetPorts = cliPorts.length > 0 ? cliPorts.map(p => ({ port: p, dir: 'cli' })) : findActivePortsFromCache();

if (targetPorts.length === 0) {
  console.log("No AdsPower CDP ports found in C:\\.ADSPOWER_GLOBAL\\cache or passed via arguments.");
  console.log("Usage: node tools/test_adspower_cdp.mjs <port1> <port2> ...");
  process.exit(0);
}

console.log(`Connecting to ${targetPorts.length} AdsPower CDP instance(s)...`);

for (const { port, dir } of targetPorts) {
  try {
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    const contexts = browser.contexts();
    const pages = contexts[0]?.pages() || [];
    let page = pages[0];
    if (!page) {
      page = await contexts[0].newPage();
    }
    await page.goto('http://127.0.0.1:8765/');
    await page.waitForTimeout(500);
    const result = await page.evaluate(async () => {
      return {
        ads_power: await window.detect_ads_power(),
        multilogin: await window.detect_multilogin(),
        octo: await window.detect_octo(),
        dolphin_anty: await window.detect_dolphin_anty(),
        headless: await window.detect_headless()
      };
    });
    console.log(`[AdsPower Port ${port} (${dir})] =>`, JSON.stringify(result));
    // Disconnect without closing remote profile
  } catch (e) {
    console.error(`Port ${port} error:`, e.message);
  }
}
