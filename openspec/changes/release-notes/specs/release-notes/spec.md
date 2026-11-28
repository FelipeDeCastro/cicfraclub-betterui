# Spec Delta

## Purpose

Tells users what's new after the extension updates, once and without getting in their way: a badge, a card in the popup, a one-time card on the first song page, and a "Novidades" page they can open.

## ADDED Requirements

### Requirement: News only after an update into a release with news
When Chrome updates the extension from a version older than the release that carries news (2.1.0) to that release, the extension SHALL mark the release's news as unseen. The news is the same for everyone: the release's fixed list of features. A fresh install, a reinstall, or an update between versions without news SHALL show nothing.

#### Scenario: Updating from 1.x
- **WHEN** Chrome updates the extension from 1.0.10 to 2.1.0
- **THEN** the news lists the column split memory, smooth song changes, notices and chord shapes

#### Scenario: Reloading the same version
- **WHEN** the extension is reloaded or updated without changing to a release with news
- **THEN** no badge and no news card appear

#### Scenario: Fresh install
- **WHEN** the user installs the extension for the first time
- **THEN** no badge and no news card appear

### Requirement: Badge until the popup is opened
While news is unseen, the toolbar icon SHALL show a short badge ("Novo"/"New"). Opening the popup SHALL clear it.

#### Scenario: Opening the popup
- **WHEN** the badge shows and the user opens the popup
- **THEN** the badge disappears and stays gone

### Requirement: Card in the popup
While news is unseen, the popup SHALL open with a card at its top that lists the new features in one line each, with "Ver tudo" (opens the "Novidades" page) and "Entendi" (dismisses the card for good).

#### Scenario: Dismissing in the popup
- **WHEN** the user presses "Entendi"
- **THEN** the card is gone, also on the next opening, and the page card won't appear either

### Requirement: One-time card on the first song page
While news is unseen, the first song page the user opens SHALL show a card in the site's notice style once the song is shown. It SHALL never cover the chords, and it SHALL offer:
- "Experimentar agora", which opens the site's "Dividir em colunas" menu;
- "Ver tudo";
- a close button.

After any of these, the card SHALL never appear again.

#### Scenario: First song after the update
- **WHEN** the user opens a song after the update
- **THEN** a card lists what's new and offers to try it, without covering the chords

#### Scenario: Trying it now
- **WHEN** the user presses "Experimentar agora"
- **THEN** the card closes and the site's "Dividir em colunas" menu opens, so the user picks a split themselves

#### Scenario: Next songs
- **WHEN** the user has closed the card and opens another song
- **THEN** no card appears

### Requirement: "Novidades" page
The extension SHALL include a "Novidades" page, in the browser's language (pt-BR or en), with a section per feature: what it does, an image or short looping clip, and how to use it in up to three steps, plus a link to rate the extension in the Chrome Web Store. It SHALL open only when the user asks ("Ver tudo"), in a new tab.

#### Scenario: Ver tudo
- **WHEN** the user presses "Ver tudo" in the popup or the page card
- **THEN** the "Novidades" page opens in a new tab, and the news counts as seen

### Requirement: Never intrusive
The extension SHALL NOT open tabs on its own, SHALL NOT show system notifications, SHALL NOT ask for new permissions for this, and SHALL send nothing anywhere. Clips SHALL not play under reduced motion.

#### Scenario: After the update
- **WHEN** Chrome updates the extension
- **THEN** no tab opens and no system notification appears; only the badge changes
