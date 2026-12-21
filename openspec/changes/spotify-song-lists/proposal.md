# Proposal

## Why

Spotify is where songs are found (radios, the queue, artist pages, playlists); Cifra Club is where they are played. Today, going from one to the other means searching for each song by hand. Letting the user open a song's chords straight from any Spotify list turns Spotify into a way to browse Cifra Club. Doing it inside this extension, rather than a separate one, means those songs can also open with the key, capo, tuning and chord shapes already remembered.

A working prototype exists (see `reference/README.md`). It proved the idea and the matching, and it exposed the privacy choices below.

## What Changes

- **Chord icon in Spotify's lists.** With the feature on, every song row in the Spotify web player (`open.spotify.com`) gets a small chord icon. Clicking it opens the song's Cifra Club page in Chrome's side panel, without playing the song.
- **Side panel.** Shows the real Cifra Club page, with previous/next arrows that walk the Spotify list, other results to choose from, "open in tab", and an optional "follow what's playing".
- **Off until turned on.** The popup gets a section to turn it on. Only then does Chrome ask for access to Spotify and to Cifra Club's search. Existing users see no permission prompt on update.
- **Search only on request.** A song's title and artist go to Cifra Club's search only when the user asks for that song (icon, arrows, or "follow" while it is on). Showing in advance which songs have chords needs a search for every song on screen, so it is a separate switch, off by default, that says so.
- **In the panel, songs keep their remembered key, capo, tuning and shapes.** The column split follows the site: a narrow panel has no columns; a panel widened enough for Cifra Club's desktop layout gets the remembered split, as a tab does.
- **BREAKING (promise, not code): "Nothing leaves the browser" gets one opt-in exception.** `AGENTS.md`, `openspec/config.yaml`, the README, the store listing and the store's privacy answers all state that nothing is sent and that the extension runs only on Cifra Club. They must be updated in the same release.

## Capabilities

### New Capabilities
- `spotify-song-lists`: opening Cifra Club chords from song lists in the Spotify web player: turning it on and off, the icon, the side panel, matching a Spotify song to a Cifra Club page, and what is sent and when.

### Modified Capabilities
- `song-display-memory`: "Privacy and permissions" gains the opt-in exception; "Re-apply on every song page" excludes the side panel.
- `release-notes`: "News only after an update into a release with news" moves to the release that carries this feature; "One-time card on the first song page" never shows in the side panel.

## Impact

- **Manifest:** `sidePanel` and `scripting` permissions (Chrome lists no warning for either), `optional_host_permissions` for `https://open.spotify.com/*` (Cifra Club's search needs none: it answers `access-control-allow-origin: *` without cookies), `all_frames` for the Cifra Club content scripts, Spotify added to `web_accessible_resources`.
- **New code in `extension/`:** Spotify content script and styles, side panel page, matching and search modules; additions to `background-core.js` and `popup-view.js`; a panel mode in `main.js`/`controller.js`; messages in both locales.
- **External dependency:** Cifra Club's own search endpoint, which is undocumented, and Spotify's web player markup. Either can change without notice.
- **Docs and store:** `AGENTS.md`, `openspec/config.yaml`, `README.md`, `store/listing.*.md`, screenshots, and the Chrome Web Store privacy form (by hand).
- **No server, no analytics, no running cost, no Spotify API or account connection.**
