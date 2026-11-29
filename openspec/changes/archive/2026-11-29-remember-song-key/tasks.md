# Tasks

## 0. Groundwork

- [x] 0.1 Archive the merged changes `remember-column-split`, `remember-chord-shapes` and `release-notes` (`/openspec-archive-change`), so `openspec/specs/chord-shape-memory` exists for this change's MODIFIED delta. Verify with `openspec list --specs` and `openspec validate remember-song-key`.

## 1. Site model

- [x] 1.1 Live capture (2026-11-29, Chrome, signed in): the sidebar rows `#key`, `#capo` and `#tuning`; the capo and tuning menus in `#chord-tools-root`; the URL parameters (`keyShape`, `capo`, `tuning`, a list's `key`); events (a script click's `change` is trusted); per instrument; versions in other keys and with their own capo. All recorded in `design.md` Context. Added the rows' containers to `test/fixtures/song-page.html`, and `test/fake-key.js`, wired into `test/fake-site.js`. Verified: `npx vitest run`, 20 files and 227 tests passed.
- [x] 1.2 Failing tests for the new `site.js` hooks (`test/site-key.test.js`; verified: 21 files, 234 tests passed, typecheck and lint clean):
  - `#key`'s buttons, never the column menu's same-labelled steppers;
  - `#capo` and `#tuning` and their menu options;
  - the key settings read from the URL;
  - the version from the path;
  - which control a click belongs to;
  - which rows the instrument offers;
  - the header's key text.
  
  Then write the hooks. Verify green.

## 2. Remembering key, capo and tuning

- [x] 2.1 Failing tests for the song-settings store. Then extend the shapes store. Verify green and `npm run check` (verified: 240 tests passed, lint, typecheck and build clean). Cover:
  - `k` per version and instrument next to `i`;
  - setting and forgetting each setting on its own;
  - an item with neither part is removed;
  - the shared 400-song cap and least-recently-used order;
  - the count covers both parts;
  - "forget all" clears both;
  - an item with only `k` stays out of 2.1's way (rollback).
- [x] 2.2 Failing tests for learning (`test/learn-keys.test.js`). Then write the learner (`extension/src/keys.js`) and the notices (pt_BR and en). Verify green (verified: 247 tests passed, typecheck and lint clean). Cover:
  - a trusted click on `#key`, or on a capo/tuning option or its label, stores what the URL then says for that control only;
  - an absent parameter forgets it;
  - the column menu's steppers learn nothing;
  - own clicks, `change` events and a paused extension are ignored;
  - in list mode, key changes are not learned, but capo and tuning are.

## 3. Applying

- [x] 3.1 Failing tests for applying key settings (`test/controller-keys.test.js`). Then write the applier (`keys.js`) and the controller wiring. Verify green (verified: 256 tests passed in three runs, typecheck and lint clean). Cover:
  - on load and on an in-site song change, before reveal;
  - in the order split → tuning → key → capo → shapes, with a shape for a transposed chord applied after the key;
  - the version's own settings only (the Simplificada untouched by the main page's);
  - another instrument untouched;
  - a list's key left alone, while capo and tuning are applied;
  - a missing row or option skipped and kept;
  - menus hidden and closed afterwards, and scroll restored;
  - nothing done while the user is changing a setting (no "correcting" before it is learned).

## 4. Popup, words, version

- [x] 4.1 Failing popup tests for the shared "Ajustes por música" section: count, "Esquecer ajustes", empty state and cap hint, in pt_BR and en. Then replace the shapes section and its messages. Verify green, and check it visually in the Dev build (verified: popup tests green. Felipe's screenshot of the Dev popup, in English, shows "Song settings · Remembered on 2 songs", the what-is-kept line, the 400-song note and "Forget song settings").
- [x] 4.2 Update the README, the store listings (`store/`), `AGENTS.md` and `openspec/config.yaml` purpose lines, and the release notes (`NEWS`, messages, `whats-new/` media) for key, capo and tuning. Set the version to 2.2.0. 2.2 is the first 2.x release on the Chrome Web Store (`main` is at 1.0.10), so its news announces columns, chord shapes and key/capo/tuning; "Experimentar agora" keeps opening "Dividir em colunas". The still `whats-new/key.webp` is cropped from a live capture (`store/src/captures/key-capo.png`). Verify `npm run check` and the listing and release-notes tests (verified: 258 tests passed, prod build v2.2.0).

## 5. Integration

- [x] 5.1 Live with the Dev build and real clicks (done 2026-11-29; see the log below). Record what was seen in a log at the end of this file. Check:
  - transpose, capo and tuning on a song;
  - leave and come back in-site, and on a fresh load;
  - "Simplificada" in another key;
  - the list bar with a list key;
  - ukulele;
  - a remembered shape after a key change;
  - back to the defaults forgets them;
  - the popup's count and "Esquecer ajustes";
  - what the URL says after a capo change on a list page (`?key=` kept, no `keyShape`): the fake assumes so.

## Workflow follow-up

- Open the PR `feature/remember-song-key` → `dev` once the tasks are done; promotion to `test` and `main` only when Felipe asks.

## Live check log (2026-11-29, Dev build 2.2.0, Claude in Chrome with real clicks, signed in, store copy off)

- Update from 1.0.10 to 2.2.0: the page card on the first song reads "What's new in 2.2" (Chrome in English). It lists the column split, chord shapes, and key, capo and tuning, with "Try it now" and "See all".
- Learned, each with its notice, and nothing undone by the extension:
  - the sidebar's "Aumentar tom" ("Key B saved for this song.");
  - the header key menu's "+1/2 tom", its key grid and its "Restaurar";
  - "Capotraste" ("Capo (2ª casa) saved for this song.");
  - "Afinação" ("Tuning (1/2 tom abaixo) saved for this song.").
- Re-applied with the menus closed:
  - on a fresh load;
  - coming back to the song from the artist page inside the site, where the song was only ever visible in the remembered key;
  - after switching the instrument back to guitar on the page.
- Lists: a real list ("Gil") opens songs with `songbookId` and `key`. The list's key (C) won over a key remembered on the song's own page (D). A bare `?key=D` without a list is rewritten by the site to `keyShape` before the extension runs, so only real lists count as lists.
- Versions: "Azul da Cor do Mar" Simplificada opens with capo on the 2nd fret. "Sem capotraste" there is remembered and applied only on that version, and the main page is untouched.
- Ukulele: no capo row, and the remembered guitar settings were left alone.
- Back to the defaults: "Sem capotraste", "Padrão" and the key menu's "Restaurar" forget each setting ("Original capo back…", "Original tuning back…"). After a reload the page opens as the site does.
- Found and fixed during the check:
  - the header key menu (a "+1/2 tom" there was undone; `159deab`);
  - row values nested like the live markup (`159deab`);
  - the collapsed sidebar, which has no "Tom" buttons: the key is now set through the site's router via `page-bridge.js` (`6161cbd`);
  - `capo=0` meaning "Sem capotraste" (`3dfad29`);
  - the "Restaurar" chip left after the extension's own pick (`3b5acb7`).
- Not seen live, covered by tests: a remembered chord shape for a chord that only exists in the remembered key. Also the expanded sidebar's "Tom" buttons when applying, since the sidebar was collapsed for most of the check; they were used for learning.
- Unrelated, for issue #4: the column split keeps bringing up Cifra Club's ad prompt ("Assista um anúncio rápido…").
