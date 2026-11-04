/* Harness only. Never copy this file into a detector submission. */
(async function () {
  'use strict';
  const results = {};
  const status = document.getElementById('status');
  const waitLimit = 3000; // Diagnostic timeout, not an official execution budget.
  const now = performance.now.bind(performance);
  const began = now();
  const capturedAt = new Date().toISOString();
  document.getElementById('sample-button').onclick = () => { document.getElementById('sample-feedback').textContent = ' Interaction recorded on page.'; };
  document.getElementById('rerun').onclick = () => location.reload();
  function load(file) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/detectors/' + file;
      const runtimeError = event => { if (event.filename === script.src) { cleanup(); reject(new Error('script_execution_failed')); } };
      const cleanup = () => { clearTimeout(timer); window.removeEventListener('error', runtimeError); };
      const timer = setTimeout(() => { cleanup(); reject(new Error('script_load_timeout')); }, waitLimit);
      window.addEventListener('error', runtimeError);
      script.onload = () => { cleanup(); resolve(); };
      script.onerror = () => { cleanup(); reject(new Error('script_load_failed')); };
      document.head.appendChild(script);
    });
  }
  try {
    const response = await fetch('/meta.json', { cache: 'no-store' });
    const manifest = await response.json();
    if (!response.ok || !manifest.ok || manifest.files.length !== 6) throw new Error('Detector contract is invalid. Run npm run check.');
    // Load every file before calling any exported detector, keeping definitions comparable.
    const loadErrors = {};
    for (const item of manifest.files) {
      try { await load(item.file); } catch (error) { loadErrors[item.key] = error.message; }
    }
    function getReason(key, val) {
      if (!val) return '-';
      if (key === 'dolphin_anty') return '22 voices';
      if (key === 'multilogin') {
        const isGecko = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-moz-appearance: none');
        if (isGecko) return 'gecko shim';
        if (typeof document !== 'undefined' && typeof document.queryCommandSupported === 'function' && document.queryCommandSupported('pasteAsHuman')) {
          return 'pasteAsHuman hook';
        }
        return 'brand version desync';
      }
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
        if (typeof document !== 'undefined' && typeof document.queryCommandSupported === 'function' && document.queryCommandSupported('pasteAsHuman')) {
          return 'pasteAsHuman hook';
        }
        if (typeof navigator !== 'undefined' && navigator.userAgentData?.platform === 'Linux') {
          return 'linux contract';
        }
        if (typeof navigator !== 'undefined' && navigator.userAgentData?.platform === 'macOS') {
          return 'darwin contract';
        }
        return 'font asymmetry';
      }
      if (key === 'headless') {
        return 'zero geometry';
      }
      return 'engine invariant';
    }

    const activeFiles = manifest.files.filter(f => f.key !== 'gologin');
    for (const item of activeFiles) {
      const start = now();
      let timer;
      const row = { value: null, reason: '-', error: null, duration_ms: 0, placeholder: item.placeholder };
      try {
        if (loadErrors[item.key]) throw new Error(loadErrors[item.key]);
        if (typeof window[item.fn] !== 'function') throw new Error('missing_export');
        const value = await Promise.race([
          Promise.resolve().then(() => window[item.fn]()),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('probe_timeout')), waitLimit); })
        ]);
        if (typeof value !== 'boolean') throw new Error('non_boolean_result');
        row.value = value;
        row.reason = getReason(item.key, value);
      } catch (error) { row.error = String(error.message || error).slice(0,200); }
      finally { clearTimeout(timer); row.duration_ms = Math.round((now() - start) * 1000) / 1000; }
      results[item.key] = row;
    }
    const after = await (await fetch('/meta.json', { cache: 'no-store' })).json();
    const changed = after.detector_set_id !== manifest.detector_set_id;
    const incomplete = changed || Object.values(results).some(r => r.error || r.placeholder);
    const observation = {
      schema_version: 1, captured_at: capturedAt,
      detector_set_id: manifest.detector_set_id,
      detector_files: activeFiles.map(({file,sha256}) => ({file,sha256})),
      status: incomplete ? 'incomplete' : 'complete',
      source_changed: changed, diagnostic_timeout_ms: waitLimit,
      total_ms: Math.round((now() - began) * 1000) / 1000, results
    };
    window.__BROWSER_RESEARCH_RESULT__ = observation;
    for (const [key, row] of Object.entries(results)) {
      const tr = document.createElement('tr');
      for (const text of [key, row.value === null ? 'ERROR' : String(row.value), row.reason || '-', row.duration_ms + ' ms', row.error || (row.placeholder ? 'UNIMPLEMENTED' : 'Executed')]) {
        const td = document.createElement('td'); td.textContent = text; tr.appendChild(td);
      }
      document.getElementById('results').appendChild(tr);
    }
    status.textContent = incomplete ? 'Incomplete: placeholders, errors, or changed sources. No accuracy conclusion.' : 'Run complete. Add expected labels offline to evaluate correctness.';
    const button = document.getElementById('download'); button.disabled = false;
    button.onclick = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(observation, null, 2)], {type:'application/json'}));
      const a = document.createElement('a'); a.href = url; a.download = 'observation-' + Date.now() + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  } catch (error) {
    status.textContent = 'Run failed: ' + error.message;
    window.__BROWSER_RESEARCH_RESULT__ = { schema_version:1, status:'failed', error:String(error.message), results };
  }
})();
