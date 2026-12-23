import { describe, it, expect, vi, afterEach } from 'vitest';
import { stepKey, listenStepKeys, textKey, listenTextKeys } from '../extension/src/step-keys.js';

/** @param {string} key @param {KeyboardEventInit} [init] @param {EventTarget} [target] */
const press = (key, init = {}, target = document.body) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
};
/** @type {(() => void)[]} */
const stops = [];
afterEach(() => { stops.splice(0).forEach((s) => s()); document.body.replaceChildren(); });

describe('keys for previous and next (spotify-song-lists D11)', () => {
  it('"," is previous and "." is next', () => {
    expect(stepKey(new KeyboardEvent('keydown', { key: ',' }))).toBe(-1);
    expect(stepKey(new KeyboardEvent('keydown', { key: '.' }))).toBe(1);
    expect(stepKey(new KeyboardEvent('keydown', { key: 'n' }))).toBeNull();
    expect(stepKey(new KeyboardEvent('keydown', { key: 'ArrowRight' }))).toBeNull();
  });

  it('leaves keys with a modifier to the site (Spotify\'s Shift + "." is its speed)', () => {
    for (const mod of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey']) {
      expect(stepKey(new KeyboardEvent('keydown', { key: '.', [mod]: true }))).toBeNull();
    }
  });

  it('leaves repeats, keys already handled and keys while composing', () => {
    expect(stepKey(new KeyboardEvent('keydown', { key: '.', repeat: true }))).toBeNull();
    expect(stepKey(new KeyboardEvent('keydown', { key: '.', isComposing: true }))).toBeNull();
    const handled = new KeyboardEvent('keydown', { key: '.', cancelable: true });
    handled.preventDefault();
    expect(stepKey(handled)).toBeNull();
  });

  it('steps on the page, and takes the key so nothing else acts on it', () => {
    const onStep = vi.fn(() => true);
    stops.push(listenStepKeys(window, onStep));
    const e = press('.');
    expect(onStep).toHaveBeenCalledWith(1);
    expect(e.defaultPrevented).toBe(true);
    press(',');
    expect(onStep).toHaveBeenLastCalledWith(-1);
  });

  it('leaves the key alone when there was nothing to step', () => {
    stops.push(listenStepKeys(window, () => false));
    expect(press('.').defaultPrevented).toBe(false);
  });

  it('does nothing while the user types in a field', () => {
    const onStep = vi.fn(() => true);
    stops.push(listenStepKeys(window, onStep));
    document.body.innerHTML = '<input><textarea></textarea><select></select><div contenteditable="true"><span>x</span></div>';
    for (const sel of ['input', 'textarea', 'select', '[contenteditable] span']) press('.', {}, /** @type {Element} */ (document.querySelector(sel)));
    expect(onStep).not.toHaveBeenCalled();
  });

  it('stops listening', () => {
    const onStep = vi.fn(() => true);
    listenStepKeys(window, onStep)();
    press('.');
    expect(onStep).not.toHaveBeenCalled();
  });
});

describe('keys for the text size (panel-reading-comfort D4)', () => {
  /** @param {string} key @param {KeyboardEventInit} [init] */
  const key = (key, init = {}) => textKey(new KeyboardEvent('keydown', { key, ...init }));
  it('"+" and "=" enlarge, "-" shrinks: "+" needs Shift on most keyboards', () => {
    expect(key('+', { shiftKey: true })).toBe(1);
    expect(key('+')).toBe(1); // the number pad
    expect(key('=')).toBe(1);
    expect(key('-')).toBe(-1);
    expect(key('_', { shiftKey: true })).toBeNull();
    expect(key('0')).toBeNull();
  });
  it('leaves Cmd/Ctrl and "+" or "-" to Chrome\'s own zoom, and Alt to the system', () => {
    for (const mod of ['ctrlKey', 'altKey', 'metaKey']) {
      for (const k of ['+', '=', '-']) expect(key(k, { [mod]: true })).toBeNull();
    }
  });
  it('does nothing while the user types in a field, and stops listening', () => {
    const onKey = vi.fn(() => true);
    const stop = listenTextKeys(document, onKey);
    document.body.innerHTML = '<input>';
    press('-', {}, /** @type {Element} */ (document.querySelector('input')));
    expect(onKey).not.toHaveBeenCalled();
    expect(press('-').defaultPrevented).toBe(true);
    expect(onKey).toHaveBeenCalledWith(-1);
    stop();
    press('-');
    expect(onKey).toHaveBeenCalledTimes(1);
  });
});
