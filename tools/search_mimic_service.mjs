import fs from 'fs';

const dllPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.dll';
const fd = fs.openSync(dllPath, 'r');
const buf = Buffer.alloc(10 * 1024 * 1024);

let pos = 0;
const results = new Set();
while (pos < 300 * 1024 * 1024) {
  const bytesRead = fs.readSync(fd, buf, 0, buf.length, pos);
  if (bytesRead === 0) break;
  const str = buf.toString('latin1', 0, bytesRead);
  
  let idx = 0;
  while ((idx = str.indexOf('MimicService', idx)) !== -1) {
    const start = Math.max(0, idx - 60);
    const end = Math.min(str.length, idx + 100);
    const slice = str.slice(start, end).replace(/[\x00-\x1F\x7F-\x9F]/g, ' ');
    results.add(slice.trim());
    idx += 12;
    if (results.size > 20) break;
  }
  pos += bytesRead - 1000;
  if (results.size > 20) break;
}
fs.closeSync(fd);
console.log('MimicService context strings:');
for (const r of results) {
  console.log('---', r);
}
