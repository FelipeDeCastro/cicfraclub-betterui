// Visit statistics with Google Analytics, on the website only: the extension has none.
// Nothing is loaded from Google until counting is allowed. Where the law asks for a yes first (the
// EU, the UK and nearby), a small bar asks; elsewhere it counts, and the footer turns it off.

export const MEASUREMENT_ID = 'G-J6Y0KQKVX5';
const LIVE_HOST = 'cfbetterui.decastrofelipe.com';
const CHOICE = 'visit-stats'; // localStorage: 'on' | 'off', only once the visitor has chosen

/** @typedef {Window & { dataLayer?: unknown[], [key: `ga-disable-${string}`]: boolean }} GaWindow */

/** Time zones of places that ask for consent, by zone because nothing tells a static page the country. */
const ASK_FIRST = /^(Europe\/|Arctic\/|Atlantic\/(Azores|Madeira|Canary|Reykjavik|Faroe|Jan_Mayen)|Asia\/(Nicosia|Famagusta)|Africa\/Ceuta|America\/(Guadeloupe|Martinique|Cayenne|Marigot|St_Barthelemy)|Indian\/(Reunion|Mayotte))/;

/** An unknown zone asks too. @param {string | undefined} zone */
export const asksFirst = (zone) => !zone || zone === 'UTC' || ASK_FIRST.test(zone);

/** Live, a Vercel preview (marked as debug; the property's data filters keep it out of the reports), or nowhere else. @param {string} host */
export const modeFor = (host) => (host === LIVE_HOST ? 'live' : host.endsWith('.vercel.app') ? 'debug' : 'off');

let on = false;

// Google's script only reads real `arguments` objects, so this can't take rest parameters.
const gtag = /** @type {(...args: unknown[]) => void} */ (function () {
  const w = /** @type {GaWindow} */ (/** @type {unknown} */ (window));
  (w.dataLayer ??= []).push(arguments);
});

/** Sends one event, or nothing while counting is off. @param {string} name @param {Record<string, string | number>} [params] */
export function track(name, params = {}) {
  if (on) gtag('event', name, params);
}

/** @param {'live' | 'debug'} mode */
function start(mode) {
  on = true;
  const w = /** @type {GaWindow} */ (/** @type {unknown} */ (window));
  w[`ga-disable-${MEASUREMENT_ID}`] = false;
  if (document.querySelector('script[data-stats]')) return;
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: 'none', // this address only, not the rest of decastrofelipe.com
    ...(mode === 'debug' ? { debug_mode: true } : {}),
  });
  const script = document.createElement('script');
  script.async = true;
  script.dataset.stats = '';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.append(script);
}

function stop() {
  on = false;
  const w = /** @type {GaWindow} */ (/** @type {unknown} */ (window));
  w[`ga-disable-${MEASUREMENT_ID}`] = true;
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0].trim())) {
    if (/^_ga(_|$)/.test(name)) document.cookie = `${name}=; Max-Age=0; path=/`;
  }
}

// Storage can be blocked: the choice then lasts for the page.
const saved = () => { try { return localStorage.getItem(CHOICE); } catch { return null; } };
const save = (/** @type {string} */ v) => { try { localStorage.setItem(CHOICE, v); } catch { /* blocked */ } };

/** Decides whether to count this visit, and wires the bar and the footer's switch. */
export function setUpAnalytics({ host = location.hostname, zone = Intl.DateTimeFormat().resolvedOptions().timeZone } = {}) {
  on = false;
  const mode = modeFor(host);
  if (mode === 'off') return;
  const bar = /** @type {HTMLElement | null} */ (document.querySelector('.consent'));
  const toggle = /** @type {HTMLButtonElement | null} */ (document.querySelector('.stats'));
  const apply = (/** @type {boolean} */ yes) => {
    if (yes) start(mode); else stop();
    if (bar) bar.hidden = true;
    if (toggle) {
      toggle.hidden = false;
      toggle.textContent = (yes ? toggle.dataset.on : toggle.dataset.off) ?? '';
    }
  };
  const choose = (/** @type {boolean} */ yes) => { save(yes ? 'on' : 'off'); apply(yes); };
  bar?.querySelector('[data-yes]')?.addEventListener('click', () => choose(true));
  bar?.querySelector('[data-no]')?.addEventListener('click', () => choose(false));
  toggle?.addEventListener('click', () => choose(!on));

  const choice = saved();
  if (choice) apply(choice === 'on');
  else if (/** @type {{ globalPrivacyControl?: boolean }} */ (navigator).globalPrivacyControl) apply(false);
  else if (!asksFirst(zone)) apply(true);
  else if (bar) bar.hidden = false;
}

/** The clicks and views worth knowing about. Google adds page views, scrolling and links to other sites. */
export function trackPage() {
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-track]') : null;
    if (el instanceof HTMLElement) track(el.dataset.track ?? '', el.dataset.placement ? { placement: el.dataset.placement } : {});
  });
  for (const d of document.querySelectorAll('details[data-question]')) {
    d.addEventListener('toggle', () => {
      if (d instanceof HTMLDetailsElement && d.open) track('faq_open', { question: d.dataset.question ?? '' });
    });
  }

  for (const video of document.querySelectorAll('video')) {
    // Most play by themselves and loop, so what counts is how far each got the first time, and the sound.
    const name = video.dataset.video ?? '';
    const marks = [25, 50, 75, 95];
    video.addEventListener('timeupdate', () => {
      const percent = (video.currentTime / video.duration) * 100;
      while (marks.length && percent >= marks[0]) track('video_watched', { video: name, percent: Number(marks.shift()) });
    });
    let muted = video.muted;
    video.addEventListener('volumechange', () => {
      if (muted && !video.muted) track('video_sound_on', { video: name });
      muted = video.muted;
    });
  }

  const sections = document.querySelectorAll('[data-section]');
  if (sections.length && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        seen.unobserve(target);
        track('section_view', { section: /** @type {HTMLElement} */ (target).dataset.section ?? '' });
      }
    }, { rootMargin: '-35% 0px' }); // near the middle of the screen, however tall the section is
    sections.forEach((s) => seen.observe(s));
  }
}
