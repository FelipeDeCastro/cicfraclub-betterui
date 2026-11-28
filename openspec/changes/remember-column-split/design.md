# Design

## Context

Observed on the live site (2026-11-28, signed in, desktop Chrome):

- The song page is a Next.js app. Moving to another song from a song page is a client-side navigation: same document, new URL, new chord content.
- The split is chosen in a menu opened by the sidebar button `#full-screen` ("Dividir em colunas"). The menu renders into `#chord-tools-root` only while open and holds three radios `input[name="fullscreen-columns-mode"]` with values `none`, `normal`, `fullscreen`, plus two steppers labelled "Altura da coluna" (default 80%, steps of 20) and "Largura da coluna" (default 90%, steps of 10). Their buttons carry `aria-label="Diminuir tom"` / `"Aumentar tom"` (the site reuses the key-change labels).
- Picking a radio applies the split and closes the menu. Clicking `#full-screen` again also closes it.
- An applied split shows as `data-fullscreen="true"` on `.mainContainer` (`#js-ads-main-container`) and inline `column-width`/`height` on `pre[data-chord-content]`.
- `localStorage["CifraClub@ChordSettings"]` holds `columns`, but the site neither updates it when the split changes nor reads it on load (setting `columns: 2` and reloading still shows one column). Height and width are not stored anywhere.
- Class names are hashed (`XjgwI`, `GxDW2`); ids, `name`, `value`, `data-*`, `aria-label` and visible text are the stable hooks.
- "Dividir em tela cheia" also calls the browser's full-screen API, which Chrome allows only during a user gesture.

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
A capture-phase listener on `document` records `change` on the radios and `click` on the steppers and on "Restaurar padrões" only when `event.isTrusted`. Our own `.click()` calls produce untrusted events, so the extension never learns from itself (spec "Learn the column split"). Stepper values are read on the next animation frame, after the site re-renders. A user's `fullscreen` pick is stored as `fullscreen`.

### D3. Hide the menu while applying
The content script sets `data-cbu-applying` on `<html>` for the duration of an apply; a stylesheet shipped with the content script hides `#chord-tools-root` (`visibility: hidden`) under that attribute. The scroll position is saved before and restored after. If the menu is still open at the end, `#full-screen` is clicked once more to close it.

### D4. Detect songs and re-apply
One `MutationObserver` on `document.body` (childList, subtree) schedules a check, debounced to one per animation frame. The check runs when a song is on the page (`pre[data-chord-content]` and `#full-screen` exist), the extension is on, a split other than `none` is remembered, and `.mainContainer` lacks `data-fullscreen="true"`. It also checks height and width against the remembered values. A full page load runs the same check once at `document_idle`.

### D5. Hydration and retries
The button can exist before React has wired it up. An apply attempt clicks `#full-screen` and waits up to 1 s for the radios; if they don't appear, it gives up and the next check tries again, with at most 5 attempts per song (keyed by `location.pathname`). Steppers are pressed one at a time, waiting for the value to change; at most 10 presses per stepper, stopping when the value stops changing (its limit).

### D6. Full-screen choice applied as normal
A remembered `fullscreen` is applied by clicking the `normal` radio (spec "Full-screen split without full screen"). The popup says so.

### D7. Storage shape
`chrome.storage.sync`, key `prefs`: `{ schema: 1, enabled: boolean, split: "none" | "normal" | "fullscreen" | null, height: number | null, width: number | null }`. `null` means "never set", so nothing is applied. Reads go through one `loadPrefs()` that fills defaults and ignores unknown or malformed values. `chrome.storage.onChanged` keeps the content script and popup in step, so the popup's pause and "Esquecer" take effect on open tabs.

### D8. One module knows the site
`extension/src/site.js` exports the selectors and small helpers (`findSplitButton`, `readRadios`, `readStepper(label)`, `isSplitApplied`, `isSongPage`). Everything else talks to it. The jsdom fixture `test/fixtures/song-page.html` mirrors the observed markup (only the stable hooks), and `test/fake-site.js` emulates the observed behavior (menu toggle, radio applies and closes, steppers step and clamp, song change resets, "Restaurar padrões").

### D9. ES modules without a bundler
Content scripts can't be modules, so `extension/content.js` is a ten-line classic script that `import()`s `src/main.js` via `chrome.runtime.getURL`. `src/**` is listed in `web_accessible_resources` for `https://www.cifraclub.com.br/*` only, with `use_dynamic_url: true` so pages can't probe for the extension. The popup is an extension page and loads `popup.js` as a module directly.
- *Alternative: esbuild.* Rejected for now: one more tool for ~300 lines; the dynamic import is the documented pattern.

### D10. Language
Extension name, description and popup text go through `chrome.i18n`, `default_locale: "pt_BR"` with an `en` translation. The popup quotes the site's own labels ("Dividir em colunas", "Dividir na tela normal", "Altura", "Largura") so the vocabulary matches what the user sees on Cifra Club.

### D11. Builds and environments
`scripts/build.mjs <dev|test|prod> [--watch]` copies `extension/` to `dist/<env>/`, writes `package.json`'s version into the manifest, appends " (Dev)"/" (Test)" to `extName` in every locale for non-production, and for `prod` zips `dist/prod/` to `dist/cifraclub-betterui-v<version>.zip` with the system `zip`. It never writes tracked files (spec "One version number").

### D12. Store listing
`store/` holds `listing.pt_BR.md` and `listing.en.md` (short description ≤ 132 characters, full description), `screenshot-*.png` at 1280×800 taken from the live site with the Dev build, and `promo-small.png` at 440×280 rendered from `store/promo-small.html`. The README reuses the listing's words and one screenshot.

## Risks / Trade-offs

- [Cifra Club changes its markup] → All hooks in `site.js`; failures leave the page as rendered (spec "Never break the page"); fixing means updating `site.js` and the fixture.
- [Stepper steps or limits change] → Stepping reads the value after each press instead of computing press counts.
- [Hidden menu briefly steals focus or scroll] → Scroll restored; focus returned to the previously focused element.
- [`chrome.storage.sync` write quota (120 writes/min)] → Writes happen only on user picks; a burst of stepper presses is coalesced (write after 300 ms idle).
- [v1 users lose the print-view tweaks] → Called out in the 2.0.0 store "what's new" text; the print view has its own remembered settings now.

## Migration Plan

1. Ship 2.0.0 through `dev` → `test` (install the Test artifact, check on the live site) → `main` (release zip).
2. Upload the zip in the Chrome Web Store dashboard, replace the listing text and images from `store/`, update permissions justification ("storage: remember your column choice").
3. Rollback: upload the previous release zip (v1.0.10 from git history) with a higher version number.
