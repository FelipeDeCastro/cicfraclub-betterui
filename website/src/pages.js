// The pages' HTML.
import { buildPixPayload, PIX_AMOUNTS } from '../../extension/src/pix.js';
import { renderQrSvg } from '../../extension/src/qr.js';
import { AUTHOR } from '../../extension/src/author.js';
import { COPY, NOT_FOUND } from './copy.js';
import { RELEASES } from './releases.js';

export const SITE = 'https://cfbetterui.decastrofelipe.com';
const STORE = 'https://chromewebstore.google.com/detail/cifraclub-better-ui/odmhdbeejmcijacbhgpnjcgomdiclcmb';
/** The install link, marked so the store's own statistics show which button it came from. @param {T} t @param {string} placement */
const install = (t, placement) => out(`${STORE}?utm_source=cfbetterui&utm_medium=website&utm_campaign=${placement}`, t.install, 'button')
  .replace('<a ', `<a data-track="install_click" data-placement="${placement}" `);
const SOURCE = 'https://github.com/FelipeDeCastro/cicfraclub-betterui';

/** @typedef {typeof COPY['pt']} T */

/** Pixel size of each picture in public/img. @type {Record<string, [number, number]>} */
const SIZE = { columns: [1650, 1290], key: [1650, 1100], shapes: [1650, 1100] };

const esc = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const out = (/** @type {string} */ href, /** @type {string} */ text, cls = '') =>
  `<a href="${href}" target="_blank" rel="noopener"${cls ? ` class="${cls}"` : ''}>${esc(text)}</a>`;
const langKey = (/** @type {T} */ t) => (t === COPY.pt ? 'pt' : 'en');
const picture = (/** @type {string} */ id, /** @type {string} */ alt) =>
  `<img src="/img/${id}.webp" width="${SIZE[id][0]}" height="${SIZE[id][1]}" alt="${esc(alt)}" loading="lazy" decoding="async">`;

/**
 * A video in the page's language, wide or (on phones, see site.js) vertical. `auto` ones play by themselves without
 * sound and loop while on screen; the others wait for a click. `name` tells them apart in the visit statistics.
 * @param {T} t @param {string} file @param {string} label @param {{ name?: string, auto?: boolean }} [options]
 */
function clip(t, file, label, { name = file, auto = true } = {}) {
  const key = langKey(t);
  const poster = `/img/poster-${file === 'better-ui' ? '' : `${file}-`}${key}`;
  return `<video class="clip" src="/video/${file}-${key}.mp4" poster="${poster}.webp" data-tall="/video/${file}-${key}-vertical.mp4" data-tall-poster="${poster}-vertical.webp" data-video="${name}" width="1920" height="1080" controls${auto ? ' muted loop data-auto' : ''} playsinline preload="${file === 'spotify' ? 'none' : 'metadata'}" aria-label="${esc(label)}"></video>`;
}

