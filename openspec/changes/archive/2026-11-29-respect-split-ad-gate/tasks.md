# Tasks

## 1. Gate in the fixture and the fake site

- [x] 1.1 Captured ad prompt in `test/fixtures/ad-gate.html` and `#modal-root` in `test/fixtures/song-page.html`; `test/fake-site.js` emulates the gate (design D7: subscriber, late subscription check, pass, free, signed out, `closePrompt()`, `watchAd()`, `promptsShown`) with tests in `test/fake-site.test.js` pinning the observed behaviour (gated pick changes nothing and leaves the menu open, "Não dividir" never gated, late check re-sets `data-sponsor`, watching the ad sets the pass and splits); verify `npm test` green and existing tests unchanged

## 2. Reading the site's access

- [x] 2.1 Failing tests in `test/site.test.js` for `splitAccess` (pass cookie → `"pass"`, `data-sponsor` → `"subscriber"`, neither → `"locked"`, expired cookie → `"locked"`) and for spotting the site's prompt in `#modal-root`; then `extension/src/site.js`; verify green (verified: site tests 12 passed, typecheck and lint clean)

## 3. Never cause the prompt

- [x] 3.1 Failing controller tests (spec "Apply only when the site lets the split through"): free account and signed out → no menu opened, no prompt, song never hidden; pass → applied on load and on in-site change; pass expiring between songs → next song left alone; subscriber → applied; remembered key settings and chord shapes still applied when the split is locked (design D8). Then the access check in `controller.js`; verify green (verified: `test/controller-gate.test.js`, 287 tests passed)
- [x] 3.2 Failing tests (spec "Wait for the site to know a subscriber", design D2): with `subscriberCheckMs` the fake would prompt an early pick; the controller applies only after the `data-sponsor` re-set, never prompts, never hides the song while waiting, applies after `subscriberCheckMs` when no confirmation comes, and in-site changes after confirmation keep the no-jump path. Then the fix; verify green (verified: 290 tests passed twice, typecheck and lint clean)
- [x] 3.3 Failing tests (spec "Stop when the site asks for an ad", design D4): when the fake prompts anyway, `applySplit` returns `"gated"`, the controller makes no further pick on that document (`promptsShown` stays 1), reveals the song, closes the menu, and leaves `#modal-root` untouched; after `watchAd()` the next song is applied; remembered key settings and shapes are still applied on the gated page (design D8). `content.css` never hides `#modal-root` (test in `content-css.test.js`). Then the fix in `apply.js` and `controller.js`; verify green (verified: 292 tests passed, typecheck and lint clean)

## 4. Notice and popup

- [x] 4.1 Failing tests (spec "No saved notice for a split the site holds back", design D5): a user pick that meets the prompt is remembered with no notice; a pick that splits shows "Colunas salvas em todas as cifras."; "Não dividir" and size notices unchanged. Then the fix; verify green (verified: 294 tests passed)
- [x] 4.2 Failing tests (spec "Popup explains a held-back split", design D6): the content script answers `cbu:split-status` with `held-back` / `applied` / `idle`; the popup shows the explanation only for `held-back`, and nothing when the tab doesn't answer. Then `main.js`, `popup-view.js`, `popup.js` and the pt_BR/en messages; verify green and look at the popup in Chrome with the Dev build (verified: 302 tests passed. The look in Chrome was skipped at Felipe's call on 2026-11-29; the note's text and its conditions are covered by `test/popup.test.js` and `test/controller-gate.test.js`)

## 5. Words

- [x] 5.1 AGENTS.md "Nothing leaves the browser", README privacy text and `store/` listing say the extension reads the site's subscriber flag and ad-pass cookie on the page only to decide whether to apply the split, and stores or sends neither; README "how to use" explains the ad gate and the 24-hour pass; verify `npm run check:ai` and that README and listing agree (verified: check:ai passed, store tests 16 passed; README, both listings and AGENTS.md say the same). The Novidades page's columns section also says Cifra Club lets columns through for subscribers, or for 24 hours after an ad (Felipe's call). The page card stays one line per feature (`test/whats-new.test.js`)

## 6. Integration

- [x] 6.1 `npm run check` green (verified: 25 files, 302 tests; lint, typecheck and prod build clean)
- [x] 6.2 Live check with the Dev build on www.cifraclub.com.br and www.cifraclub.com: subscriber reloads five songs with no prompt and columns each time; in-site song changes stay seamless; with a free account (no pass) no prompt and unsplit songs, popup explains; after "Ativar de graça — ver 1 anúncio" songs split for the day. Record the timings in design.md

## Live check log (2026-11-29, Dev build 2.2.0, Claude in Chrome, signed in with a subscriber account)

- Fresh loads, with times since navigation for the site's subscription confirmation and the split. No prompt on any:

  | Page | Confirmed | Split |
  |---|---|---|
  | cifraclub.com.br Samurai | 2.4 s | 3.0 s |
  | cifraclub.com.br Velha Infância | 1.7 s | 2.0 s |
  | cifraclub.com.br Aquarela | 2.0 s | 2.6 s |
  | cifraclub.com Epitáfio | 3.0 s | 3.5 s |
  | cifraclub.com.br Three Little Birds | 1.7 s | 2.2 s |

- An in-site song change (Three Little Birds → Welcome To Jamrock) was split with no frame shown unsplit and no prompt.
- Lists ("Gil") were split with no prompt on a fresh load (1.8 s), with the list bar's next button, and when opened from the list on the home page.
- Free account, simulated by removing `html[data-sponsor]` on one tab: the next in-site song ("True to myself") stayed in one column, with no menu opened, no prompt and nothing hidden.
- Not checked live:
  - a real free or signed-out account;
  - watching the ad to get the 24-hour pass;
  - the popup's held-back note (Felipe skipped it). The tests cover it.

## Signed-out check (2026-11-29, Dev build, before the store release)

- A real signed-out visit (no session cookie, no `isSponsor` cookie, no `data-sponsor`): the song opened in one column, with no prompt and no menu opened.
- Right after signing out, Cifra Club left its `isSponsor` cookie behind and still let columns through. That is the site's own behaviour.
- Signed out, key (sidebar and key menu), capo, tuning and "Variar" all work and are learned and re-applied, so only the column split depends on the gate, as the Novidades page and listings say.
- Found and fixed on `feature/fix-key-menu-at-original`:
  - the first key change from the original key was not learned (the menu was recognised by `data-original`, which the site sets only once the key has moved);
  - shapes picked with a capo on were saved as "C#*" and never re-applied.
- Column steppers on the new steps: a remembered height of 100 % and width of 100 % came back after a reload.

## Workflow follow-up

- Follow-ups outside this change: the column steppers' new values (height 50/80/100, width 80/90/100) in `test/fake-site.js`; whether to use the site's own list-bar memory (`sessionStorage["cifraclub:fullscreen-navigation"]`).
