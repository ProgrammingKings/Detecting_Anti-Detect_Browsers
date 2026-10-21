import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_2 = 'b4efb52df23644bb8ae7a1b70fc658b5';

async function test(headless) {
  let startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_2, headless, debug_port: true })
  });
  let data = await startRes.json();
  if (data?.code === 'profiles.already_started') {
    await fetch(`${OCTO_API}/api/profiles/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: UUID_2, force: true })
    });
    await new Promise(r => setTimeout(r, 2000));
    startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: UUID_2, headless, debug_port: true })
    });
    data = await startRes.json();
  }
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const page = await browser.newPage();
  const d = await page.evaluate(() => ({
    ow: window.outerWidth,
    oh: window.outerHeight,
    iw: window.innerWidth,
    ih: window.innerHeight,
    diffW: window.outerWidth - window.innerWidth,
    diffH: window.outerHeight - window.innerHeight,
    sx: window.screenX,
    sy: window.screenY
  }));
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_2 })
  });
  return d;
}

async function main() {
  console.log('Profile 2 Headless:', await test(true));
  await new Promise(r => setTimeout(r, 2000));
  console.log('Profile 2 Headed:', await test(false));
}

main().catch(console.error);
