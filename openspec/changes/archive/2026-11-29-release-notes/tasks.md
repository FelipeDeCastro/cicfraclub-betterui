# Tasks

## 1. Catalog and background

- [x] 1.1 Failing tests for `release-notes.js` (`hasNews`: true from 1.0.10 to 2.1.0; false from 2.1.0 to 2.1.0 and on reload; numeric comparison, so 2.10 > 2.9); then `NEWS` and `hasNews`; verify green
- [x] 1.2 Failing tests for `background.js` with a fake `chrome` (update writes news and sets the localized badge; install and nothing-new do neither; `onStartup` restores the badge while unseen; seen clears it; `open-whats-new` marks seen and opens the page); then the service worker and manifest `background`; verify green, plus a test that permissions are still only `storage`

## 2. Popup card

- [x] 2.1 Failing tests: the card at the top while unseen, with one line per new feature; "Entendi" dismisses it for good; "Ver tudo" opens the page and marks seen; opening the popup clears the badge; no card when nothing is unseen; then the popup changes and messages (pt_BR and en); verify green and check it visually

## 3. Page card

- [x] 3.1 Failing tests with the fake site: it appears once on the first song page after the song is shown (never while pending or arriving); it stays clear of the chords and above the list bar; "Experimentar agora" opens the site's menu without learning anything; "Ver tudo" asks the background to open the page; close marks seen; it never appears again; no card on non-song pages; then the card (shadow root, notice look, reduced motion); verify green

## 4. "Novidades" page

- [x] 4.1 Failing tests: one section per feature in `NEWS.features`, in order; up to three steps each; the rating link; stills only under reduced motion; media under 1.5 MB; then the page, its CSS and messages; verify green and check it visually
- [x] 4.2 Media: stills from the store captures (WebP, 58 KB in all, cropped and converted with headless Chrome)
- [ ] 4.3 (Optional, deferred) Short clips recorded on the live site with the Dev build (columns applied on a song change, a chord shape picked and coming back), WebM under 600 KB each, looping muted, stills only under reduced motion

## 5. Words and checks

- [x] 5.1 README note on the badge, cards and page (store listing: privacy lines only; the news itself is not advertised, per Felipe 2026-11-28); `build:dev -- --version` for testing updates; verify `npm run check`
- [x] 5.2 Live with the Dev build built as 1.0.10 then 2.1.0: badge, popup card, page card on the first song, "Experimentar agora", "Ver tudo", nothing on the second song, no tab opened by itself; record what was seen
  - 2026-11-28/29, three update runs (1.0.10 → 2.1.0), Chrome in English:
    - The "New" badge showed after each update; no tab opened by itself.
    - No card on a list page. On the first song (from a list, and directly) the card appeared once, after the song was shown, without taking focus.
    - "Try it now" closed the card and opened the site's menu; the click itself saved nothing. With no split remembered, Felipe's own pick from that menu was saved ("Columns saved for all songs.").
    - The next song (list bar "next", and a fresh load) opened split, with no card.
    - Popup: the badge cleared on opening, the card showed, "See all" opened the Novidades page.
  - Fixed after the live check: the card now names the extension; it sat flush on the floating list bar (now 16 px above its top, 16 px measured live); in a split song it covered the last column, so it moved over the sidebar (live geometry: sidebar 24–354 px, song from 360 px). With the sidebar collapsed to icons (74 px) it squeezed into it and covered the sidebar's buttons, so under 280 px it falls back to the bottom-right corner.
  - Also seen: the split applies with the sidebar collapsed too (the site's menu works the same there).
  - Final run (2026-11-29, sidebar expanded, Go Don't Stop from a list, split): card over the sidebar (24–354 px), song from 384 px, 16 px above the list bar.

## Workflow follow-up

- Release order: merge PR #1 (2.0.0) into `dev`, then the chord-shapes branch (2.1.0, with this change), and only then promote `dev` → `test` → `main`. 2.0.0 must never reach `main` alone, because CI would publish it.

