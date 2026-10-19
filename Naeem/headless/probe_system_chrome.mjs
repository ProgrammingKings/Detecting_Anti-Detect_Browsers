import http from 'node:http';
import { spawn } from 'node:child_process';

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const probeJs = `
(async function() {
  const data = {};
  
  // 1. Geometry
  data.outerWidth = window.outerWidth;
  data.outerHeight = window.outerHeight;
  data.innerWidth = window.innerWidth;
  data.innerHeight = window.innerHeight;
  data.screenX = window.screenX;
  data.screenY = window.screenY;
  
  // 2. Media / Pointer
  data.pointerFine = window.matchMedia('(pointer: fine)').matches;
  data.pointerNone = window.matchMedia('(pointer: none)').matches;
  data.hoverHover = window.matchMedia('(hover: hover)').matches;
  data.hoverNone = window.matchMedia('(hover: none)').matches;
  
  // 3. Permissions / Notifications
  data.notificationPermission = typeof Notification !== 'undefined' ? Notification.permission : 'none';
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const q = await navigator.permissions.query({ name: 'notifications' });
      data.permQuery = q.state;
    }
  } catch(e) {
    data.permQuery = e.message;
  }
  
  // 4. Chrome object
  data.hasChrome = 'chrome' in window;
  data.hasCsi = Boolean(window.chrome && typeof window.chrome.csi === 'function');
  data.hasApp = Boolean(window.chrome && typeof window.chrome.app === 'object');
  data.pluginsLength = navigator.plugins ? navigator.plugins.length : 0;
  
  // 5. Webdriver
  data.webdriver = navigator.webdriver;
  
  await fetch('/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
})();
`;

function runProbe(mode) {
  return new Promise((resolve, reject) => {
    let capturedData = null;
    const server = http.createServer((req, res) => {
      if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`<!DOCTYPE html><html><body><h1>Probing</h1><script>${probeJs}</script></body></html>`);
      } else if (req.url === '/report' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          res.writeHead(200);
          res.end('ok');
          capturedData = JSON.parse(body);
          cleanup();
          resolve(capturedData);
        });
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const url = `http://127.0.0.1:${port}/`;
      const args = [
        '--no-first-run',
        '--no-default-browser-check',
        '--user-data-dir=/tmp/chrome-probe-' + Date.now()
      ];
      if (mode === 'headless-new') {
        args.push('--headless=new');
      } else if (mode === 'headless-old') {
        args.push('--headless');
      }
      args.push(url);

      const proc = spawn(chromePath, args, { stdio: 'ignore' });
      
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timeout probing mode ${mode}`));
      }, 10000);

      function cleanup() {
        clearTimeout(timer);
        proc.kill('SIGKILL');
        server.close();
      }
    });
  });
}

async function main() {
  console.log('Testing System Google Chrome with --headless=new:');
  try {
    const resNew = await runProbe('headless-new');
    console.log(JSON.stringify(resNew, null, 2));
  } catch (e) {
    console.error('headless-new failed:', e.message);
  }

  console.log('\nTesting System Google Chrome with --headless (classic/shell):');
  try {
    const resOld = await runProbe('headless-old');
    console.log(JSON.stringify(resOld, null, 2));
  } catch (e) {
    console.error('headless-old failed:', e.message);
  }

  console.log('\nTesting System Google Chrome in Headed mode:');
  try {
    const resHeaded = await runProbe('headed');
    console.log(JSON.stringify(resHeaded, null, 2));
  } catch (e) {
    console.error('headed failed:', e.message);
  }
}

main().catch(console.error);
