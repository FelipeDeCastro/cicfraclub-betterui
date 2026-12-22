# Proposal

## Why

The website now has the full release history, in Portuguese and English. The extension still ships its own "Novidades" page with the same texts and images, so every release would be written twice, and that page only covers the latest one.

## What Changes

- "Ver tudo" (popup and page card) and "Experimentar agora" open the website's release history, in the extension's language, instead of a page inside the extension.
- The popup gains a small "Novidades" link at the bottom that is always there, not only while news is unseen.
- **Removed**: the bundled "Novidades" page, its texts and its image. Its PIX and rating links are on the website; PIX stays in the popup too.
- The store listings get a promo video in each language.

## Capabilities

### Modified Capabilities
- `release-notes`: the "Novidades" page is the website's.
- `author-support`: no "Novidades" footer in the extension any more.

## Impact

- `extension/src/background-core.js`, `extension/src/popup-view.js`, `extension/popup.css`, both `messages.json`; `extension/whats-new*` removed.
- No new permission: opening a tab needs none. Nothing is sent by the extension; the website is an ordinary page visit, made only when the user asks.
- Version 2.3.1. No news of its own, so no badge or card appears for users already on 2.3.0.
