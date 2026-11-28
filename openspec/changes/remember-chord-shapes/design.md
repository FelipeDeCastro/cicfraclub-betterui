# Design

## Context

Observed on the live site (2026-11-28, signed in, desktop Chrome, "She's Only Happy In The Sun", guitar):

- **Chord diagram row.** `[data-chords-list] ul[data-instrument="guitar"] > li[data-chord-name="Bm"]`. Inside, `[data-mount="X 2 4 4 3 2"]` spells the shape (strings low to high: fret, `X` muted, `0` open, `P<n>` barre) and `strong[data-chord-label]` the name.
- **Opening the picker.** Clicking a diagram shows a "Variar" button (`data-variant="neutral-outline"`). "Variar" opens the picker in `#chord-modal-root` (`[data-is-chords-modal][data-variant-open="true"]`).
- **Inside the picker:**
  - The options are `li` elements with their own `[data-mount]`, and the selected one has `data-selected="true"`. Each option has a "Tocar acorde" play button across its middle, so a click there plays the chord; selecting needs a click on the option's label.
  - The first option is the shape the song opens with.
  - Other controls: "Ir para a próxima montagem" / "Voltar na montagem anterior" (scroll the options), "Restaurar" (`aria-labelledby="reset"`), "Aplicar" (`data-variant="neutral-filled"`), and a disabled, checked "Variar em toda a cifra" (`#apply-to-all`).
- **After "Aplicar".** The diagram's `data-mount` changes and the picker closes. Nothing is written to `localStorage`/`sessionStorage` and no request is made. `localStorage["chords_<artist>_<song>"]` stays `[]`.
- **Pages.**
  - The instrument is on the list (`data-instrument`).
  - In list mode the URL carries `?instrument=ukulele&key=E`.
  - Versions of a song share `/<artist>/<song>/` and differ by a suffix (`simplificada.html`).

## Goals / Non-Goals

**Goals:** every requirement in `specs/chord-shape-memory`, using the same machinery as the column split (site model in `site.js`, untrusted own clicks, hidden while working, applied before the song is revealed).

**Non-Goals:**
- Inline chord tooltips in the lyrics: the site updates them itself through "Variar em toda a cifra".
- Keys other than the one shown: shapes are keyed by chord name, so a transposed song simply finds other names.
- Syncing shapes across devices (see D3).

## Decisions

### D1. Song key and entry
- **Key.** A song is `/<artist>/<song>/`: the first two path segments. Versions (`simplificada.html`) and list parameters share it.
- **Entry.** Shapes are stored as `{ [instrument]: { [chordName]: mount } }`, for example `{ guitar: { Bm: "X 2 4 2 3 2" } }`.
- **Why the song, not the exact page.** A chord's shape is a property of the song for the player. Keying by exact page would make "Simplificada" forget it.

### D2. Learning
- **Trusted click on "Aplicar".** A capture-phase listener on the picker's "Aplicar" (trusted only) reads, before the site closes the picker:
  - the selected option's `[data-mount]` and `[data-chord-label]`;
  - the first option's mount, which is the default;
  - the instrument.
- **Saving.** If the selected mount equals the default, the chord is deleted; otherwise it is stored.
- **"Restaurar".** It needs no handling of its own: it selects the default, and the following "Aplicar" deletes the chord.

### D3. Storage: `chrome.storage.local`, one item per song
- **Shape.** Keys look like `shapes:/ben-harper/shes-only-happy-in-the-sun/`.
- **Why not sync.** `chrome.storage.sync` caps items at 512 and 100 KB in total. A guitarist's per-song shapes would silently hit those caps, while `local` has room for tens of thousands of songs.
- **Trade-off.** Shapes stay on this computer. The column split, a single setting, stays in `sync`. The popup says "neste computador" (on this computer).

### D4. Applying
1. For each remembered chord on the instrument shown, find the diagram whose `[data-mount]` differs from the remembered mount.
2. Click the diagram and wait for "Variar".
3. Click "Variar" and wait for the picker.
4. Find the option whose `[data-mount]` equals the remembered one; if none, skip this chord and close the picker.
5. Click its label (never the play button), wait for `data-selected`, then click "Aplicar".
6. Wait for the diagram's mount to change.
- **Out of sight.** `data-cbu-applying` also hides `#chord-modal-root` and the diagram's "Variar" bubble (`li[data-chord-modal-center]` popover). Scroll and focus are restored as for the split.
- **Hardening.**
  - Each chord takes at most 1.5 s.
  - A failure skips that chord.
  - The extension's own clicks are untrusted, so they are never learned (as in D2 of `remember-column-split`).

### D5. Order with the column split
- **Sequence.** The controller applies the split first, then shapes, and reveals the song (`onReady`) after both. On a fresh load it does the same under `data-cbu-pending`.
- **Shapes alone.** When only shapes are remembered (no split), the same hiding applies on song changes, so a shape never visibly swaps.

### D6. Popup
- **Line.** "Formatos de acordes lembrados em N músicas neste computador" with an "Esquecer formatos" button (pt_BR and en). The count comes from the `shapes:` keys.
- **Pause.** The existing pause switch stops learning and applying shapes too.

## Risks / Trade-offs

- [Picker markup changes] → Only in `site.js` and the fixture. A missing control skips the chord and leaves the page as rendered.
- [Applying many shapes takes time (~300 ms each)] → The song stays hidden a little longer when it has several remembered shapes. Accepted; most songs have one or two.
- [The default shape changes on the site (new first option)] → A remembered mount still matches by value. "Default" is only used to decide when to forget.
- [Local only] → Shapes don't follow the profile to other computers (D3). Revisit if Felipe asks.

## Migration Plan

Ships as 2.1.0 after 2.0.0, through `dev` → `test` → `main`. Nothing to migrate; existing data stays as is.
