import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MEASUREMENT_ID, asksFirst, modeFor, setUpAnalytics, track, trackPage } from '../website/src/analytics.js';
import { COPY } from '../website/src/copy.js';
import { homePage } from '../website/src/pages.js';

const HOST = 'cfbetterui.decastrofelipe.com';
const BRAZIL = 'America/Sao_Paulo';
const w = /** @type {any} */ (window);
const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s));
const loaded = () => document.querySelectorAll('script[src*="googletagmanager"]').length;
/** What went to Google, as [name, params]. */
const sent = () => (w.dataLayer ?? []).map((/** @type {IArguments} */ a) => [...a]).filter((/** @type {any[]} */ a) => a[0] === 'event').map((/** @type {any[]} */ a) => a.slice(1));

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '';
  document.body.innerHTML = homePage(COPY.pt).replace(/[\s\S]*<body[^>]*>|<\/body>[\s\S]*/g, '');
  delete w.dataLayer;
  delete w[`ga-disable-${MEASUREMENT_ID}`];
});

describe('website analytics', () => {
  it('asks first in Europe and wherever the place is unknown', () => {
    for (const z of ['Europe/Lisbon', 'Atlantic/Madeira', 'Europe/London', 'UTC', undefined]) expect(asksFirst(z), String(z)).toBe(true);
    for (const z of [BRAZIL, 'America/New_York', 'Africa/Luanda']) expect(asksFirst(z), z).toBe(false);
  });

  it('runs on the live site, as debug on previews, and never on a local copy', () => {
    expect([modeFor(HOST), modeFor('cfbetterui-git-x.vercel.app'), modeFor('localhost'), modeFor('vercel.app.evil.com')]).toEqual(['live', 'debug', 'off', 'off']);
    setUpAnalytics({ host: 'localhost', zone: BRAZIL });
    expect(loaded()).toBe(0);
    expect($('.consent').hidden).toBe(true);
  });

  it('loads nothing in Europe until the visitor says yes, and remembers it', () => {
    setUpAnalytics({ host: HOST, zone: 'Europe/Lisbon' });
    expect($('.consent').hidden).toBe(false);
    track('install_click');
    expect([loaded(), w.dataLayer]).toEqual([0, undefined]);

    $('.consent [data-yes]').click();
    expect([loaded(), $('.consent').hidden, localStorage.getItem('visit-stats')]).toEqual([1, true, 'on']);
    expect($('.stats').textContent).toBe(COPY.pt.stats.on);
  });

  it('keeps a no', () => {
    setUpAnalytics({ host: HOST, zone: 'Europe/Lisbon' });
    $('.consent [data-no]').click();
    setUpAnalytics({ host: HOST, zone: 'Europe/Lisbon' });
    expect([loaded(), $('.consent').hidden, $('.stats').textContent]).toEqual([0, true, COPY.pt.stats.off]);
  });

  it('counts elsewhere without ads, until the footer turns it off', () => {
    setUpAnalytics({ host: HOST, zone: BRAZIL });
    expect([loaded(), $('.consent').hidden]).toEqual([1, true]);
    const [consent] = w.dataLayer.map((/** @type {IArguments} */ a) => [...a]);
    expect(consent[2]).toMatchObject({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied' });

    document.cookie = '_ga=1; path=/';
    $('.stats').click();
    track('install_click');
    expect(sent()).toEqual([]);
    expect(w[`ga-disable-${MEASUREMENT_ID}`]).toBe(true);
    expect(document.cookie).not.toContain('_ga');
  });

  it("follows the browser's Global Privacy Control", () => {
    vi.stubGlobal('navigator', { globalPrivacyControl: true });
    setUpAnalytics({ host: HOST, zone: BRAZIL });
    vi.unstubAllGlobals();
    expect(loaded()).toBe(0);
  });

  it('sends installs, each video\'s progress once, sound and questions', () => {
    setUpAnalytics({ host: HOST, zone: BRAZIL });
    trackPage();
    $('.hero .button').addEventListener('click', (e) => e.preventDefault());
    $('.hero .button').click();

    const watch = (/** @type {HTMLVideoElement} */ v, /** @type {number[]} */ times) => {
      Object.defineProperty(v, 'duration', { value: 100 });
      for (const t of times) {
        Object.defineProperty(v, 'currentTime', { value: t, configurable: true });
        v.dispatchEvent(new Event('timeupdate'));
      }
    };
    const [video, spotify] = document.querySelectorAll('video');
    video.muted = true;
    watch(video, [30, 60, 5, 30]);
    watch(spotify, [30]);
    video.muted = true;
    video.dispatchEvent(new Event('volumechange'));

    const faq = /** @type {HTMLDetailsElement} */ (document.querySelector('details'));
    faq.open = true;
    faq.dispatchEvent(new Event('toggle'));

    expect(sent().filter((/** @type {any[]} */ [n]) => n !== 'faq_open')).toEqual([
      ['install_click', { placement: 'home' }],
      ['video_watched', { video: 'intro', percent: 25 }],
      ['video_watched', { video: 'intro', percent: 50 }],
      ['video_watched', { video: 'spotify', percent: 25 }],
    ]);
    expect(sent()).toContainEqual(['faq_open', { question: 'subscription' }]);
  });
});
