# Proposal

## Why

Cifra Club forgets the key ("Tom"), capo ("Capotraste") and tuning ("Afinação") you set on a song. A live check on 2026-11-29 (signed in, desktop Chrome, "Three Little Birds") showed it. A key change and a capo were kept only in the page's URL (`?keyShape=1&capo=2`), and nothing went to storage. Reopening the song brought back the original key, "Sem capotraste" and "Padrão" tuning. The same check found that every other sidebar setting is already kept for all songs: "Texto" (the site says "Ajustes salvos em todas as cifras"), "Tablaturas", "Batidas", "Diagramas", left-handed mode and the instrument. Key, capo and tuning are the settings left to remember, and a player sets them once per song: to sing in their own range, or to match a recording.

## What Changes

- Remember, per version of a song (main, "Simplificada", …) and per instrument, the key, capo and tuning the user sets through the site's own sidebar controls. Versions are often arranged in another key or with their own capo, so each keeps its own settings (Felipe's choice, 2026-11-29).
- Re-apply them whenever that version is shown again: a fresh load, in-site navigation or the list bar. They are applied through the same controls, out of sight, before the song fades in, and before the remembered chord shapes, whose chord names depend on the key.
- Setting a version back to what the page opens with (its original key, capo and tuning) forgets that setting.
- When a song is opened from a list ("repertório") that sets its own key, the list's key wins.
- The key, capo and tuning share one memory with the chord shapes: one 400-song cap (least recently used forgotten first), and one line and one forget button in the popup ("Ajustes lembrados em N músicas" / "Esquecer ajustes"). These replace the shapes-only line. The pause switch covers them too.
- Works on www.cifraclub.com.br and www.cifraclub.com.

## Capabilities

### New Capabilities
- `song-key-memory`: which key, capo and tuning are remembered (per version of a song and instrument), how they are learned from the site's sidebar, when and how they are re-applied, and when a list's own key wins.

### Modified Capabilities
- `chord-shape-memory`: its cap and popup requirements become the shared "song settings" memory. Shapes and key settings count toward one 400-song cap, and one popup line and button cover both.
- `release-notes`: the page card's "Experimentar agora" opens the control of the release's main feature ("Capotraste" for 2.2) instead of always "Dividir em colunas", and is left out where the page lacks it.
## Impact

- `site.js` gains hooks for the sidebar's "Tom" steppers (scoped to the sidebar, because the column menu's steppers reuse the "Diminuir tom"/"Aumentar tom" labels), the "Capotraste" and "Afinação" menus, and the "Tom: X (com forma de Y)" line. The fixture and fake site gain them too.
- A new module learns and applies key settings. The controller order becomes split → tuning → key → capo → shapes → reveal.
- The per-song sync item from `remember-chord-shapes` gains the key settings next to the shapes. Same keys, cap and eviction; existing data needs no migration.
- Popup: the shapes line becomes the shared "Ajustes" line; new and changed pt_BR/en messages.
- Version 2.2.0. The release notes (`NEWS`), the store listing and the README gain key, capo and tuning.
