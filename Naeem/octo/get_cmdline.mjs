import { execSync } from 'node:child_process';

const OCTO_API = 'http://127.0.0.1:58888';
const UUID = '422d1df421d54496ad7fcdf851259899';

async function getCmdLine(headless) {
  const startRes = await fetch(`${OCTO_API}/api/profiles/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID, headless, debug_port: true })
  });
  const data = await startRes.json();
  const pid = data.browser_pid;

  const script = `powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"ProcessId = ${pid}\\").CommandLine"`;
  const cmd = execSync(script).toString().trim();

  await fetch(`${OCTO_API}/api/profiles/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uuid: UUID })
  });

  return cmd;
}

async function main() {
  console.log('--- HEADLESS OCTIUM CMDLINE ---');
  const hl = await getCmdLine(true);
  console.log(hl);

  await new Promise(r => setTimeout(r, 3000));

  console.log('\n--- HEADED OCTIUM CMDLINE ---');
  const hd = await getCmdLine(false);
  console.log(hd);
}

main().catch(console.error);
