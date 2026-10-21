import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function testIdle(page) {
  return await page.evaluate(async () => {
    const samples = [];
    for (let i = 0; i < 5; i++) {
      const res = await new Promise(resolve => {
        requestIdleCallback(deadline => {
          resolve({
            didTimeout: deadline.didTimeout,
            timeRemaining: Math.round(deadline.timeRemaining())
          });
        }, { timeout: 1000 });
      });
      samples.push(res);
      await new Promise(r => setTimeout(r, 50));
    }
    return samples;
  });
}

async function main() {
  console.log('Stock Headless:');
  const b1 = await chromium.launch({ headless: true });
  const p1 = await b1.newPage();
  await p1.goto('http://127.0.0.1:8765/');
  console.log(await testIdle(p1));
  await b1.close();

  console.log('Stock Headed:');
  const b2 = await chromium.launch({ headless: false });
  const p2 = await b2.newPage();
  await p2.goto('http://127.0.0.1:8765/');
  console.log(await testIdle(p2));
  await b2.close();

  console.log('Octo Headless:');
  let s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: true, debug_port: true })
  });
  let d = await s.json();
  let b3 = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  let p3 = await (b3.contexts()[0] || await b3.newContext()).newPage();
  await p3.goto('http://127.0.0.1:8765/');
  console.log(await testIdle(p3));
  await b3.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  await new Promise(r => setTimeout(r, 2000));

  console.log('Octo Headed:');
  s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless: false, debug_port: true })
  });
  d = await s.json();
  let b4 = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  let p4 = await (b4.contexts()[0] || await b4.newContext()).newPage();
  await p4.goto('http://127.0.0.1:8765/');
  console.log(await testIdle(p4));
  await b4.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });
}

main().catch(console.error);
