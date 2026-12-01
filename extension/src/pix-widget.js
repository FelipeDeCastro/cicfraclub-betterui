// @ts-check
// Reusable, offline PIX "buy me a coffee" support widget for the popup and "Novidades" footer.
import { PIX_AMOUNTS, buildPixPayload } from './pix.js';
import { encodeQr } from './qr.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * @param {Document} doc
 * @param {string} payload
 * @param {string} label
 */
function buildQrSvgElement(doc, payload, label) {
  const { size, modules } = encodeQr(payload);
  const quiet = 4;
  const total = size + quiet * 2;
  /** @type {string[]} */
  const paths = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r * size + c]) paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
    }
  }
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.setAttribute('shape-rendering', 'crispEdges');

  const bg = doc.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', String(total));
  bg.setAttribute('height', String(total));
  bg.setAttribute('fill', '#ffffff');

  const fg = doc.createElementNS(SVG_NS, 'path');
  fg.setAttribute('d', paths.join(''));
  fg.setAttribute('fill', '#111111');

  svg.append(bg, fg);
  return svg;
}

/**
 * @param {Document} doc
 * @param {string} text
 */
async function defaultCopy(doc, text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = doc.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  doc.body.append(area);
  area.select();
  doc.execCommand('copy');
  area.remove();
}

/**
 * @param {Document} doc
 * @param {(key: string, subs?: string | string[]) => string} t
 * @param {{ copy?: (text: string) => Promise<void> }} [options]
 */
export function createPixSupport(doc, t, options = {}) {
  const copyText = options.copy ?? ((text) => defaultCopy(doc, text));
  /** @type {number | null} */
  let selected = PIX_AMOUNTS[0];
  let expanded = false;
  let copyTimer = /** @type {ReturnType<typeof setTimeout> | null} */ (null);

  const root = doc.createElement('section');
  root.className = 'pix';
  root.setAttribute('data-pix', '');

  const trigger = doc.createElement('button');
  trigger.type = 'button';
  trigger.className = 'pix__trigger';
  trigger.setAttribute('data-pix-trigger', '');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.textContent = `☕ ${t('pixTrigger')}`;

  const panel = doc.createElement('div');
  panel.className = 'pix__panel';
  panel.setAttribute('data-pix-panel', '');
  panel.hidden = true;

  const note = doc.createElement('p');
  note.className = 'pix__note';
  note.textContent = t('pixNote');

  const amountsRow = doc.createElement('div');
  amountsRow.className = 'pix__amounts';
  amountsRow.setAttribute('role', 'group');

  const qrBox = doc.createElement('div');
  qrBox.className = 'pix__qr';
  qrBox.setAttribute('data-pix-qr', '');

  const copyBtn = doc.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'button pix__copy';
  copyBtn.setAttribute('data-pix-copy', '');
  copyBtn.textContent = t('pixCopy');

  /** @type {HTMLButtonElement[]} */
  const pillButtons = [];

  function resetCopyLabel() {
    if (copyTimer !== null) {
      clearTimeout(copyTimer);
      copyTimer = null;
    }
    copyBtn.textContent = t('pixCopy');
    copyBtn.removeAttribute('data-copied');
  }

  function updatePayload() {
    const payload = buildPixPayload({ amount: selected });
    qrBox.replaceChildren(buildQrSvgElement(doc, payload, t('pixQrAlt')));
    for (let i = 0; i < pillButtons.length; i++) {
      pillButtons[i].setAttribute('aria-pressed', String(PIX_AMOUNTS[i] === selected));
    }
  }

  for (const amount of PIX_AMOUNTS) {
    const pill = doc.createElement('button');
    pill.type = 'button';
    pill.className = 'pix__pill';
    pill.setAttribute('data-pix-amount', amount === null ? 'free' : String(amount));
    pill.setAttribute('aria-pressed', String(amount === selected));
    pill.textContent = amount === null ? t('pixAmountFree') : `R$ ${amount}`;
    pill.addEventListener('click', () => {
      selected = amount;
      resetCopyLabel();
      updatePayload();
    });
    pillButtons.push(pill);
    amountsRow.append(pill);
  }

  copyBtn.addEventListener('click', async () => {
    const payload = buildPixPayload({ amount: selected });
    try {
      await copyText(payload);
      resetCopyLabel();
      copyBtn.textContent = t('pixCopied');
      copyBtn.setAttribute('data-copied', '');
      copyTimer = setTimeout(resetCopyLabel, 2500);
    } catch {
      // Fail quietly if clipboard is unavailable
    }
  });

  trigger.addEventListener('click', () => {
    expanded = !expanded;
    trigger.setAttribute('aria-expanded', String(expanded));
    panel.hidden = !expanded;
    if (expanded && !qrBox.firstChild) updatePayload();
  });

  panel.append(note, amountsRow, qrBox, copyBtn);
  root.append(trigger, panel);
  return root;
}
