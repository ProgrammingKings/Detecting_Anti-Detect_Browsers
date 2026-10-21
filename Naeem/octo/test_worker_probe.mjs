import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function test(headless) {
  const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless, debug_port: true })
  });
  const data = await startRes.json();
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const page = await browser.newPage();
  const result = await page.evaluate(async () => {
    const code = `
      self.onmessage = async () => {
        let notif = 'none';
        try { notif = typeof Notification !== 'undefined' ? Notification.permission : 'undefined'; } catch(e){ notif = e.message; }
        self.postMessage({
          userAgent: navigator.userAgent,
          webdriver: navigator.webdriver,
          notif,
          deviceMemory: navigator.deviceMemory,
          hardwareConcurrency: navigator.hardwareConcurrency,
          language: navigator.language,
          languages: navigator.languages
        });
      };
    `;
    const b = new Blob([code], { type: 'application/javascript' });
    const u = URL.createObjectURL(b);
    const w = new Worker(u);
    return new Promise(r => {
      w.onmessage = e => {
        w.terminate();
        URL.revokeObjectURL(u);
        r(e.data);
      };
      w.postMessage(1);
    });
  });
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });
  return result;
}

async function main() {
  console.log('Worker in Octo Headless:');
  console.log(await test(true));
  await new Promise(r => setTimeout(r, 2000));
  console.log('Worker in Octo Headed:');
  console.log(await test(false));
}

main().catch(console.error);
