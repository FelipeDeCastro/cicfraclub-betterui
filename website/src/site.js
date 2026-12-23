// The site's behaviour: strings that ring under the pointer, the videos, the shortcut keys and the PIX amounts.
// Everything works without it: the videos have their own controls and the QR code takes any amount.
import { buildPixPayload } from '/pix.js';
import { renderQrSvg } from '/qr.js';
import { setUpAnalytics, track, trackPage } from '/analytics.js';
import { lightKeys } from '/keys.js';
import { stepKey, textKey } from '/step-keys.js';

setUpAnalytics();
trackPage();

const svg = document.querySelector('.strings');
if (svg) {
  const NS = 'http://www.w3.org/2000/svg';
  const strings = Array.from({ length: 6 }, (_, i) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('stroke-width', String(7 - i));
    svg.append(path);
    return { path, y: 50 + i * 100, at: 0, amp: 0, x: 0.5, freq: 38 + i * 7 };
  });
  const draw = (s, now) => {
    const t = (now - s.at) / 1000;
    const a = s.amp * Math.exp(-t * 2.6);
    let d = '';
    for (let i = 0; i <= 50; i++) {
      const u = i / 50;
      const wave = Math.sin(Math.PI * u) * Math.sin(t * s.freq) + 0.4 * Math.sin(2 * Math.PI * u) * Math.sin(t * s.freq * 1.7) * (0.5 - s.x) * 2;
      d += `${i ? 'L' : 'M'}${u * 1000} ${(s.y + a * wave).toFixed(2)}`;
    }
    s.path.setAttribute('d', d);
    return a > 0.25;
  };
  let running = false;
  const frame = (now) => {
    running = strings.reduce((on, s) => (s.amp && !draw(s, now) ? ((s.amp = 0), draw(s, now), on) : on || s.amp > 0), false);
    if (running) requestAnimationFrame(frame);
  };
  const pluck = (s, amp, x = 0.5, delay = 0) => {
    s.at = performance.now() + delay;
    s.amp = amp;
    s.x = x;
    if (!running) { running = true; requestAnimationFrame(frame); }
  };
  strings.forEach((s) => draw(s, 0));
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const hero = svg.parentElement;
    let last = null;
    hero.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect();
      const y = ((e.clientY - box.top) / box.height) * 600;
      if (last !== null) {
        for (const s of strings) {
          if ((last < s.y) !== (y < s.y)) pluck(s, Math.min(16, 5 + Math.abs(y - last) * 0.4), (e.clientX - box.left) / box.width);
        }
      }
      last = y;
    });
    hero.addEventListener('pointerleave', () => { last = null; });
    strings.forEach((s, i) => setTimeout(() => pluck(s, 13), 350 + i * 55)); // one strum on arrival
  }
}

// Phones get the vertical cut. A `data-auto` video plays by itself, without sound, while it is on screen; its own
// controls turn the sound on.
for (const video of document.querySelectorAll('.clip')) {
  if (matchMedia('(max-width: 640px)').matches) {
    video.poster = video.dataset.tallPoster;
    video.src = video.dataset.tall;
    video.classList.add('tall');
  }
  if ('auto' in video.dataset && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let paused = false; // by the visitor, so scrolling back doesn't start it again
    let leaving = false;
    video.addEventListener('pause', () => { paused = !leaving; leaving = false; });
    video.addEventListener('play', () => { paused = false; });
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !paused) video.play().catch(() => {});
      else if (!entry.isIntersecting && !video.paused && video.muted) { leaving = true; video.pause(); }
    }, { threshold: 0.25 }).observe(video);
  }
}

if (document.querySelector('kbd')) lightKeys(window, { stepKey, textKey });

const coffee = document.querySelector('#coffee');
if (coffee) {
  const pills = [...coffee.querySelectorAll('[data-amount]')];
  const status = coffee.querySelector('.status');
  let payload = buildPixPayload();
  let amount = 'any';
  for (const pill of pills) {
    pill.addEventListener('click', () => {
      payload = buildPixPayload({ amount: Number(pill.dataset.amount) || null });
      amount = pill.dataset.amount || 'any';
      track('pix_amount', { amount });
      coffee.querySelector('.qr').innerHTML = renderQrSvg(payload, { label: coffee.dataset.qr });
      pills.forEach((p) => p.setAttribute('aria-pressed', String(p === pill)));
      status.textContent = '';
    });
  }
  coffee.querySelector('.copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(payload);
      status.textContent = coffee.dataset.copied;
      track('pix_copy', { amount });
    } catch {
      status.textContent = coffee.dataset.failed;
    }
  });
}
