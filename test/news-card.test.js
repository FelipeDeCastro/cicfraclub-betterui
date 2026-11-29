import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFakeSite, isUserEvent } from './fake-site.js';
import { createFakeStorageArea } from './fake-storage.js';
import { makeT } from './i18n.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { startController, PENDING_ATTR, ARRIVING_ATTR } from '../extension/src/controller.js';
import { createNewsStore } from '../extension/src/news-store.js';
import { NEWS_KEY } from '../extension/src/release-notes.js';
import { startNewsCard } from '../extension/src/news-card.js';
import { isKeyMenuOpen } from '../extension/src/site.js';

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** @param {() => boolean} pred */
async function eventually(pred, ms = 500) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (pred()) return true; await sleep(5); }
  return pred();
}
const unseen = { version: '2.2.0', seen: false, cardShown: false };
const card = () => document.getElementById('cbu-news')?.shadowRoot?.querySelector('[data-card]') ?? null;
const button = (/** @type {string} */ label) => /** @type {HTMLButtonElement | undefined} */ (
  [...(card()?.querySelectorAll('button') ?? [])].find((b) => b.textContent === label || b.getAttribute('aria-label') === label));

describe('news card on the first song page', () => {
  /** @type {ReturnType<typeof createFakeSite>} */ let fake;
  /** @type {ReturnType<typeof createFakeStorageArea>} */ let local;
  /** @type {import('vitest').Mock} */ let openPage;
  /** @type {Array<() => void>} */ let stops;

  /** @param {Record<string, unknown> | null} [news] null: no news stored */
  function start(news = unseen) {
    local = createFakeStorageArea(news === null ? {} : { [NEWS_KEY]: news });
    openPage = vi.fn();
    const handle = startNewsCard({ doc: document, store: createNewsStore(local), t: makeT('pt_BR'), openPage, delayMs: 10 });
    stops.push(handle.stop);
    return handle;
  }

  beforeEach(() => {
    stops = [];
    document.documentElement.removeAttribute(PENDING_ATTR);
    document.documentElement.removeAttribute(ARRIVING_ATTR);
    fake = createFakeSite(document);
  });
  afterEach(() => { for (const stop of stops) stop(); document.getElementById('cbu-news')?.remove(); });

  it('appears once the song is shown, listing what is new', async () => {
    start();
    expect(await eventually(() => !!card())).toBe(true);
    expect(card()?.getAttribute('role')).toBe('dialog');
    const title = card()?.querySelector('h2');
    const brand = card()?.querySelector('[data-brand]');
    expect(card()?.getAttribute('aria-labelledby')).toBe(`${brand?.id} ${title?.id}`);
    expect(title?.textContent).toBe('Novidades da 2.2');
    // It says whose news this is, so nobody takes it for Cifra Club's own.
    expect(brand?.textContent).toBe('Extensão Cifra Club Better UI');
    expect(brand?.querySelector('svg')).not.toBeNull();
    const credit = card()?.querySelector('[data-credit]');
    expect(credit?.textContent).toBe('Feito por Felipe Castro');
    const link = /** @type {HTMLAnchorElement} */ (credit?.querySelector('a'));
    expect(link.href).toBe('https://www.linkedin.com/in/felipepvc/');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    link.addEventListener('click', (e) => e.preventDefault(), { once: true });
    link.click();
    expect(card()).not.toBeNull(); // following the link leaves the card open
    expect([...(card()?.querySelectorAll('li') ?? [])].map((li) => li.textContent)).toEqual([
      'Tom, capotraste e afinação lembrados em cada cifra.',
    ]);
    expect(button('Experimentar agora')).toBeDefined();
    expect(button('Ver tudo')).toBeDefined();
    expect(button('Fechar')).toBeDefined();
    expect(local.data[NEWS_KEY].cardShown).toBe(true);
    expect(document.activeElement).toBe(document.body); // focus stays with the song
  });

  it('names the extension in English too', async () => {
    local = createFakeStorageArea({ [NEWS_KEY]: unseen });
    stops.push(startNewsCard({ doc: document, store: createNewsStore(local), t: makeT('en'), openPage: vi.fn(), delayMs: 10 }).stop);
    await eventually(() => !!card());
    expect(card()?.querySelector('[data-brand]')?.textContent).toBe('Cifra Club Better UI extension');
    expect(card()?.querySelector('[data-credit]')?.textContent).toBe('Made by Felipe Castro');
  });

  it.each([PENDING_ATTR, ARRIVING_ATTR])('waits while the song is hidden (%s)', async (attr) => {
    document.documentElement.setAttribute(attr, '');
    start();
    await sleep(60);
    expect(card()).toBeNull();
    document.documentElement.removeAttribute(attr);
    expect(await eventually(() => !!card())).toBe(true);
  });

  it('sits above the list bar, in the corner away from the chords', async () => {
    const bar = /** @type {HTMLElement} */ (document.querySelector('nav[data-list-mode]'));
    // Live site: the bar floats 24 px above the window's bottom edge.
    const top = window.innerHeight - 24 - 56;
    bar.getBoundingClientRect = () => /** @type {DOMRect} */ ({ height: 56, top, bottom: top + 56, left: 0, right: 1200, width: 1200, x: 0, y: top, toJSON() {} });
    start();
    await eventually(() => !!card());
    const style = /** @type {HTMLElement} */ (card()).style;
    expect(style.bottom).toBe('96px'); // 16 px above the bar's top
  });

  it('sits over the bottom of the sidebar, never over the song', async () => {
    start();
    await eventually(() => !!card());
    const style = /** @type {HTMLElement} */ (card()).style;
    const aside = /** @type {HTMLElement} */ (document.querySelector('aside')).getBoundingClientRect();
    expect(style.left).toBe(`${aside.left}px`);
    expect(style.width).toBe(`${Math.min(360, aside.width)}px`);
    expect(style.right).toBe('auto');
  });

  it('follows the sidebar when the split moves it', async () => {
    start();
    await eventually(() => !!card());
    fake.pickSplit('normal'); // split: the sidebar moves to the left edge
    expect(await eventually(() => /** @type {HTMLElement} */ (card()).style.left === '24px')).toBe(true);
  });

  it.each([
    ['hidden', 0],
    ['collapsed to icons (live: 74 px)', 74],
  ])('falls back to the bottom-right corner when the sidebar is %s', async (_, width) => {
    const aside = /** @type {HTMLElement} */ (document.querySelector('aside'));
    aside.getBoundingClientRect = () => /** @type {DOMRect} */ ({ left: 24, top: 64, width, height: 900, right: 24 + width, bottom: 964, x: 24, y: 64, toJSON() {} });
    start();
    await eventually(() => !!card());
    const style = /** @type {HTMLElement} */ (card()).style;
    expect(style.left).toBe('');
    expect(style.right).toBe('');
  });

  it('sits 24 px from the bottom when there is no list bar', async () => {
    document.querySelector('nav[data-list-mode]')?.remove();
    start();
    await eventually(() => !!card());
    expect(/** @type {HTMLElement} */ (card()).style.bottom).toBe('24px');
  });

  it('"Experimentar agora" opens the site\'s "Capotraste" menu for the user, learning nothing', async () => {
    const prefs = await createPrefs(createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null } }));
    const controller = startController({ doc: document, prefs, isUserEvent });
    stops.push(controller.stop);
    start();
    await eventually(() => !!card());
    button('Experimentar agora')?.click();
    expect(await eventually(() => isKeyMenuOpen(document, 'capo'))).toBe(true);
    await eventually(() => !card());
    expect(card()).toBeNull();
    expect(local.data[NEWS_KEY].seen).toBe(true);
    await sleep(30);
    expect(prefs.current.split).toBeNull();
    expect(openPage).not.toHaveBeenCalled();
  });

  it('leaves "Experimentar agora" out where the page has no "Capotraste" (ukulele)', async () => {
    fake = createFakeSite(document, { instrument: 'ukulele' });
    start();
    await eventually(() => !!card());
    expect(button('Experimentar agora')).toBeUndefined();
    expect(button('Ver tudo')).toBeDefined();
  });

  it('"Ver tudo" asks for the Novidades page and counts the news as seen', async () => {
    start();
    await eventually(() => !!card());
    button('Ver tudo')?.click();
    expect(openPage).toHaveBeenCalledOnce();
    await eventually(() => !card());
    expect(card()).toBeNull();
    expect(local.data[NEWS_KEY].seen).toBe(true);
  });

  it('closes for good', async () => {
    start();
    await eventually(() => !!card());
    button('Fechar')?.click();
    await eventually(() => !card());
    expect(local.data[NEWS_KEY].seen).toBe(true);
    // the next song: nothing
    fake.goToSong('/djavan/oceano/');
    await sleep(60);
    expect(card()).toBeNull();
  });

  it('appears only once, even when the tab closed without a click', async () => {
    start({ ...unseen, cardShown: true });
    await sleep(60);
    expect(card()).toBeNull();
  });

  it.each([
    ['no news', null],
    ['seen news', { ...unseen, seen: true }],
  ])('shows nothing with %s', async (_, news) => {
    start(news);
    await sleep(60);
    expect(card()).toBeNull();
    expect(local.writes).toBe(0);
  });

  it('waits for a song page', async () => {
    fake.removeSplitButton(); // not a song page as far as the extension can tell
    start();
    await sleep(60);
    expect(card()).toBeNull();
    expect(local.data[NEWS_KEY].cardShown).toBe(false);
  });
});
