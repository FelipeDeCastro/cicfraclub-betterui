#!/usr/bin/env node
// @ts-check
// Builds the extension for one environment (design D11):
//   node scripts/build.mjs <dev|test|prod> [--watch]
// Copies extension/ to dist/<env>/, writes package.json's version into the manifest, appends " (Dev)" or
// " (Test)" to the name in every locale, and zips production builds to dist/cifraclub-betterui-v<version>.zip.
// Never writes tracked files.
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @typedef {'dev' | 'test' | 'prod'} Env */
const SUFFIX = { dev: ' (Dev)', test: ' (Test)', prod: '' };
const IGNORED = /(^|[/\\])(\.DS_Store|Thumbs\.db)$/;

/** @param {string} path */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
/** @param {string} path @param {unknown} value */
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

/**
 * @param {{ env: Env, root?: string, outDir?: string }} options
 * @returns {Promise<{ dir: string, zipPath: string | null, version: string }>}
 */
export async function build({ env, root = resolve(fileURLToPath(import.meta.url), '..', '..'), outDir = join(root, 'dist') }) {
  if (!(env in SUFFIX)) throw new Error(`Unknown environment "${env}": use dev, test or prod.`);
  const { version } = readJson(join(root, 'package.json'));
  const dir = join(outDir, env);
  rmSync(dir, { recursive: true, force: true });
  cpSync(join(root, 'extension'), dir, { recursive: true, filter: (src) => !IGNORED.test(src) });

  const manifestPath = join(dir, 'manifest.json');
  writeJson(manifestPath, { ...readJson(manifestPath), version });

  for (const locale of readdirSync(join(dir, '_locales'))) {
    const path = join(dir, '_locales', locale, 'messages.json');
    const messages = readJson(path);
    messages.extName.message += SUFFIX[env];
    writeJson(path, messages);
  }

  let zipPath = null;
  if (env === 'prod') {
    zipPath = join(outDir, `cifraclub-betterui-v${version}.zip`);
    rmSync(zipPath, { force: true });
    execFileSync('zip', ['-q', '-r', '-X', zipPath, '.'], { cwd: dir });
  }
  return { dir, zipPath, version };
}

async function main() {
  const [env, flag] = process.argv.slice(2);
  const run = async () => {
    const { dir, zipPath, version } = await build({ env: /** @type {Env} */ (env) });
    console.log(`Built ${env} v${version} in ${dir}${zipPath ? ` and ${zipPath}` : ''}`);
  };
  await run();
  if (flag !== '--watch') return;
  const root = resolve(fileURLToPath(import.meta.url), '..', '..');
  console.log('Watching extension/ — reload the extension in chrome://extensions after each build.');
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  watch(join(root, 'extension'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => run().catch((e) => console.error(e.message)), 150);
  });
}

if (process.argv[1] && existsSync(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exit(1); });
}
