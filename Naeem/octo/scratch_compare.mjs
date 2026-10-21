import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';

async function testPopups(headless, label) {
  let s = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless, debug_port: true })
  });
  let d = await s.json();
  let b = await chromium.connectOverCDP(d.ws_endpoint || `http://127.0.0.1:${d.debug_port}`);
  let p = (await b.contexts()[0]?.pages())[0] || await b.contexts()[0]?.newPage();
  await p.goto('http://127.0.0.1:8765/');

  const res = await p.evaluate(async () => {
    const out = {};
    
    // Test screen.isExtended
    out.isExtended = screen.isExtended;

    // Test presentation
    out.presentation = navigator.presentation?.defaultRequest;

    // Test window.open popup geometry
    try {
      const w = window.open('about:blank', '_blank', 'width=400,height=300');
      if (w) {
        out.popup = {
          ow: w.outerWidth,
          oh: w.outerHeight,
          iw: w.innerWidth,
          ih: w.innerHeight,
          diffW: w.outerWidth - w.innerWidth,
          diffH: w.outerHeight - w.innerHeight
        };
        w.close();
      } else {
        out.popup = 'blocked';
      }
    } catch (e) {
      out.popup = e.message;
    }

    // Test iframe geometry
    const ifr = document.createElement('iframe');
    ifr.style.width = '100px';
    ifr.style.height = '100px';
    document.body.appendChild(ifr);
    const iwin = ifr.contentWindow;
    out.iframe = {
      dpr: iwin.devicePixelRatio,
      ow: iwin.outerWidth,
      oh: iwin.outerHeight,
      iw: iwin.innerWidth,
      ih: iwin.innerHeight
    };
    ifr.remove();

    // Test matchMedia display-mode
    out.displayModeStandalone = matchMedia('(display-mode: standalone)').matches;
    out.displayModeBrowser = matchMedia('(display-mode: browser)').matches;

    // Test Notification.maxActions
    out.maxActions = Notification.maxActions;

    return out;
  });

  await b.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1 })
  });

  console.log(label, res);
}

async function run() {
  await testPopups(true, 'OCTO_HEADLESS:');
  await new Promise(r => setTimeout(r, 2000));
  await testPopups(false, 'OCTO_HEADED:');
}

run().catch(console.error);
