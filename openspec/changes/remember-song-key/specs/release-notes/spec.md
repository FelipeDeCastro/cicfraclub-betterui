# Spec Delta

## MODIFIED Requirements

### Requirement: One-time card on the first song page
While news is unseen, the first song page the user opens SHALL show a card in the site's notice style once the song is shown. It SHALL never cover the chords, and it SHALL offer:
- "Experimentar agora", which opens the site's own control for the release's main feature (for 2.2, the "Capotraste" menu). It is left out when the page has no such control (on ukulele, for example);
- "Ver tudo";
- a close button.

After any of these, the card SHALL never appear again.

#### Scenario: First song after the update
- **WHEN** the user opens a song after the update
- **THEN** a card lists what's new and offers to try it, without covering the chords

#### Scenario: Trying it now
- **WHEN** the user presses "Experimentar agora" after updating to 2.2
- **THEN** the card closes and the site's "Capotraste" menu opens, so the user picks a capo themselves

#### Scenario: Nothing to try on this page
- **WHEN** the first song page after the update is shown for ukulele, which has no "Capotraste"
- **THEN** the card offers only "Ver tudo" and the close button

#### Scenario: Next songs
- **WHEN** the user has closed the card and opens another song
- **THEN** no card appears
