# song-display-memory Specification Delta

## MODIFIED Requirements

### Requirement: Apply quietly
The extension SHALL apply the remembered settings without showing the site's menu, SHALL never show a song in one column before its split when moving between songs, and SHALL leave the menu closed. The page SHALL be left where the site brings the columns into view, or where the user has scrolled it.

#### Scenario: Applying on load
- **WHEN** the extension applies the split on a song page
- **THEN** the "Dividir em colunas" menu never appears on screen and is closed afterwards, and the columns are in view

#### Scenario: The user has already scrolled
- **WHEN** the user scrolls before the split is applied
- **THEN** the page stays where they scrolled it

#### Scenario: Moving to another song without a jump
- **WHEN** "Dividir na tela normal" is remembered and the user moves to another song inside the site
- **THEN** the new song's chords appear already in columns, fading in, without first showing in one column or with the previous song's split

#### Scenario: Next song from a list
- **WHEN** "Dividir na tela normal" is remembered and the user presses the next or previous song button in the list bar
- **THEN** the current song (title, diagrams and chords) fades out while the next one loads, and the next one fades in already in columns, while the sidebar stays still and visible

#### Scenario: Link opened in a new tab
- **WHEN** the user opens a song link in a new tab (with a modifier key or a new-tab link)
- **THEN** the current song stays as it is

#### Scenario: The split can't be applied
- **WHEN** the site never lets the extension apply the split on a song
- **THEN** the song's chords are shown as the site renders them
