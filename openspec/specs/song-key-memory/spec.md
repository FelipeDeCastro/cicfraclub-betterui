# song-key-memory Specification

## Purpose
Remembers the key ("Tom"), capo ("Capotraste") and tuning ("Afinação") the user sets on a version of a song through Cifra Club's sidebar, and puts them back every time that version is shown. The site itself forgets them.

## Requirements

### Requirement: Learn key, capo and tuning from the sidebar
When the user changes the key with the sidebar's "Tom" buttons, or picks an option in its "Capotraste" or "Afinação" menu, the extension SHALL remember the resulting key, capo and tuning for that version of the song (the main page, "Simplificada", …) and the instrument shown. Only the user's own changes count; changes the extension makes itself are never learned. The column menu's height and width buttons are not key changes, even though the site labels them the same way.

#### Scenario: User transposes a song
- **WHEN** on "Three Little Birds" (guitar, original key A) the user presses "Aumentar tom" once, so the song shows in Bb
- **THEN** the extension remembers the key Bb for that version on guitar

#### Scenario: User sets a capo
- **WHEN** the user picks "2ª casa" in "Capotraste"
- **THEN** the extension remembers capo on the 2nd fret for that version and instrument

#### Scenario: User sets a tuning
- **WHEN** the user picks "1/2 tom abaixo" in "Afinação"
- **THEN** the extension remembers that tuning for that version and instrument

#### Scenario: Column height changed
- **WHEN** the user presses the "Altura da coluna" buttons in the "Dividir em colunas" menu
- **THEN** no key is learned

### Requirement: Back to the site's default forgets it
When the user brings a setting back to what that page opens with (its original key, its own capo, which is not always "Sem capotraste", or its own tuning), the extension SHALL forget that setting for that version and instrument and keep the others.

#### Scenario: Capo removed
- **WHEN** a capo on the 2nd fret and the key Bb are remembered, and the user picks "Sem capotraste"
- **THEN** the capo is forgotten and the key Bb stays remembered

#### Scenario: A version that opens with a capo
- **WHEN** a "Simplificada" version opens with "Capotraste: 2ª casa" and the user picks "Sem capotraste"
- **THEN** the extension remembers "Sem capotraste" for that version

### Requirement: Re-apply on every visit to the song
Whenever a version with a remembered key, capo or tuning is shown (a fresh load, in-site navigation, or the list bar), the extension SHALL apply them through the site's own controls before the song is revealed, and before any remembered chord shapes.

#### Scenario: Coming back to the song
- **WHEN** the key Bb and a capo on the 2nd fret are remembered for "Three Little Birds" on guitar, and the user opens it again
- **THEN** the song appears with "Tom: C (com forma de Bb)" and "Capotraste: 2ª casa"

#### Scenario: Versions keep their own settings
- **WHEN** the key Bb is remembered for a song's main version, and the user opens its "Simplificada" version, which is arranged in another key
- **THEN** the "Simplificada" version is shown as the site opens it, or with its own remembered settings

#### Scenario: Shapes after a remembered key
- **WHEN** the key Bb and a shape for the chord D# are remembered for a song
- **THEN** the song is first shown in Bb, and then the D# shape is applied

### Requirement: Settings belong to an instrument
The extension SHALL keep key, capo and tuning separately per instrument and SHALL apply only those remembered for the instrument shown. A setting the instrument's sidebar doesn't offer (the site shows a capo only for guitar, and a tuning only for guitar and viola caipira) is never learned or applied for it.

#### Scenario: Same song on ukulele
- **WHEN** a key, capo and tuning are remembered for a song on guitar, and the song is shown for ukulele
- **THEN** the ukulele page is left as the site shows it

### Requirement: A list's own key wins
When a song is opened from a list ("repertório") whose page sets its own key, the extension SHALL leave the key to the list: it SHALL NOT apply a remembered key there, and SHALL NOT learn key changes made there, which belong to the list. It still learns and applies capo and tuning.

#### Scenario: Song in a list in E
- **WHEN** the key Bb is remembered for a song and the user opens it from a list that has it in E
- **THEN** the song is shown in E, and Bb stays remembered

### Requirement: Fail quietly
When a remembered key, capo or tuning can't be applied (a control is missing, the menu doesn't offer the remembered option, or the site doesn't respond in time), the extension SHALL leave that setting as the site shows it, keep what is remembered, still apply the other settings, and reveal the song.

#### Scenario: Tuning no longer offered
- **WHEN** the remembered tuning is not among the "Afinação" options on the page
- **THEN** the tuning is left as the site shows it, and the remembered key and capo are still applied

### Requirement: Apply out of sight
The extension SHALL apply key, capo and tuning without showing the site's menus, and SHALL leave them closed and the page where the user was scrolled.

#### Scenario: Applying a capo
- **WHEN** the extension sets a remembered capo
- **THEN** the "Capotraste" menu never appears on screen and is closed afterwards
