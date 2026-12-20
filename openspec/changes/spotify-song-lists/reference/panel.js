/* eslint-disable */
// Prototype, for reference only. See README.md.
const $ = (id) => document.getElementById(id);
let current = null, run = 0;

function note(msg) { $('note').textContent = msg || ''; $('note').hidden = !msg; }
function message(msg) { $('message').textContent = msg; $('message').hidden = false; $('frame').hidden = true; $('tab').hidden = true; }

function load(url) {
  if ($('frame').src !== url) $('frame').src = url;
  $('frame').hidden = false; $('message').hidden = true;
  $('tab').href = url; $('tab').hidden = false;
}

async function render(cur) {
  if (!cur) return;
  current = cur;
  const mine = ++run, { track } = cur;
  $('title').textContent = track.title;
  $('artist').textContent = track.artists.join(', ');
  $('versions').hidden = true;
  note('');
  message('Looking for chords…');
  const r = await chrome.runtime.sendMessage({ type: 'lookup', track, urgent: true }).catch((e) => ({ ok: false, error: e.message }));
  if (mine !== run) return; // another song was picked meanwhile
  if (!r?.ok) return message('Couldn’t reach Cifra Club’s search. Pick the song again to retry.');
  const all = [...r.matches, ...r.others];
  if (!all.length) return message('Cifra Club doesn’t seem to have chords for this song.');
  if (!r.matches.length) note(`No version by ${track.artists[0]}. Showing the same title by ${all[0].artist}.`);
  if (all.length > 1) {
    $('versions').replaceChildren(...all.map((d) => new Option(`${d.title} · ${d.artist}`, d.url)));
    $('versions').hidden = false;
  }
  load(all[0].url);
}

$('versions').onchange = (e) => { note(''); load(e.target.value); };

async function step(dir) {
  if (!current) return;
  const r = await chrome.tabs.sendMessage(current.tabId, { type: 'step', dir }).catch(() => null);
  if (r?.ok) chrome.storage.session.set({ current: { track: r.track, tabId: current.tabId, at: Date.now() } });
  else if (r?.reason === 'end') note(dir > 0 ? 'That’s the last song loaded in this list.' : 'That’s the first song loaded in this list.');
  else note('That list isn’t open in Spotify any more. Pick a song from the list on screen.');
}
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);

$('follow').onchange = async (e) => {
  await chrome.storage.local.set({ follow: e.target.checked });
  if (!e.target.checked) return;
  const [tab] = await chrome.tabs.query({ url: 'https://open.spotify.com/*' });
  const track = tab && (await chrome.tabs.sendMessage(tab.id, { type: 'now' }).catch(() => null));
  if (track) chrome.storage.session.set({ current: { track, tabId: tab.id, at: Date.now() } });
};

chrome.storage.session.onChanged.addListener((c) => c.current && render(c.current.newValue));
chrome.storage.session.get('current').then((s) => render(s.current));
chrome.storage.local.get('follow').then((s) => { $('follow').checked = !!s.follow; });
