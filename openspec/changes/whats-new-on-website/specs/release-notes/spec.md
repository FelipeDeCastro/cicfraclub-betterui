# release-notes Specification Delta

## MODIFIED Requirements

### Requirement: Card in the popup
While news is unseen, the popup SHALL open with a card at its top that lists the new features in one line each, with "Ver tudo" (opens the website's release history) and "Entendi" (dismisses the card for good).

#### Scenario: Dismissing in the popup
- **WHEN** the user presses "Entendi"
- **THEN** the card is gone, also on the next opening, and the page card won't appear either

### Requirement: One-time card on the first song page
While news is unseen, the first song page the user opens SHALL show a card in the site's notice style once the song is shown. It SHALL never cover the chords, and it SHALL offer:
- "Experimentar agora", which opens the website's release history at this release, which explains how to turn the feature on;
- "Ver tudo";
- a close button.

After any of these, the card SHALL never appear again. It SHALL never appear in the extension's side panel.

#### Scenario: First song after the update
- **WHEN** the user opens a song after the update
- **THEN** a card lists what's new and offers to try it, without covering the chords

#### Scenario: Trying it now
- **WHEN** the user presses "Experimentar agora"
- **THEN** the card closes and the release history opens in a new tab at this release, and nothing is turned on

#### Scenario: Next songs
- **WHEN** the user has closed the card and opens another song
- **THEN** no card appears

#### Scenario: First song opens in the side panel
- **WHEN** news is unseen and the first song opens in the side panel
- **THEN** no card appears there, and it still appears on the first ordinary song page

### Requirement: "Novidades" page
"Novidades" SHALL be the release history on the website, https://cfbetterui.decastrofelipe.com/novidades in Portuguese and /en/whats-new in English, matching the language the extension is shown in. It SHALL open only when the user asks, in a new tab. The extension SHALL NOT ship its own copy.

#### Scenario: Ver tudo
- **WHEN** the user presses "Ver tudo" in the popup or the page card
- **THEN** the release history opens in a new tab, and the news counts as seen

#### Scenario: English
- **WHEN** the extension is shown in English and the user asks for the news
- **THEN** the English release history opens

### Requirement: Never intrusive
The extension SHALL NOT open tabs on its own, SHALL NOT show system notifications, SHALL NOT ask for new permissions for this, and SHALL send nothing anywhere.

#### Scenario: After the update
- **WHEN** Chrome updates the extension
- **THEN** no tab opens and no system notification appears; only the badge changes

## ADDED Requirements

### Requirement: Permanent link in the popup
The popup SHALL always offer a "Novidades" ("What's new") link that opens the website's release history, whether or not there is unseen news.

#### Scenario: No unseen news
- **WHEN** the user opens the popup with no news and presses "Novidades"
- **THEN** the release history opens in a new tab
