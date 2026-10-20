import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function test(hl) {
  const startRes = await fetch(OCTO_API + '/api/profiles/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: hl, debug_port: true })
  });
  const data = await startRes.json();
  const endpoint = data.ws_endpoint || ('http://127.0.0.1:' + data.debug_port);
  const browser = await chromium.connectOverCDP(endpoint);
  const page = await (browser.contexts()[0] || await browser.newContext()).newPage();

  // Test before resize
  const initial = await page.evaluate(() => ({
    ow: window.outerWidth, oh: window.outerHeight,
    iw: window.innerWidth, ih: window.innerHeight,
    diffW: window.outerWidth - window.innerWidth,
    diffH: window.outerHeight - window.innerHeight
  }));

  // Resize viewport to 1024x768
  await page.setViewportSize({ width: 1024, height: 768 });
  const afterResize = await page.evaluate(() => ({
    ow: window.outerWidth, oh: window.outerHeight,
    iw: window.innerWidth, ih: window.innerHeight,
    diffW: window.outerWidth - window.innerWidth,
    diffH: window.outerHeight - window.innerHeight
  }));

  await browser.close();
  await fetch(OCTO_API + '/api/profiles/stop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  return { initial, afterResize };
}

async function main() {
  console.log('Headless resize test:');
  console.log(await test(true));

  await new Promise(r => setTimeout(r, 3000));

  console.log('Headed resize test:');
  console.log(await test(false));
}

main().catch(console.error);
