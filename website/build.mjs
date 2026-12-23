#!/usr/bin/env node
// Builds the site (Portuguese at the root, English under /en) into website/dist. No dependencies.
// Usage: node website/build.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COPY } from './src/copy.js';
import { guidePage, homePage, newsPage, notFoundPage, sitemap } from './src/pages.js';

const here = dirname(fileURLToPath(import.meta.url));

/** @param {string} [out] */
export function build(out = join(here, 'dist')) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'public'), out, { recursive: true });
  cpSync(join(here, 'src/site.css'), join(out, 'site.css'));
  for (const f of ['site.js', 'analytics.js', 'keys.js']) cpSync(join(here, 'src', f), join(out, f));
  // The PIX code and the shortcut keys are the extension's own, so they can't differ between the two.
  for (const f of ['pix.js', 'qr.js', 'step-keys.js']) cpSync(join(here, '../extension/src', f), join(out, f));

  const write = (/** @type {string} */ path, /** @type {string} */ html) => {
    const file = join(out, path === '/' ? 'index.html' : `${path}.html`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
  };
  for (const t of Object.values(COPY)) {
    write(t.home, homePage(t));
    write(t.news, newsPage(t));
    write(t.guide, guidePage(t));
  }
  write('/404', notFoundPage());
  writeFileSync(join(out, 'sitemap.xml'), sitemap());
  writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://cfbetterui.decastrofelipe.com/sitemap.xml\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
