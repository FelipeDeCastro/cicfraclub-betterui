# Proposal

## Why

On a song page, Cifra Club lets you swap a chord's shape: click the chord diagram, "Variar", pick another fingering, "Aplicar". The site never saves that choice. Navigating away and back, or reloading, brings back the default shapes. Felipe reported it on 2026-11-28, and a live check confirmed it: after "Aplicar" nothing is written to the browser's storage and no request is sent. The site's per-song `chords_<artist>_<song>` entry stays `[]`. Same pattern as the column split: a choice the site shows but forgets.

## What Changes

- Remember, per song and per instrument, the shape the user applies to each chord through the site's own "Variar" → "Aplicar".
- Re-apply those shapes whenever that song is shown again (fresh load, in-site navigation, list bar, other site version such as "Simplificada"), through the same controls, out of sight, before the song fades in.
- Applying the site's default shape again (or its "Restaurar" in the picker) forgets that chord's shape.
- The popup shows how many songs have remembered shapes and can forget them. The pause switch covers shapes too.
- Works on www.cifraclub.com.br and www.cifraclub.com.

## Capabilities

### New Capabilities
- `chord-shape-memory`: which chord shapes are remembered (per song, instrument and chord name), how they are learned from the site's picker, when and how they are re-applied, and what happens when a chord or shape is no longer there.

### Modified Capabilities

(None: `song-display-memory` is not archived yet. The popup and the pause switch for shapes are specified in `chord-shape-memory`.)

## Impact

- New `extension/src/shapes.js` (learning, storage, applying) and site hooks in `site.js` for the chord list and the picker.
- The controller applies shapes after the split, before the song is revealed.
- `chrome.storage.sync` for shapes (follows the Chrome profile like the column split), one entry per song, capped at 400 songs and ~90 KB; when more room is needed, the songs used longest ago are forgotten.
- Popup: one new line and button; new pt_BR/en messages.
- Version 2.1.0. Store listing and README gain a sentence on chord shapes.
