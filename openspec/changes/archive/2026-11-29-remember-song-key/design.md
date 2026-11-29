# Design

## Context

Observed on the live site (2026-11-29, signed in, desktop Chrome, "Three Little Birds", guitar, original key A). The first pass used the sidebar by hand; the capture for task 1.1 read the markup and events.

- **Sidebar rows.** The rows sit in one `ul` with stable ids:
  - `#diagrams` (instrument);
  - `#key`, a `div` holding `p` "Tom", `button[aria-label="Diminuir tom"]`, a `p` with the key ("A") and `button[aria-label="Aumentar tom"]`;
  - `#capo` and `#tuning`, buttons holding a `p` label and a `p` value ("Sem capotraste", "Padrão").
  The column menu's height and width steppers reuse the "Diminuir tom"/"Aumentar tom" labels, but they live in `#chord-tools-root`, never in `#key`.
- **Menus.** `#capo`, `#tuning` and `#diagrams` open their menus into `#chord-tools-root` (the root the column menu uses), with a `[data-visible]` popover.
  - Capo: radios `input[name="capo"]` with values `none`, `1` … `12`, each inside a `label` with a `p` ("2ª casa").
  - Tuning: radios `input[name="tuning"]` with values `default`, `1/2`, `1`, `3/2`, `2` and labels "Padrão", "1/2 tom abaixo", …
  - Picking an option applies it and closes the menu.
