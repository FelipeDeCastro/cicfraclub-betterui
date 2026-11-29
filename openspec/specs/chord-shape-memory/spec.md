# chord-shape-memory Specification

## Purpose
Remembers the chord shapes the user picks on a song through Cifra Club's "Variar" picker and puts them back every time that song is shown, which the site itself does not do.

## Requirements

### Requirement: Learn a chord shape from the picker
When the user applies a shape with the site's "Variar" → "Aplicar", the extension SHALL remember that shape for that chord name, on that song, for the instrument shown. Only the user's own "Aplicar" counts.

#### Scenario: User applies another Bm shape
- **WHEN** on "She's Only Happy In The Sun" (guitar) the user picks the Bm shape `X 2 4 2 3 2` and presses "Aplicar"
- **THEN** the extension remembers Bm = `X 2 4 2 3 2` for that song on guitar

#### Scenario: The extension's own apply
- **WHEN** the extension re-applies a remembered shape
- **THEN** what is remembered does not change

### Requirement: Back to the default shape forgets it
When the user applies the site's default shape for a chord (the first one the picker offers), or uses the picker's "Restaurar" before "Aplicar", the extension SHALL forget that chord's shape for that song and instrument.

#### Scenario: Default shape applied
- **WHEN** the user applies the first shape the picker offers for Bm
- **THEN** no Bm shape is remembered for that song and instrument

### Requirement: Re-apply on every visit to the song
Whenever a song with remembered shapes is shown (fresh load, in-site navigation, list bar, or another version of the same song), the extension SHALL apply each remembered shape whose chord is on the page, before the song is revealed.

#### Scenario: Coming back to the song
- **WHEN** Bm = `X 2 4 2 3 2` is remembered for a song and the user opens it again
- **THEN** its Bm diagram shows `X 2 4 2 3 2` when the song appears

#### Scenario: Another version of the same song
- **WHEN** the user opens the song's "Simplificada" version, which also uses Bm
- **THEN** that version shows the remembered Bm shape

### Requirement: Shapes belong to an instrument
The extension SHALL keep shapes separately per instrument and SHALL apply only the shapes remembered for the instrument shown.

#### Scenario: Same song on ukulele
- **WHEN** a guitar Bm shape is remembered and the song is shown for ukulele
- **THEN** the ukulele diagrams are left as the site shows them

### Requirement: Missing chords and shapes are skipped
When a remembered chord is not on the page (for example after a key change), or the picker no longer offers the remembered shape, the extension SHALL leave that chord as the site shows it and keep what is remembered.

#### Scenario: Song transposed
- **WHEN** Bm is remembered and the user shows the song a tone up, so Bm is not in it
- **THEN** no shape is changed and Bm stays remembered for when it is back

### Requirement: Apply out of sight
The extension SHALL apply shapes without showing the site's chord picker, and SHALL leave the picker closed.

#### Scenario: Applying shapes
- **WHEN** the extension applies remembered shapes on a song
- **THEN** the chord picker never appears on screen and is closed afterwards

### Requirement: Shapes follow the profile, with a cap
The extension SHALL keep a song's settings (its chord shapes, and its key, capo and tuning from `song-key-memory`) together in the Chrome profile's synced storage, for up to 400 songs in all. When a new setting needs room beyond that (or beyond the storage's size limit), it SHALL forget the songs whose settings were used longest ago, and never fail to save the new one for lack of room.

#### Scenario: Another computer
- **WHEN** Chrome sync is on and the user opens the song on another computer with the extension
- **THEN** the remembered shapes, key, capo and tuning are applied there too

#### Scenario: Cap reached
- **WHEN** settings are remembered for 400 songs and the user applies a shape or changes the key on a new song
- **THEN** the song whose settings were used longest ago is forgotten and the new setting is remembered

#### Scenario: Shared cap
- **WHEN** one song has only a remembered capo and another has only chord shapes
- **THEN** both count toward the same 400 songs

### Requirement: Shapes in the popup
The popup SHALL say on how many songs settings (chord shapes, key, capo or tuning) are remembered and SHALL let the user forget all of them with one button. The pause switch SHALL stop learning and applying all of them.

#### Scenario: Forgetting shapes
- **WHEN** the user presses "Esquecer ajustes" in the popup
- **THEN** no chord shapes, keys, capos or tunings are remembered, and songs open as the site shows them

#### Scenario: Counting songs
- **WHEN** one song has a remembered shape and a remembered key, and another has only a remembered capo
- **THEN** the popup says settings are remembered on 2 songs
