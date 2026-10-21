import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';

async function probeControls(page) {
  return await page.evaluate(() => {
    const res = {};

    // 1. Checkbox metrics
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    document.body.appendChild(cb);
    const cbStyle = window.getComputedStyle(cb);
    const cbRect = cb.getBoundingClientRect();
    res.checkbox = {
      w: cbRect.width,
      h: cbRect.height,
      appearance: cbStyle.appearance,
      accentColor: cbStyle.accentColor,
      borderRadius: cbStyle.borderRadius
    };
    cb.remove();

    // 2. Select metrics
    const sel = document.createElement('select');
    sel.innerHTML = '<option>Test Option</option>';
    document.body.appendChild(sel);
    const selRect = sel.getBoundingClientRect();
    const selStyle = window.getComputedStyle(sel);
    res.select = {
      w: selRect.width,
      h: selRect.height,
      padding: selStyle.padding,
      font: selStyle.font,
      color: selStyle.color,
      backgroundColor: selStyle.backgroundColor
    };
    sel.remove();

    // 3. Button metrics
    const btn = document.createElement('button');
    btn.textContent = 'Submit';
    document.body.appendChild(btn);
    const btnRect = btn.getBoundingClientRect();
    const btnStyle = window.getComputedStyle(btn);
    res.button = {
      w: btnRect.width,
      h: btnRect.height,
      padding: btnStyle.padding,
      backgroundColor: btnStyle.backgroundColor,
      border: btnStyle.border
    };
    btn.remove();

    // 4. Scrollbar width
    const outer = document.createElement('div');
    outer.style.visibility = 'hidden';
    outer.style.overflow = 'scroll';
    document.body.appendChild(outer);
    const inner = document.createElement('div');
    outer.appendChild(inner);
    res.scrollbarWidth = outer.offsetWidth - inner.offsetWidth;
    outer.remove();

    // 5. High Entropy Client Hints
    return res;
  });
}

async function runFor(hl) {
  let startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless: hl, debug_port: true })
  });
  let data = await startRes.json();
  if (data?.code === 'profiles.already_started') {
    await fetch(`${OCTO_API}/api/profiles/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: UUID_1, force: true })
    });
    await new Promise(r => setTimeout(r, 2000));
    startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uuid: UUID_1, headless: hl, debug_port: true })
    });
    data = await startRes.json();
  }
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const res = await probeControls(page);
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1 })
  });
  return res;
}

async function main() {
  console.log('Headless controls:', JSON.stringify(await runFor(true), null, 2));
  await new Promise(r => setTimeout(r, 2000));
  console.log('Headed controls:', JSON.stringify(await runFor(false), null, 2));
}

main().catch(console.error);
