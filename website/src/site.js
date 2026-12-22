// The site's behaviour: strings that ring under the pointer, the video, and the PIX amounts.
// Everything works without it: the video has its own controls and the QR code takes any amount.
import { buildPixPayload } from '/pix.js';
import { renderQrSvg } from '/qr.js';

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

// The video plays by itself, without sound, while it is on screen; the button starts it over with sound.
const video = document.querySelector('.film video');
if (video) {
  if (matchMedia('(max-width: 640px)').matches) {
    video.poster = video.dataset.tallPoster;
    video.src = video.dataset.tall;
    video.classList.add('tall');
  }
  const sound = document.querySelector('.cue');
  sound.hidden = false;
  sound.addEventListener('click', () => {
    video.muted = false;
    video.currentTime = 0;
    video.play().catch(() => {}); // the controls are there if the browser refuses
    video.focus();
  });
  video.addEventListener('volumechange', () => { sound.hidden = !video.muted; });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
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

const coffee = document.querySelector('#coffee');
if (coffee) {
  const pills = [...coffee.querySelectorAll('[data-amount]')];
  const status = coffee.querySelector('.status');
  let payload = buildPixPayload();
  for (const pill of pills) {
    pill.addEventListener('click', () => {
      payload = buildPixPayload({ amount: Number(pill.dataset.amount) || null });
      coffee.querySelector('.qr').innerHTML = renderQrSvg(payload, { label: coffee.dataset.qr });
      pills.forEach((p) => p.setAttribute('aria-pressed', String(p === pill)));
      status.textContent = '';
    });
  }
  coffee.querySelector('.copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(payload);
      status.textContent = coffee.dataset.copied;
    } catch {
      status.textContent = coffee.dataset.failed;
    }
  });
}
