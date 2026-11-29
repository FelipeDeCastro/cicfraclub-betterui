// Runs extension/page-bridge.js (a classic script for the page's own world) in jsdom, once per test file.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(join(import.meta.dirname, '..', 'extension', 'page-bridge.js'), 'utf8');
let loaded = false;
export function loadPageBridge() {
  if (loaded) return;
  loaded = true;
  new Function(source)();
}
