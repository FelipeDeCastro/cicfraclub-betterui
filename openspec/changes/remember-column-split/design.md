# Design

## Context

Observed on the live site (2026-11-28, signed in, desktop Chrome):

- The song page is a Next.js app. Moving to another song from a song page is a client-side navigation: same document, new URL, new chord content.
- The split is chosen in a menu opened by the sidebar button `#full-screen` ("Dividir em colunas"). The menu renders into `#chord-tools-root` only while open and holds three radios `input[name="fullscreen-columns-mode"]` with values `none`, `normal`, `fullscreen`, plus two steppers labelled "Altura da coluna" (default 80%, steps of 20) and "Largura da coluna" (default 90%, steps of 10). Their buttons carry `aria-label="Diminuir tom"` / `"Aumentar tom"` (the site reuses the key-change labels).
- The site acts on the split radio's `click` (React): a real click on an option fires no `change` event (checked with real clicks on 2026-11-28). Picks must be learned from `click`.
- During a song change the site's one-column layout lasts ~50 ms and centers the sidebar (x 24 → 634 px), so hiding only the song card left a visible sidebar jump.
- Picking a radio applies the split at once; ~160 ms later the menu starts closing, and its exit animation lasts ~185 ms, during which the radios stay in the DOM and the popover carries `data-visible="false"`. Clicking `#full-screen` while open closes it the same way.
- On an in-site song change the site resets the split, so the new song is drawn in one column until the extension re-applies it (~80 ms measured, five frames): a visible jump.
- In more detail, a song change goes: `history.pushState` (new URL), then the new chords drawn with the previous song's split for ~30 ms, then the reset. Loading takes ~130 ms from a link and ~360 ms from the list bar.
- Songs opened from a list ("repertório", `?songbookId=…`) show a list bar `nav[data-list-mode]` at the bottom whose previous/next controls are buttons (`aria-labelledby="prevSong"` / `"nextSong"`), not links.
- An applied split shows as `data-fullscreen="true"` on `.mainContainer` (`#js-ads-main-container`) and inline `column-width`/`height` on `pre[data-chord-content]`.
- `localStorage["CifraClub@ChordSettings"]` holds `columns`, but the site neither updates it when the split changes nor reads it on load (setting `columns: 2` and reloading still shows one column). Height and width are not stored anywhere.
- Class names are hashed (`XjgwI`, `GxDW2`); ids, `name`, `value`, `data-*`, `aria-label` and visible text are the stable hooks.
- "Dividir em tela cheia" also calls the browser's full-screen API, which Chrome allows only during a user gesture.
- www.cifraclub.com serves the same song page without redirecting: same `#full-screen`, same radios, same Portuguese labels ("Altura da coluna", "Largura da coluna", "Restaurar padrões"). Its `localStorage` is separate from the .com.br site's.

## Goals / Non-Goals

**Goals:**
- Every behavior in `specs/song-display-memory` with no visible flicker and no change to anything else on the page.
- One file knows the site's markup, so a redesign is fixed in one place and covered by one fixture.
- Logic testable in jsdom without the live site.

**Non-Goals:**
- Remembering other settings (diagrams, tablatures, text size, key, capo). The site already keeps most of them; add them later as their own change if needed.
- The print view, mobile layouts (the sidebar exists only at the `chordDesktopUp` breakpoint), other browsers.
- Automated publishing to the Chrome Web Store.

## Decisions

### D1. Drive the site's own controls
Apply the split by opening `#full-screen`, clicking the radio, and pressing the steppers until they show the remembered values.
- *Alternative: write `CifraClub@ChordSettings` before the app boots.* Rejected: the site ignores `columns` on load and has no height/width keys.
- *Alternative: reproduce the split with our own CSS columns.* Rejected: the site's menu would still say "Não dividir", its own height/width maths (viewport-based) would be duplicated, and it would fight the site's styles. Driving the controls keeps the site's UI truthful.

### D2. Learn only from trusted events
A capture-phase listener on `document` records `click` on the radios (what the site itself reacts to; `change` is also handled, as a fallback), on the steppers and on "Restaurar padrões", only when `event.isTrusted`. The pick is learned before the site re-renders, so the controller never re-applies a split the user just turned off. Our own `.click()` calls produce untrusted events, so the extension never learns from itself (spec "Learn the column split"). Stepper values are read on the next animation frame, after the site re-renders. A user's `fullscreen` pick is stored as `fullscreen`.

