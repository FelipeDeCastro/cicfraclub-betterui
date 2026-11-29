# Design

## Context

Observed on the live site (2026-11-28, signed in, desktop Chrome, "She's Only Happy In The Sun", guitar):

- **Chord diagram row.** `[data-chords-list] ul[data-instrument="guitar"] > li[data-chord-name="Bm"]`. Inside, `[data-mount="X 2 4 4 3 2"]` spells the shape (strings low to high: fret, `X` muted, `0` open, `P<n>` barre) and `strong[data-chord-label]` the name.
- **Opening the picker.** Hovering a diagram (`pointerover`/`mouseover`) shows a "Variar" bubble (`data-variant="neutral-outline"`); a script click alone does not open it (checked live). "Variar" opens the picker in `#chord-modal-root` (`[data-is-chords-modal][data-variant-open="true"]`).
- **Inside the picker:**
  - The options are `li` elements with their own `[data-mount]`, and the selected one has `data-selected="true"`. Each option has a "Tocar acorde" play button across its middle, so a click there plays the chord; selecting needs a click on the option's label.
  - The first option is the shape the song opens with.
  - Other controls: "Ir para a próxima montagem" / "Voltar na montagem anterior" (scroll the options), "Restaurar" (`aria-labelledby="reset"`), "Aplicar" (`data-variant="neutral-filled"`), and a disabled, checked "Variar em toda a cifra" (`#apply-to-all`).
- **After "Aplicar".** The diagram's `data-mount` changes, and the picker and its bubble close. When the picker opens, the current shape is the selected option and the first option is the default (checked live). Nothing is written to `localStorage`/`sessionStorage` and no request is made. `localStorage["chords_<artist>_<song>"]` stays `[]`.
- **Capo mark** (live check, 2026-11-29). With a capo on, the site appends "*" to every chord label, both on the diagram and in the picker ("C#*"), while `data-chord-name` stays "C#". The chord name read from the picker drops the mark; before that fix, shapes picked under a capo were saved as "C#*" and never re-applied.
- **Pages.**
  - The instrument is on the list (`data-instrument`).
  - In list mode the URL carries `?instrument=ukulele&key=E`.
  - Versions of a song share `/<artist>/<song>/` and differ by a suffix (`simplificada.html`).

## Goals / Non-Goals

**Goals:** every requirement in `specs/chord-shape-memory`, using the same machinery as the column split (site model in `site.js`, untrusted own clicks, hidden while working, applied before the song is revealed).

**Non-Goals:**
- Inline chord tooltips in the lyrics: the site updates them itself through "Variar em toda a cifra".
- Keys other than the one shown: shapes are keyed by chord name, so a transposed song simply finds other names.
- Unlimited shapes: sync storage caps them (see D3).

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

### D3. Storage: `chrome.storage.sync`, one item per song, capped, least recently used forgotten first
- **Items.** One item per song: `shapes:/ben-harper/shes-only-happy-in-the-sun/` → `{ u: <last used, minutes since epoch>, i: { guitar: { Bm: "X 2 4 2 3 2" } } }`. Shapes follow the Chrome profile like the column split (Felipe's choice, 2026-11-28).
- **Room.** Chrome's sync storage allows 512 items, 100 KB in total and 8 KB per item. Shapes get at most 400 songs and ~90 KB (key plus JSON), which leaves room for `prefs` and future settings.
- **Eviction.** Before a write that would pass either limit, the songs with the oldest `u` are removed (`chrome.storage.sync.remove`) until it fits. If a write still fails with a quota error, the oldest song is removed and the write retried once.
- **"Used".** `u` is set when a shape is learned, and when shapes are applied to the song if `u` is more than a day old. That bounds the writes (sync allows 120 a minute and 1,800 an hour).
- *Alternative: `chrome.storage.local`.* Unlimited, but shapes would not follow the profile; Felipe preferred sync with a cap.

### D4. Applying
1. For each remembered chord on the instrument shown, find the diagram whose `[data-mount]` differs from the remembered mount.
2. Hover the diagram (dispatch `pointerover` and `mouseover`) and wait for "Variar".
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
- **Line.** "Formatos de acordes lembrados em N músicas" with an "Esquecer formatos" button (pt_BR and en). A hint says up to 400 songs are kept and the least recently used are forgotten first. The count comes from the `shapes:` keys.
- **Pause.** The existing pause switch stops learning and applying shapes too.

### D7. Never in the user's way
- **What happened.** Seen live on 2026-11-28, with real clicks and an event log:
  1. On the user's "Aplicar", learning (D2) updates the cached shapes in the capture phase, before the site has acted.
  2. Still within that click, the next mutation callback found the diagram on the old shape, decided to re-apply it, and clicked "Variar" on the still-open picker.
  3. That re-selected the current shape, so the site's own "Aplicar" changed nothing. Only a reload showed the new shape.
- **Rule.** Shapes are never applied while the site's picker is open, unless the extension itself opened it (`applyingShapes`). The site closes the picker after applying, and that mutation brings the next check, which then finds nothing to do.
- **Test.** The fake page applies "Aplicar" a moment after the click, as the live site does relative to the extension. Its "Variar" re-selects the current shape when the picker is open.

## Risks / Trade-offs

- [Picker markup changes] → Only in `site.js` and the fixture. A missing control skips the chord and leaves the page as rendered.
- [Applying many shapes takes time (~300 ms each)] → The song stays hidden a little longer when it has several remembered shapes. Accepted; most songs have one or two.
- [The default shape changes on the site (new first option)] → A remembered mount still matches by value. "Default" is only used to decide when to forget.
- [Sync limits] → Capped at 400 songs and ~90 KB, least recently used forgotten first (D3). Sync write-rate limits are respected by updating "last used" at most daily.

## Migration Plan

Ships as 2.1.0 after 2.0.0, through `dev` → `test` → `main`. Nothing to migrate; existing data stays as is.
