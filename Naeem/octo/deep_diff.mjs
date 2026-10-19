import { readFile } from 'node:fs/promises';

async function main() {
  const clean = JSON.parse(await readFile('Naeem/octo/clean_chrome_dump.json', 'utf8'));
  const octo = JSON.parse(await readFile('Naeem/octo/live_octo_dump.json', 'utf8'));

  console.log('=== FULL KEY-BY-KEY DEEP COMPARISON ===\n');

  function diffObjects(c, o, path = '') {
    if (c === o) return;
    if (typeof c !== typeof o) {
      console.log(`[TYPE MISMATCH] ${path}: clean is ${typeof c}, octo is ${typeof o}`);
      return;
    }
    if (typeof c !== 'object' || c === null || o === null) {
      if (c !== o) {
        console.log(`[VALUE DIFF] ${path}:`);
        console.log(`    clean: ${JSON.stringify(c)}`);
        console.log(`    octo:  ${JSON.stringify(o)}`);
      }
      return;
    }
    if (Array.isArray(c) && Array.isArray(o)) {
      if (JSON.stringify(c) !== JSON.stringify(o)) {
        console.log(`[ARRAY DIFF] ${path}:`);
        console.log(`    clean: ${JSON.stringify(c)}`);
        console.log(`    octo:  ${JSON.stringify(o)}`);
      }
      return;
    }
    const allKeys = new Set([...Object.keys(c), ...Object.keys(o)]);
    for (const k of allKeys) {
      if (!(k in c)) {
        console.log(`[OCTO ONLY KEY] ${path}.${k} = ${JSON.stringify(o[k])}`);
      } else if (!(k in o)) {
        console.log(`[CLEAN ONLY KEY] ${path}.${k} = ${JSON.stringify(c[k])}`);
      } else {
        diffObjects(c[k], o[k], path ? `${path}.${k}` : k);
      }
    }
  }

  diffObjects(clean, octo);
}

main().catch(console.error);
