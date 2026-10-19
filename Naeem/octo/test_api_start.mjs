async function checkApi() {
  const base = 'http://127.0.0.1:58888';
  
  // 1. Check active
  const activeRes = await fetch(base + '/api/profiles/active');
  const active = await activeRes.json();
  console.log('Active profiles:', active);

  // If there is an active profile, let's see its details
  if (active.length > 0) {
    const p = active[0];
    console.log(`Active profile UUID: ${p.uuid}, PID: ${p.browser_pid}`);
  }
}

checkApi().catch(console.error);
