/* eslint-disable */
// Prototype, for reference only. See README.md.
(() => {
  const ICON = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 2.5h10M3 2.5v11M6.33 2.5v11M9.67 2.5v11M13 2.5v11M3 6.2h10M3 9.9h10M3 13.5h10" fill="none" stroke="currentColor"/><circle cx="6.33" cy="8" r="1.6" fill="currentColor"/><circle cx="9.67" cy="4.4" r="1.6" fill="currentColor"/></svg>';
  const ROWS = '[data-testid="tracklist-row"], [data-encore-id="listRow"]';
  const NOW = '[data-testid="now-playing-widget"]';
  const text = (el) => (el?.textContent || '').trim();

  function send(msg) {
    // Throws if the extension was reloaded while this page stayed open.
    try { return chrome.runtime.sendMessage(msg).catch(() => null); } catch { return Promise.resolve(null); }
  }

  function readTrack(el) {
    const link = el.querySelector('[data-testid="internal-track-link"], [data-testid="context-item-link"], a[href*="/track/"]');
    const title = text(link) || text(el.querySelector('[data-encore-id="listRowTitle"]'));
    let artists = [...el.querySelectorAll('a[href*="/artist/"]')].map(text).filter(Boolean);
    if (!artists.length && el.matches('[data-testid="tracklist-row"]') && /\/artist\//.test(location.pathname)) {
      artists = [text(document.querySelector('main h1'))].filter(Boolean);
    }
    if (!title || !artists.length) return null;
    return { title, artists: [...new Set(artists)] };
  }
  const idOf = (t) => t.title + '|' + t.artists.join(',');

  // --- Buttons ---------------------------------------------------------
  let currentRow = null, currentId = null;
  const results = new Map();

  function paint(btn, track) {
    const r = results.get(idOf(track));
    const state = !r ? 'unknown' : r.matches.length ? 'yes' : r.others.length ? 'maybe' : 'no';
    btn.dataset.state = state;
    btn.classList.toggle('is-current', idOf(track) === currentId);
    const label = { unknown: 'Show chords', yes: 'Show chords', maybe: 'Chords by another artist', no: 'No chords found' }[state];
    btn.title = label;
    btn.setAttribute('aria-label', `${label}: ${track.title}`);
  }

  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target;
      clearTimeout(el._cfTimer);
      if (e.isIntersecting) el._cfTimer = setTimeout(() => check(el), 350); // skip rows that fly past
    }
  });

  async function check(el) {
    const track = readTrack(el);
    if (!track || !el.isConnected) return;
    const id = idOf(track);
    if (!results.has(id)) {
      const r = await send({ type: 'lookup', track });
      if (!r?.ok) return;
      results.set(id, r);
    }
    const now = readTrack(el), btn = el.querySelector('.cf-btn');
    if (btn && now) paint(btn, now);
  }

  function open(el) {
    const track = readTrack(el);
    if (!track) return;
    send({ type: 'open', track });
    setCurrent(el, track);
  }
  function setCurrent(el, track) {
    currentRow = el.matches(ROWS) ? el : null;
    currentId = idOf(track);
    document.querySelectorAll('.cf-btn').forEach((b) => {
      const t = b._cfHost && readTrack(b._cfHost);
      if (t) paint(b, t);
    });
  }

  function decorate(el) {
    const track = readTrack(el);
    let btn = el.querySelector('.cf-btn');
    if (!track) { btn?.remove(); return; }
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cf-btn';
      btn.innerHTML = ICON;
      btn._cfHost = el;
      for (const type of ['mousedown', 'dblclick']) btn.addEventListener(type, (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(el); });
      const cell = el.querySelector('[aria-colindex="2"]') || el;
      cell.classList.add('cf-cell');
      if (el.matches(NOW)) cell.classList.add('cf-now');
      cell.append(btn);
      seen.observe(el);
    }
    if (btn._cfId !== idOf(track)) {
      // New button, or Spotify reused this row for another song.
      const reused = btn._cfId !== undefined;
      btn._cfId = idOf(track);
      paint(btn, track);
      if (reused) check(el);
    }
  }

  // --- Page changes ----------------------------------------------------
  let playingId = null, queued = false;
  function scan() {
    queued = false;
    document.querySelectorAll(ROWS).forEach(decorate);
    const now = document.querySelector(NOW);
    if (!now) return;
    decorate(now);
    const t = readTrack(now);
    if (t && idOf(t) !== playingId) { playingId = idOf(t); send({ type: 'playing', track: t }); }
  }
  new MutationObserver(() => { if (!queued) { queued = true; setTimeout(scan, 150); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();

  // --- Previous / next from the panel ----------------------------------
  function step(dir) {
    const rows = [...document.querySelectorAll(ROWS)].filter((r) => r.querySelector('.cf-btn'));
    let i = rows.indexOf(currentRow);
    if (i < 0 || idOf(readTrack(rows[i]) || { title: '', artists: [] }) !== currentId) {
      i = rows.findIndex((r) => idOf(readTrack(r)) === currentId);
    }
    if (i < 0) return { ok: false, reason: 'gone' };
    const next = rows[i + dir];
    if (!next) return { ok: false, reason: 'end' };
    const track = readTrack(next);
    next.scrollIntoView({ block: 'center' }); // also makes Spotify load the rows after it
    setCurrent(next, track);
    return { ok: true, track };
  }
  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg.type === 'step') reply(step(msg.dir));
    if (msg.type === 'now') { const n = document.querySelector(NOW); reply(n && readTrack(n)); }
  });
})();
