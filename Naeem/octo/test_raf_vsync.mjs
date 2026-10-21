import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';
const UUID_2 = 'b4efb52df23644bb8ae7a1b70fc658b5';

async function measureRaf(page) {
  return await page.evaluate(async () => {
    // Measure time to complete 2 successive requestAnimationFrame calls
    return await new Promise(resolve => {
      const t0 = performance.now();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const elapsed = performance.now() - t0;
          resolve({ elapsed: Math.round(elapsed * 10) / 10 });
        });
      });
    });
  });
}

async function main() {
  console.log('Stock Headless:');
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  await p1.goto('http://127.0.0.1:8765/');
  console.log(await measureRaf(p1));
  await b1.close();

  console.log('Stock Headed:');
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  await p2.goto('http://127.0.0.1:8765/');
  console.log(await measureRaf(p2));
  await b2.close();

  console.log('Octo P1 Headless:');
  let s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless: true, debug_port: true })
  });
  let d = await s.json();
  let b = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  let p = await (b.contexts()[0] || await b.newContext()).newPage();
  await p.goto('http://127.0.0.1:8765/');
  console.log(await measureRaf(p));
  await b.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid: UUID_1 }) });

  console.log('Octo P1 Headed:');
  await new Promise(r => setTimeout(r, 2000));
  s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless: false, debug_port: true })
  });
  d = await s.json();
  b = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  p = await (b.contexts()[0] || await b.newContext()).newPage();
  await p.goto('http://127.0.0.1:8765/');
  console.log(await measureRaf(p));
  await b.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uuid: UUID_1 }) });
}

main().catch(console.error);
