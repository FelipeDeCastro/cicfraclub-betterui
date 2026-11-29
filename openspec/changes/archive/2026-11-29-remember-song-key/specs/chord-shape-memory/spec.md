# Spec Delta

## MODIFIED Requirements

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
