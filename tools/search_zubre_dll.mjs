import fs from 'fs';

const dllPath = 'C:\\Users\\naaee\\AppData\\Roaming\\dolphin_anty\\browser\\1520-mini_installer\\156.0.8078.48\\chrome.dll';
const fd = fs.openSync(dllPath, 'r');
const buf = Buffer.alloc(10 * 1024 * 1024); // read first 10MB or search in chunks

let pos = 0;
const results = new Set();
while (pos < 300 * 1024 * 1024) {
  const bytesRead = fs.readSync(fd, buf, 0, buf.length, pos);
  if (bytesRead === 0) break;
  const str = buf.toString('latin1', 0, bytesRead);
  const matches = str.match(/zubre[a-zA-Z0-9_\-\/.]*/gi);
  if (matches) {
    for (const m of matches) results.add(m);
  }
  pos += bytesRead - 1000; // overlap to avoid missing split matches
  if (results.size > 100) break;
}
fs.closeSync(fd);
console.log('Found zubre strings:', Array.from(results));
