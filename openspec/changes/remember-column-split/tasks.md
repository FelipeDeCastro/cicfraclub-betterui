# Tasks

## 1. Workflow and tooling

- [x] 1.1 Copy the Family Finance workflow (AGENTS.md, CLAUDE.md, `.agent/` skills and rules, `.claude/skills` symlink, `.githooks/`, `scripts/check-ai-config.mjs`, `PR Guard`, `openspec/`) adapted to this repo; verify `npm run check:ai` passes
- [x] 1.2 Dev tooling (Vitest + jsdom, ESLint, `tsc` checkJs, `@types/chrome`) and `npm run check`; verify each script runs
- [x] 1.3 CI workflow (checks on dev/test/main and PRs, Test artifact on `test`, release on `main`); verify the YAML parses and the build step it calls works locally
- [x] 1.4 AGENTS.md: release section says CI uploads to the Chrome Web Store and submits for review, listing stays manual, no GitHub branch protection; verify `npm run check:ai`

## 2. Site model and fixture

- [x] 2.1 Failing tests for `site.js` against `test/fixtures/song-page.html` (song page detection, split button, radios, stepper read, applied state, Restaurar padrões); then `extension/src/site.js`; verify `npm test` green
- [x] 2.2 `test/fake-site.js` emulating the observed behavior (menu toggle, radio applies and closes, steppers step and clamp, song change resets); verify its own tests

## 3. Preferences

- [x] 3.1 Failing tests for `prefs.js` (defaults, malformed values, schema, coalesced writes, onChanged); then `extension/src/prefs.js`; verify `npm test` green

## 4. Learning and applying

- [x] 4.1 Failing tests: learns a trusted radio pick, ignores untrusted ones, learns height/width, Restaurar padrões forgets, paused learns nothing; then `extension/src/learn.js`; verify green
- [x] 4.2 Failing tests: applies split, height and width on load; on in-site song change; fullscreen applied as normal; menu hidden and closed afterwards; scroll kept; nothing remembered → no change; missing controls → no error and retried on next song; then `extension/src/apply.js` and `extension/src/main.js`; verify green
- [x] 4.4 No jump between songs (design D15). Failing tests: song hidden before paint on a song change, revealed once split, height and width are set while the menu still fades out, no clicks during the fade, kept hidden across retries and shown when giving up, never hidden when nothing applies. Then the fix, `content.css` and the fake site's exit animation. Verify green, then check on the live site with the reloaded Dev build
- [x] 4.5 Smooth song transitions (design D16). Failing tests: hidden through the site's stale split until re-applied (one hide, one reveal), shown after settleMs when the site keeps the split, fade-out on a link and on the list bar's next/previous buttons, back after leaveTimeoutMs without navigation, no fade-out for new-tab and modified clicks, "Lista" or when nothing is remembered. Then the fix and `content.css`. Verify green, then time list-bar and link switches on the live site with the reloaded Dev build
- [ ] 4.6 Whole song card fades, and reload safety (design D16, D17). Failing tests: `data-cbu-arriving` hides the card on a song change and never on a fresh load, `content.css` rules, a failed write never rejects, an orphaned copy stops and cleans up. Then the fix. Verify green, then on the live site after reloading the extension and the tab: real-click list-bar and link switches, and no errors in `chrome://extensions` after a reload with a tab open
- [x] 4.7 Sidebar and "Não dividir" fixes. Failing tests: the fake site acts on the radio's click with no change event (learning tests red), "Não dividir" on the current song turns the split off and keeps it off, and `content.css` fades `#chordPage`. Then learn picks from click and fade `#chordPage`. Verify green, then live with real clicks after reloading the extension and tabs: "Não dividir" turns columns off at once, and the list bar's next/previous switch keeps the sidebar still
- [x] 4.8 Sidebar still, no blink. Failing tests: the fake page lays the sidebar out by mode, it is drawn at its split position throughout a song change, the variables are cleared on reveal, and `content.css` fades only the song card and translates the sidebar. Then the fix. Verified live with a real list-bar click: the sidebar is at x 24 px, fully visible, in every frame
- [x] 4.3 Manifest V3 (i18n name/description, `storage` permission, hosts `https://www.cifraclub.com.br/*` and `https://www.cifraclub.com/*`, content script loader, `web_accessible_resources`, applying stylesheet); remove v1 files; verify `npm run typecheck` and `npm run lint`

