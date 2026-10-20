import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

let captureCount = 0;

const inspectorHtml = `
<!DOCTYPE html>
<html>
<head>
  <title>Octo Profile Multi-Inspector</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; background: #0f172a; color: #f8fafc; text-align: center; }
    .card { background: #1e293b; padding: 30px; border-radius: 12px; max-width: 650px; margin: 0 auto; box-shadow: 0 4px 20px rgba(0,0,0,0.5); }
    h1 { color: #38bdf8; margin-bottom: 10px; font-size: 24px; }
    p { font-size: 15px; color: #94a3b8; }
    #status { margin-top: 20px; font-weight: bold; font-size: 18px; color: #fbbf24; }
    .badge { display: inline-block; background: #334155; padding: 4px 10px; border-radius: 6px; font-size: 12px; color: #38bdf8; margin: 4px; }
    #details { text-align: left; background: #0f172a; padding: 15px; border-radius: 8px; margin-top: 20px; font-family: monospace; font-size: 12px; color: #e2e8f0; max-height: 250px; overflow-y: auto; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Octo Profile Multi-Inspector</h1>
    <p>Automatically detecting and recording profile fingerprint...</p>
    <div id="status">Probing profile...</div>
    <div id="details">Waiting for data...</div>
  </div>

  <script>
    (async function() {
      const status = document.getElementById('status');
      const details = document.getElementById('details');
      try {
        const dump = {
          capturedAt: new Date().toISOString()
        };

        // 1. Screen & Window Metrics
        dump.screenValues = {
          width: screen.width,
          height: screen.height,
          availWidth: screen.availWidth,
          availHeight: screen.availHeight,
          availLeft: screen.availLeft,
          availTop: screen.availTop,
          colorDepth: screen.colorDepth,
          pixelDepth: screen.pixelDepth,
          isExtended: screen.isExtended,
          orientationType: screen.orientation ? screen.orientation.type : null,
          orientationAngle: screen.orientation ? screen.orientation.angle : null
        };

        dump.windowValues = {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          outerWidth: window.outerWidth,
          outerHeight: window.outerHeight,
          screenX: window.screenX,
          screenY: window.screenY,
          screenLeft: window.screenLeft,
          screenTop: window.screenTop,
          devicePixelRatio: window.devicePixelRatio
        };

        // 2. Client Hints & High Entropy
        if (navigator.userAgentData) {
          dump.userAgentData = {
            brands: navigator.userAgentData.brands,
            mobile: navigator.userAgentData.mobile,
            platform: navigator.userAgentData.platform
          };
          try {
            dump.highEntropy = await navigator.userAgentData.getHighEntropyValues([
              'architecture', 'bitness', 'model', 'platform', 'platformVersion', 'fullVersionList', 'wow64'
            ]);
          } catch(e) { dump.highEntropy = e.message; }
        } else {
          dump.userAgentData = null;
          dump.highEntropy = null;
        }

        // 3. WebRTC SDP & Candidates
        dump.webrtc = { sdp: null, candidates: [], error: null };
        try {
          const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
          });
          pc.onicecandidate = (e) => {
            if (e.candidate) dump.webrtc.candidates.push(e.candidate.candidate);
          };
          pc.createDataChannel('probe');
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          dump.webrtc.sdp = offer.sdp;
          await new Promise(r => setTimeout(r, 600));
          pc.close();
        } catch(e) {
          dump.webrtc.error = e.message;
        }

        // 4. Standard Nav Properties
        dump.nav = {
          userAgent: navigator.userAgent,
          appVersion: navigator.appVersion,
          platform: navigator.platform,
          vendor: navigator.vendor,
          languages: navigator.languages,
          language: navigator.language,
          webdriver: navigator.webdriver,
          hardwareConcurrency: navigator.hardwareConcurrency,
          deviceMemory: navigator.deviceMemory,
          cookieEnabled: navigator.cookieEnabled,
          maxTouchPoints: navigator.maxTouchPoints
        };

        // 5. Iframe Divergence
        const frame = document.createElement('iframe');
        frame.style.display = 'none';
        document.body.appendChild(frame);
        dump.iframeDivergence = {};
        try {
          const subNav = frame.contentWindow.navigator;
          const props = ['platform', 'languages', 'language', 'hardwareConcurrency', 'deviceMemory', 'webdriver', 'vendor'];
          for (const p of props) {
            dump.iframeDivergence[p] = {
              top: navigator[p],
              sub: subNav[p],
              match: JSON.stringify(navigator[p]) === JSON.stringify(subNav[p])
            };
          }
        } finally {
          frame.remove();
        }

        // 6. Chrome Object & Methods
        dump.hasChrome = 'chrome' in window;
        dump.chromeKeys = window.chrome ? Object.getOwnPropertyNames(window.chrome) : [];
        if (window.chrome) {
          try { dump.chromeCsi = typeof window.chrome.csi === 'function' ? window.chrome.csi() : 'not_fn'; } catch(e) { dump.chromeCsi = e.message; }
          try { dump.chromeLoadTimes = typeof window.chrome.loadTimes === 'function' ? window.chrome.loadTimes() : 'not_fn'; } catch(e) { dump.chromeLoadTimes = e.message; }
        }

        // 7. Navigator Prototype Descriptors
        dump.navDescriptors = {};
        for (const prop of ['platform', 'userAgent', 'appVersion', 'vendor', 'languages', 'language', 'webdriver', 'hardwareConcurrency', 'deviceMemory']) {
          const desc = Object.getOwnPropertyDescriptor(Navigator.prototype, prop);
          if (desc) {
            dump.navDescriptors[prop] = {
              configurable: desc.configurable,
              enumerable: desc.enumerable,
              hasGetter: typeof desc.get === 'function',
              getterToString: desc.get ? desc.get.toString() : null
            };
            if (desc.get) {
              try { desc.get.call({}); dump.navDescriptors[prop].illegalCall = 'did_not_throw'; } catch(err) { dump.navDescriptors[prop].illegalCall = err.message; }
            }
          } else {
            dump.navDescriptors[prop] = 'NO_DESC';
          }
        }

        // 8. ClientRects Noise Analysis
        const span = document.createElement('span');
        span.textContent = 'OctoDetector-Testing-Subpixel-Noise-ABCxyz123';
        span.style.font = '12.34px Arial';
        document.body.appendChild(span);
        const rectSamples = [];
        for (let i = 0; i < 20; i++) {
          const r = span.getBoundingClientRect();
          rectSamples.push([r.width, r.height, r.x, r.y]);
        }
        span.remove();
        dump.clientRectsSamples = rectSamples;

        // 9. Dedicated Web Worker Divergence
        try {
          const workerCode = "self.onmessage = async () => {" +
            "  let uad = null;" +
            "  if (navigator.userAgentData) {" +
            "    try {" +
            "      uad = await navigator.userAgentData.getHighEntropyValues(['platform', 'platformVersion', 'architecture', 'bitness']);" +
            "    } catch(e) { uad = e.message; }" +
            "  }" +
            "  self.postMessage({" +
            "    platform: navigator.platform," +
            "    userAgent: navigator.userAgent," +
            "    hardwareConcurrency: navigator.hardwareConcurrency," +
            "    deviceMemory: navigator.deviceMemory," +
            "    userAgentData: uad" +
            "  });" +
            "};";
          const blob = new Blob([workerCode], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          const worker = new Worker(url);
          dump.workerData = await new Promise((res) => {
            const tm = setTimeout(() => { worker.terminate(); res('timeout'); }, 1500);
            worker.onmessage = (e) => {
              clearTimeout(tm);
              worker.terminate();
              URL.revokeObjectURL(url);
              res(e.data);
            };
            worker.postMessage('ping');
          });
        } catch(e) {
          dump.workerData = 'error: ' + e.message;
        }

        // 10. Plugins & MimeTypes
        dump.plugins = {
          count: navigator.plugins.length,
          names: Array.from(navigator.plugins).map(p => p.name),
          pdfViewerEnabled: navigator.pdfViewerEnabled
        };

        // 11. Date & Intl
        const d = new Date();
        dump.date = {
          timezoneOffset: d.getTimezoneOffset(),
          resolvedTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          dateString: d.toString(),
          locale: Intl.DateTimeFormat().resolvedOptions().locale,
          calendar: Intl.DateTimeFormat().resolvedOptions().calendar,
          numberingSystem: Intl.DateTimeFormat().resolvedOptions().numberingSystem
        };

        // 12. Performance & Memory
        dump.perfMemory = performance.memory ? {
          jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
          totalJSHeapSize: performance.memory.totalJSHeapSize,
          usedJSHeapSize: performance.memory.usedJSHeapSize
        } : null;

        // 13. Chrome App & Runtime Details
        dump.chromeAppDetails = window.chrome && window.chrome.app ? Object.getOwnPropertyNames(window.chrome.app) : null;
        dump.hasChromeRuntime = window.chrome ? ('runtime' in window.chrome) : false;

        // 14. Full High Entropy (including formFactors)
        if (navigator.userAgentData) {
          try {
            dump.fullHighEntropy = await navigator.userAgentData.getHighEntropyValues([
              'architecture', 'bitness', 'formFactors', 'fullVersionList', 'mobile', 'model', 'platform', 'platformVersion', 'wow64'
            ]);
          } catch(e) { dump.fullHighEntropy = 'err: ' + e.message; }
        }

        // 15. CSS System Fonts
        const testEl = document.createElement('div');
        document.body.appendChild(testEl);
        dump.cssSystemFonts = {};
        for (const f of ['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar']) {
          testEl.style.font = f;
          const cs = getComputedStyle(testEl);
          dump.cssSystemFonts[f] = { family: cs.fontFamily, size: cs.fontSize };
        }
        testEl.remove();

        // 16. Permissions Notification
        try {
          if (navigator.permissions && typeof navigator.permissions.query === 'function') {
            const perm = await navigator.permissions.query({ name: 'notifications' });
            dump.notificationPermission = perm ? perm.state : null;
          }
        } catch(e) { dump.notificationPermission = 'err: ' + e.message; }

        // 17. Performance & Navigation
        const navEntries = performance.getEntriesByType('navigation');
        dump.navTiming = navEntries.length > 0 ? {
          type: navEntries[0].type,
          startTime: navEntries[0].startTime,
          domInteractive: navEntries[0].domInteractive,
          domComplete: navEntries[0].domComplete
        } : null;

        // Post to server
        const res = await fetch('/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dump)
        });

        const resData = await res.json();
        if (res.ok) {
          status.textContent = 'DONE: Profile ' + resData.savedAs + ' successfully saved!';
          status.style.color = '#4ade80';
          details.textContent = JSON.stringify({
            savedAs: resData.savedAs,
            platform: dump.nav.platform,
            uaPlatform: dump.userAgentData?.platform,
            platformVersion: dump.highEntropy?.platformVersion,
            screen: dump.screenValues.width + 'x' + dump.screenValues.height,
            outerWindow: dump.windowValues.outerWidth + 'x' + dump.windowValues.outerHeight,
            innerWindow: dump.windowValues.innerWidth + 'x' + dump.windowValues.innerHeight,
            webrtcCandidates: dump.webrtc.candidates.length,
            timezone: dump.date.resolvedTimezone
          }, null, 2);
        } else {
          status.textContent = 'Error: ' + res.status;
          status.style.color = '#ef4444';
        }
      } catch(err) {
        status.textContent = 'Probing error: ' + err.message;
        status.style.color = '#ef4444';
      }
    })();
  </script>
</body>
</html>
`;

