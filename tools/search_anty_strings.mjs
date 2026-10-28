import fs from 'fs';

const antyPath = 'C:\\Users\\naaee\\AppData\\Roaming\\dolphin_anty\\browser\\1520-mini_installer\\anty.exe';
const buffer = fs.readFileSync(antyPath);
const str = buffer.toString('latin1');

const matches = str.match(/(?:dolphin|zubre|down-port)[\w\-_]*/gi) || [];
const unique = Array.from(new Set(matches));
console.log('Unique dolphin/zubre strings in anty.exe:', unique.slice(0, 50));
