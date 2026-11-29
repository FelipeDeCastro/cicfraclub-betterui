// @ts-check
// The one-time "what's new" card on the first song page after an update (release-notes, design D4).
// Looks like the notice (site's snackbar), in a shadow root; never takes focus from the song.
import { ARRIVING_ATTR, LEAVING_ATTR, PENDING_ATTR } from './controller.js';
import { FEATURE_LINE, NEWS, displayVersion } from './release-notes.js';
import { isSongPage, keyRow, sidebar } from './site.js';
import { credit } from './author.js';

const HOST_ID = 'cbu-news';
const EDGE_PX = 24;
const BAR_GAP_PX = 16;
const CARD_WIDTH_PX = 360;
/** Narrower than this, the sidebar is collapsed to icons (74 px live) and can't hold the card. */
const MIN_SIDEBAR_PX = 280;
const EXIT_MS = 300;
const LIST_BAR = 'nav[data-list-mode]';

const CSS = `
:host { all: initial; }
[data-card] {
  position: fixed; right: ${EDGE_PX}px; bottom: ${EDGE_PX}px; z-index: 16;
  width: ${CARD_WIDTH_PX}px; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 16px;
  border-radius: 16px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
  font: 14px/20px Roboto, "Helvetica Neue", Arial, sans-serif;
  transform: translateY(16px); opacity: 0; transition: transform 0.3s, opacity 0.3s;
}
[data-card][data-tone="light"] { background: #f1f1f1; color: #1b1b1b; --muted: #555; --button: rgba(0, 0, 0, 0.06); }
[data-card][data-tone="dark"] { background: #1b1b1b; color: #f1f1f1; --muted: #bbb; --button: rgba(255, 255, 255, 0.1); }
[data-card][data-visible="true"] { transform: none; opacity: 1; }
.brand { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; font-size: 12px; line-height: 16px; font-weight: 500; color: var(--muted); }
.brand svg { width: 20px; height: 20px; flex: none; border-radius: 5px; }
.head { display: flex; align-items: flex-start; gap: 8px; }
h2 { margin: 0; font-size: 16px; line-height: 24px; font-weight: 700; }
.titles { flex: 1; }
ul { margin: 8px 0 16px; padding: 0 0 0 18px; display: grid; gap: 4px; }
li::marker { color: #ff6600; }
.actions { display: flex; gap: 8px; flex-wrap: wrap; }
button {
  all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer; font-weight: 500; border-radius: 999px; padding: 8px 16px; background: var(--button); color: inherit;
}
button.primary { background: #ff6600; color: #fff; }
button.close { flex: none; width: 32px; height: 32px; padding: 0; border-radius: 10px; }
button:focus-visible, a:focus-visible { outline: 2px solid #ff6600; outline-offset: 2px; }
[data-credit] { margin: 12px 0 0; font-size: 12px; line-height: 16px; color: var(--muted); }
[data-credit] a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
svg { width: 20px; height: 20px; }
@media (prefers-reduced-motion: reduce) { [data-card] { transition: none; transform: none; } }
`;

// The extension's toolbar icon (two columns and a bookmark), inline so no file is exposed to the page.
const BRAND_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#ea5a0f"/><rect x="5" y="7" width="10" height="19" rx="2" fill="#fff"/><rect x="17" y="7" width="10" height="19" rx="2" fill="#fff"/><path d="M21 4h6v10l-3-2.4-3 2.4z" fill="#1c1917"/></svg>';
const CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.3 5.7a1 1 0 0 0-1.4 0L12 10.6 7.1 5.7a1 1 0 1 0-1.4 1.4l4.9 4.9-4.9 4.9a1 1 0 1 0 1.4 1.4l4.9-4.9 4.9 4.9a1 1 0 0 0 1.4-1.4L13.4 12l4.9-4.9a1 1 0 0 0 0-1.4z"/></svg>';

/**
 * @param {{
 *   doc: Document,
 *   store: import('./news-store.js').NewsStore,
 *   t: (key: string, subs?: string | string[]) => string,
 *   openPage: () => void,
 *   delayMs?: number,
 * }} options
 * @returns {{ stop(): void }}
 */
