import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createFakeStorageArea } from './fake-storage.js';
import { makeT } from './i18n.js';
import { createNewsStore } from '../extension/src/news-store.js';
import { NEWS, NEWS_KEY } from '../extension/src/release-notes.js';
import { renderWhatsNew, REVIEWS_URL } from '../extension/src/whats-new-view.js';

const EXT = join(import.meta.dirname, '..', 'extension');

/** @param {'pt_BR' | 'en'} [locale] */
async function page(locale = 'pt_BR') {
  const local = createFakeStorageArea({ [NEWS_KEY]: { version: '2.2.0', seen: false, cardShown: true } });
  const root = document.createElement('main');
  document.body.replaceChildren(root);
  renderWhatsNew({ root, t: makeT(locale), store: createNewsStore(local), iconUrl: 'icon.png' });
  await new Promise((r) => setTimeout(r, 0));
  return { root, local, sections: () => [...root.querySelectorAll('section[data-feature]')] };
}

describe('Novidades page', () => {
  beforeEach(() => document.body.replaceChildren());

  it('has a title with the version', async () => {
    const { root } = await page();
    expect(root.querySelector('h1')?.textContent).toBe('Novidades da 2.2');
  });

  it("credits the author, linking to LinkedIn", async () => {
    const { root } = await page();
    const credit = root.querySelector('header [data-credit]');
    expect(credit?.textContent).toBe('Feito por Felipe Castro');
    const link = /** @type {HTMLAnchorElement} */ (credit?.querySelector('a'));
    expect(link.href).toBe('https://www.linkedin.com/in/felipepvc/');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('has one section per new feature, in order', async () => {
    const { sections } = await page();
    expect(sections().map((s) => s.getAttribute('data-feature'))).toEqual(NEWS.features);
    expect(sections().map((s) => s.querySelector('h2')?.textContent)).toEqual([
      'Colunas em todas as músicas',
      'Seus formatos de acordes, por música',
      'Tom, capotraste e afinação, por cifra',
    ]);
  });

  it('explains each feature with a sentence, an image and up to three steps', async () => {
    const { sections } = await page();
    for (const s of sections()) {
      expect(s.querySelector('p')?.textContent?.length).toBeGreaterThan(20);
      const img = /** @type {HTMLImageElement} */ (s.querySelector('img'));
      expect(img.getAttribute('src')).toBe(`whats-new/${s.getAttribute('data-feature')}.webp`);
      expect(img.alt.length).toBeGreaterThan(10);
      const steps = s.querySelectorAll('ol > li');
      expect(steps.length).toBeGreaterThanOrEqual(1);
      expect(steps.length).toBeLessThanOrEqual(3);
    }
  });

  it('says Cifra Club lets columns through for subscribers, or 24 hours after an ad (respect-split-ad-gate)', async () => {
    const { sections } = await page();
    const columns = sections().find((s) => s.getAttribute('data-feature') === 'columns')?.querySelector('.feature__text > p')?.textContent ?? '';
    expect(columns).toContain('O Cifra Club libera as colunas para assinantes, ou por 24 horas depois de um anúncio.');
    const others = sections().filter((s) => s.getAttribute('data-feature') !== 'columns').map((s) => s.textContent ?? '').join(' ');
    expect(others).not.toContain('anúncio');
  });

  it("uses the site's own words in the steps", async () => {
    const { sections } = await page();
    const [columns, shapes, key] = sections().map((s) => s.querySelector('ol')?.textContent ?? '');
    expect(columns).toContain('Dividir em colunas');
    expect(shapes).toContain('Variar');
    expect(shapes).toContain('Aplicar');
    expect(key).toContain('Tom');
    expect(key).toContain('Capotraste');
    expect(key).toContain('Afinação');
  });

  it('links to the Chrome Web Store reviews in a new tab', async () => {
    const { root } = await page();
    const rate = /** @type {HTMLAnchorElement} */ ([...root.querySelectorAll('a')].find((a) => a.href === REVIEWS_URL));
    expect(REVIEWS_URL).toBe('https://chromewebstore.google.com/detail/cifraclub-better-ui/odmhdbeejmcijacbhgpnjcgomdiclcmb/reviews');
    expect(rate.textContent).toBe('Gostou? Avalie na Chrome Web Store');
    expect(rate.target).toBe('_blank');
    expect(rate.rel).toContain('noopener');
    expect(root.textContent).toContain('Extensão não oficial');
  });

  it('speaks English too', async () => {
    const { root, sections } = await page('en');
    expect(root.querySelector('h1')?.textContent).toBe("What's new in 2.2");
    expect(sections().map((s) => s.querySelector('h2')?.textContent)).toEqual(['Columns on every song', 'Your chord shapes, per song', 'Key, capo and tuning, per song']);
    expect(root.textContent).toContain('Like it? Rate it in the Chrome Web Store');
    expect(root.querySelector('[data-credit]')?.textContent).toBe('Made by Felipe Castro');
  });

  it('counts the news as seen once opened', async () => {
    const { local } = await page();
    expect(local.data[NEWS_KEY].seen).toBe(true);
  });

  it('offers optional PIX support in the footer, collapsed by default', async () => {
    const { root } = await page();
    const trigger = /** @type {HTMLButtonElement | null} */ (root.querySelector('footer [data-pix-trigger]'));
    expect(trigger).not.toBeNull();
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    trigger?.click();
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('footer [data-pix-qr] svg')).not.toBeNull();
  });
});

describe('Novidades page files', () => {
  it('loads its own script and styles, and needs nothing from the web', () => {
    const html = readFileSync(join(EXT, 'whats-new.html'), 'utf8');
    expect(html).toContain('<script type="module" src="whats-new.js"></script>');
    expect(html).toContain('href="whats-new.css"');
    expect(html).not.toMatch(/(src|href)="https?:/);
  });

  it('keeps every feature image and the media under 1.5 MB', () => {
    const files = readdirSync(join(EXT, 'whats-new'));
    for (const f of NEWS.features) expect(files).toContain(`${f}.webp`);
    const total = files.reduce((n, f) => n + statSync(join(EXT, 'whats-new', f)).size, 0);
    expect(total).toBeLessThan(1.5 * 1024 * 1024);
  });

  it('is not exposed to web pages', () => {
    const manifest = JSON.parse(readFileSync(join(EXT, 'manifest.json'), 'utf8'));
    const exposed = manifest.web_accessible_resources.flatMap((/** @type {{ resources: string[] }} */ r) => r.resources);
    expect(exposed.some((/** @type {string} */ r) => r.includes('whats-new'))).toBe(false);
  });
});
