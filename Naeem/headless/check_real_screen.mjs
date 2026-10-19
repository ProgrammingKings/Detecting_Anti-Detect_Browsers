import http from 'node:http';
import { spawn } from 'node:child_process';

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function testDirectChrome(headlessArg) {
  return new Promise((resolve) => {
    let captured = null;
    let proc = null;
    const server = http.createServer((req, res) => {
      if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`<!DOCTYPE html><html><body><script>
          fetch('/data', {
            method: 'POST',
            body: JSON.stringify({
              outerW: window.outerWidth,
              outerH: window.outerHeight,
              innerW: window.innerWidth,
              innerH: window.innerHeight,
              screenW: screen.width,
              screenH: screen.height,
              availW: screen.availWidth,
              availH: screen.availHeight,
              availTop: screen.availTop,
              availLeft: screen.availLeft,
              colorDepth: screen.colorDepth,
              screenX: window.screenX,
              screenY: window.screenY,
              fullscreen: Boolean(document.fullscreenElement || document.webkitFullscreenElement),
              notifPerm: typeof Notification !== 'undefined' ? Notification.permission : null,
              hasChrome: 'chrome' in window
            })
          });
        </script></body></html>`);
      } else if (req.url === '/data') {
        let b = '';
        req.on('data', c => b += c);
        req.on('end', () => {
          res.end('ok');
          captured = JSON.parse(b);
          if (proc) proc.kill();
          server.close(() => resolve(captured));
        });
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const args = [
        headlessArg,
        '--no-first-run',
        '--no-default-browser-check',
        '--user-data-dir=/tmp/real-chrome-test-' + Date.now(),
        `http://127.0.0.1:${port}/`
      ];
      proc = spawn(chromePath, args);
      setTimeout(() => {
        if (proc) proc.kill();
        server.close(() => resolve(captured));
      }, 7000);
    });
  });
}

async function main() {
  console.log('Testing Real Chrome with --headless=new:');
  const resNew = await testDirectChrome('--headless=new');
  console.log(resNew);

  console.log('\nTesting Real Chrome with --headless (old):');
  const resOld = await testDirectChrome('--headless');
  console.log(resOld);
}

main().catch(console.error);