export function startNewsCard({ doc, store, t, openPage, delayMs = 600 }) {
  const root = doc.documentElement;
  const win = doc.defaultView;
  let stopped = false;
  let shown = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {HTMLElement | null} */
  let cardEl = null;

  const songShown = () => isSongPage(doc) && ![PENDING_ATTR, ARRIVING_ATTR, LEAVING_ATTR].some((a) => root.hasAttribute(a));

  const place = () => {
    if (!cardEl) return;
    // The list bar floats above the window's bottom edge: keep the card a gap above the bar's top.
    const bar = doc.querySelector(LIST_BAR)?.getBoundingClientRect();
    const above = bar && bar.height > 0 && win ? Math.round(win.innerHeight - bar.top) + BAR_GAP_PX : 0;
    cardEl.style.bottom = `${Math.max(EDGE_PX, above)}px`;
    // Over the bottom of the sidebar, so it never covers the song, split or not (design D4).
    // Without a sidebar wide enough for it (hidden, or collapsed to icons), the bottom-right corner.
    const aside = sidebar(doc)?.getBoundingClientRect();
    if (aside && aside.width >= MIN_SIDEBAR_PX) {
      cardEl.style.left = `${Math.round(aside.left)}px`;
      cardEl.style.right = 'auto';
      cardEl.style.width = `${Math.round(Math.min(CARD_WIDTH_PX, aside.width))}px`;
    } else {
      for (const prop of ['left', 'right', 'width']) cardEl.style.removeProperty(prop);
    }
  };

  const observer = new MutationObserver(() => (shown ? place() : check()));

  function stop() {
    stopped = true;
    clearTimeout(timer);
    observer.disconnect();
    win?.removeEventListener('resize', place);
  }

  function check() {
    if (stopped || shown) return;
    if (!songShown()) { clearTimeout(timer); timer = undefined; return; }
    timer ??= setTimeout(show, delayMs);
  }

  async function show() {
    timer = undefined;
    if (stopped || shown || !songShown()) return;
    const news = await store.unseen().catch(() => undefined);
    if (!news || news.cardShown) { stop(); return; }
    if (stopped || shown || !songShown()) return;
    shown = true;
    render();
    await store.markCardShown().catch(() => {}); // never twice, even if the tab closes without a click (design D3)
  }

  /** Closes the card and counts the news as seen. */
  function dismiss() {
    const card = cardEl;
    stop();
    cardEl = null;
    store.markSeen().catch(() => {}); // the extension may have been reloaded meanwhile
    if (!card) return;
    card.setAttribute('data-visible', 'false');
    setTimeout(() => doc.getElementById(HOST_ID)?.remove(), EXIT_MS);
  }

  function render() {
    const host = doc.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = CSS;
    const card = doc.createElement('div');
    card.setAttribute('data-card', '');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-labelledby', 'cbu-news-brand cbu-news-title');
    // The site's "reverse" style, like the notice: light card on the dark theme, dark on the light theme.
    card.setAttribute('data-tone', root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    card.setAttribute('data-visible', 'false');

    // Whose news this is: the card sits on Cifra Club's page and must not pass for the site's own.
    const brand = doc.createElement('p');
    brand.id = 'cbu-news-brand';
    brand.className = 'brand';
    brand.setAttribute('data-brand', '');
    brand.innerHTML = BRAND_ICON;
    brand.append(t('newsByExtension', t('extName')));
    const title = doc.createElement('h2');
    title.id = 'cbu-news-title';
    title.textContent = t('newsTitle', displayVersion(NEWS.version));
    const close = doc.createElement('button');
    close.type = 'button';
    close.className = 'close';
    close.setAttribute('aria-label', t('noticeClose'));
    close.innerHTML = CLOSE_ICON;
    close.addEventListener('click', dismiss);
    const head = doc.createElement('div');
    head.className = 'head';
    const titles = doc.createElement('div');
    titles.className = 'titles';
    titles.append(brand, title);
    head.append(titles, close);

    const list = doc.createElement('ul');
    for (const feature of NEWS.features) {
      const li = doc.createElement('li');
      li.textContent = t(FEATURE_LINE[feature]);
      list.append(li);
    }

    const actions = doc.createElement('div');
    actions.className = 'actions';
    // The site's own control for the release's feature, when this page has it (release-notes delta of remember-song-key).
    const tryControl = () => keyRow(doc, 'capo');
    if (tryControl()) {
      const tryNow = doc.createElement('button');
      tryNow.type = 'button';
      tryNow.className = 'primary';
      tryNow.textContent = t('newsTryNow');
      tryNow.addEventListener('click', () => {
        dismiss();
        // The site's own menu opens for the user; a script click is never learned, their pick is.
        tryControl()?.click();
      });
      actions.append(tryNow);
    }
    const seeAll = doc.createElement('button');
    seeAll.type = 'button';
    seeAll.textContent = t('newsSeeAll');
    seeAll.addEventListener('click', () => { dismiss(); openPage(); });
    actions.append(seeAll);

    card.append(head, list, actions, credit(doc, t));
    shadow.append(style, card);
    doc.body.append(host);
    cardEl = card;
    place();
    win?.addEventListener('resize', place);
    void card.getBoundingClientRect();
    card.setAttribute('data-visible', 'true');
  }

  (async () => {
    const news = await store.unseen().catch(() => undefined);
    if (!news || news.cardShown || stopped) return;
    observer.observe(root, { attributes: true, attributeFilter: [PENDING_ATTR, ARRIVING_ATTR, LEAVING_ATTR] });
    observer.observe(doc.body, { childList: true, subtree: true });
    check();
  })();

  return { stop };
}
