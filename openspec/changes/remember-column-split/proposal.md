# Proposal

## Why

Cifra Club's redesign (2026) made v1 of this extension obsolete: the new song page already has a clean layout, two-column chords, and settings for diagrams, tablatures and more. One thing still annoys: **"Dividir em colunas" and its column height and width reset on every song**. The site moves between songs without reloading the page and puts the split back to "Não dividir" each time; a new visit starts over too. Its own saved settings (`CifraClub@ChordSettings`) hold a `columns` value, but the site ignores it on load. Felipe has to reopen the menu and pick the split on every song he plays.

## What Changes

- **BREAKING** Remove every v1 customisation: the print-view horizontal layout, the A4 sizing, the default two-column and tablature checkboxes, the compositor/"tom e afinação"/logo toggles and the page-title rewrite. None of them apply to the new site.
- Remember the column split the user picks in the site's own "Dividir em colunas" menu (Não dividir, Dividir na tela normal, Dividir em tela cheia) and the column height and width, in `chrome.storage.sync`, so the choice follows the user across songs, visits and their Chrome profile's devices.
- Re-apply the remembered split on every song page: on a full load and on every in-site song change, through the site's own menu, without the menu flashing on screen.
- "Restaurar padrões" on the site also forgets the remembered split.
- A small toolbar popup that says what is remembered, lets the user pause the extension, and forget the remembered settings.
- Adopt the Family Finance workflow: OpenSpec, Superpowers skills, `dev` → `test` → `main` with hooks, `PR Guard` and CI; per-environment builds (Dev, Test, Production) and a release zip for the Chrome Web Store.
- Rewrite the README and the Chrome Web Store listing (description, screenshots, promo tile) for the new purpose. Version 2.0.0.

## Capabilities

### New Capabilities
- `song-display-memory`: which song-page display settings the extension remembers, how it learns them from the site's own controls, when and how it re-applies them, the popup, and what it never does (permissions, data, breaking the page).
- `env-branching-strategy`: the three environments and their builds, the branching and PR model, the quality gates and how a release reaches the Chrome Web Store.

### Modified Capabilities

## Impact

- Replaces `content-script.js`, `manifest.json` and `build-zip.sh` with `extension/` (manifest, content script, popup, icons) and `scripts/build.mjs`.
- New dev tooling (Vitest + jsdom, ESLint, TypeScript checkJs, `@types/chrome`); no runtime dependencies.
- New permission: `storage`. Host access narrowed to `https://www.cifraclub.com.br/*`.
- New repo files: `AGENTS.md`, `CLAUDE.md`, `.agent/`, `.claude/skills`, `.githooks/`, `.github/workflows/`, `openspec/`, `store/`.
- Existing Chrome Web Store users get 2.0.0 as an update; the print-view changes they had disappear.
