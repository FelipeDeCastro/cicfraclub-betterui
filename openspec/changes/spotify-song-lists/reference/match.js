/* eslint-disable */
// Prototype, for reference only. See README.md.
// Matches a Spotify track to a Cifra Club page. Pure functions, no browser APIs.
(function (root) {
  const NOISE = /\b(remaster(ed|izado|izada)?|ao vivo|live|vers(ion|ão|ao)|edit|re?mix|mono|stereo|ac[uú]stic[oa]|acoustic|bonus|b[oô]nus|deluxe|single|feat|ft|featuring|with|part|participa[cç][aã]o|from|trilha|soundtrack|unplugged|demo|session|sess[aã]o)\b/i;

  const norm = (s) =>
    (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/&/g, ' e ').replace(/['’`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function cleanTitle(title) {
    let t = title.replace(/\s*[([]([^)\]]*)[)\]]/g, (m, inner) => (NOISE.test(inner) ? '' : m));
    const parts = t.split(/\s+[-–—]\s+/);
    while (parts.length > 1 && NOISE.test(parts[parts.length - 1])) parts.pop();
    t = parts.join(' - ').replace(/\s+(feat|ft)\.?\s.*$/i, '');
    return t.trim() || title;
  }

  const bare = (s) => s.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || s;

  function similarity(a, b) {
    a = norm(a).replace(/ /g, ''); b = norm(b).replace(/ /g, '');
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    const grams = new Map();
    for (let i = 0; i < a.length - 1; i++) { const g = a.slice(i, i + 2); grams.set(g, (grams.get(g) || 0) + 1); }
    let hits = 0;
    for (let i = 0; i < b.length - 1; i++) { const g = b.slice(i, i + 2), n = grams.get(g) || 0; if (n) { hits++; grams.set(g, n - 1); } }
    return (2 * hits) / (a.length + b.length - 2);
  }

  // Artists that Spotify and Cifra Club name differently. Keys and values are normalised names.
  const ALIASES = { 'antonio carlos jobim': 'tom jobim' };
  const artistName = (s) => { const n = norm(s); return ALIASES[n] || n.replace(/^(the|os|as|o|a) /, ''); };

  function parseResponse(text) {
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return json.response.docs
      .filter((d) => String(d.t) === '2' && d.d && d.u)
      .map((d) => ({ title: d.m, artist: d.a, url: `https://www.cifraclub.com.br/${encodeURIComponent(d.d)}/${encodeURIComponent(d.u)}/` }));
  }

  // Splits results into the same song by the same artist, and the same title by others.
  function rank(track, docs) {
    const wanted = cleanTitle(track.title);
    const seen = new Set(), matches = [], others = [];
    for (const d of docs) {
      if (seen.has(d.url)) continue;
      seen.add(d.url);
      const t = Math.max(similarity(wanted, d.title), similarity(bare(wanted), bare(d.title)) - 0.02);
      const a = Math.max(0, ...track.artists.map((x) => similarity(artistName(x), artistName(d.artist))));
      const item = { ...d, score: t + a };
      if (t >= 0.78 && a >= 0.7) matches.push(item);
      else if (t >= 0.9) others.push(item);
    }
    const by = (x, y) => y.score - x.score;
    return { matches: matches.sort(by).slice(0, 5), others: others.sort(by).slice(0, 5) };
  }

  function queries(track) {
    const t = bare(cleanTitle(track.title));
    return [...new Set([...track.artists.slice(0, 2).map((a) => `${t} ${a}`), t])];
  }

  root.CifraMatch = { norm, cleanTitle, similarity, parseResponse, rank, queries };
})(typeof self !== 'undefined' ? self : globalThis);
