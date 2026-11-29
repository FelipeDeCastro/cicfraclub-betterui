# Design

## Context

Observed on the live site (2026-11-29, signed in, desktop Chrome, "Three Little Birds", guitar, original key A):

- **Sidebar.** The sidebar lists, top to bottom:
  - "Rolagem" and "Dividir em colunas";
  - "Diagramas", "Tom", "Capotraste" and "Afinação";
  - "Tablaturas", "Texto", "Batidas" and "Cifragem";
  - "Afinador", "Metrônomo", "Tocar junto" and "Pedal passador".
  Each row is a button whose accessible name is its label plus its value: "Capotraste Sem capotraste", "Afinação Padrão", "Texto 100%".
- **Tom.** Two buttons, `aria-label` "Diminuir tom" / "Aumentar tom", with the key between them ("A" → "Bb"). The column menu's height and width steppers reuse the same labels (`remember-column-split` design).
  - Pressing "Aumentar tom" once rewrote the URL to `?keyShape=1` and every chord (A → A#).
  - The song header shows "Tom: Bb".
- **Capotraste.** A menu of radio options: "Sem capotraste", "1ª casa", "2ª casa", …
  - Picking "2ª casa" added `capo=2` to the URL.
  - The header then read "Tom: C (com forma de Bb)" and "Capotraste: 2ª casa", and the sidebar's Tom read "C". The chords kept their Bb shapes, marked `A#*` with a fret number.
- **Afinação.** A menu of radio options with their notes: "Padrão" (E A D G B E), "1/2 tom abaixo", "1 tom abaixo", "1 tom e 1/2 abaixo", "2 tons abaixo", …
  - Picking "1/2 tom abaixo" updated the sidebar and added an "Afinação: 1/2 tom abaixo" line to the header.
  - Whether it changes the URL was not recorded.
- **Nothing is stored.**
  - `localStorage["CifraClub@ChordSettings"]` holds `diagrams`, `tabs`, `rhythm`, `left`, `instrument`, `fontSize` and more, but no key, capo or tuning.
  - `cc_song_settings` holds only `chordMode`, and `chords_<artist>_<song>` stays `[]`.
  - Opening the song without the URL parameters showed A, "Sem capotraste" and "Padrão".
- **Lists.** Songs opened from a list carry `?instrument=…&key=E` (`remember-chord-shapes` design).
- **Rolagem.** Clicking it showed the site's microphone-permission dialog every time, so it was left out (cancelled, never allowed).

## Goals / Non-Goals

**Goals:** every requirement in `specs/song-key-memory` and the modified `specs/chord-shape-memory`, using the same machinery as the split and the shapes: site model in `site.js`, untrusted own clicks, hidden while working, applied before the song is revealed.

**Non-Goals:**
- Rolagem (auto-scroll) speed: not observable without the microphone dialog. It can be a later change.
- Settings the site already keeps for all songs ("Texto", "Tablaturas", "Batidas", "Diagramas", "Cifragem", left-handed mode).
- The "Assista um anúncio rápido" gate on "Dividir em colunas": a separate issue for the split, not this change.
- Writing the URL parameters ourselves (see D3).

## Decisions

### D1. One object: a song's settings
- **The model.** For the player, what they set on a song is one thing: its key, capo, tuning and chord shapes. The popup counts songs and forgets them all at once (Felipe's choice, 2026-11-29).
- **The parts stay separate.** Each part is still learned, forgotten and applied on its own: removing a capo keeps the key.
- *Alternative: a separate line, button and cap for key settings.* Rejected: two counts for one idea, and two caps competing for sync room.

### D2. What is stored
- **Same item.** It is the per-song sync item from `remember-chord-shapes` D3, `shapes:/<artist>/<song>/`, with a new field next to `i` (shapes):
  `{ u, i: { guitar: { Bm: "…" } }, k: { guitar: { key: 10, capo: 2, tuning: "1/2 tom abaixo" } } }`.
  A field is absent when that setting is the site's default. An item with neither shapes nor key settings is removed.
- **Key as pitch class.** The key is stored as the pitch class (0–11) of the shape key: the key the chords are played in, which is "com forma de Y" when a capo is on, otherwise "Tom".
  - Why not the `keyShape` offset: versions of a song ("Simplificada") can have another original key, and the spec says the player's key follows the song.
  - Why a pitch class, not a name: the site writes "Bb" in the header and "A#" in the chords.
- **Capo and tuning.** The capo is stored as its fret number. The tuning is stored as the option's label, matched exactly when applying.
- **Why keep the `shapes:` prefix.** Renaming it would mean migrating synced data on every device. The prefix is internal; the code calls the item "song settings".
- **Scope.** Per song and instrument, like shapes (Felipe's choice, 2026-11-29), so a guitar capo never lands on ukulele or keyboard.

### D3. Drive the sidebar, never the URL
- **Applying.** Through the site's own controls, as the split and shapes are (`remember-column-split` D1). Press "Aumentar tom" or "Diminuir tom" in the shorter direction until the shape key's pitch class matches, at most 6 presses, one at a time, each waiting for the key to change. Open "Capotraste" or "Afinação", click the remembered option, and wait for the sidebar value to change.
- **Scope of the "Tom" hooks.** They are found inside the sidebar row whose label is "Tom", never inside `#chord-tools-root`.
- *Alternative: write `?keyShape=…&capo=…` and reload.* Rejected: a reload flashes the song, the parameter name is the site's internal state, and the site would show the setting in a way the user never asked for.

### D4. Learning from the resulting state
- **When.** A capture-phase listener records a trusted click on the "Tom" buttons or on a "Capotraste"/"Afinação" option.
- **What.** On the next animation frame after that click (as the steppers do in `remember-column-split` D2), the extension reads the resulting state from the sidebar and the header: shape key, capo, tuning.
- **Default or not.** It compares with the site's defaults: no `keyShape` in the URL for the original key, "Sem capotraste", "Padrão". It then stores or forgets each setting.
- **Why read state instead of decoding clicks.** One read path for learning and for checking an apply. And a click that the site turns down (at the end of the range, say) learns nothing wrong.
- **Own clicks.** The extension's clicks are untrusted, so they are never learned.

### D5. Order and reveal
- **Sequence.** Split → tuning → key → capo → shapes → reveal (`onReady`).
  - Tuning first, because it may rewrite the chords.
  - Key before capo, because with a capo the sidebar's "Tom" shows the sounding key.
  - Shapes last, because their chord names depend on the key (`chord-shape-memory`, "Missing chords and shapes are skipped").
- **Shared hiding.** It uses the same `data-cbu-pending` / `data-cbu-applying` hiding as the split and shapes, extended to the "Capotraste" and "Afinação" popovers. Scroll and focus are restored.
- **Never in the user's way.** Key settings are not applied while one of the site's menus is open, unless the extension opened it (`remember-chord-shapes` D7).

### D6. Lists
- **The list's key wins.** When the URL has a `key` parameter (list mode), the extension doesn't apply a remembered key and doesn't learn the key shown at load.
- **Still learned and applied.** A trusted "Tom" click on that page is still learned, because the user changed it. Capo and tuning are still applied.

### D7. Popup
- **Replaces the shapes section.**
  - pt_BR title "Ajustes por música"; count "Lembrados em N músicas"; button "Esquecer ajustes"; status "Ajustes esquecidos."
  - The hint names what is kept, "tom, capotraste, afinação e formatos de acordes", and keeps the 400-song cap sentence.
  - English mirrors it.
- **Empty state.** It says how to start: change the key, capo or tuning on a song, or apply a shape.
- **Counting.** The count is the number of `shapes:` items.
- **Notice on the page.** A learned or forgotten key setting shows the existing notice (`notice.js`), worded like the shape notices: "Tom Bb lembrado nesta música.", "Capotraste esquecido nesta música.".

### D8. Hardening
- **Time limits.** Each setting gets at most 1.5 s, and the key at most 6 presses.
- **Failures.** A failure skips that setting, keeps it remembered, and moves on (spec "Fail quietly").
- **Retries.** At most the existing 5 per song.

## Risks / Trade-offs

- [Tom label is ambiguous with a capo] → Read the shape key from "com forma de Y" when present. Test both header forms.
- [Tuning may rewrite chords or the key display] → Apply it first, and capture its effect in the fixture before writing the key logic (task 1.1).
- [Sidebar menus differ per instrument (ukulele, keyboard may have no capo or other tunings)] → The settings are per instrument, and a missing control is skipped quietly. Capture at least ukulele in the fixture.
- [More clicks before reveal] → A key change of up to 6 presses plus two menus adds ~0.5–1 s, only on songs with remembered settings. Accepted, like shapes.
- [Another synced device still on 2.1 rewrites a song's item when it learns a shape, and drops `k`] → Short-lived: Chrome updates extensions within days. The 2.1 parser treats an item with only `k` as empty and leaves it alone, so only songs whose shapes are changed on a 2.1 device lose their key settings.
- [The shared cap] → Songs with only a capo now compete with songs with shapes for 400 slots. Accepted: 400 songs is far beyond a player's repertoire.

## Migration Plan

- **Shipping.** 2.2.0 through `dev` → `test` → `main`.
- **Existing data.** Shape items without `k` stay valid; no migration.
- **Rollback.** 2.1 ignores the unknown `k` field: its parser reads only `u` and `i`. Keep that true in a test.

## Open Questions

- Does "Afinação" change the URL, and does it rewrite the chords? This only changes the site hooks and fixture (task 1.1), not the approach.
