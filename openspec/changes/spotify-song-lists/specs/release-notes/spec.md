# release-notes Specification Delta

## MODIFIED Requirements

### Requirement: News only after an update into a release with news
When Chrome updates the extension from a version older than the release that carries news (2.3.0) to that release, the extension SHALL mark the release's news as unseen. The news is the same for everyone: the release's fixed list of features. A fresh install, a reinstall, or an update between versions without news SHALL show nothing.

#### Scenario: Updating from 1.x
- **WHEN** Chrome updates the extension from 1.0.10 to 2.3.0
- **THEN** the news lists chords in Spotify's lists

#### Scenario: Updating from 2.2
- **WHEN** Chrome updates the extension from 2.2.2 to 2.3.0
- **THEN** the news lists chords in Spotify's lists, without turning the feature on

#### Scenario: Reloading the same version
- **WHEN** the extension is reloaded or updated without changing to a release with news
- **THEN** no badge and no news card appear

#### Scenario: Fresh install
- **WHEN** the user installs the extension for the first time
- **THEN** no badge and no news card appear

### Requirement: One-time card on the first song page
While news is unseen, the first song page the user opens SHALL show a card in the site's notice style once the song is shown. It SHALL never cover the chords, and it SHALL offer:
- "Experimentar agora", which opens the "Novidades" page at the section that explains how to turn the feature on;
- "Ver tudo";
- a close button.

After any of these, the card SHALL never appear again. It SHALL never appear in the extension's side panel.

#### Scenario: First song after the update
- **WHEN** the user opens a song after the update
- **THEN** a card lists what's new and offers to try it, without covering the chords

#### Scenario: Trying it now
- **WHEN** the user presses "Experimentar agora"
- **THEN** the card closes and the "Novidades" page opens in a new tab, and nothing is turned on

#### Scenario: Next songs
- **WHEN** the user has closed the card and opens another song
- **THEN** no card appears

#### Scenario: First song opens in the side panel
- **WHEN** news is unseen and the first song opens in the side panel
- **THEN** no card appears there, and it still appears on the first ordinary song page