### D3. Hide the menu while applying
The content script sets `data-cbu-applying` on `<html>` for the duration of an apply; a stylesheet shipped with the content script hides `#chord-tools-root` (`visibility: hidden`) under that attribute. The scroll position is saved before and restored after. If the menu is still open at the end, `#full-screen` is clicked once more to close it.

### D4. Detect songs and re-apply
(See D15 for hiding the song while this happens.)
One `MutationObserver` on `document.body` (childList, subtree) schedules a check, debounced to one per animation frame. The check runs when a song is on the page (`pre[data-chord-content]` and `#full-screen` exist), the extension is on, a split other than `none` is remembered, and `.mainContainer` lacks `data-fullscreen="true"`. It also checks height and width against the remembered values. A full page load runs the same check once at `document_idle`.

### D5. Hydration and retries
The button can exist before React has wired it up. An apply attempt clicks `#full-screen` and waits up to 1 s for the radios; if they don't appear, it gives up and the next check tries again, with at most 5 attempts per song (keyed by `location.pathname`). Steppers are pressed one at a time, waiting for the value to change; at most 10 presses per stepper, stopping when the value stops changing (its limit).

- **Lost clicks after a song change** (seen live on 2026-11-28). Returning to a song from the artist page, the extension's first click on `#full-screen` (13 ms after the new song appeared) was lost while the site mounted the page. The song then stayed hidden ~1.4 s: the 1 s menu wait, then a retry. Now, if the menu hasn't opened within `openRetryMs` (250 ms) and no menu is on the page at all, the extension clicks again, within the same overall `menuTimeoutMs`. It never clicks again while a menu is present, so it can't toggle one shut.

### D6. Full-screen choice applied as normal
A remembered `fullscreen` is applied by clicking the `normal` radio (spec "Full-screen split without full screen"). The popup says so.

### D7. Storage shape
`chrome.storage.sync`, key `prefs`: `{ schema: 1, enabled: boolean, split: "none" | "normal" | "fullscreen" | null, height: number | null, width: number | null }`. `null` means "never set", so nothing is applied. Reads go through one `loadPrefs()` that fills defaults and ignores unknown or malformed values. `chrome.storage.onChanged` keeps the content script and popup in step, so the popup's pause and "Esquecer" take effect on open tabs.

### D8. One module knows the site
`extension/src/site.js` exports the selectors and small helpers (`findSplitButton`, `readRadios`, `readStepper(label)`, `isSplitApplied`, `isSongPage`). Everything else talks to it. The jsdom fixture `test/fixtures/song-page.html` mirrors the observed markup (only the stable hooks), and `test/fake-site.js` emulates the observed behavior (menu toggle, radio applies and closes, steppers step and clamp, song change resets, "Restaurar padrões").

### D9. ES modules without a bundler
Content scripts can't be modules, so `extension/content.js` is a ten-line classic script that `import()`s `src/main.js` via `chrome.runtime.getURL`. `src/*.js` is listed in `web_accessible_resources` for the two Cifra Club hosts only (without `use_dynamic_url`, which `chrome.runtime.getURL` imports don't support reliably; the modules hold nothing private). The popup is an extension page and loads `popup.js` as a module directly.
- *Alternative: esbuild.* Rejected for now: one more tool for ~300 lines; the dynamic import is the documented pattern.

### D10. Language
Extension name, description and popup text go through `chrome.i18n`, `default_locale: "pt_BR"` with an `en` translation. The popup quotes the site's own labels ("Dividir em colunas", "Dividir na tela normal", "Altura", "Largura") so the vocabulary matches what the user sees on Cifra Club.

### D11. Builds and environments
`scripts/build.mjs <dev|test|prod> [--watch]` copies `extension/` to `dist/<env>/`, writes `package.json`'s version into the manifest, appends " (Dev)"/" (Test)" to `extName` in every locale for non-production, and for `prod` zips `dist/prod/` to `dist/cifraclub-betterui-v<version>.zip` with the system `zip`. It never writes tracked files (spec "One version number").

### D15. No jump between songs
- The controller sets `data-cbu-pending` on `<html>` from its `MutationObserver` callback. That runs before the browser paints, so a new song is never drawn in one column. `content.css` hides `pre[data-chord-content]` instantly under that attribute; removing it fades the chords in (140 ms, none under reduced motion).
- `applySplit` reveals the song (`onReady`) as soon as split, height and width are set, without waiting for the menu to finish closing. The menu itself stays hidden (`data-cbu-applying`) until it is gone.
- Height and width are stepped right after the pick, while the menu is still open; if the site closes it midway, the menu is reopened (at most twice) once its exit animation has finished.
- "Open" means in the DOM and not `data-visible="false"`. The extension never clicks `#full-screen` while the menu fades out, because that would toggle it open again.
- The song stays hidden across retries for the same song, and is revealed when the extension gives up on it or stops (spec "The split can't be applied").
- *Alternative: keep the site from resetting the split.* Rejected: it would mean patching the site's state rather than using its controls (D1).

