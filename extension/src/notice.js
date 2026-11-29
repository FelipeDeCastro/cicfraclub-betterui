// @ts-check
// A notice that looks and behaves like the site's own "Ajustes salvos em todas as cifras." (design D18).
// Rendered in a shadow root so neither the site's styles nor ours leak.

export const NOTICE_MS = 5000;
const EXIT_MS = 300;

const CSS = `
:host { all: initial; }
[data-card] {
  position: fixed; left: 50%; bottom: 24px; z-index: 16;
  width: 330px; max-width: calc(100vw - 32px); box-sizing: border-box;
  border-radius: 16px; overflow: hidden;
  font: 14px/20px Roboto, "Helvetica Neue", Arial, sans-serif;
  transform: translate(-50%, 100%); opacity: 0;
  transition: transform 0.3s, opacity 0.3s;
}
[data-card][data-tone="light"] { background: #f1f1f1; color: #1b1b1b; --track: #c6c6c6; --button: rgba(0, 0, 0, 0.04); }
[data-card][data-tone="dark"] { background: #1b1b1b; color: #f1f1f1; --track: #4a4a4a; --button: rgba(255, 255, 255, 0.08); }
[data-card][data-visible="true"] { transform: translate(-50%, 0); opacity: 1; }
.row { display: flex; align-items: center; gap: 8px; padding: 8px; }
p { margin: 0; flex: 1; padding: 6px 10px; }
button {
  all: unset; box-sizing: border-box; flex: none; display: flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 10px; background: var(--button); color: inherit; cursor: pointer;
}
button:focus-visible { outline: 2px solid #ff6600; outline-offset: 2px; }
svg { width: 20px; height: 20px; }
.bar { display: block; height: 4px; background: var(--track); border-radius: 999px; position: relative; }
.bar::after {
  content: ""; position: absolute; inset: 0 auto 0 0; width: 0; background: #ff6600; border-radius: 999px;
  animation: cbu-countdown ${NOTICE_MS}ms linear forwards;
}
@keyframes cbu-countdown { to { width: 100%; } }
@media (prefers-reduced-motion: reduce) {
  [data-card] { transition: none; }
  .bar::after { animation: none; width: 100%; }
}
`;

const CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.3 5.7a1 1 0 0 0-1.4 0L12 10.6 7.1 5.7a1 1 0 1 0-1.4 1.4l4.9 4.9-4.9 4.9a1 1 0 1 0 1.4 1.4l4.9-4.9 4.9 4.9a1 1 0 0 0 1.4-1.4L13.4 12l4.9-4.9a1 1 0 0 0 0-1.4z"/></svg>';

/**
 * @param {{ doc: Document, closeLabel: string }} options
 */
export function createNotice({ doc, closeLabel }) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let removal;

  const remove = () => doc.getElementById('cbu-notice')?.remove();

  function hide() {
    clearTimeout(timer);
    const card = doc.getElementById('cbu-notice')?.shadowRoot?.querySelector('[data-card]');
    if (!card) return;
    card.setAttribute('data-visible', 'false');
    clearTimeout(removal);
    removal = setTimeout(remove, EXIT_MS);
  }

  /** @param {string} message */
  function show(message) {
    clearTimeout(timer);
    clearTimeout(removal);
    remove();
    const host = doc.createElement('div');
    host.id = 'cbu-notice';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = CSS;
    const card = doc.createElement('div');
    card.setAttribute('data-card', '');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    // The site's "reverse" style: a light card on the dark theme, a dark one on the light theme.
    card.setAttribute('data-tone', doc.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    card.setAttribute('data-visible', 'false');
    const row = doc.createElement('div');
    row.className = 'row';
    const text = doc.createElement('p');
    text.textContent = message;
    const close = doc.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', closeLabel);
    close.innerHTML = CLOSE_ICON;
    close.addEventListener('click', hide);
    const bar = doc.createElement('span');
    bar.className = 'bar';
    row.append(text, close);
    card.append(row, bar);
    shadow.append(style, card);
    doc.body.append(host);
    // Lay it out hidden first, then show it: it slides up from below, like the site's.
    void card.getBoundingClientRect();
    card.setAttribute('data-visible', 'true');
    timer = setTimeout(hide, NOTICE_MS);
  }

  return { show, hide };
}
