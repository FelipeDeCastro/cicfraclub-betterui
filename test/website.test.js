// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from '../website/build.mjs';
import { RELEASES } from '../website/src/releases.js';
import { NEWS, compareVersions, displayVersion } from '../extension/src/release-notes.js';
import { SITE } from '../website/src/pages.js';
import { makeT } from './i18n.js';
import { AUTHOR } from '../extension/src/author.js';
import { buildPixPayload } from '../extension/src/pix.js';
import { renderQrSvg } from '../extension/src/qr.js';

/** @type {string} */
let out;
const read = (/** @type {string} */ f) => readFileSync(join(out, f), 'utf8');
const PAGES = ['index.html', 'en.html', 'novidades.html', 'en/whats-new.html', 'como-instalar.html', 'en/how-to-install.html'];

beforeAll(() => {
  out = join(mkdtempSync(join(tmpdir(), 'website-')), 'dist');
  build(out);
});
afterAll(() => rmSync(join(out, '..'), { recursive: true, force: true }));

describe('website', () => {
  it('has Portuguese at the root and English under /en', () => {
    expect(read('index.html')).toContain('<html lang="pt-BR">');
    expect(read('novidades.html')).toContain('<html lang="pt-BR">');
    expect(read('en.html')).toContain('<html lang="en">');
    expect(read('en/whats-new.html')).toContain('<html lang="en">');
  });

  it('links every page to its other language, the author and files that exist', () => {
    for (const page of PAGES) {
      const html = read(page);
      expect(html).toContain(AUTHOR.url);
      expect(html).toMatch(/class="lang" href="\/[^"]*"/);
      for (const [, path] of html.matchAll(/(?:href|src|poster|data-tall|data-tall-poster)="(\/[^"#]*)/g)) {
        const file = path === '/' ? '/index.html' : path;
        expect(existsSync(join(out, file)) && file !== '/en' ? true : existsSync(join(out, `${file}.html`)), `${page} → ${path}`).toBe(true);
      }
    }
  });

  it('shows the video in each language and the extension\'s own PIX code', () => {
    expect(read('index.html')).toContain('/video/better-ui-pt.mp4');
    expect(read('en.html')).toContain('/video/better-ui-en.mp4');
    for (const page of ['index.html', 'en.html']) expect(read(page)).toMatch(/<video [^>]*\bcontrols\b[^>]*\bmuted\b/);
    for (const page of ['index.html', 'en.html']) expect(read(page)).toMatch(/class="callout" href="#spotify"/);
    expect(read('en.html')).toContain(renderQrSvg(buildPixPayload(), { label: 'PIX QR code to support the author' }));
  });

  it('explains how to install and use it on a page of its own, with a call-out on the home page', () => {
    for (const [home, page, key] of [['index.html', '/como-instalar', 'pt'], ['en.html', '/en/how-to-install', 'en']]) {
      expect(read(home)).toMatch(new RegExp(`id="spotify"[\\s\\S]*class="callout" href="${page}"[\\s\\S]*class="faq"`)); // right after the Spotify section
      const html = read(`${page.slice(1)}.html`);
      expect(html).toContain(`/video/how-to-${key}.mp4`);
      expect(html).not.toMatch(/<video [^>]*\b(muted|loop|data-auto)\b/); // a lesson: it waits for a click and has sound
      expect(html).toMatch(/<ol>/); // the same steps, to read
      expect(read('sitemap.xml')).toContain(`<loc>${SITE}${page}</loc>`);
    }
  });

  it('shows the keyboard shortcuts on the home page, before the questions, with a name for each key', () => {
    for (const [home, ...names] of [['index.html', 'vírgula', 'ponto', 'menos', 'mais'], ['en.html', 'comma', 'period', 'minus', 'plus']]) {
      const section = read(home).match(/<section class="keys" id="shortcuts" data-section="shortcuts">[\s\S]*?<\/section>\n<section class="faq"/)?.[0] ?? '';
      expect([...section.matchAll(/<kbd data-key="(.)" aria-hidden="true">(.)<\/kbd>/g)].map((m) => m[1] + m[2])).toEqual([',,', '..', '-−', '++']);
      for (const name of names) expect(section).toContain(`<small>${name}</small>`);
      expect(section).toMatch(/<b>(Experimente|Try it): [^<]+<\/b>/);
      expect(section).toContain('2.3.2'); // the text size keys came with it
    }
  });

  it("shows the Spotify video on the home page and in What's new, instead of a picture", () => {
    for (const [page, key] of [['index.html', 'pt'], ['novidades.html', 'pt'], ['en.html', 'en'], ['en/whats-new.html', 'en']]) {
      expect(read(page)).toContain(`src="/video/spotify-${key}.mp4"`);
      expect(read(page)).not.toContain('/img/spotify.webp');
    }
  });

  it('keeps the release history complete, newest first, and off the home page', () => {
    expect(RELEASES.map((r) => r.version)).toContain(NEWS.version);
    for (let i = 1; i < RELEASES.length; i++) expect(compareVersions(RELEASES[i - 1].version, RELEASES[i].version)).toBeGreaterThan(0);
    for (const page of ['novidades.html', 'en/whats-new.html']) {
      expect(read(page).match(/class="release"/g)).toHaveLength(RELEASES.length);
    }
    expect(read('index.html')).not.toContain('class="release"');
  });

  it.each([['pt_BR', 'pt-BR'], ['en', 'en']])("has the page and release the extension's What's new opens (%s)", (locale, lang) => {
    const url = makeT(/** @type {'pt_BR' | 'en'} */ (locale))('whatsNewUrl');
    expect(url.startsWith(`${SITE}/`)).toBe(true);
    const html = read(`${url.slice(SITE.length + 1)}.html`);
    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain(`id="v${displayVersion(NEWS.version)}"`);
  });
});
