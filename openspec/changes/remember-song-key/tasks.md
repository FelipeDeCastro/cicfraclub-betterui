# Tasks

## 0. Groundwork

- [x] 0.1 Archive the merged changes `remember-column-split`, `remember-chord-shapes` and `release-notes` (`/openspec-archive-change`), so `openspec/specs/chord-shape-memory` exists for this change's MODIFIED delta. Verify with `openspec list --specs` and `openspec validate remember-song-key`.

## 1. Site model

- [ ] 1.1 Live capture with the Dev build (guitar and ukulele, a song with a "Simplificada" version in another key, a list song). Record:
  - the sidebar "Tom" row, the "Capotraste" and "Afinação" menus and their options, and the header lines "Tom: X (com forma de Y)", "Capotraste:" and "Afinação:";
  - which URL parameters each control writes;
  - whether a tuning rewrites the chords.
  
  Add the sidebar to `test/fixtures/song-page.html`, and extend `test/fake-site.js`: steppers change the key, menus pick options, a capo changes the "Tom" display, no storage. Answer the design's open question in `design.md`. Verify the fake-site tests are green.
- [ ] 1.2 Failing tests for the new `site.js` hooks:
  - "Tom" buttons scoped to the sidebar, not the column menu;
  - the shape key from either header form;
  - the capo and tuning values;
  - the menu options;
  - the list's `key` parameter.
  
  Then write the hooks. Verify green.

## 2. Remembering key, capo and tuning

- [ ] 2.1 Failing tests for the song-settings store. Then extend the shapes store. Verify green and `npm run check`. Cover:
  - the `k` field per instrument next to `i`;
  - setting and forgetting each setting on its own;
  - an item with neither part is removed;
  - the shared 400-song cap and least-recently-used order;
  - the count covers both parts;
  - "forget all" clears both;
  - the 2.1 parser shape stays readable (rollback).
- [ ] 2.2 Failing tests for learning. Then write the learner and the notices (pt_BR and en). Verify green. Cover:
  - a trusted "Tom" press stores the shape key as a pitch class;
  - "Bb" and "A#" are equal;
  - a capo pick stores the fret, and a tuning pick stores its label;
  - back to the original key, "Sem capotraste" or "Padrão" forgets only that setting;
  - the column menu's steppers learn nothing;
  - own clicks and a paused extension are ignored;
  - list mode doesn't learn the key shown at load.

## 3. Applying

- [ ] 3.1 Failing tests for applying key settings. Then write the applier and the controller wiring. Verify green. Cover:
  - on load and on an in-site song change, before reveal;
  - in the order split → tuning → key → capo → shapes;
  - shorter direction, at most 6 presses;
  - another version in another original key reaches the same key;
  - another instrument is untouched;
  - a list's key wins, while capo and tuning are still applied;
  - a missing control or option is skipped and kept;
  - menus are hidden and closed afterwards, and scroll is restored;
  - nothing is done while a user-opened menu is open.

## 4. Popup, words, version

- [ ] 4.1 Failing popup tests for the shared "Ajustes por música" section: count, "Esquecer ajustes", empty state and cap hint, in pt_BR and en. Then replace the shapes section and its messages. Verify green, and check it visually in the Dev build.
- [ ] 4.2 Update the README, the store listings (`store/`), `AGENTS.md` and `openspec/config.yaml` purpose lines, and the release notes (`NEWS`, messages, `whats-new/` media) for key, capo and tuning. Set the version to 2.2.0. Verify `npm run check` and the listing and release-notes tests.

## 5. Integration

- [ ] 5.1 Live with the Dev build and real clicks. Record what was seen in a log at the end of this file. Check:
  - transpose, capo and tuning on a song;
  - leave and come back in-site, and on a fresh load;
  - "Simplificada" in another key;
  - the list bar with a list key;
  - ukulele;
  - a remembered shape after a key change;
  - back to the defaults forgets them;
  - the popup's count and "Esquecer ajustes".

## Workflow follow-up

- Open the PR `feature/remember-song-key` → `dev` once the tasks are done; promotion to `test` and `main` only when Felipe asks.
