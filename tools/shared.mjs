import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PRODUCTS = ['ads_power', 'dolphin_anty', 'gologin', 'multilogin', 'octo'];
export const KEYS = [...PRODUCTS, 'headless'];
export const MODULES = KEYS.map(key => ({ key, file: `${key}.js`, fn: `detect_${key}` }));
export function args(argv = process.argv.slice(2)) {
  const result = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new Error(`Expected option, got ${argv[i]}`);
    const key = argv[i].slice(2);
    if (Object.hasOwn(result, key)) throw new Error(`Duplicate option: ${key}`);
    result[key] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  }
  return result;
}
export function assertOptions(options, allowed) {
  for (const key of Object.keys(options)) if (!allowed.includes(key)) throw new Error(`Unknown option --${key}`);
}
export function required(options, key) {
  if (typeof options[key] !== 'string' || !options[key].trim()) throw new Error(`Provide --${key}`);
  return options[key];
}
export function expectedContext(options) {
  const product = required(options, 'product');
  const mode = required(options, 'mode');
  const interaction = options.interaction ?? 'automated';
  const split = options.split ?? 'discovery';
  if (!['none', ...PRODUCTS].includes(product)) throw new Error('Unknown expected product');
  if (!['headed', 'headless'].includes(mode)) throw new Error('Mode must be headed or headless');
  if (!['manual', 'automated'].includes(interaction)) throw new Error('Invalid interaction');
  if (interaction === 'manual' && mode === 'headless') throw new Error('Manual headless is not a valid control');
  if (!['discovery', 'holdout'].includes(split)) throw new Error('Split must be discovery or holdout');
  return { expected_product: product, expected_headless: mode === 'headless', interaction, split };
}
export async function saveJson(path, data) {
  await mkdir(dirname(resolve(path)), { recursive: true });
  await writeFile(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
}
export function isMain(url) { return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(url); }
