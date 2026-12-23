// @ts-check
// Watches for song pages and re-applies the remembered split, key settings and chord shapes, and the text size; learns the user's picks
// (design D4, D5, D15, D16; remember-chord-shapes D4, D5; remember-song-key D3-D6).
import { applySplit, APPLY_TIMING } from './apply.js';
import { nextFrame, startLearning } from './learn.js';
import { applyKeySteps, KEY_NOTICES, pendingKeySteps, startKeyLearning } from './keys.js';
import { applyShapes, pendingShapes, startShapeLearning } from './shapes.js';
import { createPlacer, holdPlace } from './place.js';
import { applyText, pendingText, pressText, saveText, startTextLearning } from './text.js';
import { songKeyOf } from './shapes-store.js';
import {
  instrument, isKeyMenuOpen, isNarrowSongPage, isPickerOpen, isSongPage, isSplitApplied, leadsToAnotherPage, shapeSheet, sidebar,
  splitAccess, textPercent, textSlider, versionOf,
} from './site.js';

/** On <html> while a song waits for its split: the song's chords are hidden, then fade in (content.css). */
export const PENDING_ATTR = 'data-cbu-pending';
/** On <html> after the user heads to another page: the current song card fades out (content.css). */
export const LEAVING_ATTR = 'data-cbu-leaving';
/** On <html> from a new song's first frame until it is revealed: the whole song card stays hidden (content.css). */
export const ARRIVING_ATTR = 'data-cbu-arriving';

/**
 * @typedef {import('./apply.js').ApplyTiming & {
 *   retryDelayMs: number, maxAttempts: number,
 *   settleMs: number, leaveTimeoutMs: number, noticeBurstMs: number, subscriberCheckMs?: number, noticeConfirmMs?: number,
 * }} Timing
 * settleMs: how long a new song waits for the site to reset the split before it is shown as is.
 * leaveTimeoutMs: how long the current song stays faded out if no navigation follows the click.
 * noticeBurstMs: column-size presses closer together than this get one notice.
 * subscriberCheckMs: from navigation start, how long a subscriber's split waits for the site's own subscription check
 *   (respect-split-ad-gate, design D2); after that it is taken as settled.
 * noticeConfirmMs: how long a picked split may take to show before its "saved" notice is dropped (design D5).
 */

/** @type {Timing} */
export const TIMING = { ...APPLY_TIMING, retryDelayMs: 300, maxAttempts: 5, settleMs: 250, leaveTimeoutMs: 1500, noticeBurstMs: 600, subscriberCheckMs: 6000, noticeConfirmMs: 1000 };

/** @param {Event} event */
const isTrusted = (event) => event.isTrusted;

/**
 * @param {{
 *   doc: Document,
 *   prefs: import('./prefs.js').PrefsStore,
 *   isUserEvent?: (event: Event) => boolean,
 *   timing?: Timing,
 *   isAlive?: () => boolean,
 *   shapes?: import('./shapes-store.js').ShapesStore,
 *   sinceNavigation?: () => number,
 *   panel?: boolean,
 *   notify?: (messageKey: 'noticeSplitSaved' | 'noticeNoSplitSaved' | 'noticeSizeSaved' | 'noticeShapeSaved' | 'noticeShapeReset'
 *     | 'noticeTextSaved' | 'noticeTextReset'
 *     | typeof KEY_NOTICES[keyof typeof KEY_NOTICES][keyof typeof KEY_NOTICES['key']], sub?: string) => void,
 * }} options
 * isAlive: false once the extension was reloaded, updated or removed under this tab; the controller then stops.
 * sinceNavigation: milliseconds since the page started loading (performance.now on the page).
 * panel: the page is in the side panel (spotify-song-lists D6). In the desktop layout (a wide panel) everything works
 *   as in a tab; in the narrow one, key, capo, tuning and shapes go through the narrow controls, and no split (the
 *   site offers none there). The layout is checked on every change, so resizing the panel switches.
 */
