import http from 'http';
import { execSync } from 'child_process';

function getListeningPorts() {
  const out = execSync('netstat -ano -p tcp', { encoding: 'utf8' });
  const lines = out.split('\n');
  const listening = [];
  const seen = new Set();

  for (const line of lines) {
    if (line.includes('LISTENING') && (line.includes('127.0.0.1:') || line.includes('0.0.0.0:'))) {
      const parts = line.trim().split(/\s+/);
      const addr = parts[1];
      const pid = parts[parts.length - 1];
      const port = parseInt(addr.split(':').pop(), 10);
      if (!seen.has(port)) {
        seen.add(port);
        listening.push({ port, pid });
      }
    }
  }
  return listening;
}

async function checkCDP(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/json/version`, { timeout: 1000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ port, ok: true, data: JSON.parse(data) });
        } catch {
          resolve({ port, ok: false });
        }
      });
    });
    req.on('error', () => resolve({ port, ok: false }));
    req.on('timeout', () => { req.destroy(); resolve({ port, ok: false }); });
  });
}

(async () => {
  console.log("Scanning local TCP ports for active Chrome DevTools Protocol (CDP) endpoints...");
  const listening = getListeningPorts();
  console.log(`Found ${listening.length} local listening ports. Checking for /json/version...`);

  let count = 0;
  for (const { port, pid } of listening) {
    const res = await checkCDP(port);
    if (res.ok) {
      count++;
      console.log(`\n[CDP Port ${port}] [PID ${pid}]`);
      console.log(`  Browser       : ${res.data.Browser || 'N/A'}`);
      console.log(`  Protocol      : ${res.data['Protocol-Version'] || 'N/A'}`);
      console.log(`  User-Agent    : ${res.data['User-Agent'] || 'N/A'}`);
      console.log(`  V8-Version    : ${res.data['V8-Version'] || 'N/A'}`);
      console.log(`  WebSocket URL : ${res.data.webSocketDebuggerUrl || 'N/A'}`);
    }
  }

  if (count === 0) {
    console.log("\nNo active CDP endpoints found among listening ports.");
  } else {
    console.log(`\nTotal active CDP instances discovered: ${count}`);
  }
})();
