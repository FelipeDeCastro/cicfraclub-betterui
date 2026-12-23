// The pictures of the shortcut keys go down while the visitor holds the real ones.
// Which presses count is the extension's own rule (step-keys.js), handed in by site.js: not with Cmd or Ctrl, nor while typing.

const TAP = 160; // ms a picture stays down at least, so a quick tap is seen

/** @typedef {(e: KeyboardEvent) => 1 | -1 | null} Reader */

/** @param {Window} win @param {{ stepKey: Reader, textKey: Reader }} read @returns {() => void} stops */
export function lightKeys(win, { stepKey, textKey }) {
  /** @type {Map<Element, number>} when each picture went down */
  const down = new Map();
  /** @param {Event} event */
  const press = (event) => {
    const e = /** @type {KeyboardEvent} */ (event);
    const step = stepKey(e);
    const text = textKey(e);
    const key = step ? (step > 0 ? '.' : ',') : text ? (text > 0 ? '+' : '-') : null;
    const picture = key && win.document.querySelector(`kbd[data-key="${key}"]`);
    if (!picture) return;
    picture.classList.add('down');
    down.set(picture, Date.now());
  };
  // Any key up lets go of all: "+" can come up as "=" when Shift is released first.
  const release = () => {
    for (const [picture, at] of down) {
      const lift = () => { if (down.get(picture) === at) { down.delete(picture); picture.classList.remove('down'); } };
      const left = TAP - (Date.now() - at);
      if (left > 0) setTimeout(lift, left); else lift();
    }
  };
  win.addEventListener('keydown', press);
  win.addEventListener('keyup', release);
  win.addEventListener('blur', release);
  return () => {
    win.removeEventListener('keydown', press);
    win.removeEventListener('keyup', release);
    win.removeEventListener('blur', release);
  };
}
