# Tasks

## 1. Site model

- [x] 1.1 Capture the chord list and picker in `test/fixtures/` and extend the fake site (diagram click → "Variar", picker options with play buttons over their middle, label click selects, "Aplicar" changes the diagram and closes, no storage, instrument on the list); verify the fake-site tests
- [x] 1.2 Failing tests for the new `site.js` hooks (chord diagrams and their mounts, instrument, "Variar", picker options, selected option, default option, "Aplicar", "Restaurar"); then the hooks; verify green

## 2. Remembering shapes

- [x] 2.1 Failing tests for the shapes store (song key from path, entry per instrument and chord, set/delete, count, forget all, one `chrome.storage.sync` item per song, cap of 400 songs and ~90 KB with least-recently-used songs forgotten first, quota error evicts and retries once, "last used" refreshed at most daily, failed writes never throw); then `extension/src/shapes.js` store; verify green
- [x] 2.2 Failing tests for learning: trusted "Aplicar" stores the selected shape, default shape deletes it, "Restaurar" then "Aplicar" deletes it, own clicks and paused are ignored; then the learner; verify green

## 3. Applying shapes

- [x] 3.1 Failing tests: remembered shapes applied on load and on in-site song change before reveal, another version of the song, another instrument untouched, missing chord or shape skipped and kept, picker hidden and closed afterwards, split then shapes, shapes-only songs hidden until applied; then the applier and controller wiring; verify green

- [x] 3.2 Never in the user's way (design D7). Failing test: with the fake applying "Aplicar" a moment late, the user's own pick is not undone and the extension makes no clicks. Then no shape work while the picker is open unless it's the extension's own. Verify green, then live with real clicks

## 4. Popup, words, version

- [x] 4.1 Failing tests for the popup line and "Esquecer formatos" (pt_BR and en, count, empty state); then the popup and messages; verify green and check visually
- [x] 4.2 README, store listings and AGENTS.md purpose mention chord shapes; version 2.1.0; verify `npm run check` and the listing tests

## 5. Integration

- [x] 5.1 Live with the Dev build and real clicks: apply a shape, leave and come back, "Simplificada", list bar, key change, default shape forgets, popup count and forget; record what was seen

## Workflow follow-up

- Open the PR into `dev` after `feature/v2-remember-columns` is merged (stacked on it until then).

## Live check log (2026-11-28, Dev build 2.1.0, real clicks, signed in, "Society" by Eddie Vedder)

- Seen:
  - A shape applied with "Variar" → "Aplicar" shows at once (Bm `5 X 4 4 3 X`), with no clicks from the extension and the notice "Bm shape saved for this song.".
  - A fresh load comes up with the remembered shapes.
  - Leaving through the artist page and coming back in-site: the song stays hidden until both remembered shapes (A, Bm) are applied, then shows them.
  - Applying the default shape again forgets it ("Bm back to its default shape."); a reload confirms it.
- Not seen live, covered by tests: the "Simplificada" version, the list bar, a key change, another instrument, the popup's count and "Esquecer formatos".
- Noticed: on the return from the artist page the song stayed hidden ~1.4 s. About 1 s of it was the column menu not opening on the first try (the wait ran out, then a retry worked); the shapes took ~150 ms.

