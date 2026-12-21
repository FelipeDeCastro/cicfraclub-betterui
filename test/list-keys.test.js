import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startListKeys } from '../extension/src/list-keys.js';

const holder = document.createElement('div');
holder.innerHTML = readFileSync(join(import.meta.dirname, 'fixtures', 'panel-controls.html'), 'utf8');
/** @param {string} layout */
const markup = (layout) => /** @type {HTMLTemplateElement} */ (holder.querySelector(`template[data-layout="${layout}"]`)).innerHTML;
/** @param {string} key */
const press = (key) => { const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e; };
/** @type {(() => void) | undefined} */
let stop;
afterEach(() => { stop?.(); stop = undefined; document.body.replaceChildren(); });

/** @param {string} layout @param {boolean} [enabled] */
function setup(layout, enabled = true) {
  document.body.innerHTML = markup(layout);
  const prev = /** @type {HTMLButtonElement} */ (document.querySelector('[aria-labelledby="prevSong"]'));
  const next = /** @type {HTMLButtonElement} */ (document.querySelector('[aria-labelledby="nextSong"]'));
  const clicks = { prev: vi.fn(), next: vi.fn() };
  prev?.addEventListener('click', clicks.prev);
  next?.addEventListener('click', clicks.next);
  stop = startListKeys({ doc: document, prefs: { current: { enabled } } });
  return clicks;
}

describe('keys on Cifra Club\'s own lists (spotify-song-lists D11)', () => {
  it('presses the site\'s next and previous, in the narrow layout', () => {
    const clicks = setup('list-narrow');
    expect(press('.').defaultPrevented).toBe(true);
    expect(clicks.next).toHaveBeenCalledTimes(1);
    press(',');
    expect(clicks.prev).toHaveBeenCalledTimes(1);
  });

  it('presses the site\'s next in the desktop layout, and not a disabled previous', () => {
    const clicks = setup('list-desktop');
    press('.');
    expect(clicks.next).toHaveBeenCalledTimes(1);
    expect(press(',').defaultPrevented).toBe(false);
    expect(clicks.prev).not.toHaveBeenCalled();
  });

  it('leaves the keys alone on a song outside a list', () => {
    setup('desktop');
    expect(press('.').defaultPrevented).toBe(false);
  });

  it('does nothing while the extension is paused', () => {
    const clicks = setup('list-narrow', false);
    expect(press('.').defaultPrevented).toBe(false);
    expect(clicks.next).not.toHaveBeenCalled();
  });
});
