# Prototype reference

A working standalone extension ("Chords for Spotify", 0.1.0) built on 2026-12-20, before this became part of Better UI. Read it to see how something was solved. Nothing here ships, and it predates this repo's rules: no types, no i18n, no tests, English only.

| File | What it does | Use |
|---|---|---|
| `match.js` | Cleans titles, compares, ranks | Port closely; best-tested part |
| `background.js` | Search queue, cache, opens the panel | Keep the queue and the synchronous `sidePanel.open`; change the cache |
| `content.js` | Finds rows, adds icons, steps through lists | Port the approach; check selectors |
| `content.css` | Icon placement | Checked on live rows |
| `panel.html`, `panel.css`, `panel.js` | Side panel | Starting point for layout and states |
| `manifest.json` | Standalone manifest | Contrast only |

## Do not carry over

1. **Searching every visible row.** `content.js` looks up each row on screen. Default must be click only (design D3).
2. **Cache in `storage.local` for up to 30 days.** It amounts to a listening history. Use `storage.session`.
3. **Required host access.** Must be optional (D1).
4. **`openPanelOnActionClick`.** The toolbar button must keep opening the popup (D5).
5. **`side_panel.default_path`** in the manifest (D5).
6. **Icon state shown mainly by colour.**

## What was checked

| Checked | How |
|---|---|
| Matching | 22 songs against the live search: `test/fixtures/search/matching-results.md` |
| Row structure and icon placement | Live playlist and artist page, signed out |
| Cifra Club in a 400 px frame | Live song page: loads, uses its narrow layout |
| Click, arrows, follow, reused rows | The full extension in Chromium, against **mock** pages only |

**Not checked:** the extension running on the live sites.

**Corrected by task 1.4** (signed in, see `test/fixtures/spotify/README.md`): in `content.js`, `[data-encore-id="listRow"]` also matches the library's playlists, so it must be limited to the queue panel; `now-playing-widget` is `now-playing-widget-v2`; `context-item-link` is right but links to the album, so read the artists from `now-playing-widget-v2-byline`; the artist-page fallback to `main h1` isn't needed (rows link their artist) and wouldn't work (the heading is empty); and the title must be read as the `/track/` link, since search rows have no `internal-track-link`.
