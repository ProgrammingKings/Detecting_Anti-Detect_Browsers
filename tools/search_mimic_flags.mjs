import fs from 'fs';

const dllPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.dll';
const fd = fs.openSync(dllPath, 'r');
const buf = Buffer.alloc(10 * 1024 * 1024);

let pos = 0;
const results = new Set();
// Search through chunks of the dll
while (pos < 300 * 1024 * 1024) {
  const bytesRead = fs.readSync(fd, buf, 0, buf.length, pos);
  if (bytesRead === 0) break;
  const str = buf.toString('latin1', 0, bytesRead);
  const matches = str.match(/(?:ch-add-brand|add-google-voices|client-session-id|port_whitelist|ozone-override-screen-size|mimic)[a-zA-Z0-9_\-\/.]*/gi);
  if (matches) {
    for (const m of matches) results.add(m);
  }
  pos += bytesRead - 1000;
  if (results.size > 50) break;
}
fs.closeSync(fd);
console.log('Found Mimic specific flags/strings:', Array.from(results));
