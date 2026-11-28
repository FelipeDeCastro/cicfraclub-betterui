# Tasks

## 1. Catalog and background

- [ ] 1.1 Failing tests for `release-notes.js` (version comparison, `newsSince` from 1.0.10, 2.0.0 and 2.1.0, no duplicates, fresh install empty); then the catalog; verify green
- [ ] 1.2 Failing tests for `background.js` with a fake `chrome` (update writes news and sets the localized badge; install and nothing-new do neither; `onStartup` restores the badge while unseen; seen clears it; `open-whats-new` marks seen and opens the page); then the service worker and manifest `background`; verify green, plus a test that permissions are still only `storage`

## 2. Popup card

- [ ] 2.1 Failing tests: the card at the top while unseen, with one line per new feature; "Entendi" dismisses it for good; "Ver tudo" opens the page and marks seen; opening the popup clears the badge; no card when nothing is unseen; then the popup changes and messages (pt_BR and en); verify green and check it visually

## 3. Page card

- [ ] 3.1 Failing tests with the fake site: it appears once on the first song page after the song is shown (never while pending or arriving); it stays clear of the chords and above the list bar; "Experimentar agora" opens the site's menu without learning anything; "Ver tudo" asks the background to open the page; close marks seen; it never appears again; no card on non-song pages; then the card (shadow root, notice look, reduced motion); verify green

## 4. "Novidades" page

- [ ] 4.1 Failing tests: the sections for the user's new features come first, then "Também na extensão"; up to three steps each; the rating link; stills only under reduced motion; media under 1.5 MB; then the page, its CSS and messages; verify green and check it visually
- [ ] 4.2 Media: stills from the store captures (WebP) and short clips recorded on the live site with the Dev build (columns applied on a song change, a chord shape picked and coming back, a notice); verify sizes and that clips loop muted

## 5. Words and checks

- [ ] 5.1 README "What's new" note and store listing mention of the in-extension news; `build:dev --version` for testing updates; verify `npm run check`
- [ ] 5.2 Live with the Dev build built as 1.0.10 then 2.1.0: badge, popup card, page card on the first song, "Experimentar agora", "Ver tudo", nothing on the second song, no tab opened by itself; record what was seen
