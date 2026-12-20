# Design

## Context

See `proposal.md` for why and `specs/` for behaviour. `reference/` holds the prototype, a file-by-file map, and captured data.

Observed on the live sites (2026-12-20, signed out, desktop Chrome engine):

- **Spotify song rows** (task 1.4, 2026-12-20, signed in; fixtures and notes in `test/fixtures/spotify/`). Class names are hashed: never use them.
  - Playlists, radios, albums, artist pages and search results use `[data-testid="tracklist-row"]`. The title is the `/track/` link in `[aria-colindex="2"]`: `internal-track-link` is missing on search results. Artists are the `/artist/` links in the same cell, also on artist pages.
  - Links carry a locale prefix (`/intl-pt/artist/…`): match `a[href*="/artist/"]`, never `a[href^="/artist/"]`.
  - The queue is a side panel (`aside[aria-label="Fila"]`, opened by `[data-testid="control-button-queue"]`; `/queue` just redirects home). Its items are `[role="row"] > [data-encore-id="listRow"]`: title in `[data-encore-id="listRowTitle"]`, artists as `/artist/` links in `[data-encore-id="listRowSubtitle"]`, no track link.
  - The library sidebar on every page also uses `[data-encore-id="listRow"]`, for playlists: the prototype's `listRow` selector would put icons on them. Only `listRow`s inside the queue panel are songs.
  - Now-playing bar: `[data-testid="now-playing-widget-v2"]` (the prototype guessed `now-playing-widget`). Its title link `[data-testid="context-item-link"]` points to the album; the artists are the links in `[data-testid="now-playing-widget-v2-byline"]`.
  - No song history in the web player: `/history` and `/recently-played` are "Página não encontrada", the queue panel has no "recently played" tab, and "Recentes" lists playlists and albums. History is dropped from this change.
- **Rows are virtualised.** Only rows near the viewport exist (33 of 51 on a playlist), and Spotify may reuse one for another song. The grid has `aria-rowcount` and each row's parent `[role="row"]` has `aria-rowindex`, which gives a row's place in the whole list.
- **Cifra Club addresses can't be guessed.** "Pais e Filhos" is `pais-filhos`, "Sweet Child O' Mine" is `sweet-child-omine`, "Here Comes The Sun" is `here-comes-the-sun-483`.
- **Cifra Club's search.** `GET https://solr.sscdn.co/cc/h2/?q=<text>` answers JSON wrapped in parentheses, with title `m`, artist `a`, artist slug `d`, song slug `u`; songs have `t: "2"`. Sample: `test/fixtures/search/search-response.txt`. Undocumented.
- **Embedding.** Song pages send neither `X-Frame-Options` nor a CSP, and missing songs answer 404. At 400 px wide the site switches to its narrow layout: no sidebar, and a bottom bar with Tom, Rolagem, Mídia and Opções.
- **Matching quality.** 22 songs, live: 19 went to the right artist's page, 1 was an invented song (correctly nothing), 1 offered another artist's song, and 1 was an artist known by another name ("Antônio Carlos Jobim" is "Tom Jobim"). See `test/fixtures/search/matching-results.md`.

- **Narrow layout, checked again with script clicks** (task 5.3, 2026-12-20, same-origin 380 px frame): a click on a diagram's `[data-chord-label]` opens the shape sheet; "Avançar" and "Voltar" don't wrap around; "Restaurar" goes back to "1 de M"; a synthetic Escape on the document closes it, and the page keeps the shape it showed. The app sheet (`test/fixtures/app-sheet-narrow.html`) shows for a returning visitor (cookie `@cifra/visited` from an earlier day) and closes with its own "Continuar no site", also when a script clicks it.
- **Narrow layout** (task 1.2, 2026-12-20, desktop Chrome user agent, in a same-origin iframe 356–396 px wide and top-level at 400 px; both gave the same page; sample: `test/fixtures/song-page-narrow.html`):
  - No `#full-screen` and no sidebar rows, so `isSongPage()` is false and today's controller does nothing at all.
  - Key, capo and tuning still live in the URL (`keyShape`, `capo`, `tuning`). The site honours them when the page loads with them, and also when they change through its router (`next.router.replace`) without a reload, the way `page-bridge.js` already sets the key.
  - The site's own controls move: "Tom" in the floating bar turns the bar into the key menu (`nav[data-chord-tools] [data-menu-tools]`, not `#chord-tools-root`); "Opções" opens a sheet in `#song-sheet-root` with `button#key` (no "Aumentar tom" buttons), `button#capo` and `button#tuning`; their option lists also go in `#song-sheet-root` and need "Aplicar" before anything changes. Both write the URL as on desktop.
  - Chord shapes: same diagrams (`[data-chords-list] li[data-chord-name] [data-mount]`), but no "Variar". Tapping a chord's name opens a sheet in `#song-sheet-root` with "N de M" and previous/next buttons; each step changes the page's diagram at once, with no "Aplicar".

