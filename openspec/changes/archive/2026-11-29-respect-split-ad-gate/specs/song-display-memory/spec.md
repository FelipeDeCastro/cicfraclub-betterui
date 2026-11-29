# Spec Delta

## ADDED Requirements

### Requirement: Apply only when the site lets the split through
The extension SHALL pick the remembered split only when Cifra Club will show it without asking for anything: the user's account is a subscriber, or the site's 24-hour pass from a watched ad is active. Otherwise it SHALL leave the song as the site renders it and SHALL not open the site's "Dividir em colunas" menu.

#### Scenario: Free account without the pass
- **WHEN** "Dividir na tela normal" is remembered and a signed-in user without a subscription or an active pass opens a song
- **THEN** the song shows as the site renders it, and no ad prompt appears

#### Scenario: Signed out
- **WHEN** "Dividir na tela normal" is remembered and a signed-out user opens a song
- **THEN** the song shows as the site renders it, and no sign-in prompt appears

#### Scenario: After watching the site's ad
- **WHEN** the user watched the site's ad within the last 24 hours and opens another song
- **THEN** the song shows in columns at the remembered height and width

#### Scenario: The pass runs out
- **WHEN** the 24 hours of the site's pass are over and the user opens a song
- **THEN** the song shows as the site renders it, and no ad prompt appears

#### Scenario: Subscriber
- **WHEN** "Dividir na tela normal" is remembered and a subscriber opens a song
- **THEN** the song shows in columns at the remembered height and width

### Requirement: Wait for the site to know a subscriber
On a full page load, the extension SHALL pick the remembered split for a subscriber only after the site has finished checking the subscription, so the site never asks a subscriber for an ad. While it waits, the song SHALL show as the site renders it.

#### Scenario: Subscriber reloads a song
- **WHEN** a subscriber with "Dividir na tela normal" remembered reloads a song page
- **THEN** no ad prompt appears, and the song shows in columns once the site has checked the subscription

#### Scenario: The site never confirms the subscription
- **WHEN** the site's subscription check does not finish in time on a page load
- **THEN** the song shows as the site renders it and no prompt appears

### Requirement: Stop when the site asks for an ad
When the site answers the extension's pick with its ad or sign-in prompt instead of splitting, the extension SHALL stop trying on that page and SHALL leave the prompt exactly as the site shows it, never closing, hiding or answering it.

#### Scenario: The site asks anyway
- **WHEN** the extension picks the remembered split and the site shows its ad prompt instead
- **THEN** the extension picks nothing more on that page, the prompt stays as the site shows it, and the song shows as the site renders it

### Requirement: No saved notice for a split the site holds back
When the user picks a split and the site asks for an ad or a sign-in instead of splitting, the extension SHALL still remember the pick and SHALL show its "Colunas salvas em todas as cifras." notice only if the song actually splits.

#### Scenario: User's pick meets the ad prompt
- **WHEN** a user without a subscription or pass picks "Dividir na tela normal" and the site shows its ad prompt
- **THEN** the extension remembers "Dividir na tela normal" and shows no notice

#### Scenario: User watches the ad
- **WHEN** the user then watches the ad and the song splits
- **THEN** the next song the user opens within 24 hours shows in columns

### Requirement: Popup explains a held-back split
When the user opens the popup on a Cifra Club song tab where a remembered split is held back by the site, the popup SHALL say that Cifra Club asks for an ad or a subscription to split in columns, that one ad unlocks it for 24 hours, and that the extension then applies the remembered split on every song in that time.

#### Scenario: Popup on a held-back song
- **WHEN** "Dividir na tela normal" is remembered, the site holds the split back on the active song tab, and the user opens the popup
- **THEN** the popup shows the explanation next to the remembered split

#### Scenario: Popup elsewhere
- **WHEN** the user opens the popup on a tab that is not a Cifra Club song, or where the split is applied
- **THEN** the popup shows no explanation
