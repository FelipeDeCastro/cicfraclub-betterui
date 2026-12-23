# song-text-size Specification Delta

## ADDED Requirements

### Requirement: Remember the text size per song
The extension SHALL remember the size the user sets in the site's "Texto" for that song, apply it out of sight whenever the song opens, in a tab and in the side panel, and confirm a change with a notice.

#### Scenario: Coming back to a song
- **WHEN** the user sets 135% on a song, opens others and comes back
- **THEN** the song shows at 135%

### Requirement: One song's size never spreads
Songs without a size of their own SHALL show at the size songs had before the user's first pick.

#### Scenario: Next song
- **WHEN** the user enlarges one song and opens another
- **THEN** the other shows at the usual size

#### Scenario: Never used
- **WHEN** the user has never changed "Texto" with the extension on
- **THEN** the extension leaves the text size alone

### Requirement: Keys for the text size
On a song, in a tab of any width and in the side panel, "+" (or "=") and "-" SHALL make the song's text one step of the site's larger or smaller, with the focus on the page, on the panel, or on Spotify in the same window as the panel, and the size SHALL be remembered as any other pick. The keys SHALL do nothing with Cmd, Ctrl or Alt, while typing in a field, or while paused.

#### Scenario: From Spotify
- **WHEN** a song is open in the panel and the user presses "+" on Spotify
- **THEN** the song's text grows one step, Spotify stays as it is, and the size is saved for that song

#### Scenario: In a tab
- **WHEN** the user presses "+" on a song in a Cifra Club tab
- **THEN** the song's text grows one step and the size is saved for that song

#### Scenario: Chrome's zoom
- **WHEN** the user presses Cmd and "+"
- **THEN** Chrome zooms as always and the song's text keeps its size