## 4b. Notice

- [x] 4b.1 Failing tests: `notice.js` (shadow root on body, message, role status, close button, auto-close after 5 s, replaces a previous notice, colors by `data-theme`, no motion under reduced motion); learning reports split, "Não dividir" and size (coalesced) and nothing for own changes, pause or "Restaurar padrões"; controller shows the right pt_BR text. Then the implementation and messages. Verify green and check live with real clicks next to the site's own notice

- [x] 4c.1 Quick re-click (design D5). Failing test: the fake loses clicks on `#full-screen` for a moment after a song change, and the split is back in well under the menu wait. Then the re-click loop. Verify green

## 5. Popup

- [x] 5.1 Failing tests: popup shows remembered split/height/width in the site's words, empty state, pause switch, "Esquecer"; then `extension/popup.html`/`popup.js`/`popup.css` with pt_BR and en messages; verify green and check it visually in Chrome

## 6. Builds

- [x] 6.1 Failing tests for `scripts/build.mjs` (version from package.json, Dev/Test name suffix in every locale, prod zip name, no tracked files changed); then the script and `npm run dev` watch; verify green and `git status` clean after `npm run build`

## 7. Chrome Web Store publishing

- [x] 7.1 Failing tests for `scripts/cws-publish.mjs` against a fake store (upload, poll while IN_PROGRESS with time limit, publish, store error fails with its message, missing settings warn and pass); then the script; verify green
- [x] 7.2 `release` job runs `google-github-actions/auth` (service-account JSON → access token, Chrome Web Store scope) and the script only when a new release was created; verify with `actionlint` (or YAML parse) and a dry run of the script with the fake store

## 8. Words and images

- [ ] 8.1 New icon (16/32/48/128); verify it renders in the toolbar and on `chrome://extensions`
- [x] 8.2 Store listing in `store/` (pt_BR and en descriptions, 1280×800 screenshots from the live site, 440×280 promo tile); verify sizes and character limits
- [x] 8.3 README rewritten for v2 (what it does, install, how to use, privacy, development workflow, one-time Chrome Web Store publishing setup); verify every command in it runs

## 9. Integration

- [ ] 9.1 Load the Dev build in Chrome on www.cifraclub.com.br and www.cifraclub.com: pick a split, change songs in-site, open a song in a new tab, pick on one site and open a song on the other, restart Chrome, pause, "Esquecer", "Restaurar padrões"; record what was seen
- [x] 9.2 `npm run check` green from a clean clone state

## Workflow follow-up

- One-time store setup (service account, secret, variables) and listing text/images from `store/` in the dashboard, before the first `main` release.
- Open PR `feature/v2-remember-columns` → `dev`; after approval promote `dev` → `test`, install the Test artifact and repeat 9.1; then `test` → `main`, which releases, uploads and submits for review.
- Archive the change with `/openspec-archive-change` once released.

## Live check log (2026-11-28, Dev build, real clicks, signed in)

- Seen: a split picked in the menu applies at once; in-site song changes (links and the list bar's next/previous) show one fade with the sidebar still (frame log, sidebar at x 24 px throughout; user confirmed "looks good"); a song opened fresh comes up in columns; "Não dividir" turns columns off at once and they stay off; a pick on www.cifraclub.com applies on www.cifraclub.com.br and the other way round.
- Not seen live, covered by tests: "Restaurar padrões" (it would also reset the user's other Cifra Club settings), the popup (pause, "Esquecer"), surviving a Chrome restart, no errors after an extension reload with a tab open. These stay open in 4.6, 8.1 and 9.1 for a check by the user.

