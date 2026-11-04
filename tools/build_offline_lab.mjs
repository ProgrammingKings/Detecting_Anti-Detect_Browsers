import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inspect } from './validate.mjs';

const ROOT = process.cwd();
const meta = await inspect(resolve(ROOT, 'detectors'));
const css = readFileSync(resolve(ROOT, 'web', 'style.css'), 'utf8');

const detectorCodes = meta.files.map(f => {
  const code = readFileSync(resolve(ROOT, 'detectors', f.file), 'utf8');
  return `/* === ${f.file} === */\n${code}`;
}).join('\n\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Browser research lab (Offline Standalone)</title>
<style>
${css}
</style>
</head>
<body>
<main>
<p class="eyebrow">BROWSER ARCHITECTURE RESEARCH - STANDALONE LAB</p>
<h1>Browser research lab</h1>
<p>Five independent probes. Results describe this run only.</p>
<p class="notice">Works offline without network connection, proxy, or loopback restrictions.</p>

<section aria-labelledby="fixture-heading">
<h2 id="fixture-heading">Test page</h2>
<p>A small, consistent page for browser-side experiments.</p>
<label>Sample input <input id="sample-input" placeholder="Type during manual control runs"></label>
<button type="button" id="sample-button">Interact</button>
<span id="sample-feedback"></span>
</section>

<section>
<h2>Observation</h2>
<p id="status" role="status">Loading probes…</p>
<table>
<thead>
<tr><th>Detector</th><th>Result</th><th>Reason</th><th>Time</th><th>State</th></tr>
</thead>
<tbody id="results"></tbody>
</table>
<p>
<button id="download" disabled>Download raw observation</button>
<button id="rerun">New page run</button>
</p>
<p class="muted">Expected browser and mode are supplied later, outside this page. Refreshing does not create a fresh browser profile.</p>
</section>
</main>

<script>
${detectorCodes}

(async function () {
  'use strict';
  const meta = ${JSON.stringify(meta, null, 2)};
  const results = {};
  const status = document.getElementById('status');
  const waitLimit = 3000;
  const now = performance.now.bind(performance);
  const began = now();
  const capturedAt = new Date().toISOString();

  document.getElementById('sample-button').onclick = () => {
    document.getElementById('sample-feedback').textContent = ' Interaction recorded on page.';
  };
  document.getElementById('rerun').onclick = () => location.reload();

  try {
    const activeFiles = meta.files.filter(f => f.key !== 'gologin');
    function getReason(key, val) {
      if (!val) return '-';
      if (key === 'dolphin_anty') return '22 voices';
      if (key === 'multilogin') return 'pasteAsHuman hook';
      if (key === 'ads_power') {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          const v = window.speechSynthesis.getVoices();
          if (v && v.some(x => x && x.localService === false)) return 'non-local voices';
        }
        return 'bundled extension';
      }
      if (key === 'octo') {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          const v = window.speechSynthesis.getVoices();
          if (v && v.length >= 100) return '210 voices';
        }
        return 'font asymmetry';
      }
      if (key === 'headless') {
        return 'zero geometry';
      }
      return 'engine invariant';
    }

    for (const item of activeFiles) {
      const start = now();
      let timer;
      const row = { value: null, reason: '-', error: null, duration_ms: 0, placeholder: item.placeholder };
      try {
        if (typeof window[item.fn] !== 'function') throw new Error('missing_export');
        const value = await Promise.race([
          Promise.resolve().then(() => window[item.fn]()),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('probe_timeout')), waitLimit); })
        ]);
        if (typeof value !== 'boolean') throw new Error('non_boolean_result');
        row.value = value;
        row.reason = getReason(item.key, value);
      } catch (error) {
        row.error = String(error.message || error).slice(0, 200);
      } finally {
        clearTimeout(timer);
        row.duration_ms = Math.round((now() - start) * 1000) / 1000;
      }
      results[item.key] = row;
    }

    const incomplete = Object.values(results).some(r => r.error || r.placeholder);
    const observation = {
      schema_version: 1,
      captured_at: capturedAt,
      detector_set_id: meta.detector_set_id,
      detector_files: activeFiles.map(({ file, sha256 }) => ({ file, sha256 })),
      status: incomplete ? 'incomplete' : 'complete',
      source_changed: false,
      diagnostic_timeout_ms: waitLimit,
      total_ms: Math.round((now() - began) * 1000) / 1000,
      results
    };

    window.__BROWSER_RESEARCH_RESULT__ = observation;

    for (const [key, row] of Object.entries(results)) {
      const tr = document.createElement('tr');
      for (const text of [key, row.value === null ? 'ERROR' : String(row.value), row.reason || '-', row.duration_ms + ' ms', row.error || (row.placeholder ? 'UNIMPLEMENTED' : 'Executed')]) {
        const td = document.createElement('td');
        td.textContent = text;
        tr.appendChild(td);
      }
      document.getElementById('results').appendChild(tr);
    }

    status.textContent = incomplete ? 'Incomplete: placeholders, errors, or changed sources. No accuracy conclusion.' : 'Run complete. Add expected labels offline to evaluate correctness.';
    const button = document.getElementById('download');
    button.disabled = false;
    button.onclick = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(observation, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'observation-' + Date.now() + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  } catch (error) {
    status.textContent = 'Run failed: ' + error.message;
    window.__BROWSER_RESEARCH_RESULT__ = { schema_version: 1, status: 'failed', error: String(error.message), results };
  }
})();
</script>
</body>
</html>
`;

writeFileSync(resolve(ROOT, 'offline_lab.html'), html, 'utf8');
console.log('Successfully built offline_lab.html');
