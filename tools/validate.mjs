import { readdir, readFile, lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { ROOT, MODULES, args, assertOptions, isMain } from './shared.mjs';

export async function inspect(dir = resolve(ROOT, 'detectors'), release = false) {
  const errors = [], warnings = [], files = [];
  const names = await readdir(dir);
  const expected = MODULES.map(m => m.file);
  for (const name of names) if (!expected.includes(name)) errors.push(`Unexpected detector entry: ${name}`);
  for (const module of MODULES) {
    try {
      const path = resolve(dir, module.file);
      const stat = await lstat(path);
      if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Expected a regular file');
      const source = await readFile(path, 'utf8');
      const lines = source.replace(/\r\n/g, '\n').split('\n').length - (source.endsWith('\n') ? 1 : 0);
      if (lines > 500) errors.push(`${module.file}: ${lines} lines exceeds 500`);
      new vm.Script(source, { filename: module.file }); // Parse only; never execute submitted code here.
      if (!new RegExp(`window\\.${module.fn}\\s*=`).test(source)) {
        errors.push(`${module.file}: use a direct window.${module.fn} assignment`);
      }
      const placeholder = source.includes('STARTER_PLACEHOLDER');
      if (placeholder) (release ? errors : warnings).push(`${module.file}: unimplemented placeholder`);
      const reviewPatterns = [
        ['persistence', /\b(localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/],
        ['network or dynamic code', /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval|require)\s*\(|\bimport\s*\(|\bnew\s+Function\b/],
        ['harness coupling', /__BROWSER_RESEARCH_RESULT__|__LAB_MANIFEST__|\/meta\.json|expected_product|expected_headless/],
        ['device surfaces: review against project restrictions', /\b(canvas|WebGL|AudioContext|hardwareConcurrency|deviceMemory|enumerateDevices)\b/]
      ];
      if (module.key === 'headless') reviewPatterns.push(['UA in headless detector', /\b(userAgent|userAgentData)\b/]);
      for (const [label, pattern] of reviewPatterns) if (pattern.test(source)) warnings.push(`${module.file}: review ${label}`);
      files.push({ ...module, lines, placeholder, sha256: createHash('sha256').update(source).digest('hex') });
    } catch (error) { errors.push(`${module.file}: ${error.message}`); }
  }
  const detector_set_id = createHash('sha256').update(JSON.stringify(files.map(f => [f.file, f.sha256]))).digest('hex');
  return { ok: errors.length === 0, errors, warnings, files, detector_set_id,
    scope: 'Local syntax and contract checks only; not the official ESLint or a compliance certificate.' };
}
if (isMain(import.meta.url)) {
  try {
    const options = args(); assertOptions(options, ['release', 'dir']);
    const result = await inspect(options.dir || resolve(ROOT, 'detectors'), !!options.release);
    console.log(JSON.stringify(result, null, 2)); process.exitCode = result.ok ? 0 : 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