/** @param {{ tag: string, title: string, text: string }} c @param {string} href @param {string} placement @param {string} arrow */
const callout = (c, href, placement, arrow) => `<a class="callout" href="${href}" data-track="callout_click" data-placement="${placement}"><em>${c.tag}</em><span><b>${c.title}</b> ${c.text}</span><i aria-hidden="true">${arrow}</i></a>`;
const list = (/** @type {string[]} */ steps) => `<ol>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;

/** @param {T} t @param {{ title: string, description: string, path: string, other: string, page: 'home' | 'news' | 'guide', body: string }} p */
function layout(t, { title, description, path, other, page, body }) {
  const key = langKey(t);
  const [ptPath, enPath] = key === 'pt' ? [path, other] : [other, path];
  const here = (/** @type {boolean} */ on) => (on ? ' aria-current="page"' : '');
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ff7a1a">
<link rel="canonical" href="${SITE}${path}">
<link rel="alternate" hreflang="pt-BR" href="${SITE}${ptPath}">
<link rel="alternate" hreflang="en" href="${SITE}${enPath}">
<link rel="alternate" hreflang="x-default" href="${SITE}${ptPath}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Cifra Club Better UI">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/img/og-${key}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${key === 'pt' ? 'pt_BR' : 'en_US'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-128.png">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
<script type="module" src="/site.js"></script>
</head>
<body class="${page}">
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
<a class="brand" href="${t.home}"${here(page === 'home')}><img src="/icon.svg" alt="" width="36" height="36"><span>Cifra Club Better UI</span></a>
<nav aria-label="${t.nav.label}">
<a href="${t.guide}"${here(page === 'guide')}>${t.nav.guide}</a>
<a href="${t.news}"${here(page === 'news')}>${t.nav.news}</a>
<a href="${t.home}#coffee">${t.nav.coffee}</a>
<a class="lang" href="${other}" data-track="language_switch" hreflang="${key === 'pt' ? 'en' : 'pt-BR'}" lang="${key === 'pt' ? 'en' : 'pt-BR'}" aria-label="${t.nav.other}: ${t.nav.otherLabel}">${t.nav.other}</a>
</nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
<p class="by">${t.footer.by} ${out(AUTHOR.url, AUTHOR.name)}</p>
<ul>
<li>${out(AUTHOR.url, t.footer.linkedin)}</li>
<li><a href="${t.guide}">${t.guidePage.h1}</a></li>
<li><a href="${t.news}">${t.nav.news}</a></li>
<li>${out(`${STORE}/reviews`, t.footer.rate)}</li>
<li>${out(SOURCE, t.footer.source)}</li>
</ul>
<p class="small">${t.footer.unofficial}</p>
<button type="button" class="stats" data-on="${esc(t.stats.on)}" data-off="${esc(t.stats.off)}" hidden></button>
</footer>
<section class="consent" aria-label="${esc(t.stats.label)}" hidden>
<p>${t.stats.ask}</p>
<div><button type="button" class="button" data-yes>${t.stats.yes}</button><button type="button" class="button" data-no>${t.stats.no}</button></div>
</section>
</body>
</html>
`;
}