### D16. One fade out, one fade in
- What fades is the song card `[data-song-card]` (title, version tabs, diagrams, chords, song info), whose background is the page's. Pages without a song card fall back to the chords alone.
- The sidebar does not fade: its panels have their own semi-transparent background (`rgba(255,255,255,.04)` over the page's `#1b1b1b`), so fading it made the sidebar area blink (tried and reported on 2026-11-28).
- Instead, the site's brief one-column layout, which would center the sidebar, is countered. The controller records where the sidebar sits in the split layout (on the click and when the new URL arrives). In each mutation callback while arriving (before paint), it measures where the site now puts the sidebar and sets `--cbu-sidebar-x/y` on `<html>`. `content.css` applies them as `translate` to `aside:has(#full-screen)` only while `data-cbu-arriving` is set. Measured live: the sidebar stays at x 24 px in every frame.
- On the user's click that leads to another page (a same-site link to another path, or the list bar's previous/next buttons; not new-tab or modified clicks, not "Lista"), the controller sets `data-cbu-leaving`. The current card fades out (160 ms, ease-in) while the site loads the next song.
- When the URL changes, the controller treats it as a new song before the new card is drawn (the URL changes first). It sets `data-cbu-arriving` (song card hidden, sidebar held) and `data-cbu-pending`, and clears `data-cbu-leaving` in the same callback, so nothing is drawn in between.
- On a fresh page load the card is already on screen before the extension starts, so only the chords are hidden (`data-cbu-pending` without `data-cbu-arriving`), to avoid blinking the whole card.
- It then waits up to `settleMs` (250 ms) for the site's reset, so the ~30 ms of stale split is never shown. If the site keeps the split by itself, the song is shown after that wait.
- The new song fades in over 200 ms (ease-out) once the split is applied.
- If no navigation follows the click, `data-cbu-leaving` is cleared after 1.5 s.
- Under reduced motion there are no fades and nothing fades out; a new song is still hidden until it is split.

### D17. Reloads under an open tab
- When the extension is reloaded, updated or removed, Chrome leaves the old content script running in open tabs, but its extension APIs throw "Extension context invalidated" (seen in `chrome://extensions` on 2026-11-28).
- `main.js` passes `isAlive` (`chrome.runtime?.id`) to the controller. Once it is false, the controller stops on its next event (observer, click or check): it disconnects, removes every attribute it set, and leaves the page as the site renders it.
- `prefs` reports failed writes to `onError` (a `console.debug` line) instead of rejecting. A reloaded tab gets the new copy.

### D18. Notice like the site's
- **The site's notice.** Observed on 2026-11-28, after changing the text size: `#snackbar-root > div[data-style="neutralReverse"][data-type="short"]`, with:
  - a fixed position 24 px from the bottom, centered, 330 px wide, 16 px radius;
  - `#f1f1f1` background and `#1b1b1b` text in the dark theme; Roboto 14/20 with the message padded 6×10;
  - a 32 px "Fechar" icon button (`rgba(0,0,0,.04)`, radius 10);
  - a 4 px track (`#c6c6c6`) whose `::after` fill (`#ff6600`) grows over 5 s;
  - a slide-up and fade-in over 0.3 s.
  The site shows nothing when the column split changes.
- **Its own copy, not the site's classes.** `notice.js` renders its own copy of that look in a shadow root on `<body>`, rather than reusing the site's hashed classes. A redesign may then make it look dated, but never broken.
- **Theme.** Colors follow `html[data-theme]`: a light card on the dark theme, a dark card on the light theme, like the site's "reverse" style.
- **Behavior.**
  - One notice at a time; a new one replaces the old.
  - `role="status"` (polite).
  - It closes after 5 s or on its close button.
  - No slide and no growing bar under reduced motion.
- **Messages.** In the site's wording, short enough to fit on one line of the 330 px card like the site's (measured on the live page), in pt_BR and en:
  - split: "Colunas salvas em todas as cifras.";
  - "Não dividir": "Sem colunas em todas as cifras.";
  - height/width: "Tamanho das colunas salvo.", once per burst of presses (600 ms).
