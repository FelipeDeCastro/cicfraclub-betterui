/* eslint-disable */
// Prototype, for reference only. See README.md.
importScripts('match.js');
const { norm, parseResponse, rank, queries } = self.CifraMatch;

const DAY = 864e5;
const keyOf = (t) => 'c:' + norm(t.title) + '|' + t.artists.map(norm).join(',');

// Cifra Club's search, at most two requests at a time.
let active = 0;
const waiting = [];
async function search(q, urgent) {
  if (active >= 2) await new Promise((r) => (urgent ? waiting.unshift(r) : waiting.push(r)));
  else active++;
  try {
    const res = await fetch('https://solr.sscdn.co/cc/h2/?q=' + encodeURIComponent(q), { credentials: 'omit', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error('Search returned ' + res.status);
    return parseResponse(await res.text());
  } finally {
    const next = waiting.shift();
    if (next) next(); else active--;
  }
}

const inflight = new Map();
async function lookup(track, urgent) {
  const key = keyOf(track);
  const hit = (await chrome.storage.local.get(key))[key];
  // Songs that were missing are checked again sooner, since chords get added.
  if (hit && Date.now() - hit.at < (hit.matches.length ? 30 : 3) * DAY) return hit;
  if (inflight.has(key)) return inflight.get(key);
  const job = (async () => {
    let docs = [], result;
    for (const q of queries(track)) {
      docs = docs.concat(await search(q, urgent));
      result = rank(track, docs);
      if (result.matches.length) break;
    }
    result.at = Date.now();
    await chrome.storage.local.set({ [key]: result });
    return result;
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

const show = (track, tabId) => chrome.storage.session.set({ current: { track, tabId, at: Date.now() } });

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'open') {
    // Must run before any await: Chrome only opens the panel during the click.
    chrome.sidePanel.open({ windowId: sender.tab.windowId }).catch(() => {});
    show(msg.track, sender.tab.id);
  } else if (msg.type === 'lookup') {
    lookup(msg.track, msg.urgent).then((r) => reply({ ok: true, ...r }), (e) => reply({ ok: false, error: e.message }));
    return true;
  } else if (msg.type === 'playing') {
    chrome.storage.local.get('follow').then(({ follow }) => { if (follow) show(msg.track, sender.tab.id); });
  }
});
