import { chromium } from 'playwright';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID_1 = '422d1df421d54496ad7fcdf851259899';

async function getFullDump(page) {
  return await page.evaluate(async () => {
    const dump = {};

    // 1. All window properties and types
    dump.windowKeys = Object.getOwnPropertyNames(window);
    dump.windowValues = {};
    for (const k of dump.windowKeys) {
      try {
        const val = window[k];
        const t = typeof val;
        if (t === 'number' || t === 'boolean' || t === 'string' || val === null || val === undefined) {
          dump.windowValues[k] = val;
        } else if (t === 'function') {
          dump.windowValues[k] = 'function ' + val.name;
        } else {
          dump.windowValues[k] = '[object ' + (val.constructor?.name || typeof val) + ']';
        }
      } catch (e) {
        dump.windowValues[k] = 'error: ' + e.message;
      }
    }

    // 2. All navigator properties
    dump.nav = {};
    for (const k of Object.getOwnPropertyNames(Navigator.prototype)) {
      try {
        const val = navigator[k];
        dump.nav[k] = typeof val === 'object' && val !== null ? (val.length !== undefined ? val.length : Object.keys(val)) : val;
      } catch (e) {
        dump.nav[k] = 'error: ' + e.message;
      }
    }

    // 3. Screen
    dump.screen = {};
    for (const k of Object.getOwnPropertyNames(Screen.prototype)) {
      try { dump.screen[k] = screen[k]; } catch (e) { dump.screen[k] = e.message; }
    }

    // 4. Document
    dump.doc = {};
    for (const k of Object.getOwnPropertyNames(Document.prototype)) {
      try {
        const val = document[k];
        if (typeof val !== 'function' && typeof val !== 'object') {
          dump.doc[k] = val;
        }
      } catch (e) {
        dump.doc[k] = e.message;
      }
    }

    // 5. CSS Media Features (all possible)
    const mediaFeatures = [
      'color', 'color-index', 'aspect-ratio', 'device-aspect-ratio',
      'device-height', 'device-width', 'grid', 'height', 'width',
      'hover', 'any-hover', 'pointer', 'any-pointer', 'monochrome',
      'orientation', 'resolution', 'scan', 'update', 'overflow-block',
      'overflow-inline', 'color-gamut', 'display-mode', 'prefers-color-scheme',
      'prefers-reduced-motion', 'prefers-contrast', 'prefers-reduced-transparency',
      'prefers-reduced-data', 'forced-colors', 'inverted-colors', 'dynamic-range',
      'video-dynamic-range', 'scripting'
    ];
    dump.media = {};
    for (const mf of mediaFeatures) {
      dump.media[mf] = {
        none: window.matchMedia(`(${mf}: none)`).matches,
        hover: window.matchMedia(`(${mf}: hover)`).matches,
        fine: window.matchMedia(`(${mf}: fine)`).matches,
        coarse: window.matchMedia(`(${mf}: coarse)`).matches,
        browser: window.matchMedia(`(${mf}: browser)`).matches,
        fullscreen: window.matchMedia(`(${mf}: fullscreen)`).matches,
        standalone: window.matchMedia(`(${mf}: standalone)`).matches,
        minimalUi: window.matchMedia(`(${mf}: minimal-ui)`).matches,
        windowControlsOverlay: window.matchMedia(`(${mf}: window-controls-overlay)`).matches,
        fast: window.matchMedia(`(${mf}: fast)`).matches,
        slow: window.matchMedia(`(${mf}: slow)`).matches,
        active: window.matchMedia(`(${mf}: active)`).matches,
        inverted: window.matchMedia(`(${mf}: inverted)`).matches,
        srgb: window.matchMedia(`(${mf}: srgb)`).matches,
        p3: window.matchMedia(`(${mf}: p3)`).matches,
        rec2020: window.matchMedia(`(${mf}: rec2020)`).matches,
        standard: window.matchMedia(`(${mf}: standard)`).matches,
        high: window.matchMedia(`(${mf}: high)`).matches,
        light: window.matchMedia(`(${mf}: light)`).matches,
        dark: window.matchMedia(`(${mf}: dark)`).matches,
        enabled: window.matchMedia(`(${mf}: enabled)`).matches,
        initialOnly: window.matchMedia(`(${mf}: initial-only)`).matches
      };
    }

    // 6. FontCache / CSS system fonts
    dump.sysFonts = {};
    const div = document.createElement('div');
    document.body.appendChild(div);
    for (const fontKw of ['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar']) {
      div.style.font = fontKw;
      const cs = window.getComputedStyle(div);
      dump.sysFonts[fontKw] = {
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        lineHeight: cs.lineHeight,
        fontStyle: cs.fontStyle,
        fontWeight: cs.fontWeight
      };
    }
    div.remove();

    // 7. System CSS Colors
    dump.sysColors = {};
    const divCol = document.createElement('div');
    document.body.appendChild(divCol);
    const colorKws = [
      'ActiveText', 'ButtonBorder', 'ButtonFace', 'ButtonText', 'Canvas',
      'CanvasText', 'Field', 'FieldText', 'GrayText', 'Highlight',
      'HighlightText', 'LinkText', 'Mark', 'MarkText', 'VisitedText'
    ];
    for (const c of colorKws) {
      divCol.style.color = c;
      dump.sysColors[c] = window.getComputedStyle(divCol).color;
    }
    divCol.remove();

    // 8. Element sizes & scrollbars
    dump.scrollbars = {
      clientWidth: document.documentElement.clientWidth,
      clientHeight: document.documentElement.clientHeight,
      offsetWidth: document.documentElement.offsetWidth,
      offsetHeight: document.documentElement.offsetHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY
    };

    return dump;
  });
}

async function runDump(headless) {
  let startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1, headless, debug_port: true })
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
      body: JSON.stringify({ uuid: UUID_1, headless, debug_port: true })
    });
    data = await startRes.json();
  }
  const endpoint = data.ws_endpoint || `http://127.0.0.1:${data.debug_port}`;
  const browser = await chromium.connectOverCDP(endpoint);
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8765/');
  const dump = await getFullDump(page);
  await browser.close();
  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID_1 })
  });
  return dump;
}

async function main() {
  console.log('Collecting Headless dump...');
  const hl = await runDump(true);
  await new Promise(r => setTimeout(r, 2000));
  console.log('Collecting Headed dump...');
  const hd = await runDump(false);

  console.log('\n================ EXHAUSTIVE DIFFERENCES ================');
  function findDiffs(a, b, path = '') {
    const allKeys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of allKeys) {
      const curPath = path ? `${path}.${k}` : k;
      const vA = a ? a[k] : undefined;
      const vB = b ? b[k] : undefined;
      if (typeof vA === 'object' && vA !== null && typeof vB === 'object' && vB !== null) {
        findDiffs(vA, vB, curPath);
      } else if (vA !== vB) {
        console.log(`[DIFF] ${curPath}:`);
        console.log(`   Headless: ${JSON.stringify(vA)}`);
        console.log(`   Headed:   ${JSON.stringify(vB)}`);
      }
    }
  }
  findDiffs(hl, hd);
}

main().catch(console.error);
