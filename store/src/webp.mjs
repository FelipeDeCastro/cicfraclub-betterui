// Renders a page to WebP with headless Chrome over the DevTools pipe (Chrome's --screenshot writes PNG only).
// Usage: node store/src/webp.mjs <html file> <width> <height> <out.webp>
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [file, width, height, out] = process.argv.slice(2);
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = mkdtempSync(join(tmpdir(), 'cbu-webp-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const [, , , toChrome, fromChrome] = /** @type {any[]} */ (chrome.stdio);
let id = 0;
let buf = '';
const pending = new Map();
fromChrome.on('data', (/** @type {Buffer} */ d) => {
  buf += d.toString();
  for (let i; (i = buf.indexOf('\0')) >= 0; buf = buf.slice(i + 1)) {
    const msg = JSON.parse(buf.slice(0, i));
    pending.get(msg.id)?.(msg);
  }
});
/** @param {string} method @param {object} [params] @param {string} [sessionId] @returns {Promise<any>} */
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  pending.set(++id, (/** @type {any} */ r) => (r.error ? fail(new Error(`${method}: ${r.error.message}`)) : ok(r.result)));
  toChrome.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send('Page.navigate', { url: `file://${resolve(file)}` }, sessionId);
  await new Promise((r) => setTimeout(r, 1500));
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 85 }, sessionId);
  writeFileSync(out, Buffer.from(data, 'base64'));
} finally {
  chrome.kill();
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