export function startController({
  doc, prefs, isUserEvent = isTrusted, timing = TIMING, isAlive = () => true, shapes, notify = () => {},
  sinceNavigation = () => performance.now(), panel = false,
}) {
  /** A song page the extension works on: in a tab the desktop layout only, in the panel the narrow one too. */
  const songPage = () => isSongPage(doc) || (panel && isNarrowSongPage(doc));
  /** Where the text size works: in a narrow tab too, where the site's control is the panel's (panel-reading-comfort D4). */
  const textPage = () => isSongPage(doc) || isNarrowSongPage(doc);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let sizeNotice;
  // Confirm what was saved, like the site's own notice (design D18); a burst of size presses gets one.
  /** @param {{ kind: 'split', split: import('./site.js').SplitMode } | { kind: 'size' }} saved */
  const onSaved = (saved) => {
    if (saved.kind === 'split' && saved.split === 'none') notify('noticeNoSplitSaved');
    else if (saved.kind === 'split') {
      // Only once the split shows: the site may answer the pick with its ad prompt instead (design D5).
      const end = Date.now() + (timing.noticeConfirmMs ?? 1000);
      const wait = () => {
        if (isSplitApplied(doc)) notify('noticeSplitSaved');
        else if (Date.now() < end && !stopped) setTimeout(wait, timing.pollMs);
      };
      wait();
    }
    else {
      clearTimeout(sizeNotice);
      sizeNotice = setTimeout(() => notify('noticeSizeSaved'), timing.noticeBurstMs);
    }
  };
  const stopLearning = startLearning({ doc, prefs, isUserEvent, onSaved });
  const root = doc.documentElement;
  const location = /** @type {Location} */ (doc.defaultView?.location);

  // Settings remembered for the song on screen (loaded from storage when the song changes): chord shapes, and key,
  // capo and tuning per version.
  /**
   * @type {{ key: string | null, shapes: import('./shapes-store.js').SongShapes | null, keys: import('./shapes-store.js').SongKeys | null,
   *   text: number | null, textSkipped: boolean, loaded: boolean, skipped: Set<string>, keySkipped: Set<import('./site.js').KeyControl> }}
   */
  let song = { key: null, shapes: null, keys: null, text: null, textSkipped: false, loaded: true, skipped: new Set(), keySkipped: new Set() };
  let anyShapes = false;
  /** @type {Promise<unknown> | null} the shapes being loaded (awaited by idle()) */
  let loading = null;
  const shapesOn = () => !!shapes && prefs.current.enabled;
  function loadShapes() {
    const key = songKeyOf(location.pathname);
    if (song.key === key && song.loaded) { song.skipped = new Set(); song.keySkipped = new Set(); song.textSkipped = false; return; }
    song = { key, shapes: null, keys: null, text: null, textSkipped: false, loaded: !shapes || !key, skipped: new Set(), keySkipped: new Set() };
    if (!shapes || !key) return;
    const load = shapes.getSong(key).then((found) => {
      if (song.key !== key) return;
      song.shapes = found?.shapes ?? null;
      song.keys = found?.keys ?? null;
      song.text = found?.text ?? null;
      song.loaded = true;
      schedule();
    });
    const tracked = load.finally(() => { if (loading === tracked) loading = null; });
    loading = tracked;
  }
  shapes?.count().then((n) => { anyShapes = anyShapes || n > 0; });
  const stopShapeLearning = shapes
    ? startShapeLearning({
      doc, prefs, store: shapes, isUserEvent, narrow: panel,
      onSaved: ({ chord, mount, reset }) => {
        // Keep the cached shapes in step at once, so the site's re-render is never "corrected" back.
        const inst = instrument(doc);
        if (inst && song.key) {
          const next = { ...(song.shapes ?? {}) };
          const forInst = { ...(next[inst] ?? {}) };
          if (reset) delete forInst[chord]; else forInst[chord] = mount;
          next[inst] = forInst;
          song.shapes = next;
          song.skipped.delete(chord);
        }
        if (!reset) anyShapes = true;
        notify(reset ? 'noticeShapeReset' : 'noticeShapeSaved', chord);
      },
    })
    : () => {};
  // Key, capo and tuning: learned from the user's own clicks. While one is being learned the page already shows the
  // new value and the cache doesn't yet: the controller keeps its hands off until the cache has caught up.
  let keyBusy = false;
  const stopKeyLearning = shapes
    ? startKeyLearning({
      doc, prefs, store: shapes, isUserEvent, timing, narrow: panel,
      onBusy: (busy) => { keyBusy = busy; if (!busy) schedule(); },
      onSaved: async ({ control, reset, value }) => {
        const found = song.key ? await shapes.getSong(song.key) : null;
        if (found && song.key === songKeyOf(location.pathname)) { song.keys = found.keys; song.shapes = found.shapes; }
        else if (!found) song.keys = null;
        song.keySkipped.delete(control);
        if (!reset) anyShapes = true;
        const notice = KEY_NOTICES[control];
        if (reset) notify(notice.reset); else notify(notice.saved, value);
      },
    })
    : () => {};
  // The text size: the song's own, or the one songs without their own share (panel-reading-comfort D2).
  let textBusy = false;
  let applyingText = false;
  /** The text size keys are being handled, until the size is saved. */
  let resizing = false;
  /** @param {string} saved @param {number | null} text */
  const textSaved = (saved, text) => {
    if (song.key === saved) { song.text = text; song.textSkipped = false; }
    if (text !== null) anyShapes = true;
  };
  const stopTextLearning = shapes
    ? startTextLearning({
      doc, prefs, store: shapes, isUserEvent, settleMs: timing.noticeBurstMs,
      onBusy: (busy) => { textBusy = busy; if (!busy) schedule(); },
      onSaved: ({ song: saved, text, shown, announce }) => {
        textSaved(saved, text);
        if (announce) notify(text === null ? 'noticeTextReset' : 'noticeTextSaved', `${shown}%`);
      },
    })
    : () => {};
  const textToApply = () => {
    if (!textPage() || !shapesOn() || !song.loaded || !song.key || song.textSkipped || textBusy || resizing) return null;
    if (!applyingText && textSlider(doc)) return null; // the user has "Texto" open
    return pendingText(doc, song.text, prefs.current.textBase);
  };
  const placer = createPlacer({ doc, panel, isUserEvent });
  /** The song already scrolled into view, by path (the panel only). */
  let placedPath = '';
  let applyingKeys = false;
  /** The key settings to apply to this page: its version and instrument, only while nobody else is at the controls. */
  const pendingKeys = () => {
    if (!songPage() || !shapesOn() || !song.loaded || keyBusy) return [];
    if (!applyingKeys && (isKeyMenuOpen(doc, 'capo') || isKeyMenuOpen(doc, 'tuning') || isKeyMenuOpen(doc, 'key'))) return [];
    const version = versionOf(location.pathname);
    const inst = instrument(doc);
    if (version === null || !inst) return [];
    return pendingKeySteps(doc, song.keys?.[version]?.[inst], song.keySkipped);
  };
  // While the site's chord picker is open and it isn't the extension's own apply, the user is choosing: never
  // touch shapes then. The site applies a user's "Aplicar" a moment after the click, and acting in between
  // reset their selection (seen live on 2026-11-28).
  let applyingShapes = false;
  const pending = () => {
    if (!songPage() || !shapesOn() || !song.loaded) return [];
    if (!applyingShapes && (isPickerOpen(doc) || shapeSheet(doc))) return [];
    return pendingShapes(doc, song.shapes, song.skipped);
  };
  /** The new song's shapes are still loading: keep it hidden a moment longer. */
  const shapesUnknown = () => shapesOn() && !song.loaded;
  /** attempts per song, keyed by path */
  const attempts = new Map();
  let running = /** @type {Promise<void> | null} */ (null);
  let scheduled = false;
  let stopped = false;
  let lastPath = location.pathname;
  let settleUntil = 0;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let retry;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let settleTimer;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let leaveTimer;

  const songKey = () => location.pathname;
  const exhausted = () => (attempts.get(songKey()) ?? 0) >= timing.maxAttempts;
  const hide = () => root.setAttribute(PENDING_ATTR, '');
  const reveal = () => {
    settleUntil = 0;
    root.removeAttribute(PENDING_ATTR);
    root.removeAttribute(ARRIVING_ATTR);
    releaseSidebar();
  };
  const stopLeaving = () => { clearTimeout(leaveTimer); root.removeAttribute(LEAVING_ATTR); };

  // While the next song arrives, the site lays it out in one column for a moment, which centers the sidebar.
  // The sidebar stays visible (its panels have their own background, so fading it blinks): it is held where it
  // was, through CSS variables read by content.css while arriving (design D16).
  /** @type {[number, number] | null} where the sidebar sits in the split layout */
  let sidebarHome = null;
  const shift = () => ['--cbu-sidebar-x', '--cbu-sidebar-y'].map((v) => parseFloat(root.style.getPropertyValue(v)) || 0);
  /** Remembers where the sidebar sits, while the split layout is on screen. */
  const recordSidebar = () => {
    const el = sidebar(doc);
    if (!el || !isSplitApplied(doc)) return;
    const r = el.getBoundingClientRect();
    const [dx, dy] = root.hasAttribute(ARRIVING_ATTR) ? shift() : [0, 0];
    sidebarHome = [r.left - dx, r.top - dy];
  };
  /** Shifts the sidebar back to where it was (runs before paint, in the mutation callback). */
  const holdSidebar = () => {
    const el = sidebar(doc);
    if (!sidebarHome || !el || !root.hasAttribute(ARRIVING_ATTR)) return;
    const r = el.getBoundingClientRect();
    const [dx, dy] = shift();
    const x = Math.round(sidebarHome[0] - (r.left - dx));
    const y = Math.round(sidebarHome[1] - (r.top - dy));
    if (x === dx && y === dy) return;
    root.style.setProperty('--cbu-sidebar-x', `${x}px`);
    root.style.setProperty('--cbu-sidebar-y', `${y}px`);
  };
  const releaseSidebar = () => {
    root.style.removeProperty('--cbu-sidebar-x');
    root.style.removeProperty('--cbu-sidebar-y');
    if (!root.getAttribute('style')) root.removeAttribute('style');
  };

  /** A split other than "none" is remembered and the extension is on. */
  const active = () => {
    const p = prefs.current;
    return p.enabled && p.split != null && p.split !== 'none';
  };
  /**
   * A split is remembered and the site will let it through: never pick it when the site would answer with its ad or
   * sign-in prompt (respect-split-ad-gate, design D1). The pass is read on every check, so its expiry is noticed.
   */
  const splitOn = () => {
    if (!active()) return false;
    const access = splitAccess(doc);
    if (access === 'locked') return false;
    if (access === 'pass') return true; // also after a prompt: the user watched the ad
    return !gated && subscriberSettled();
  };
  /** The site answered a pick with its prompt on this document: no more picks until the pass (design D4). */
  let gated = false;
  // A subscriber's split waits for the site's own check (design D2): `data-sponsor` starts as a hint from cookies, and
  // the site sets it again once its subscription request answers. Picking before that brings up the ad prompt.
  let sponsorConfirmed = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let sponsorTimer;
  const subscriberSettled = () => {
    if (sponsorConfirmed) return true;
    const left = (timing.subscriberCheckMs ?? 0) - sinceNavigation();
    if (left <= 0) return true; // the check answered before the extension started, or never will
    clearTimeout(sponsorTimer);
    sponsorTimer = setTimeout(schedule, left + 1);
    return false;
  };
  const sponsorWatch = new MutationObserver(() => {
    sponsorConfirmed = true;
    nextFrame().then(schedule); // React applies the subscription in the same task: act one frame later
  });
  sponsorWatch.observe(root, { attributes: true, attributeFilter: ['data-sponsor'] });
  /** A split is to be applied on this page: only the desktop layout offers it. */
  const splitHere = () => splitOn() && isSongPage(doc);
  const splitWanted = () => splitHere() && !isSplitApplied(doc);
  const wanted = () => splitWanted() || pendingKeys().length > 0 || textToApply() !== null || pending().length > 0;
  /** Song changes fade out and in when something is to be applied (a split, or shapes for some songs). */
  const transitions = () => splitHere() || (shapesOn() && (anyShapes || prefs.current.textBase !== null));

  async function check() {
    scheduled = false;
    if (stopped || running) return;
    if (!isAlive()) { stop(); return; }
    if (songPage() && shapesUnknown()) return; // loading them schedules again
    if (!wanted() || exhausted()) {
      // A new song may still show the old split for a moment before the site resets it: wait for that. Timers
      // can fire a little ahead of Date.now, so check again when the wait is really over.
      const left = settleUntil - Date.now();
      if (left > 0 && !exhausted() && splitHere()) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(schedule, left + 1);
        return;
      }
      if (panel && songPage() && placedPath !== songKey()) {
        placedPath = songKey();
        placer.place();
      }
      reveal();
      return;
    }
    const key = songKey();
    attempts.set(key, (attempts.get(key) ?? 0) + 1);
    hide();
    running = (async () => {
      /** @type {import('./apply.js').ApplyResult} */
      let result = 'applied';
      try {
        // The split first, then key, capo and tuning, then the shapes (their chord names follow the key); the song is
        // shown once all are in place.
        const splitting = splitWanted();
        if (splitting) {
          result = await applySplit(doc, prefs.current, timing, {
            keepScroll: placer.moved,
            onReady: () => { if (!pendingKeys().length && textToApply() === null && !pending().length) reveal(); },
          });
          if (result === 'gated') {
            // Nothing more to do for the split on this page; key settings and shapes still apply (design D8).
            gated = true;
            result = 'applied';
          }
        }
        const keysToApply = result === 'applied' ? pendingKeys() : [];
        if (keysToApply.length) {
          applyingKeys = true;
          try { result = await applyKeySteps(doc, keysToApply, timing, song.keySkipped); } finally { applyingKeys = false; }
        }
        const text = result === 'applied' ? textToApply() : null;
        if (text !== null) {
          applyingText = true;
          try {
            const answer = await applyText(doc, text, timing);
            if (answer === 'unreachable') song.textSkipped = true; // the slider lacks it: keep it remembered
            else result = answer;
          } finally { applyingText = false; }
        }
        const shapesToApply = result === 'applied' ? pending() : [];
        if (shapesToApply.length) {
          applyingShapes = true;
          try { result = await applyShapes(doc, shapesToApply, timing, song.skipped); } finally { applyingShapes = false; }
        }
        if (result === 'applied') {
          if (panel || (splitting && isSplitApplied(doc))) {
            placedPath = songKey();
            placer.place();
          }
          reveal();
          if ((keysToApply.length || text !== null || shapesToApply.length) && song.key) shapes?.touch(song.key);
        }
      } catch {
        result = 'failed'; // never break the page
      }
      if (result === 'applied') attempts.delete(key);
      else if (exhausted()) reveal(); // give up on this song: show it as the site renders it
      else if (!stopped) {
        clearTimeout(retry);
        retry = setTimeout(schedule, timing.retryDelayMs);
      }
    })();
    await running;
    running = null;
    schedule();
  }

  function schedule() {
    if (scheduled || stopped) return;
    scheduled = true;
    queueMicrotask(check);
  }

  // The text size keys (panel-reading-comfort D4): the site's own buttons, pressed for the user. A burst is one change.
  /** @type {(1 | -1)[]} */
  let presses = [];
  /** @param {import('./shapes-store.js').ShapesStore} store */
  async function resize(store) {
    // Everything remembered goes on first, so the presses start from the song's own size.
    while (running || scheduled || loading) await (running ?? loading ?? Promise.resolve());
    const key = song.key;
    const before = textPercent(doc);
    if (!key || before === null) return;
    const here = () => !stopped && songKeyOf(location.pathname) === key;
    let now = before;
    let quietSince = Date.now();
    while (here() && Date.now() - quietSince < timing.noticeBurstMs) {
      if (!presses.length || running) {
        await new Promise((r) => setTimeout(r, timing.pollMs));
        continue;
      }
      const putBack = placer.moved ? holdPlace(doc) : placer.place;
      running = pressText(doc, () => (here() ? presses.shift() : undefined), timing).then((result) => { if (result === 'failed') presses = []; });
      try { await running; } finally { running = null; }
      if (here()) {
        now = textPercent(doc) ?? now;
        putBack();
      }
      quietSince = Date.now();
    }
    if (now === before) return;
    const text = await saveText({ prefs, store, song: key, before, now });
    textSaved(key, text);
    if (here()) notify(text === null ? 'noticeTextReset' : 'noticeTextSaved', `${now}%`);
  }

  /** The site moved to another page: hide the new song from its first frame if a split is to be applied. */
  function onNewPage() {
    placer.reset();
    placedPath = '';
    loadShapes();
    if (transitions() && songPage()) {
      if (!root.hasAttribute(ARRIVING_ATTR)) recordSidebar();
      root.setAttribute(ARRIVING_ATTR, '');
      holdSidebar();
      hide();
      if (splitHere()) {
        settleUntil = Date.now() + timing.settleMs;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(schedule, timing.settleMs);
      }
    }
    stopLeaving(); // after hide(): both run before the next paint, so nothing shows in between
  }

  // Mutation callbacks run before the browser paints: hide a new song now, so it is never drawn in one column.
  const observer = new MutationObserver(() => {
    if (!isAlive()) { stop(); return; }
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      onNewPage();
    }
    if (!running && wanted() && !exhausted()) hide();
    holdSidebar();
    schedule();
  });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-fullscreen'] });

  // Heading to another song: fade the current one out while the site loads the next (design D16).
  /** @param {MouseEvent} event */
  const onClick = (event) => {
    if (!isAlive()) { stop(); return; }
    if (!isUserEvent(event) || !transitions() || !songPage() || !leadsToAnotherPage(event, location)) return;
    recordSidebar();
    root.setAttribute(LEAVING_ATTR, '');
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(stopLeaving, timing.leaveTimeoutMs);
  };
  doc.addEventListener('click', onClick, true);

  const stopPrefs = prefs.onChange(schedule);
  loadShapes();
  if (wanted()) hide();
  schedule();

  /** Stops everything and leaves the page as the site renders it. */
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(retry);
    clearTimeout(settleTimer);
    clearTimeout(sizeNotice);
    observer.disconnect();
    sponsorWatch.disconnect();
    clearTimeout(sponsorTimer);
    doc.removeEventListener('click', onClick, true);
    stopPrefs();
    stopLearning();
    stopShapeLearning();
    stopKeyLearning();
    stopTextLearning();
    placer.stop();
    stopLeaving();
    reveal();
  }

  return {
    stop,
    /**
     * A text size key: bigger (1) or smaller (-1). @param {1 | -1} dir @returns {boolean} whether it is handled
     */
    resizeText(dir) {
      if (stopped || !isAlive() || !shapes || !prefs.current.enabled || textBusy || !textPage() || textPercent(doc) === null) return false;
      presses.push(dir);
      if (!resizing) {
        resizing = true;
        resize(shapes).catch(() => {}).finally(() => { resizing = false; presses = []; schedule(); }); // never break the page
      }
      return true;
    },
    /**
     * For the popup (design D6): "held-back" when a split is remembered but the site keeps it from this page (no access,
     * or it answered with its prompt), "applied" when the song shows it, "idle" otherwise.
     * @returns {import('./split-status.js').SplitStatus}
     */
    splitStatus() {
      if (!active()) return 'idle';
      if (isSplitApplied(doc)) return 'applied';
      if (splitAccess(doc) === 'locked' || (gated && splitAccess(doc) !== 'pass')) return 'held-back';
      return 'idle';
    },
    /** Resolves when no apply is running or queued (for tests). */
    async idle() {
      await Promise.resolve();
      while (running || scheduled || loading) {
        await (running ?? loading ?? Promise.resolve());
        await new Promise((r) => setTimeout(r, 0));
      }
    },
  };
}
