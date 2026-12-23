// @ts-check
// Scrolls a song so its chords are in full view when it opens (panel-reading-comfort, design D3).
// - In columns the site does it itself, on picking a split and on every window resize (seen live: the columns' bottom goes
//   32 px above the window's). The extension only asks again, with a resize event, once everything it applies is in place.
// - In one column (the side panel only) the site does nothing: chords that fit are centred in the free space between the
//   pinned diagrams and the floating bar; longer ones start right under the diagrams, from the key line.
import { isSplitApplied } from './site.js';
import { textKey } from './step-keys.js';

/** Again after these delays: diagrams, video and notes above the chords arrive late and push them down. */
const AGAIN_MS = [0, 150, 500, 1200];
const GAP = 16;

/** @param {Document} doc */
export function alignChords(doc) {
  const win = /** @type {Window} */ (doc.defaultView);
  const chords = doc.querySelector('pre[data-chord-content]')?.getBoundingClientRect();
  if (!chords?.height) return;
  const tone = doc.querySelector('[data-anchor="--chord-tone"]')?.getBoundingClientRect();
  const start = tone?.height && tone.top < chords.top && chords.top - tone.top < 160 ? tone.top : chords.top;
  const list = doc.querySelector('[data-chords-list]');
  const pinned = list && win.getComputedStyle(list).position === 'sticky'
    ? list.getBoundingClientRect().height + (parseFloat(win.getComputedStyle(list).top) || 0) : 0;
  const bar = doc.querySelector('nav[data-chord-tools][data-floating]')?.getBoundingClientRect();
  const top = pinned + GAP;
  const bottom = (bar?.height && bar.top > win.innerHeight / 2 ? bar.top : win.innerHeight) - GAP;
  if (start >= top && chords.bottom <= bottom) return; // all in view already
  const spare = Math.max(0, bottom - top - (chords.bottom - start));
  const by = start - top - spare / 2;
  if (Math.abs(by) >= 1) win.scrollBy({ top: by, behavior: 'auto' });
}

/**
 * Before the chords change size in one column: what to call after, so the line in the middle of the window stays there.
 * @param {Document} doc @returns {() => void}
 */
export function holdPlace(doc) {
  const win = /** @type {Window} */ (doc.defaultView);
  const box = () => doc.querySelector('pre[data-chord-content]')?.getBoundingClientRect();
  const before = box();
  const middle = win.innerHeight / 2;
  if (!before?.height || before.top > middle || before.bottom < middle || isSplitApplied(doc)) return () => {};
  const share = (middle - before.top) / before.height;
  return () => {
    const after = box();
    const by = after ? after.top + share * after.height - middle : 0;
    if (Math.abs(by) >= 1) win.scrollBy({ top: by, behavior: 'auto' });
  };
}

/**
 * @param {{ doc: Document, panel: boolean, isUserEvent: (event: Event) => boolean }} options
 */
export function createPlacer({ doc, panel, isUserEvent }) {
  const win = /** @type {Window} */ (doc.defaultView);
  /** @type {ReturnType<typeof setTimeout>[]} */
  let timers = [];
  let moved = false;
  const cancel = () => { timers.forEach(clearTimeout); timers = []; };
  /** The user took over: the page stays where they put it. @param {Event} event */
  const onUser = (event) => {
    if (!isUserEvent(event) || (event.type === 'keydown' && textKey(/** @type {KeyboardEvent} */ (event)) !== null)) return;
    moved = true;
    cancel();
  };
  const EVENTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  for (const type of EVENTS) doc.addEventListener(type, onUser, { capture: true, passive: true });
  const align = () => {
    if (isSplitApplied(doc)) win.dispatchEvent(new Event('resize'));
    else if (panel) alignChords(doc);
  };
  return {
    /** Whether the user has scrolled or pressed something on this song. */
    get moved() { return moved; },
    place() {
      cancel();
      if (moved) return;
      timers = AGAIN_MS.map((ms) => setTimeout(align, ms));
    },
    /** Another song: it is placed afresh. */
    reset() { moved = false; cancel(); },
    stop() {
      cancel();
      for (const type of EVENTS) doc.removeEventListener(type, onUser, { capture: true });
    },
  };
}
