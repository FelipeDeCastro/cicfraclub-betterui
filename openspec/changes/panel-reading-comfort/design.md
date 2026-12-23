# Design

## Context (checked 2026-12-23)

- **Zoom.** Felipe's panel drew the site's 48 px arrows at about 71 px: 150%. Chrome keeps zoom per site, and all of an extension's pages count as one, so the panel follows the zoom last set on any of them. A side panel is not a tab: `chrome.tabs.getZoom`/`setZoom` can't reach it. Reproduced in Chrome 159 with a real side panel: at 150% the page inside a 360 px panel lays out at 240 px.
- **"Texto".** `button#fontSize` in the sidebar, or in the narrow layout's "Opções" sheet, where the control then takes the floating bar's place. The size is in the chords' own style (`1.4rem` is 100%) and in `localStorage` (`CifraClub@ChordSettings`), one for every song. The buttons move by about 14 points; a click on the slider's track takes any size, also from a script; arrow keys from a script do nothing.
- **Scroll in columns.** On picking a split, for 420 ms after, and on every window resize, the site scrolls the columns' bottom to 32 px above the window's. `applySplit` put the scroll back when it closed the menu, which undid that. In one column the site doesn't scroll.

## Decisions

### D1. Cancel the panel's zoom
`devicePixelRatio` is the screen's scale times the zoom. The scale comes from a Spotify tab (its `devicePixelRatio` over `chrome.tabs.getZoom`), matched by screen size so a tab on another monitor is not used. The panel's body gets the opposite CSS `zoom`, which also reaches the page in the frame: it lays out at the panel's real width. Measured again on resize. No tab to ask: nothing changes.
- *Alternative:* `chrome.system.display`, a new permission. *Alternative:* open an extension tab to reset the zoom: flashes, and resets the popup too.

### D2. Text size per song
- Learned when the user lets go of the control (600 ms after the last press, never mid-drag); stored in percent in the song's item (`t`), for all its versions.
- The site would carry a size to the next song. So the size songs had before the first pick is kept (`textBase` in the prefs), and songs without their own go back to it. Until a first pick nothing is touched, so a user's own site-wide size stays.
- A size equal to the usual one is forgotten rather than stored. "Restaurar padrões" brings the usual size to 100%.
- Applied with the site's slider, out of sight, after key and capo and before shapes.

### D3. Chords in view
- **Columns:** `applySplit` leaves the scroll to the site unless the user has already scrolled; once everything is applied a `resize` event makes the site align again, and three more times within 1.2 s for content that arrives late.
- **One column, panel only:** chords that fit are centred between the pinned diagrams and the floating bar; longer ones start under the diagrams, from the key line.
- Any wheel, touch, press or key from the user stops it for that song.

### D4. Keys for the text size
Asked by Felipe after trying the panel: Cmd and + or - zooms Spotify, not the panel.
- **"+" (or "=", the same key without Shift) and "-"**, single keys like "," and ".". Free on Cifra Club (pressed live, nothing reacts) and absent from Spotify's own list of shortcuts. With Cmd or Ctrl they stay Chrome's zoom. Nothing while typing in a field.
- They work with the focus on Cifra Club's page, on the panel, or on Spotify: Spotify's key goes to the panel in the same window, and from there to the page over its port. In a Cifra Club tab they work as well (Felipe, 2026-12-23: more useful there than Chrome's zoom, which keeps working).
- In a narrow tab the text size is applied and learned too, though the extension leaves key, capo, shapes and split alone there: otherwise a size picked with the keys would follow to the next song.
- They press the site's own "Aumentar" and "Diminuir" buttons out of sight, so the sizes are the site's (from 100%: 121, 135, 157, 171, 185, 200% up, 78 and 64% down, seen live), and the size is remembered and confirmed as any other pick, once per burst.
- In one column, the line in the middle of the panel stays there while the text changes size.
- *Alternative:* taking Cmd and + or - inside the panel: only works while the panel has the focus, and takes away Chrome's own zoom. *Alternative:* `chrome.commands`: needs Ctrl or Alt combinations, and Chrome doesn't allow + and - there.
