// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from '../scripts/build.mjs';

const root = join(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const out = () => mkdtempSync(join(tmpdir(), 'cbu-build-'));
const json = (/** @type {string} */ p) => JSON.parse(readFileSync(p, 'utf8'));

describe('build', () => {
  it('writes the package.json version into the manifest', async () => {
    const { dir } = await build({ env: 'prod', root, outDir: out() });
    expect(json(join(dir, 'manifest.json')).version).toBe(pkg.version);
  });

  it('names Dev and Test builds in every locale, and leaves Production as is', async () => {
    const outDir = out();
    for (const [env, suffix] of /** @type {const} */ ([['dev', ' (Dev)'], ['test', ' (Test)'], ['prod', '']])) {
      const { dir } = await build({ env, root, outDir });
      for (const locale of ['pt_BR', 'en']) {
        expect(json(join(dir, '_locales', locale, 'messages.json')).extName.message).toBe(`Cifra Club Better UI${suffix}`);
      }
    }
  });

  it('builds Dev with another version when asked, to test an update (release-notes)', async () => {
    const { dir, version } = await build({ env: 'dev', root, outDir: out(), version: '1.0.10' });
    expect(version).toBe('1.0.10');
    expect(json(join(dir, 'manifest.json')).version).toBe('1.0.10');
    const cli = execFileSync('node', ['scripts/build.mjs', 'dev', '--version', '1.0.10'], { cwd: root, encoding: 'utf8' });
    expect(cli).toContain('Built dev v1.0.10');
    execFileSync('node', ['scripts/build.mjs', 'dev'], { cwd: root }); // leave dist/dev at the real version
  });

  it.each(['test', 'prod'])('never builds %s with another version', async (env) => {
    await expect(build({ env: /** @type {'test' | 'prod'} */ (env), root, outDir: out(), version: '1.0.10' })).rejects.toThrow(/only for dev/);
  });

  it('zips the production build with the version in its name, holding only extension files', async () => {
    const outDir = out();
    const { zipPath } = await build({ env: 'prod', root, outDir });
    expect(zipPath).toBe(join(outDir, `cifraclub-betterui-v${pkg.version}.zip`));
    expect(existsSync(/** @type {string} */ (zipPath))).toBe(true);
    const listing = execFileSync('unzip', ['-Z1', /** @type {string} */ (zipPath)], { encoding: 'utf8' }).split('\n').filter(Boolean);
    expect(listing).toContain('manifest.json');
    expect(listing).toContain('src/main.js');
    expect(listing.some((f) => /(^|\/)(test|node_modules|openspec|\.DS_Store)/.test(f))).toBe(false);
  });

  it('does not zip Dev or Test builds', async () => {
    const { zipPath } = await build({ env: 'dev', root, outDir: out() });
    expect(zipPath).toBeNull();
  });

  it('never changes tracked files', async () => {
    const before = readFileSync(join(root, 'extension', 'manifest.json'), 'utf8');
    await build({ env: 'prod', root, outDir: out() });
    await build({ env: 'prod', root, outDir: out() });
    expect(readFileSync(join(root, 'extension', 'manifest.json'), 'utf8')).toBe(before);
    expect(json(join(root, 'package.json')).version).toBe(pkg.version);
  });

  it('refuses an unknown environment', async () => {
    await expect(build({ env: /** @type {any} */ ('staging'), root, outDir: out() })).rejects.toThrow(/dev, test or prod/);
  });
});
