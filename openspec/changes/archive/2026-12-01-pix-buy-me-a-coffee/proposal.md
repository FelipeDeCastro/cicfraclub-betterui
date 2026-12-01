# Proposal

## Why

The extension is completely free, has zero running cost, and stores nothing off-device. Giving grateful users a lightweight, non-intrusive way to buy the author a coffee via PIX (Brazil's instant payment system) lets them support ongoing maintenance without introducing ads, accounts, paywalls, or external tracking.

## What Changes

- Add an offline, zero-dependency PIX BR Code (EMV QRCPS-MPM) payload generator and local SVG QR code renderer for a static random PIX key (`d042103a-2c2b-47b9-9b04-71749695f391`).
- Support both open amount (*valor livre*) and suggested coffee amounts (`R$ 5`, `R$ 10`, `R$ 20`), updating the QR code and "PIX Copia e Cola" string dynamically.
- Add a collapsible/subtle "Apoiar com PIX" trigger and inline panel in the toolbar popup (near the author credit).
- Add the same subtle "Apoiar com PIX" trigger/panel to the "Novidades" page footer (alongside the Chrome Web Store review link).
- Update `README.md` and `store/` listing copy (`listing.pt_BR.md`, `listing.en.md`) together with a static open-amount PIX QR image and Copia e Cola / key so users on GitHub and the Chrome Web Store also know support is optional and welcome.

## Capabilities

### New Capabilities
- `author-support`: Optional, offline PIX "buy me a coffee" support widget (open + suggested amounts, QR code, and Copia e Cola copy action) exposed subtly in the popup, the "Novidades" footer, and the store/README documentation.

### Modified Capabilities
<!-- No existing capability requirements change. -->

## Impact

- `extension/src/`: new PIX BR Code + SVG QR helper and reusable support widget module; wired into `extension/src/popup-view.js` and `extension/src/whats-new-view.js`.
- `extension/popup.css`, `extension/whats-new.css`: styling for the subtle trigger, amount pills, QR container, and copy feedback (light & dark mode).
- `extension/_locales/pt_BR/messages.json` and `extension/_locales/en/messages.json`: localized UI strings.
- `README.md`, `store/listing.pt_BR.md`, `store/listing.en.md`, and a static QR asset for `README.md`.
- `test/`: Vitest unit tests for BR Code generation (CRC16, open vs. fixed amounts), QR SVG rendering, and popup / "Novidades" UI interactions.
- No new permissions, no network requests, no analytics, no changes to Cifra Club song pages.