export function startInspectorServer(port = 8766) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      if (req.url === '/' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(inspectorHtml);
      } else if (req.url === '/report' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
          captureCount++;
          const filename = `profile_${Date.now()}_${captureCount}.json`;
          const outPath = path.join('/Users/n/Projects/anti-detect-browser-starter-kit/Naeem/octo/profiles', filename);
          const latestPath = path.join('/Users/n/Projects/anti-detect-browser-starter-kit/Naeem/octo/live_octo_dump_v2.json');
          
          try {
            const parsed = JSON.parse(body);
            parsed.fileId = filename;
            fs.writeFileSync(outPath, JSON.stringify(parsed, null, 2), 'utf8');
            fs.writeFileSync(latestPath, JSON.stringify(parsed, null, 2), 'utf8');
            console.log(`\n>>> [SUCCESS] Captured profile #${captureCount} to ${filename}! <<<\n`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, savedAs: filename, count: captureCount }));
          } catch(err) {
            console.error('Failed to write profile dump:', err);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end('{"error":"Failed to save"}');
          }
        });
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    server.listen(port, '0.0.0.0', () => {
      console.log(`Octo In-Depth Inspector listening at http://127.0.0.1:${port}/`);
      resolve(server);
    });
  });
}

if (process.argv[1] && process.argv[1].endsWith('octo_inspector_server.mjs')) {
  startInspectorServer(8766);
}
