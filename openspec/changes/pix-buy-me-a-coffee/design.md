# Design

## Context

The extension ships plain ES modules in `extension/` with zero runtime dependencies, zero external network calls, and `// @ts-check` type checking (`tsc --noEmit`). See `proposal.md` for motivation and `specs/author-support/spec.md` for behavioral requirements.

## Goals / Non-Goals

**Goals:**
- Generate valid Banco Central static PIX BR Code payloads (`EMV QRCPS-MPM`) and crisp SVG QR codes 100% locally in plain JS.
- Reuse one shared support widget module (`extension/src/pix-widget.js` + `extension/src/pix.js`) across both `popup-view.js` and `whats-new-view.js`.
- Keep the popup compact at first glance (collapsed by default) and respect light/dark `color-scheme`.
- Keep `README.md` and `store/listing.*.md` in sync.

**Non-Goals:**
- Dynamic PIX (webhook/PSP API), payment verification, or any network call.
- Any UI injection on `cifraclub.com.br` / `cifraclub.com` song pages.
- Any new manifest permissions (`clipboardWrite` is not needed for `navigator.clipboard.writeText` on user gesture in extension pages, with a safe fallback).

## Decisions

### D1: Dynamic BR Code + local SVG QR generator vs. pre-generated QR assets
- **Decision**: Implement a small offline BR Code builder (`extension/src/pix.js`) and a minimal zero-dependency QR Code matrix + SVG renderer (`extension/src/qr.js`, supporting byte-mode QR up to ~200 bytes / versions 1–10 with ECC level M, quiet zone, and high-contrast modules).
- **Rationale**: A static PIX payload is ~140–160 ASCII bytes. Generating both the BR Code and SVG locally lets the user switch between `Livre`, `R$ 5`, `R$ 10`, and `R$ 20` instantaneously without bundling 4 raster images, and makes future key/preset updates a one-line change.
- **Alternative**: Bundle 4 pre-generated PNGs + 4 hardcoded strings from a bank app. Rejected because it bloats the bundle and is tedious to maintain.

### D2: BR Code metadata (Tags 59 and 60)
- **Decision**: Use `Felipe Castro` (tag `59`, 13 chars ≤ 25) and `Brasil` (tag `60`, 6 chars ≤ 15), with random key `d042103a-2c2b-47b9-9b04-71749695f391` under GUI `br.gov.bcb.pix`, currency `986`, country `BR`, txid `***`, and CRC16-CCITT (`0x1021`, init `0xFFFF`).
- **Rationale**: Banco Central's EMV spec requires non-empty `59` and `60`. `Felipe Castro` is already public in `extension/src/author.js`, and `Brasil` avoids exposing a personal city in source code.

### D3: QR contrast in dark mode
- **Decision**: Always render the SVG QR code with dark modules (`#111`) on a light `#fff` card/background with a quiet zone (`padding`), even in dark mode.
- **Rationale**: Many phone camera QR scanners fail to decode inverted (white-on-dark) QR codes reliably.

### D4: Static QR image for `README.md`
- **Decision**: Generate a static open-amount SVG/PNG QR image (e.g. `store/pix-qr.svg` or `docs/pix-qr.svg`) from the exact same `pix.js` / `qr.js` output so GitHub's Markdown renderer can display it without JS, alongside the open-amount Copia e Cola string.

## Risks / Trade-offs

- **[Custom QR encoder correctness]** → Test generated QR matrices against known test vectors / decode verification (or standard ISO/IEC 18004 vectors) in Vitest, AND manually scan the rendered QR codes in `dist/dev/` with a real Brazilian bank app before merging to `test`/`main`.
- **[Clipboard API availability in older/restricted contexts]** → Wrap `navigator.clipboard.writeText` with a `textarea` + `document.execCommand('copy')` fallback and also show the Copia e Cola text in a selectable `<input readonly>` or `<details>` fallback if needed, or keep the copy button resilient.
- **[Popup height when expanded]** → Keep the expanded panel compact (small amount pills + ~140px QR + single copy button) so it fits comfortably inside Chrome's popup viewport without awkward scrolling.
