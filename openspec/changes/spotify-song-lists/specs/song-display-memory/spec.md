# song-display-memory Specification Delta

## MODIFIED Requirements

### Requirement: Re-apply on every song page
When the remembered split is not "Não dividir", the extension SHALL apply it, with the remembered height and width, on every song page: when a song page loads and whenever the site moves to another song without reloading. In the extension's own side panel the split SHALL follow the layout the site shows there: while the panel is too narrow for the site's column menu, the split SHALL be neither applied nor learned; once it is wide enough for that menu, the split SHALL be applied and learned as on any song page, also when the user resizes the panel.

#### Scenario: Opening a song in a new tab
- **WHEN** "Dividir na tela normal" is remembered and the user opens a song page
- **THEN** the song shows in columns at the remembered height and width without the user opening the menu

#### Scenario: Moving to another song inside the site
- **WHEN** the user clicks another song from a song page and the site shows it without reloading
- **THEN** the new song shows in columns at the remembered height and width

#### Scenario: Nothing remembered yet
- **WHEN** the user has never picked a split
- **THEN** the extension changes nothing on the page

#### Scenario: Song in a narrow side panel
- **WHEN** "Dividir na tela normal" is remembered and a song opens in the extension's side panel at its usual width
- **THEN** it shows as the site renders that width, in one column, and the remembered split doesn't change

#### Scenario: Song in a widened side panel
- **WHEN** "Dividir na tela normal" is remembered and the user widens the side panel until the site shows "Dividir em colunas"
- **THEN** the song shows in columns at the remembered height and width

### Requirement: Privacy and permissions
On install or update, the extension SHALL ask only for storage and access to www.cifraclub.com.br and www.cifraclub.com. It SHALL keep nothing but the remembered settings, its switches and whether the news was seen, and SHALL send nothing anywhere. The one exception is opt-in: a user who turns on chords in Spotify's lists also grants access to open.spotify.com and Cifra Club's search, with what is sent and kept limited by the `spotify-song-lists` capability.

#### Scenario: Installing
- **WHEN** the user installs the extension
- **THEN** Chrome asks only for access to data on www.cifraclub.com.br and www.cifraclub.com

#### Scenario: Spotify lists never turned on
- **WHEN** the user has not turned on chords in Spotify's lists
- **THEN** the extension has no access to Spotify and sends nothing anywhere
