# Tasks

## 1. Offline PIX BR Code & QR Renderer

- [ ] 1.1 Write failing Vitest unit tests in `test/pix.test.js` for BR Code generation (open amount without tag `54`, fixed amounts `5`/`10`/`20` formatted as `5.00`/`10.00`/`20.00`, TLV encoding, and CRC16-CCITT `6304` checksum) and implement `extension/src/pix.js` until tests pass.
- [ ] 1.2 Write failing Vitest unit tests in `test/qr.test.js` for local QR matrix + SVG generation (finder patterns, timing patterns, valid SVG output for ~150-byte BR Code payloads) and implement `extension/src/qr.js` until tests pass.

## 2. Shared PIX Support Widget & Localization

- [ ] 2.1 Add `pt_BR` and `en` message keys for the PIX support trigger, amount pills (`Livre`, `R$ 5`, `R$ 10`, `R$ 20`), copy button, and copied confirmation in `extension/_locales/pt_BR/messages.json` and `extension/_locales/en/messages.json`.
- [ ] 2.2 Write failing jsdom tests in `test/pix-widget.test.js` for `extension/src/pix-widget.js` (collapsed by default, expand/collapse toggle, switching amounts updates QR and payload, copy button writes to clipboard and shows confirmation) and implement `extension/src/pix-widget.js` until tests pass.

## 3. Popup & "Novidades" Integration

- [ ] 3.1 Wire the PIX support widget into `extension/src/popup-view.js` near the author credit, style it in `extension/popup.css` (compact layout, light/dark theme, high-contrast QR container), and add popup tests in `test/` verifying collapsed default and inline expand/collapse.
- [ ] 3.2 Wire the PIX support widget into `extension/src/whats-new-view.js` in the footer alongside the Chrome Web Store review link, style it in `extension/whats-new.css`, and add tests verifying it opens in the "Novidades" footer.

## 4. README & Chrome Web Store Listing Parity

- [ ] 4.1 Generate and commit a static open-amount PIX QR SVG (`store/pix-qr.svg` or `docs/pix-qr.svg`) from the same BR Code generator, and update `README.md`, `store/listing.pt_BR.md`, and `store/listing.en.md` together to mention that the extension is free and accepts optional PIX support.

## 5. Verification

- [ ] 5.1 Run `npm run check` (typecheck + Vitest + AI/build checks) and `npm run build:dev`, and verify all tests and checks pass with zero errors.
- [ ] 5.2 Load `dist/dev/` unpacked in Chrome, verify the popup and "Novidades" page in light and dark mode, and scan a generated QR code with a Brazilian bank app to confirm it decodes cleanly.
