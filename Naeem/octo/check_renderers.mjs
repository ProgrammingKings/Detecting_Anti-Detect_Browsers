
import { execSync } from 'node:child_process';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function checkRenderers(headless) {
  const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless, debug_port: true })
  });
  const data = await startRes.json();
  const pid = data.browser_pid;
  await new Promise(r => setTimeout(r, 2500));

  const ps = `powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.ParentProcessId -eq ${pid} } | ForEach-Object { $_.CommandLine }"`;
  const out = execSync(ps).toString();

  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  return out;
}

async function run() {
  console.log('=== HEADLESS RENDERERS ===');
  console.log(await checkRenderers(true));

  await new Promise(r => setTimeout(r, 3000));

  console.log('=== HEADED RENDERERS ===');
  console.log(await checkRenderers(false));
}

run().catch(console.error);
