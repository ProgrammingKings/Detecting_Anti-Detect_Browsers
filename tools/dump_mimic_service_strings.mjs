import fs from 'fs';

const dllPath = 'C:\\Users\\naaee\\mlx\\deps\\mimic_155.5\\chrome.dll';
const fd = fs.openSync(dllPath, 'r');
const buf = Buffer.alloc(10 * 1024 * 1024);

let pos = 0;
let foundPos = -1;
while (pos < 300 * 1024 * 1024) {
  const bytesRead = fs.readSync(fd, buf, 0, buf.length, pos);
  if (bytesRead === 0) break;
  const str = buf.toString('latin1', 0, bytesRead);
  const idx = str.indexOf('mimic_service.cc');
  if (idx !== -1) {
    foundPos = pos + idx;
    break;
  }
  pos += bytesRead - 1000;
}

if (foundPos !== -1) {
  const readStart = Math.max(0, foundPos - 5000);
  const readLen = 20000;
  const sliceBuf = Buffer.alloc(readLen);
  fs.readSync(fd, sliceBuf, 0, readLen, readStart);
  fs.closeSync(fd);
  
  const raw = sliceBuf.toString('latin1');
  const strings = raw.match(/[A-Za-z0-9_\-\.\:\/]{4,}/g) || [];
  console.log('Strings around mimic_service.cc:');
  const unique = Array.from(new Set(strings));
  console.log(unique.filter(s => !s.startsWith('std') && s.length > 5).slice(0, 100));
} else {
  fs.closeSync(fd);
  console.log('Not found');
}
