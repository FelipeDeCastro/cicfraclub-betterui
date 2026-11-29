# Design

## Context

- The extension has no background script. Everything runs in the content script and the popup.
- **Chrome's update event.** Chrome reports installs and updates with `chrome.runtime.onInstalled` (`reason: "install" | "update"`, `previousVersion`), which only a background service worker receives.
- **The badge.** `chrome.action.setBadgeText` / `setBadgeBackgroundColor` need no permission. The badge isn't kept across browser restarts, so it is set again on `chrome.runtime.onStartup`.
- **Opening the "Novidades" page.** An extension page opened with `chrome.tabs.create({ url: chrome.runtime.getURL(...) })` needs no `tabs` permission.
- **Who gets it.** v1.0.10 → 2.x adds the host www.cifraclub.com, so Chrome disables the extension until the user accepts it. `onInstalled` with `reason: "update"` fires once it runs again. Users who never accept can't be reached by anything in the extension.
- **Look to follow.** The site's notice: light card on the dark theme, 16 px radius, Roboto 14/20, orange `#ff6600`. The extension's own notice copies it (see `remember-column-split` D18).

## Goals / Non-Goals

**Goals:** every requirement in `specs/release-notes`, reusing the notice's look, with no new permission.

**Non-Goals:**
- Messages outside the extension (email, store messaging: neither exists).
- Analytics on who saw what. Felipe chose the store's own analytics (installs, uninstalls, weekly users, retention, listing views, ratings, optional GA4 for the listing) over in-extension telemetry, which would break "collects nothing, sends nothing" (2026-11-29).
- News for fresh installs (the popup's empty state already explains how to start).

## Decisions

### D1. One fixed list for this release
2.0.0 is never published on its own: every existing user updates from 1.0.10 straight to 2.1.0 (Felipe, 2026-11-28). So there is no per-version catalog. `extension/src/release-notes.js` exports `NEWS = { version: '2.1.0', features: ['columns', 'shapes'] }` and `hasNews(previousVersion, currentVersion)`. That function is true when `previousVersion` is older than `NEWS.version` and `currentVersion` is at least `NEWS.version`, comparing dotted versions numerically.
- **Single source.** Everything that shows news reads it: the badge, the popup card, the page card and the page.
- **The next release with news** replaces `NEWS`, its messages and its media. A per-version catalog is only worth building if two releases with news ever ship to different users.

### D2. Background service worker
`extension/background.js` (module):
- **On `onInstalled`** with `reason === 'update'` and `hasNews(previousVersion, version)`: writes `news: { version, seen: false, cardShown: false }` to `chrome.storage.local`, then sets the badge (localized "Novo"/"New", background `#ff6600`).
- **On `onStartup`:** sets the badge again while `news.seen` is false.
- **On the runtime message `{ type: 'open-whats-new' }`** (from the page card): marks news seen and opens the page with `chrome.tabs.create`.
- **On storage changes:** clears the badge when `news.seen` becomes true.
- **Why local storage.** News is per device, since each device updates on its own, and `chrome.storage.local` keeps it off the sync quota used by settings and chord shapes.

### D3. When news counts as seen
- **Seen.** Any of these marks it seen: "Entendi" or "Ver tudo" in the popup card; "Experimentar agora", "Ver tudo" or close on the page card; opening the "Novidades" page.
- **Badge.** Opening the popup clears only the badge (spec "Badge until the popup is opened"); the popup card stays until dismissed.
- **Page card.** It records `cardShown: true` as soon as it appears, so it never shows twice even if the tab closes without a click.

### D4. The page card
Rendered by the content script in a shadow root (like `notice.js`):
- **Where.** Fixed over the bottom of the sidebar, as wide as the sidebar (at most 360 px), so it never covers the song, split or not (the bottom-right corner covered the last column of a split song; checked live 2026-11-29). When the sidebar is hidden or collapsed to icons (74 px live; anything under 280 px), it falls back to the bottom-right corner: there is no free space then, and the card is shown once and closes with one click. The list bar (`nav[data-list-mode]`) floats above the window's edge, so the card sits 16 px above the bar's top.
- **When.** Only on song pages, after the song is shown: never while `data-cbu-pending` or `data-cbu-arriving` is set, so it doesn't compete with the fade-in.
- **Contents.**
  - A line with the extension's icon and "Extensão Cifra Club Better UI" above the title, so the card isn't taken for Cifra Club's own news (Felipe, 2026-11-29).
  - Title "Novidades da <to>".
  - One line per feature (icon and short text).
  - Buttons "Experimentar agora", "Ver tudo", and close.
  - "Feito por Felipe Castro" at the bottom, the name linking to LinkedIn in a new tab (Felipe, 2026-11-29; also at the bottom of the popup, on the "Novidades" page, the store listing and the README).
  - `role="dialog"` with `aria-labelledby`. Focus is not moved into it; the user keeps playing.
- **Motion.** Slide and fade in like the notice, without motion under reduced motion.
- **"Experimentar agora."** Clicks the site's "Dividir em colunas" button (an untrusted click, so nothing is learned). The menu opens for the user, and their own pick is learned as usual. When the button isn't on the page, this action is left out.

### D5. The "Novidades" page
`extension/whats-new.html` + `whats-new.js` + `whats-new.css`, in the same visual system as the popup.
- **Header.** Icon, "Novidades", the version.
- **Sections.** One per feature in `NEWS.features`, in that order.
- **Each section.**
  - A title and one sentence.
  - Media: a still image, and optionally a short looping muted `<video>` (WebM, at most 600 KB, `playsinline`, a still as `poster`). Under reduced motion only the still shows.
  - Up to three numbered steps that use the site's own words.
- **Footer.**
  - "Gostou? Avalie na Chrome Web Store" (Like it? Rate it in the Chrome Web Store), linking to the listing's reviews.
  - The open-source link, and "Extensão não oficial" (unofficial extension).
- **Credit.** "Feito por Felipe Castro" under the title, linking to LinkedIn (`extension/src/author.js`).
- **Media.** It lives in `extension/whats-new/`. Stills come from the store captures (cropped, WebP). Clips are recorded from the live site with the Dev build (browser GIF/recording tool, then converted to WebM). Total under 1.5 MB, so the package stays small.

### D6. Messages
Every string goes through `chrome.i18n` (pt_BR default, en). Feature lines reuse the listing's wording. Smooth song changes and the confirmation notices are not announced: they are how the extension should behave, not features (Felipe, 2026-11-28). A notice may be mentioned where a section explains how a feature works.
- **columns:** "Suas colunas lembradas em todas as músicas."
- **shapes:** "Seus formatos de acordes, lembrados por música."

### D7. Manifest
- **Added.** `"background": { "service_worker": "background.js", "type": "module" }`.
- **Unchanged permissions** (`storage` only). A test fails if the permission list grows.
- **Not web-accessible.** `whats-new.html` is opened by the extension, not by pages, so it isn't listed in `web_accessible_resources`.

## Risks / Trade-offs

- [Users who don't accept the new host never see anything] → Out of reach by design. The listing's "what's new" covers them.
- [Badge lost on restart] → Set again on `onStartup` (D2).
- [The service worker isn't running when the page card asks to open the page] → `runtime.sendMessage` wakes it. The card falls back to doing nothing visible except marking news seen if the message fails.
- [Media bloat] → Budget enforced by a test (D5).
- [Testing the update path in development] → Reloading an unpacked extension also fires `onInstalled` with `reason: "update"`. The Dev build therefore needs a lower version first, then the real one. `npm run build:dev -- --version 1.0.10` is added for that.

## Migration Plan

Ships inside 2.1.0. Nothing to migrate: users coming from 1.x get news once, and fresh installs get none.

**Release order.** CI publishes every new version that reaches `main`, so 2.0.0 must never get there alone. PR #1 (2.0.0) merges into `dev`, the chord-shapes branch (2.1.0, with this change) follows, and only then is `dev` promoted to `test` and `main`.