- **Key menu: `data-original`** (signed-out live check, 2026-11-29). The original key carries `data-original` only while another key is shown; at the original key it is just `data-selected`. The menu is therefore recognised by its "-1/2 tom" / "+1/2 tom" buttons, otherwise the first change away from the original key was not learned.
- **Key menu** (seen in the Dev build's live check, 2026-11-29). Clicking the header's key opens a menu in `#chord-tools-root` with "Restaurar", "-1/2 tom", "+1/2 tom", "Ocultar" and a button per key: the original carries `data-original`, the current one `data-selected`. A pick applies at once and the menu stays open; a click outside closes it. Every button there is a key change for learning. While it is open the controller applies nothing (before this fix, a "+1/2 tom" there was undone by the extension).
- **A "Restaurar" chip is left behind** (seen in the live check). After the extension's own pick in "Capotraste" or "Afinação", with no pointer following it, the site keeps a visible `[data-restore-only]` "Restaurar" chip next to the row. A user's pick leaves none. A click elsewhere on the page (pointerdown, mousedown, mouseup, click on the body) closes it, so the applier does that when the chip is there.
- **Rows nest their texts.** Label and value sit in separate wrappers, so a row's value is its last `p`.
- **Header.** `[data-anchor="--chord-tone"]` reads the key: "A", or "C (com forma de Bb)" once a capo or a tuning moves the sounding key away from the shapes. `[data-anchor="--chord-capo"]` and `[data-anchor="--chord-tuning"]` appear when those are set.
- **What each control does.**
  - **Key.** One "Aumentar tom" press rewrites every chord (A → A#) and the URL to `?keyShape=1`. `keyShape` counts half steps from the version's original key; it is absent at the original.
  - **Capo.** Picking a capo writes `capo=<value>` and leaves the chords' shapes alone. The sidebar "Tom" then shows the sounding key ("C" for Bb shapes with capo 2), and the header shows "C (com forma de Bb)".
  - **Tuning.** Picking a tuning writes `tuning=1%2F2`. It doesn't rewrite the chords, and lowers the sounding key the same way. The diagrams' `data-tuning` follows it ("Eb Ab Db Gb Bb Eb").
  - **Back to the page's default.** Its parameter is removed from the URL. The page's default is not always "none": the Simplificada of "Azul da Cor do Mar" opens with capo 2 ("A (com forma de G)"), and "Sem capotraste" there writes `capo=0` (the live check showed this; a server render also accepts `capo=none`), though its radio's value is `none`, so `capo=0` is read as `none`. Picking the original key in the key menu writes `keyShape=0` rather than dropping the parameter. `keyShape` values 12 apart give the same key (7 and −5 both gave E).
- **Events.**
  - A user's pick fires a trusted `click` on the label, then on the input, then `input` and `change`.
  - A script `.click()` on the input is untrusted, but the `input`/`change` events the browser fires after it are trusted. So learning must key on `click`, as the column split already does.
  - Script clicks on `#key`'s buttons and on `#capo`/`#tuning` work.
- **Versions.** Versions of a song are arranged independently. "Tempo Perdido" is in Em, and its Simplificada is in C. "País Tropical" is in Em, and its Simplificada is in G.
- **Per instrument.** "Tom" is on every instrument (guitar, keyboard, ukulele, cavaco, viola). "Capotraste" is on guitar only. "Afinação" is on guitar and viola: viola shows "Cebolão em D", with values `default`, `1/2`, `1`.
- **Lists and URLs.** The site honours `?key=C` (an absolute key), which lists use (`?instrument=…&key=E`, `remember-chord-shapes` design). It also honours `?keyShape=`, `?capo=` and `?tuning=` on load.
- **Nothing is stored.**
  - `localStorage["CifraClub@ChordSettings"]` holds `diagrams`, `tabs`, `rhythm`, `left`, `instrument`, `fontSize` and more, but no key, capo or tuning.
  - `cc_song_settings` holds only `chordMode`, and `chords_<artist>_<song>` stays `[]`.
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
- **Same item.** It is the per-song sync item from `remember-chord-shapes` D3, `shapes:/<artist>/<song>/`, with a new field `k` next to `i` (shapes). `k` is keyed by version, then instrument:
  `{ u, i: { guitar: { Bm: "…" } }, k: { "": { guitar: { key: 1, capo: "2", tuning: "1/2" } }, "simplificada.html": { guitar: { capo: "none" } } } }`.
  - The version is the path after `/<artist>/<song>/`, and `""` is the main page.
  - A field is absent at the page's default.
  - An item with neither shapes nor key settings is removed.
- **Values are the site's own.**
  - `key` is the `keyShape` offset, normalised to −5…6.
  - `capo` and `tuning` are the radio values.
  - Per version, an offset is exact. And these are the values the site's controls and URL already use, so there's no name to parse ("Bb" vs "A#").
- **Per version (Felipe's choice, 2026-11-29).** Versions are arranged in their own keys and capos (see Context), so a key chosen for one says nothing about another. Shapes stay per song (chord names carry across versions).
- **Why keep the `shapes:` prefix.** Renaming it would mean migrating synced data on every device. The prefix is internal; the code calls the item "song settings".
- **Per instrument.** As shapes are (Felipe's choice, 2026-11-29). A setting the instrument's sidebar lacks is never stored for it.

### D3. Drive the sidebar, never the URL
- **Applying.** Through the site's own controls, as the split and shapes are (`remember-column-split` D1).
  - **Key.** Press `#key`'s "Aumentar tom" or "Diminuir tom" until the current offset equals the remembered `key`, one press at a time, each waiting for the URL's `keyShape` to change, at most 6 presses.
  - **Capo and tuning.** Open `#capo` or `#tuning`, click the radio with the remembered value, and wait for the URL parameter.
- **Collapsed sidebar** (Felipe's call, 2026-11-29). With the sidebar collapsed ("Ocultar menu"), `#key` is one button with no "Tom" buttons, and the key menu opens only on a real click (script clicks and synthetic pointer or hover events were all tried live). That menu sets the key through Next.js's router (`window.next.router.replace` with `keyShape`), which re-renders the song without a reload (checked live: D → B, chords B E F#). The content script can't reach the page's `window`, so `page-bridge.js` runs in the page's world (manifest `world: "MAIN"`) and does exactly that when the content script dispatches `cbu:set-key-shape` with the number of half steps. Nothing opens or expands. It is used only when the buttons are missing. Without the router, it times out and the key is skipped (spec "Fail quietly").
- **Reading state.** The current state is read from the page's URL parameters (`keyShape`, `capo`, `tuning`): the site's own record of it, and the only place that says what the page's default is (the parameter is absent).
- *Alternative: write the parameters into the URL and reload.* Rejected: a reload flashes the song, and the extension would be setting the site's state behind its controls.

### D4. Learning from the resulting state
- **When.** A capture-phase listener records a trusted `click` on `#key`'s buttons or on a `capo`/`tuning` radio (or its label). `change` doesn't count: it is trusted even after the extension's own clicks.
- **What.** Then the extension waits for the URL to change (up to 1 s) and reads `keyShape`, `capo` and `tuning`. An absent parameter forgets that setting; a present one is stored.
- **Why read state instead of decoding clicks.** One read path for learning and for checking an apply. And a click that the site turns down learns nothing wrong.
- **Own clicks.** The extension's clicks are untrusted, so they are never learned.

### D5. Order and reveal
- **Sequence.** Split → tuning → key → capo → shapes → reveal (`onReady`).
  - Tuning, then key, then capo, so every step reads and writes one URL parameter.
  - Shapes last, because their chord names depend on the key (`chord-shape-memory`, "Missing chords and shapes are skipped").
- **Shared hiding.** It uses the same `data-cbu-pending` / `data-cbu-applying` hiding as the split and shapes, extended to the "Capotraste" and "Afinação" popovers. Scroll and focus are restored.
- **Never in the user's way.** Key settings are not applied while one of the site's menus is open, unless the extension opened it (`remember-chord-shapes` D7).

### D6. Lists
- **The list owns the key.** When the URL has a `key` parameter (list mode), the extension neither applies nor learns the key. A key change there belongs to the list.
- **Capo and tuning.** They are still learned and applied.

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

- [The site renames its URL parameters] → They live only in `site.js`. If they're missing, nothing is learned, and an apply times out and leaves the page as rendered.
- [Sidebar rows differ per instrument] → Settings are per instrument, and a missing row is skipped.
- [More clicks before reveal] → A key change of up to 6 presses plus two menus adds ~0.5–1 s, only on songs with remembered settings. Accepted, like shapes.
- [Another synced device still on 2.1 rewrites a song's item when it learns a shape, and drops `k`] → Short-lived: Chrome updates extensions within days. The 2.1 parser treats an item with only `k` as empty and leaves it alone, so only songs whose shapes are changed on a 2.1 device lose their key settings.
- [The shared cap] → Songs with only a capo now compete with songs with shapes for 400 slots. Accepted: 400 songs is far beyond a player's repertoire.

## Migration Plan

- **Shipping.** 2.2.0 through `dev` → `test` → `main`.
- **Existing data.** Shape items without `k` stay valid; no migration.
- **Rollback.** 2.1 ignores the unknown `k` field: its parser reads only `u` and `i`. Keep that true in a test.
