// @vitest-environment node
// Store listing limits (Chrome Web Store) and that the listing matches what ships.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = join(import.meta.dirname, '..');
const read = (/** @type {string} */ p) => readFileSync(join(root, p), 'utf8');
/** @param {string} md @param {string} heading */
const section = (md, heading) => md.split(/^## /m).find((s) => s.startsWith(heading))?.split('\n').slice(1).join('\n').trim() ?? '';
/** @param {string} p */
const size = (p) => execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', join(root, p)], { encoding: 'utf8' }).match(/\d+/g)?.slice(-2).map(Number);

describe.each([['pt_BR', 'Resumo', 'Descrição', 'Nome'], ['en', 'Summary', 'Description', 'Name']])('%s listing', (locale, summaryH, descH, nameH) => {
  const md = read(`store/listing.${locale}.md`);
  const messages = JSON.parse(read(`extension/_locales/${locale}/messages.json`));

  it('keeps the summary within 132 characters and equal to the shipped description', () => {
    const summary = section(md, summaryH);
    expect(summary.length).toBeLessThanOrEqual(132);
    expect(summary).toBe(messages.extDescription.message);
  });

  it('uses the shipped name (within 75 characters)', () => {
    expect(section(md, nameH)).toBe(messages.extName.message);
    expect(messages.extName.message.length).toBeLessThanOrEqual(75);
  });

  it("credits the author with a LinkedIn link, as the extension's pages do", async () => {
    const { AUTHOR } = await import('../extension/src/author.js');
    const madeBy = locale === 'pt_BR' ? 'Feito por' : 'Made by';
    expect(section(md, descH)).toContain(`${madeBy} ${AUTHOR.name}: ${AUTHOR.url}`);
  });

  it('keeps the description within 16,000 characters', () => {
    expect(section(md, descH).length).toBeGreaterThan(200);
    expect(section(md, descH).length).toBeLessThanOrEqual(16000);
  });
});

describe.runIf(process.platform === 'darwin')('store images', () => {
  it.each([
    ['store/screenshot-1-escolha.png', 1280, 800], ['store/screenshot-2-todas.png', 1280, 800], ['store/screenshot-3-formatos.png', 1280, 800],
    ['store/promo-small-440x280.png', 440, 280], ['extension/icons/icon-128.png', 128, 128],
    ['extension/icons/icon-48.png', 48, 48], ['extension/icons/icon-32.png', 32, 32], ['extension/icons/icon-16.png', 16, 16],
  ])('%s is %ix%i', (path, w, h) => {
    expect(existsSync(join(root, path))).toBe(true);
    expect(size(path)).toEqual([w, h]);
  });
});
