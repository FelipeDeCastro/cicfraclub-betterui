# Tasks

Read `design.md` and `reference/README.md` first. The prototype is evidence, not a starting commit: write the failing test, then port the part that makes it pass.

## 1. Before writing code

- [x] 1.1 Get Felipe's explicit approval of the new privacy wording (`specs/song-display-memory`, "Privacy and permissions"), since it changes a core principle. Confirm the branch is `feature/spotify-song-lists`, off `dev`. Add or update the item on GitHub Project #8 (`feat: open chords from Spotify song lists`, `Ready`, `P2`, `L`). Done 2026-12-20: Felipe approved the opt-in exception in chat; branch `feature/spotify-song-lists` created from `dev` at `c72f79b` (2.2.2); Project #8 item created (Ready, P2, L).
- [x] 1.2 On the live site at 360–400 px, inside a framed page, find out which of key, capo, tuning and shapes can be applied and learned. Capture `test/fixtures/song-page-narrow.html`. Record the answer in `design.md` (D6) and adjust the spec if a setting isn't possible. Done 2026-12-20 (desktop user agent, same-origin iframe and top-level 400 px, signed out): all four. Key, capo and tuning through the URL and the site's router; shapes through the narrow picker's steps. The narrow layout has no `#full-screen`, so panel mode needs its own song-page check. Recorded in `design.md` (Context, D6); spec gained capo and shape scenarios.
- [x] 1.3 In the side panel, check whether a subscriber and a signed-in free user stay signed in. Record the answer in `design.md`. Done 2026-12-20 with a throwaway probe extension in Felipe's Chrome (subscriber account): signed in and subscriber flag set in the panel, with default cookie settings and with third-party cookies blocked. A free account wasn't tried separately; it signs in with the same cookies, so the result carries over. Recorded in `design.md` (Context, Risks).
- [x] 1.4 With Felipe signed in to Spotify, capture fixtures for a playlist, a radio, an artist page, an album, search results, the queue, the history and the now-playing bar. Remove personal data before committing. Correct the prototype's guessed selectors. Done 2026-12-20 in Felipe's Chrome: `test/fixtures/spotify/` (radio and queue anonymised). The web player has no song history any more, so history is dropped from the spec. Selectors corrected in `design.md` (Context) and `reference/README.md`.

## 2. Matching and search

- [x] 2.1 Matching module with failing tests first: title cleaning, similarity, ranking, aliases, and `test/fixtures/search/matching-results.md` as a table test using recorded responses. Done 2026-12-20: `extension/src/match.js`, `test/match.test.js`; the 47 searches the 22 songs make were recorded the same day in `test/fixtures/search/recorded.json` (only the fields read), and the table now expects the Jobim alias match.
- [x] 2.2 Search module: parses the wrapped response (`test/fixtures/search/search-response.txt`), sends no cookies, runs at most two requests at once with explicit ones first, times out, caches in `storage.session`, and tells "no chords" from "not reachable". Done 2026-12-20: `extension/src/search.js`, `test/search.test.js`. It takes the storage area as an argument; the background passes `chrome.storage.session` when it starts answering lookups (group 4). A song already waiting moves to the front when the user asks for it.

## 3. Turning it on and off

- [x] 3.1 Manifest: `sidePanel`, `scripting`, optional hosts, `web_accessible_resources` for Spotify, no `side_panel.default_path`. Test that the required hosts are unchanged. Done 2026-12-20 (`test/release-notes.test.js`, "manifest").
- [x] 3.2 Background: an idempotent sync that registers the Spotify script and enables the panel if and only if access is granted, run on install, update, startup and permission changes, and injecting into open Spotify tabs. Done 2026-12-20: `extension/src/spotify-access.js`, `test/spotify-access.test.js`. Also tells open Spotify tabs when it turns off, through a `spotify` port, since Chrome keeps a script it already ran; the Spotify side comes in group 4. `spotify.js`, `spotify.css` and `panel.html` are placeholders for groups 4 and 5.
- [x] 3.3 Popup section: explanation, turn on and off, and the separate "show which songs have chords" switch with its own explanation. Run the `layers-*` skills for the wording first. pt_BR and en. The pause switch covers the feature. Done 2026-12-20: wording approved by Felipe and recorded in `design.md` D9; `popup-view.js`, `popup.js`, `src/spotify-settings.js`, tests in `test/popup.test.js` and `test/spotify-settings.test.js`. Checked off, on, paused and English in a browser with a stubbed Chrome; the real prompt is checked in 7.3.

## 4. Spotify lists

- [ ] 4.1 Spotify page model: one module with every selector, tested against the fixtures from 1.4, including reused rows and rows without an artist.
- [ ] 4.2 Icon: placement, keyboard focus, accessible name, states not shown by colour alone, removal when turned off or paused. Test that nothing is searched while scrolling with default settings.
- [ ] 4.3 "Show which songs have chords": searches songs that stay on screen, only when the switch is on.
- [ ] 4.4 List navigation and now-playing messages for the panel.

## 5. Side panel

- [ ] 5.1 Panel page: song header, Cifra Club page, other results, open in tab, and messages for loading, no chords, not reachable and another artist. Light and dark. Opens within the click's gesture.
- [ ] 5.2 Previous, next and "follow what's playing", including end of list and list gone.
- [ ] 5.3 Panel mode for the Cifra Club scripts (D6): `all_frames`, the origin check, the mode following the layout (narrow: remembered settings per 1.2 and no split; desktop: as in a tab, split included), checked again when the panel is resized, no news card. Test that other sites' frames are left alone and that top-level pages behave as before.
- [ ] 5.4 Panel frames only (D6): capture the "Mais praticidade no app do Cifra Club" sheet as a fixture and close it the way a user would; a page-world script at `document_start` that adds `SameSite=None; Secure` to cookies the page writes without SameSite. Test that server-set cookies, cookies with SameSite, top-level pages and other sites' frames are untouched. In Felipe's Chrome: the campaign modal stays closed on the next song.

## 6. Release material

- [ ] 6.1 Update the promise everywhere it is made: `AGENTS.md` (intro and "Nothing leaves the browser"), `openspec/config.yaml`, `README.md` (including "Privacy"), `store/listing.pt_BR.md`, `store/listing.en.md`. Run `npm run check:ai`.
- [ ] 6.2 News for 2.3.0: `NEWS`, messages, "Novidades" section and media, and "Experimentar agora" opening that page.
- [ ] 6.3 Store screenshot of the feature, and a written list of the Chrome Web Store privacy answers Felipe has to change by hand.
- [ ] 6.4 Set the version to 2.3.0.

## 7. Verification

- [ ] 7.1 `npm run check` and `npm run check:ai` pass.
- [ ] 7.2 Update test in Chrome with packed builds: 2.2.2 to 2.3.0 shows no permission prompt and the extension stays enabled. With the feature on, a further update keeps the icons.
- [ ] 7.3 In Chrome with the Dev build, signed in to Spotify: playlist, radio, artist page, album, search and queue; turning on, off and pausing; arrows and following. Check in the network log that scrolling sends nothing with default settings.
- [ ] 7.4 On ordinary Cifra Club pages: columns, key, capo, tuning and shapes work as before. In the panel: narrow and widened past the desktop layout, and resized across it.
