# Spotify web player fixtures

Captured on open.spotify.com on 2026-12-20 (desktop Chrome, signed in, Portuguese UI), for the
`spotify-song-lists` change (task 1.4). Reduced by hand: hashed classes, styles, images, icons and most
attributes removed; Spotify IDs replaced by `ID`. Text in Portuguese is what the UI showed.

Personal data: public pages (search, artist, album, an editorial playlist) keep their real titles. The radio
and the queue come from the account's own listening, so their titles, artists, list names and durations are
placeholders; their structure is as captured.

| File | Page | Rows |
|---|---|---|
| `playlist.html` | Editorial playlist (`/playlist/…`) | `tracklist-row`, 5 columns (title, album, date added, actions) |
| `radio.html` | Artist radio, a playlist "Feito para" the user | `tracklist-row`, 4 columns (no date added) |
| `album.html` | Album (`/album/…`) | `tracklist-row`, 3 columns, no cover image |
| `artist.html` | Artist page, "Populares" | `tracklist-row`, 4 columns (play count instead of album) |
| `search.html` | Search, "Músicas" tab (`/search/<q>/tracks`) | `tracklist-row`, 4 columns, **no `internal-track-link`** |
| `search-all.html` | Search, "All" (`/search/<q>`), signed out, "Songs" block (2026-12-20) | `tracklist-row`, 2 columns, **title and artists in column 1**, rows from 1 (no header) |
| `search-all-signed-in.html` | Search, "Tudo" (`/search/<q>`), signed in: one mixed list "Search results" (2026-12-20) | `[role="row"] > [data-encore-id="listRow"]` in a grid; a song's `[data-testid="title"]` links to `/track/`, artists and playlists don't; rows from 1 |
| `queue.html` | Queue side panel (`aside[aria-label="Fila"]`) | `[role="row"] > [data-encore-id="listRow"]`, no track link |
| `now-playing.html` | Now-playing bar | `[data-testid="now-playing-widget-v2"]` |
| `library.html` | "Sua Biblioteca" sidebar, on every page | `[data-encore-id="listRow"]` for playlists: **not songs** |

Observations that the code must follow:

- Links carry a locale prefix (`/intl-pt/track/…`, `/intl-pt/artist/…`): match `a[href*="/artist/"]`, never
  `a[href^="/artist/"]`.
- In `tracklist-row`, the title is the `/track/` link, in `[aria-colindex="2"]` except in the search's "Songs"
  block (column 1); the code takes the cell holding the link (`internal-track-link` is missing
  on search results); artists are the `/artist/` links in the same cell, also on artist pages when signed in.
- `[role="grid"]` has `aria-rowcount`, and each row's parent `[role="row"]` has `aria-rowindex`; only rows
  near the viewport exist (33 of 51 on a playlist).
- `[data-encore-id="listRow"]` is used for the library's playlists and for queue items: only rows inside
  `aside[aria-label="Fila"]` are songs.
- The now-playing title (`context-item-link`) links to the album, not the track; the artists are the links in
  `now-playing-widget-v2-byline`.
- `/queue` redirects to the home page; the queue opens from `[data-testid="control-button-queue"]`.
- No song history: `/history` and `/recently-played` answer "Página não encontrada", the queue panel has no
  "recently played" tab, and "Recentes" lists playlists and albums.
- Not captured: podcast episode rows.