- **Signed in inside the panel** (task 1.3, 2026-12-20, Felipe's Chrome on macOS, signed in as a subscriber): a throwaway extension with the same Cifra Club host access and `sidePanel` permission framed a song page in its side panel. The page showed Felipe signed in ("Entrar" absent, avatar shown) and as a subscriber (`html[data-sponsor]` set); it saw the login cookies (`jwt`, `login`, `verified`, `valid_session`) and `document.hasStorageAccess()` was `true`. The same with "Block third-party cookies" on. This fits Chrome treating a frame in an extension page as first-party when the extension has access to that site.

- **Cookies the page writes inside the panel** (2026-12-20, same probe, Felipe signed in): the frame keeps a cookie written with `SameSite=None; Secure` but not one written without SameSite (Chrome's default, Lax); `localStorage` is shared with normal tabs (186 keys, recent songs present). Cifra Club remembers that it has shown a modal in such Lax cookies, written from script: `@cifra/appSheet` (the narrow-layout "Mais praticidade no app do Cifra Club" sheet, 1 day) and `campaign-modal-opened` (the "Metas 2027" campaign modal, "Fazer upgrade" to Academy for PRO subscribers, several days). In the panel neither sticks, so both modals open on every page load.

- **A wide panel gets the desktop layout** (2026-12-20, same-origin frames in the built-in browser, signed out): below 969 px (968 narrow, 969 desktop) the song page has the narrow layout; from there up it has the sidebar with `#full-screen` ("Dividir em colunas") and `#key`, as in a tab. Widening switches live, without a reload. **Narrowing out of the desktop layout crashes the page** into the site's error screen ("500 · Vish! Alguém pegou todas as nossas palhetas"), which stays until a reload; the same happens in a tab resized from 1200 to 400 px, so it is Cifra Club's own bug. It also crashes narrowing within the narrow layout, past a width between 640 and 700 px (a tab at 700 → 640, and Felipe's side panel in the live check, same day). Chrome's side panel can be dragged that wide: Felipe saw "Dividir em colunas" in the probe's panel. No maximum width is documented. Today's content script would treat such a panel as a song page and apply the split as soon as the sidebar appears.

**Not verified yet:** podcast episode rows (spec: no icon), and the extension itself on the live sites (task 7.3).

## Goals / Non-Goals

**Goals:** every requirement in `specs/`, with no prompt for existing users on update and nothing sent unless the user asks.

**Non-Goals:**
- The Spotify desktop and phone apps, and the Spotify Web API (it needs a registered app and a login).
- Copying chords out of Cifra Club, or hiding its ads.
- Learning new artist names, on the device or from other users: see "Follow-up changes".

## Decisions

### D1. Optional access, requested from the popup
- **Decision:** Spotify goes in `optional_host_permissions`. The search host does not: it answers `access-control-allow-origin: *` and `access-control-allow-credentials: false` (checked 2026-12-20), so the background reads it under CORS with cookies left out, and Chrome's prompt names only open.spotify.com (Felipe, live check: an unexplained "solr.sscdn.co" in the prompt looks like a third party). If the search ever stops allowing other origins, lookups fail into the panel's "unreachable" state. The popup's button calls `chrome.permissions.request` directly in its click handler (no `await` before it).
- **Why:** a new required host can make Chrome disable the extension until each existing user accepts.
- **The popup may close when Chrome's prompt opens,** so the popup must not do the follow-up work. The background reacts to `permissions.onAdded` and `permissions.onRemoved`, which also covers access removed from Chrome's own settings. The granted permission is the single source of truth for "on"; no separate flag.

### D2. Registering the Spotify script
- **Decision:** the background registers it with `chrome.scripting.registerContentScripts`, and injects it once into Spotify tabs already open.
- **Chrome drops dynamically registered scripts when the extension updates.** Re-sync on every `onInstalled` and `onStartup`: registered if and only if access is granted. The sync must be idempotent.
- **Loading:** same pattern as `content.js`, a small classic script that imports `src/` modules, so Spotify is added to `web_accessible_resources`.

### D3. What is sent, and when
- **Sent:** the song's title and artist names, as search text, without cookies (`credentials: 'omit'`). No Spotify ID, list name or account data.
- **When:** icon click, panel arrows, and song changes while "follow" is on. With "show which songs have chords" on: also each song that stays on screen for a moment.
- **The prototype does not do this:** it always searches every visible row. Do not carry that over.
- **Cache:** results go in `chrome.storage.session`, which is emptied when Chrome closes. The prototype keeps them in `storage.local` for 30 days, which amounts to a listening history on disk.
- **Load on Cifra Club:** at most two requests at a time, explicit requests first, 8 s timeout, failures not cached.
- *Alternative: search every row by default.* More useful at a glance, but it would send what the user merely scrolls past.

### D4. Matching
- **Decision:** port `reference/match.js`: clean the title ("- Remastered 2009", "- Ao Vivo", "(feat. …)"), search "title + artist", then compare titles and artists by similarity. Same artist: a match. Same title by someone else: offered as an alternative and labelled as such, never passed off as the right one.
- **Thresholds** (title 0.78, artist 0.7; 0.9 for another artist) come from the 22-song run. Any change must keep `matching-results.md` passing as a table test.
- **Known names:** a small fixed alias map ships with the code, starting with Antônio Carlos Jobim = Tom Jobim.

### D5. Side panel
- **Decision:** an extension page holding an iframe of the real Cifra Club page. The panel's own controls live inside that page, among Cifra Club's (D10); the page around the frame only shows what has no Cifra Club page (loading, no chords, unreachable, paused, empty), and a compact header as a fallback.
- **Opening:** `sidePanel.open` must run synchronously in the message handler for the click; any `await` before it loses the user gesture.
- **Availability:** no `side_panel.default_path` in the manifest, so people who never turn the feature on don't find an empty panel in Chrome's menu. Set it with `sidePanel.setOptions` when access is granted.
- **The toolbar button keeps opening the popup.** The prototype's `openPanelOnActionClick` must not be carried over.

### D6. The extension inside the panel
- **Decision:** `all_frames: true` for the Cifra Club scripts, plus a check at start:
  - top-level page: as today;
  - framed, with `location.ancestorOrigins[0]` equal to this extension's origin: panel mode;
  - framed anywhere else: do nothing.
- **Panel mode goes by the layout the site shows** (Felipe, 2026-12-20). A wide panel gets the desktop layout and can switch while the user resizes it (Context), so the mode is checked again on every page change, not once:
  - **desktop layout** (from 969 px): everything as in a tab, the split included: applied, and learned from the sidebar's menu;
  - **narrow layout:** key, capo, tuning and shapes through the narrow hooks below; the site offers no columns there, so the split is neither applied nor learned.
  - The news card never shows in either.
- **Song page check:** in the desktop layout `isSongPage()` as today; in the narrow one (no `#full-screen`), the chords and the header's key line.
- **Applying key, capo and tuning (settled in task 1.2):** extend `page-bridge.js` to set all three through the site's router in one `replace`, as it already does for the key. No menu is opened, so nothing has to be hidden while it works. Building the address in the panel instead was ruled out: the settings are stored per instrument, and only the page knows its instrument.
- **Learning key, capo and tuning:** from the URL change that follows a trusted click in the narrow controls: the key menu in `nav[data-chord-tools] [data-menu-tools]`, and "Aplicar" in a capo or tuning list in `#song-sheet-root`. `keyControlOf` and `isKeyMenuOpen` only know `#chord-tools-root` today, so they gain the narrow hooks.
- **Chord shapes:** applied with the narrow picker: tap the chord's name, step until the sheet's `data-mount` is the remembered one (at most "M" steps), close the sheet; hidden while it works, like the desktop picker. Learned when the user closes that sheet on a shape other than the first. This is a second driver next to `shapes.js`'s desktop one, behind the same store.
- **Cookies the page writes** (Felipe, 2026-12-20): in the panel the frame drops cookies written without SameSite (Context), so the site forgets that it has shown a modal and shows it on every page. In panel frames only, a page-world script registered at `document_start` wraps `document.cookie`'s setter and adds `SameSite=None; Secure` to a cookie written without SameSite. The site's own memory then works as in a tab (the "Metas 2027" modal every few days). Cookies set by Cifra Club's server, sign-in included, are not touched; top-level pages and other sites' frames are not touched. Trade-off: those script-written flags become SameSite=None in the user's cookie jar, so they also travel with requests other sites make to Cifra Club.
- **"Mais praticidade no app do Cifra Club" sheet** (Felipe, 2026-12-20): closed straight away in panel frames, the way a user would, with its own "Continuar no site" (recognised by that button in the open sheet of `#song-sheet-root`; fixture captured in task 5.4); it offers a phone app on a computer. Only this sheet: other modals and banners stay as the site shows them.
- **Narrowing the panel** (2026-12-20): the site crashes when narrowed across its layouts (Context: past 969 px, and past one between 640 and 700 px). A first version watched only the 969 px breakpoint and missed the second (live check). So in the panel frame only, whatever the width: when a song's chords give way and are still missing 1.2 s later at the same address, the page reloads; the frame knows its own address, so the song stays. A page that never showed chords is never reloaded, so nothing loops; a re-render that brings the chords back, or the user moving to another page, does nothing. If Cifra Club fixes the crash, nothing happens. Not while paused.
- **Which frames:** `frame-mark.js` (isolated world, `document_start`, all frames) marks `<html data-cbu-frame>` "panel" when the only ancestor is this extension's origin, "other" in any other frame; a tab stays unmarked. `content.js`, `page-bridge.js` and the cookie hook go by that mark, so a site embedding Cifra Club gets nothing.
- **Fallback:** if any of these hooks is missing, that setting is left as the site renders it and stays remembered ("Fail quietly").

### D7. Icon and list navigation
- **Placement:** inside the title cell, at its end. Checked on live rows: it clears the title, play count and duration. The title cell is the one holding the `/track/` link: column 2 in lists, column 1 in the search's "Songs" block signed out; in the search's mixed list (signed in) it is the row's `[data-testid="title"]` cell, beside the link, never inside it (live check, 2026-12-20).
- **Now-playing bar** (Felipe, live check 2026-12-20): one more icon, in line with Spotify's controls on the right, just before the lyrics button (before the queue button when there is none). It opens the song playing; with no list behind it, the arrows report the list as gone. It is marked like a row's when that song is the one open in the panel.
- **Reused rows:** read the song from the row at click time, never from when the icon was added.
- **Arrows:** the panel asks the Spotify tab for the neighbouring row, found by `aria-rowindex` (in the queue, by order in the panel). Rows that show no song (a header; an artist or playlist in the search's mixed list) are stepped over; row 1 is a song only where a list shows one (the search's lists have no header; the artist page's "Populares" starts at 2). Scrolling that row to the centre also makes Spotify load the ones after it. At the end of the list, or if the user left it, the panel says so.

### D10. The panel's controls inside Cifra Club's page (Felipe, 2026-12-20)
The first version put a header above the frame: title and artist, arrows, "Follow what's playing", other versions and "Open in a new tab". Felipe, after the live checks: drop it and place the controls where Cifra Club puts its own, so they read as part of the site.
- **Arrows:** exactly as Cifra Club shows them when a song is opened from one of its own lists (`?songbookId=`; seen live 2026-12-20). The site draws them only for its lists, so the extension draws them. Their hashed classes exist only on list pages, so the look is rebuilt in the extension's stylesheet from the site's computed values, and the icon is the site's own: an icon node cloned from the page with `data-icon="arrowNext-fill"`, which Cifra Club's CSS draws from its sprite.
  - **narrow layout:** two 48 px rounded squares (radius 16 px, `#222`, shadow `0 0 50px rgba(0,0,0,.24)`) floating just above the bottom bar, as the site's `nav[data-list-mode] > ul`; Cifra Club's "Lista" item is not added (there is no Cifra Club list).
  - **desktop layout:** the same at 56 px, fixed 24 px from the bottom and centred, as the site's list pill; without its centre "Lista" button, for the same reason.
  - Each carries the neighbour's direction as its name ("Música anterior", "Próxima música"); the end of the list or a list that is gone shows as a toast.
- **Follow and Open in a new tab:**
  - **narrow layout:** in the floating bar (`nav[data-chord-tools][data-floating]`, only in this layout), "Tom" and "Mídia" are hidden and "Seguir" and "Nova aba" take their places, built by cloning a bar button, so the bar keeps its length. "Opções" opens Cifra Club's sheet; it gains rows for "Seguir o que está tocando", "Abrir em nova aba" and "Mídia" (which presses the hidden native button); "Tom" is already there.
  - **desktop layout:** two rows added to the sidebar, cloned from its "Rolagem" row (`li > button#autoScroll`): same icon slot, label and right-hand slot, so they follow the sidebar when it is collapsed to icons, tooltip included. "Seguir o que está tocando" shows its state on the right with the site's `checkbox`/`checkbox-fill` icons and `aria-pressed`; "Abrir em nova aba" uses the site's `externalLink` icon.
  - Icons: `spotify` for following, `externalLink` for the new tab (both in Cifra Club's sprite).
- **Another artist, other versions:** "No version by X. Showing the one by Y." shows once as a toast in the page, as the extension's own notices already do. Other versions become a "Versões" row (sidebar, and the "Opções" sheet in the narrow layout) whose right-hand slot shows the artist shown; a transparent `<select>` over it opens Chrome's own picker.
- **Wiring:** the panel page keeps every decision (lookup, steps, follow, which version). The frame's content script, in panel mode only, connects to it with `chrome.runtime.connect` and sends what the user pressed (`step`, `follow`, `openTab` with the frame's current address, `version`); the panel sends back the state to draw (following on or off, the versions and which is shown, a note). The panel names its frame with a random name (`cbu-panel-<uuid>`) and accepts a port only under that name, from a Cifra Club origin, so a panel in another window, or another Cifra Club page, can't reach it. Page scripts can't reach the port.
- **Fallback:** if the frame doesn't report its controls placed within 3 s of a song page loading (Cifra Club changed its markup), the panel shows the compact header above the frame with the same controls. The site's own controls are never hidden unless ours took their place.
- **Re-renders:** Cifra Club re-renders its bar and sidebar (layout change, menus opening). The content script re-applies on the same observer that already watches the page, and only touches nodes it added or the two it hid.

### D11. Keys for previous and next (Felipe, 2026-12-20)
- **Keys:** "," for the previous song and "." for the next, single keys with no modifier (Felipe chose them from the free pairs). Checked live on 2026-12-20: Spotify's own list (Cmd + /) uses only Space and "?" as single keys, Shift + "," and Shift + "." change the playback speed, and the arrows move through its lists; Cifra Club handles "←" and "→" on a song page and nothing for ",", ".", "[" or "]". So a key with Shift, Ctrl, Alt or Cmd is left alone, and so is a key typed in a field (input, textarea, select, contenteditable), a repeat, a key already handled (`defaultPrevented`), or one in the middle of composing.
- **Where:**
  - in the side panel, whether the focus is on the panel or in Cifra Club's page in it: the panel's previous and next;
  - on a Spotify tab with the feature on: the same, and it opens the panel when it is closed (Felipe). Chrome opens the panel only during the key press, so the Spotify script sends one message and the background opens the panel before anything else, then asks that tab to step and shows the song it answers; a list that is gone leaves the panel as it was;
  - on a Cifra Club tab showing a song from one of its own lists (`?songbookId=`): presses the site's own previous or next (`nav[data-list-mode]`), unless it is disabled; not while the extension is paused. This needs no Spotify access, so it works with "Cifras no Spotify" off.
- One module reads the key (`step-keys.js`); each place only says what a step does there.

### D8. Where settings live
- "Show which songs have chords" and "follow" go in `chrome.storage.local`, like the permission itself, which is also per computer. They are not added to the synced `prefs`.
- The existing pause switch also hides the icons and stops searches.

### D9. The popup's Spotify card (task 3.3, wording approved by Felipe 2026-12-20)
- **One card, "Cifras no Spotify" / "Chords on Spotify",** below the per-song settings.
- **Off:** what it does, what is sent and when, then an **Ativar** button with "O Chrome vai pedir acesso…" under it. A button, not a switch: the click opens Chrome's prompt, and a button names that action. The text is on screen before the click, which is what the spec's "say before the prompt" needs.
- **On:** how to use it, the "Mostrar quais músicas têm cifra" switch with its own note on what it sends, and **Desativar**, which gives the access back (`permissions.remove`). The switch only exists while on: without access it can do nothing.
- **Refused prompt:** no message; the card just stays off. It was the user's own choice.
- **The card follows the permission, not the click:** it reads `permissions.contains` when the popup opens and listens to `permissions.onAdded` and `onRemoved`, so a grant from Chrome's prompt or a removal in Chrome's settings shows without reopening.
- **Paused:** the card is muted like the others and still works; the paused note adds "o Spotify fica sem ícones".
- Words follow the existing popup: "Toque", Cifra Club's own terms, no colour-only state.

## Risks / Trade-offs

- **[Cifra Club changes or closes its search]** → Say the search couldn't be reached and leave Spotify untouched. All knowledge of it stays in one module.
- **[Spotify changes its markup]** → Selectors in one module, like `site.js`; no icons appear and the page is left alone.
- **[Trust: the extension's main promise changes]** → Off by default, the request explained before Chrome's prompt, and docs, listing and privacy form updated in the same release.
- **[Store review: new hosts, single purpose]** → Describe it as another way to open Cifra Club songs. Expect a slower review.
- **[Cookies in the iframe]** → Checked in task 1.3: a subscriber stays signed in inside the panel, also with third-party cookies blocked, as long as the extension holds access to the Cifra Club hosts (it always does: they are required). If Chrome changes this, "Open in tab" is the way round it.
- **[`all_frames` reaches pages that embed Cifra Club]** → D6's origin check; tested.
- **[The cookie hook changes how the site's own cookies behave]** → Panel frames only, only cookies written from script without SameSite, never server-set ones. If Cifra Club starts setting SameSite itself the hook does nothing. Tested on top-level pages and other sites' frames.

## Migration Plan

1. Ship as 2.3.0 with the feature off. No stored data changes.
2. Update the store listing and privacy form by hand together with the release.
3. Rollback: release without the feature; the background unregisters the script, and optional access that is no longer declared lapses.

## Follow-up changes

Agreed direction for improving matches without watching users; each is its own change:

1. **Public artist names.** A build-time script checks MusicBrainz artist aliases against Cifra Club and ships an `aliases.json`. Confirm the data's licence first.
2. **Learning on the device.** After the user picks another artist's version, ask "Is X the same artist as Y?", since the pick may just be a cover. Add "wrong song" and "paste the right link". Learn artist names before single songs: one name fixes a whole catalogue and says little about the user.
3. **Sharing by choice.** "Suggest this fix" opens a prefilled GitHub issue with only the two artist names and the Spotify artist ID. CI checks it, Felipe approves, and it ships in the next release. Everyone gets the same full list, so nobody's lookups reveal anything.

No automatic analytics, even anonymous: with around 115 users, a rare artist can point to one person.

## Open Questions

- ~~Which remembered settings can be applied in the narrow layout?~~ All four (task 1.2; see Context and D6).
- ~~Does Chrome sign a Cifra Club subscriber in inside the panel?~~ Yes, also with third-party cookies blocked (task 1.3; see Context).
