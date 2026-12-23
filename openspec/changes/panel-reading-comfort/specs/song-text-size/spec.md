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
