# song-display-memory Specification

## Purpose
Remembers the song-page display settings Cifra Club forgets between songs (the column split and the column height and width) and puts them back on every song, using the site's own controls.

## Requirements

### Requirement: Learn the column split from the site's menu
The extension SHALL remember the option the user picks in the site's "Dividir em colunas" menu: "Não dividir", "Dividir na tela normal" or "Dividir em tela cheia". Only the user's own picks count; changes the extension makes itself are never learned.

#### Scenario: User picks a split
- **WHEN** the user opens "Dividir em colunas" on a song and picks "Dividir na tela normal"
- **THEN** the extension remembers "Dividir na tela normal"

#### Scenario: User turns the split off
- **WHEN** the user picks "Não dividir" on a song shown in columns
- **THEN** that song goes back to one column at once, the extension remembers "Não dividir", and stops splitting songs

#### Scenario: The extension's own change
- **WHEN** the extension applies the remembered split on a new song
- **THEN** what is remembered does not change

### Requirement: Learn the column height and width
The extension SHALL remember the "Altura da coluna" and "Largura da coluna" percentages the user sets in the same menu.

#### Scenario: User makes columns taller
- **WHEN** the user presses the plus button next to "Altura da coluna" and it shows 100%
- **THEN** the extension remembers a column height of 100%

### Requirement: Re-apply on every song page
When the remembered split is not "Não dividir", the extension SHALL apply it, with the remembered height and width, on every song page: when a song page loads and whenever the site moves to another song without reloading.

#### Scenario: Opening a song in a new tab
- **WHEN** "Dividir na tela normal" is remembered and the user opens a song page
- **THEN** the song shows in columns at the remembered height and width without the user opening the menu

#### Scenario: Moving to another song inside the site
- **WHEN** the user clicks another song from a song page and the site shows it without reloading
- **THEN** the new song shows in columns at the remembered height and width

#### Scenario: Nothing remembered yet
- **WHEN** the user has never picked a split
- **THEN** the extension changes nothing on the page

### Requirement: Both Cifra Club sites
The extension SHALL work the same on www.cifraclub.com.br and www.cifraclub.com, and SHALL use one set of remembered settings for both.

#### Scenario: Picked on one site, applied on the other
- **WHEN** the user picks "Dividir na tela normal" on www.cifraclub.com.br and then opens a song on www.cifraclub.com
- **THEN** that song shows in columns

### Requirement: Apply quietly
The extension SHALL apply the remembered settings without showing the site's menu, SHALL never show a song in one column before its split when moving between songs, and SHALL leave the menu closed and the page scrolled where it was.

#### Scenario: Applying on load
- **WHEN** the extension applies the split on a song page
- **THEN** the "Dividir em colunas" menu never appears on screen and is closed afterwards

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

### Requirement: Full-screen split without full screen
Because a browser only enters full screen in response to the user's own click or key, the extension SHALL apply a remembered "Dividir em tela cheia" as "Dividir na tela normal" and SHALL keep "Dividir em tela cheia" as the remembered choice.

#### Scenario: Remembered full-screen split
- **WHEN** "Dividir em tela cheia" is remembered and the user opens a song
- **THEN** the song shows in columns in the normal window and the extension still remembers "Dividir em tela cheia"

### Requirement: Restore defaults forgets
When the user presses the site's "Restaurar padrões", the extension SHALL forget the remembered split, height and width.

#### Scenario: Restoring the site's defaults
- **WHEN** the user presses "Restaurar padrões"
- **THEN** the next song opens without a split

### Requirement: Notice when a choice is saved
When the user changes the column split, or the column height or width, the extension SHALL confirm it on the page with a short notice that looks and behaves like the site's own "Ajustes salvos em todas as cifras." notice (same place, look, close button and 5-second countdown). It SHALL show nothing for its own changes, while paused, or for "Restaurar padrões".

#### Scenario: User picks a split
- **WHEN** the user picks "Dividir na tela normal"
- **THEN** a notice says "Colunas salvas em todas as cifras." and disappears after 5 seconds

#### Scenario: User turns the split off
- **WHEN** the user picks "Não dividir"
- **THEN** a notice says "Sem colunas em todas as cifras."

#### Scenario: User adjusts the columns several times
- **WHEN** the user presses the height and width buttons several times in a row
- **THEN** one notice says "Tamanho das colunas salvo."

#### Scenario: Closing the notice
- **WHEN** the user presses the notice's close button
- **THEN** it goes away at once

#### Scenario: The extension applies the split
- **WHEN** the extension applies the remembered split on a new song
- **THEN** no notice appears

### Requirement: Popup
The toolbar popup SHALL show what is remembered in the site's own words, explain where to change it, and let the user pause the extension or forget what it remembered.

#### Scenario: Something remembered
- **WHEN** the user opens the popup with "Dividir na tela normal" at 100% height and 80% width remembered
- **THEN** it shows "Dividir na tela normal", "Altura 100%" and "Largura 80%"

#### Scenario: Pausing
- **WHEN** the user switches the extension off in the popup
- **THEN** songs open as the site shows them and nothing new is learned until it is switched back on

#### Scenario: Forgetting
- **WHEN** the user presses "Esquecer" in the popup
- **THEN** nothing is remembered and the next song opens as the site shows it

### Requirement: Settings follow the Chrome profile
The extension SHALL store the remembered settings in the user's Chrome profile storage, synced across the profile's devices when Chrome sync is on, and SHALL keep them across browser restarts.

#### Scenario: Next day
- **WHEN** the user closes Chrome and opens a song the next day
- **THEN** the remembered split is applied

### Requirement: Privacy and permissions
The extension SHALL ask only for storage and access to www.cifraclub.com.br and www.cifraclub.com, SHALL store nothing but the remembered settings and the on/off switch, and SHALL send nothing anywhere.

#### Scenario: Installing
- **WHEN** the user installs the extension
- **THEN** Chrome asks only for access to data on www.cifraclub.com.br and www.cifraclub.com

### Requirement: Never break the page
When the site's controls cannot be found or do not respond, the extension SHALL leave the page as the site rendered it and SHALL try again on the next song.

#### Scenario: Site markup changed
- **WHEN** Cifra Club renames the "Dividir em colunas" control
- **THEN** songs show as the site renders them and no error appears to the user

#### Scenario: Extension reloaded or updated under an open tab
- **WHEN** the extension is reloaded, updated or removed while a Cifra Club tab stays open
- **THEN** the copy running in that tab stops without errors and leaves the page as the site renders it, until the tab is reloaded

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
