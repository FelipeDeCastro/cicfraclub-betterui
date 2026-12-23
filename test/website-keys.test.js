import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lightKeys } from '../website/src/keys.js';
import { stepKey, textKey } from '../extension/src/step-keys.js';

const press = (/** @type {string} */ key, init = {}, target = /** @type {EventTarget} */ (document.body)) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
const release = () => document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'x', bubbles: true }));
const down = () => [...document.querySelectorAll('kbd.down')].map((k) => /** @type {HTMLElement} */ (k).dataset.key);

/** @type {() => void} */
let stop;
beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `<input>${[',', '.', '-', '+'].map((k) => `<kbd data-key="${k}"></kbd>`).join('')}`;
  stop = lightKeys(window, { stepKey, textKey });
});
afterEach(() => { stop(); vi.useRealTimers(); });

describe("the website's shortcut keys", () => {
  it.each([[',', ','], ['.', '.'], ['-', '-'], ['+', '+'], ['=', '+']])('presses the picture for "%s"', (key, picture) => {
    press(key);
    expect(down()).toEqual([picture]);
    vi.advanceTimersByTime(1000);
    expect(down()).toEqual([picture]); // held down
    release();
    expect(down()).toEqual([]);
  });

  it('keeps a quick tap down long enough to be seen', () => {
    press('.');
    release();
    expect(down()).toEqual(['.']);
    vi.advanceTimersByTime(200);
    expect(down()).toEqual([]);
  });

  it("leaves alone what the extension does: Chrome's zoom, other keys and typing", () => {
    press('+', { metaKey: true });
    press('-', { ctrlKey: true });
    press('a');
    press('.', {}, /** @type {HTMLInputElement} */ (document.querySelector('input')));
    expect(down()).toEqual([]);
  });

  it('lets go when the window loses the focus', () => {
    press(',');
    vi.advanceTimersByTime(1000);
    window.dispatchEvent(new Event('blur'));
    expect(down()).toEqual([]);
  });
});