/** @param {T} t */
export function homePage(t) {
  const key = langKey(t);
  const features = t.features.map((f) => `<article class="feature${f.wide ? ' wide' : ''}${f.video ? ' show' : ''}" id="${f.id}" data-section="${f.id}">
<div class="words"><h2>${f.title}</h2><p>${f.text}</p></div>
${f.video ? clip(t, f.id, f.alt) : picture(f.id, f.alt)}
</article>`).join('\n');
  const s = t.shortcuts;
  const shortcuts = s.groups.map((g) => `<article><h3>${g.title}</h3>
<ul>${g.keys.map(([key, name, does]) => `<li><kbd data-key="${key.replace('−', '-')}" aria-hidden="true">${key}</kbd><span><b>${does}</b> <small>${name}</small></span></li>`).join('')}</ul>
<p>${g.text}</p>${g.since ? `<p class="since">${g.since}</p>` : ''}</article>`).join('\n');
  const c = t.coffee;
  const pills = PIX_AMOUNTS.map((a) => `<button type="button" data-amount="${a ?? ''}" aria-pressed="${a === null}">${a === null ? c.free : `R$ ${a}`}</button>`).join('');
  const body = `<section class="hero">
<svg class="strings" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1000 600"></svg>
<h1>${t.hero.h1.map((l) => `<span>${l}</span>`).join(' ')}</h1>
<p class="lead">${t.hero.lead}</p>
<p class="act">${install(t, 'home')}<span>${t.hero.note}</span></p>
</section>
<section class="film" aria-label="${esc(t.video.label)}">
${clip(t, 'better-ui', t.video.label, { name: 'intro' })}
${callout(t.callout, '#spotify', 'spotify', '↓')}
</section>
<section class="features">
${features}
${callout(t.guideCallout, t.guide, 'how_to', '→')}
</section>
<section class="keys" id="shortcuts" data-section="shortcuts">
<header><h2>${s.title}</h2><p>${s.lead} <b>${s.tryIt}</b></p></header>
${shortcuts}
</section>
<section class="faq" data-section="faq">
<h2>${t.faqTitle}</h2>
<div>
${t.faq.map(([q, a, id]) => `<details data-question="${id}"><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
</div>
</section>
<section class="coffee" id="coffee" data-section="coffee" data-copied="${c.copied}" data-failed="${c.failed}" data-qr="${esc(c.qr)}">
<div class="words"><h2>${c.title}</h2><p>${c.text}</p>
<div class="amounts" role="group" aria-label="${c.amounts}">${pills}</div>
<button type="button" class="button copy">${c.copy}</button>
<p class="status" role="status"></p>
</div>
<figure><div class="qr">${renderQrSvg(buildPixPayload(), { label: c.qr })}</div><figcaption>${c.scan}</figcaption></figure>
</section>`;
  return layout(t, { title: t.title, description: t.description, path: t.home, other: key === 'pt' ? COPY.en.home : COPY.pt.home, page: 'home', body });
}

/** '2026-12-21' as people read it, without the machine's timezone moving the day. @param {string} iso @param {string} lang */
const longDate = (iso, lang) => new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const short = (/** @type {string} */ v) => v.replace(/\.0$/, '');

/** @param {T} t */
export function newsPage(t) {
  const key = langKey(t);
  const n = t.newsPage;
  const releases = RELEASES.map((r, i) => `<article class="release" id="v${short(r.version)}">
<header><h2><span class="sr">${n.version} </span>${short(r.version)}</h2><time datetime="${r.date}">${longDate(r.date, t.lang)}</time>${i === 0 ? `<em>${n.latest}</em>` : ''}</header>
<div class="items">${r.note ? `<p class="note">${esc(r.note[key])}</p>` : ''}
${r.items.map((it) => {
    const x = it[key];
    return `<section><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>${it.image ? picture(it.image, x.alt ?? '') : ''}${it.video ? clip(t, it.video, x.alt ?? '') : ''}${x.steps ? list(x.steps) : ''}</section>`;
  }).join('\n')}
</div>
</article>`).join('\n');
  const body = `<div class="newshead"><h1>${n.h1}</h1><p class="lead">${n.lead}</p>
<nav class="jump" aria-label="${n.jump}">${RELEASES.map((r) => `<a href="#v${short(r.version)}">${short(r.version)}</a>`).join('')}</nav></div>
${releases}
<p class="act end">${install(t, 'whats_new')}</p>`;
  return layout(t, { title: t.newsTitle, description: t.newsDescription, path: t.news, other: key === 'pt' ? COPY.en.news : COPY.pt.news, page: 'news', body });
}

/** @param {T} t */
export function guidePage(t) {
  const g = t.guidePage;
  const body = `<div class="newshead"><h1>${g.h1}</h1><p class="lead">${g.lead}</p></div>
<section class="film lesson" aria-label="${esc(g.video)}">
${clip(t, 'how-to', g.video, { auto: false })}
</section>
${g.parts.map((p) => `<section class="release part"><h2>${esc(p.title)}</h2>
<div class="items">${p.steps ? list(p.steps) : `<p>${esc(p.text ?? '')}</p>`}</div></section>`).join('\n')}
<p class="act end">${install(t, 'how_to')}</p>`;
  return layout(t, { title: t.guideTitle, description: t.guideDescription, path: t.guide, other: t === COPY.pt ? COPY.en.guide : COPY.pt.guide, page: 'guide', body });
}

export function notFoundPage() {
  const t = COPY.pt;
  const body = `<div class="newshead"><h1>${NOT_FOUND.title}</h1><p class="lead">${NOT_FOUND.text}</p><p class="act"><a class="button" href="/">${NOT_FOUND.back}</a> <a class="button quiet" href="/en" lang="en">Go to the home page</a></p></div>`;
  return layout(t, { title: NOT_FOUND.title, description: t.description, path: '/', other: '/en', page: 'news', body })
    .replace(/<link rel="(canonical|alternate)".*\n/g, '')
    .replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<meta name="theme-color"');
}

export function sitemap() {
  const pairs = [[COPY.pt.home, COPY.en.home], [COPY.pt.news, COPY.en.news], [COPY.pt.guide, COPY.en.guide]];
  const urls = pairs.flatMap(([pt, en]) => [pt, en].map((p) => `<url><loc>${SITE}${p}</loc><xhtml:link rel="alternate" hreflang="pt-BR" href="${SITE}${pt}"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/></url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}
