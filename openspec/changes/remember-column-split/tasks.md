# Tasks

## 1. Workflow and tooling

- [x] 1.1 Copy the Family Finance workflow (AGENTS.md, CLAUDE.md, `.agent/` skills and rules, `.claude/skills` symlink, `.githooks/`, `scripts/check-ai-config.mjs`, `PR Guard`, `openspec/`) adapted to this repo; verify `npm run check:ai` passes
- [ ] 1.2 Dev tooling (Vitest + jsdom, ESLint, `tsc` checkJs, `@types/chrome`) and `npm run check`; verify each script runs
- [ ] 1.3 CI workflow (checks on dev/test/main and PRs, Test artifact on `test`, release on `main`); verify the YAML parses and the build step it calls works locally

## 2. Site model and fixture

- [ ] 2.1 Failing tests for `site.js` against `test/fixtures/song-page.html` (song page detection, split button, radios, stepper read, applied state, Restaurar padrões); then `extension/src/site.js`; verify `npm test` green
- [ ] 2.2 `test/fake-site.js` emulating the observed behavior (menu toggle, radio applies and closes, steppers step and clamp, song change resets); verify its own tests

## 3. Preferences

- [ ] 3.1 Failing tests for `prefs.js` (defaults, malformed values, schema, coalesced writes, onChanged); then `extension/src/prefs.js`; verify `npm test` green

## 4. Learning and applying

- [ ] 4.1 Failing tests: learns a trusted radio pick, ignores untrusted ones, learns height/width, Restaurar padrões forgets, paused learns nothing; then `extension/src/learn.js`; verify green
- [ ] 4.2 Failing tests: applies split, height and width on load; on in-site song change; fullscreen applied as normal; menu hidden and closed afterwards; scroll kept; nothing remembered → no change; missing controls → no error and retried on next song; then `extension/src/apply.js` and `extension/src/main.js`; verify green
- [ ] 4.3 Manifest V3 (i18n name/description, `storage` permission, host `https://www.cifraclub.com.br/*`, content script loader, `web_accessible_resources`, applying stylesheet); remove v1 files; verify `npm run typecheck` and `npm run lint`

## 5. Popup

- [ ] 5.1 Failing tests: popup shows remembered split/height/width in the site's words, empty state, pause switch, "Esquecer"; then `extension/popup.html`/`popup.js`/`popup.css` with pt_BR and en messages; verify green and check it visually in Chrome

## 6. Builds

- [ ] 6.1 Failing tests for `scripts/build.mjs` (version from package.json, Dev/Test name suffix in every locale, prod zip name, no tracked files changed); then the script and `npm run dev` watch; verify green and `git status` clean after `npm run build`

## 7. Words and images

- [ ] 7.1 New icon (16/32/48/128); verify it renders in the toolbar and on `chrome://extensions`
- [ ] 7.2 Store listing in `store/` (pt_BR and en descriptions, 1280×800 screenshots from the live site, 440×280 promo tile); verify sizes and character limits
- [ ] 7.3 README rewritten for v2 (what it does, install, how to use, privacy, development workflow); verify every command in it runs

## 8. Integration

- [ ] 8.1 Load the Dev build in Chrome and on the live site: pick a split, change songs in-site, open a song in a new tab, restart Chrome, pause, "Esquecer", "Restaurar padrões"; record what was seen
- [ ] 8.2 `npm run check` green from a clean clone state

## Workflow follow-up

- Open PR `feature/v2-remember-columns` → `dev`; after approval promote `dev` → `test`, install the Test artifact and repeat 8.1; then `test` → `main` and upload the release zip and `store/` listing to the Chrome Web Store.
- Archive the change with `/openspec-archive-change` once released.
