# Proposal

## Why

Version 2.1 replaces everything v1 did and adds the column split memory, smooth song changes, notices and chord shapes. 2.0 is never published on its own: everyone goes from v1.0.10 straight to 2.1.0. The ~116 people using v1.0.10 won't know about any of it: the Chrome Web Store has no way to message an extension's users, and "what's new" text only helps those who open the listing. Worse, 2.1 adds a host (www.cifraclub.com), so Chrome turns the extension off after the update until each user accepts it. Those who do should see right away what changed and how to use it. Otherwise the extension looks like it does nothing (v1's print-view tweaks are gone).

## What Changes

- **"Novo" badge.** After an update that brings something new, the toolbar icon shows a "Novo" badge until the popup is opened.
- **Popup card.** The popup opens with a short "Novidades" card listing what's new in 2.1, with "Ver tudo" and "Entendi".
- **One-time card on the first song page** after the update, in Cifra Club's own notice style, kept clear of the chords:
  - one line per new feature;
  - "Experimentar agora", which opens the site's "Dividir em colunas" menu on that song;
  - "Ver tudo"; and a close button.
  - It never appears again once closed.
- **A "Novidades" page inside the extension** (pt-BR and en), opened only from "Ver tudo", never automatically:
  - a section per feature with an image or short looping clip;
  - how to use it in three steps;
  - a link to rate the extension.
- **One fixed list per release.** Every user comes from 1.x, so the news is the same for all: no per-version comparison. Fresh installs see no update notice.
- **Never:** a tab opened automatically on update, Chrome system notifications, or any new permission.
- **Background script.** A small background service worker reacts to Chrome's install/update event; there is none today.

## Capabilities

### New Capabilities
- `release-notes`: when and how users are told what's new after an update (badge, popup card, one-time page card, "Novidades" page), what each shows for the version they come from, and what is never done (auto-opened tabs, notifications, new permissions).

### Modified Capabilities

(None: `song-display-memory` and `chord-shape-memory` are not archived yet. The popup's new card is specified here.)

## Impact

- New `extension/background.js` (service worker) and `extension/src/release-notes.js` (this release's version and its feature list).
- New `extension/whats-new.html`, `whats-new.js` and `whats-new.css`, with images and clips in `extension/whats-new/` (size budget: under 1.5 MB in total).
- Popup: the "Novidades" card. Content script: the one-time page card (shares the notice's look).
- `chrome.storage.local` for "news seen" state, per device. No new permissions: badges and opening an extension page from the extension need none.
- pt_BR and en messages. Ships in 2.1.0.
- **Release flow.** 2.0.0 must never reach `main` on its own, because CI would publish it. PR #1 (2.0.0) merges into `dev`, the chord-shapes branch (2.1.0) follows, and only then is `dev` promoted to `test` and `main`.
