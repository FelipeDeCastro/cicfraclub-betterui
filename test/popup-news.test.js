import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createFakeStorageArea } from './fake-storage.js';
import { makeT } from './i18n.js';
import { createPrefs, STORAGE_KEY } from '../extension/src/prefs.js';
import { createNewsStore } from '../extension/src/news-store.js';
import { NEWS_KEY } from '../extension/src/release-notes.js';
import { mountPopup } from '../extension/src/popup-view.js';

/** @param {Record<string, unknown> | undefined} news @param {'pt_BR' | 'en'} [locale] */
async function popupWithNews(news, locale = 'pt_BR') {
  const sync = createFakeStorageArea({ [STORAGE_KEY]: { schema: 1, enabled: true, split: null, height: null, width: null } });
  const local = createFakeStorageArea(news ? { [NEWS_KEY]: news } : {});
  const prefs = await createPrefs(sync);
  const openPage = vi.fn();
  const root = document.createElement('main');
  document.body.replaceChildren(root);
  mountPopup({ root, prefs, t: makeT(locale), news: { store: createNewsStore(local), openPage } });
  await new Promise((r) => setTimeout(r, 0));
  const card = () => root.querySelector('.card--news');
  const button = (/** @type {string} */ label) => /** @type {HTMLButtonElement | undefined} */ (
    [...(card()?.querySelectorAll('button') ?? [])].find((b) => b.textContent === label));
  return { root, local, openPage, card, button };
}
const unseen = { version: '2.3.0', seen: false, cardShown: false };
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('popup: news card', () => {
  beforeEach(() => document.body.replaceChildren());

  it('opens with the card at the top, one line per new feature', async () => {
    const { root, card } = await popupWithNews(unseen);
    expect(root.children[1]).toBe(card()); // right after the header
    expect(card()?.querySelector('h2')?.textContent).toBe('Novidades da 2.3');
    expect([...(card()?.querySelectorAll('li') ?? [])].map((li) => li.textContent)).toEqual([
      'Abra a cifra de qualquer música das listas do Spotify, ao lado, no painel do Chrome.',
    ]);
  });

  it('speaks English too', async () => {
    const { card } = await popupWithNews(unseen, 'en');
    expect(card()?.querySelector('h2')?.textContent).toBe("What's new in 2.3");
    expect(card()?.textContent).toContain('See all');
    expect(card()?.textContent).toContain('Got it');
  });

  it('clears the badge when the popup opens, and keeps the card', async () => {
    const { local, card } = await popupWithNews(unseen);
    expect(local.data[NEWS_KEY]).toMatchObject({ seen: false, badgeCleared: true });
    expect(card()).not.toBeNull();
  });

  it('"Entendi" dismisses the card for good (and the page card with it)', async () => {
    const { local, card, button, openPage } = await popupWithNews(unseen);
    button('Entendi')?.click();
    await tick();
    expect(card()).toBeNull();
    expect(local.data[NEWS_KEY].seen).toBe(true);
    expect(openPage).not.toHaveBeenCalled();
    const again = await popupWithNews(local.data[NEWS_KEY]);
    expect(again.card()).toBeNull();
  });

  it('"Ver tudo" opens the Novidades page and counts the news as seen', async () => {
    const { local, button, openPage } = await popupWithNews(unseen);
    button('Ver tudo')?.click();
    await tick();
    expect(openPage).toHaveBeenCalledOnce();
    expect(local.data[NEWS_KEY].seen).toBe(true);
  });

  it.each([
    ['pt_BR', 'Novidades'],
    ['en', "What's new"],
  ])('always links to the release history (%s), also with no news', async (locale, label) => {
    const { root, card, openPage } = await popupWithNews(undefined, /** @type {'pt_BR' | 'en'} */ (locale));
    expect(card()).toBeNull();
    const link = /** @type {HTMLButtonElement} */ (root.querySelector('[data-whats-new]'));
    expect(link.textContent).toBe(label);
    link.click();
    expect(openPage).toHaveBeenCalledOnce();
  });

  it.each([
    ['no news', undefined],
    ['seen news', { ...unseen, seen: true }],
  ])('has no card with %s', async (_, news) => {
    const { card, local } = await popupWithNews(news);
    expect(card()).toBeNull();
    expect(local.writes).toBe(0);
  });
});