- **Triggers.** Learning (D2) reports what it saved; the controller shows the notice. Untrusted clicks, pause and "Restaurar padrões" report nothing.

### D12. Both sites, one memory
Content script `matches` list `https://www.cifraclub.com.br/*` and `https://www.cifraclub.com/*`; no `host_permissions` are needed, since nothing is fetched. Settings live in `chrome.storage.sync`, which belongs to the extension, not to either site, so one pick serves both (spec "Both Cifra Club sites"). The site code in `site.js` is host-agnostic.

### D13. Publishing to the Chrome Web Store
The `release` job on `main`, after `gh release create` succeeds for a new version, runs `scripts/cws-publish.mjs <zip>` against Chrome Web Store API v2 (`chromewebstore.googleapis.com`):
1. `POST /upload/v2/publishers/{publisherId}/items/{itemId}:upload` with the zip as the body.
2. While the upload state is `IN_PROGRESS`, poll `GET /v2/publishers/{publisherId}/items/{itemId}:fetchStatus` (every 5 s, 2 min limit).
3. `POST /v2/publishers/{publisherId}/items/{itemId}:publish`, which submits for review and publishes on approval with the item's current visibility.
4. Print the store's status; exit non-zero on any error with the store's message.

Authentication: a Google Cloud service account registered in the developer dashboard (Account → service account, one per publisher). `google-github-actions/auth` exchanges the JSON key in secret `CWS_SERVICE_ACCOUNT_JSON` for an access token with scope `https://www.googleapis.com/auth/chromewebstore`; the script reads it from `CWS_ACCESS_TOKEN`. Publisher and item ids are repository variables `CWS_PUBLISHER_ID`, `CWS_EXTENSION_ID` (not secret). When any is missing, the step prints a `::warning::` naming them and passes (spec "Store credentials not set up").
- *Alternative: OAuth client + refresh token.* Rejected: refresh tokens of a Google app left in "testing" expire after 7 days, so releases would silently start failing.
- *Alternative: a marketplace action (e.g. chrome-webstore-upload).* Rejected: a third-party action would get a token that can publish the extension; ~60 lines of `fetch` with tests is easier to trust.
- The script takes `fetch` as a parameter so tests run against a fake store.
- Not automated: listing text and images (no API), staged rollout (needs 10,000+ weekly users).

### D14. Store listing
`store/` holds `listing.pt_BR.md` and `listing.en.md` (short description ≤ 132 characters, full description), `screenshot-*.png` at 1280×800 taken from the live site with the Dev build, and `promo-small.png` at 440×280 rendered from `store/promo-small.html`. The README reuses the listing's words and one screenshot.

## Risks / Trade-offs

- [Cifra Club changes its markup] → All hooks in `site.js`; failures leave the page as rendered (spec "Never break the page"); fixing means updating `site.js` and the fixture.
- [Stepper steps or limits change] → Stepping reads the value after each press instead of computing press counts.
- [Hidden menu briefly steals focus or scroll] → Scroll restored; focus returned to the previously focused element.
- [`chrome.storage.sync` write quota (120 writes/min)] → Writes happen only on user picks; a burst of stepper presses is coalesced (write after 300 ms idle).
- [v1 users lose the print-view tweaks] → Called out in the 2.0.0 store "what's new" text; the print view has its own remembered settings now.
- [New host www.cifraclub.com raises permissions] → Chrome disables the updated extension until each existing user accepts it once. Accepted: the extension has few users and the prompt names only Cifra Club. Listing text explains it.
- [Store review rejects 2.0.0] → The release job only submits; the rejection arrives by email and in the dashboard. Fix, bump the version, release again.
- [Visibility changed in the dashboard] → The API refuses to publish until one manual publish; the job fails with that message.
- [A leaked service-account key could publish the extension] → Key only in a GitHub secret, used only by the `release` job on `main`; the account has no other roles. Rotate it in Google Cloud if exposed.

## Migration Plan

1. One-time: create the service account with the Chrome Web Store API enabled, add its email in the developer dashboard, add `CWS_SERVICE_ACCOUNT_JSON` (secret) and `CWS_PUBLISHER_ID`, `CWS_EXTENSION_ID` (variables) to the repo. The README lists the steps.
2. Before the first automated release, replace the listing text and images in the dashboard from `store/` and update the permission justifications ("storage: remember your column choice"; hosts: the two Cifra Club sites).
3. Ship 2.0.0 through `dev` → `test` (install the Test artifact, check on both live sites) → `main` (release, upload, submit for review).
4. Rollback: release the previous code (v1.0.10 from git history) under a higher version number.
