# spotify-song-lists Specification

## Purpose
Opens a song's Cifra Club chords from any song list in the Spotify web player, next to Spotify, only for users who turn it on and only sending what they ask for.

## ADDED Requirements

### Requirement: Off until the user turns it on
The feature SHALL be off after an install or an update. The popup SHALL offer to turn it on and SHALL say, before Chrome's permission prompt appears, that it adds an icon to Spotify's lists and sends the title and artist of the songs the user opens to Cifra Club's search.

#### Scenario: Updating
- **WHEN** Chrome updates the extension to the release with this feature
- **THEN** Chrome asks for no new access, the extension stays enabled, and nothing changes on Spotify

#### Scenario: Turning it on
- **WHEN** the user turns the feature on in the popup and accepts Chrome's prompt
- **THEN** chord icons appear in Spotify tabs, including those already open

#### Scenario: Refusing access
- **WHEN** the user refuses Chrome's prompt
- **THEN** the feature stays off and everything else works as before

#### Scenario: After a later update or a browser restart
- **WHEN** the feature is on and the extension is updated or Chrome restarts
- **THEN** chord icons still appear without the user doing anything

### Requirement: Turning it off
The user SHALL be able to turn the feature off in the popup, which SHALL give up the access to Spotify. Removing that access in Chrome's settings SHALL have the same effect.

#### Scenario: Turning it off
- **WHEN** the user turns the feature off
- **THEN** the icons disappear, nothing more is searched, and Chrome no longer lists Spotify among the extension's sites

#### Scenario: Extension paused
- **WHEN** the user pauses the extension in the popup
- **THEN** no icons show and nothing is searched until it is switched back on; the page open in the panel stays, and the panel says the extension is paused when it is asked for a song

### Requirement: Chord icon on every song in a list
With the feature on, each song row in the Spotify web player's lists (playlists, radios, artist pages, albums, search results and the queue) SHALL show one chord icon that can be used with the keyboard and is named with the song's title. It SHALL NOT cover Spotify's text or controls.

#### Scenario: Opening a song's chords
- **WHEN** the user activates the icon on a song row
- **THEN** the side panel opens on that song, and Spotify neither plays the song nor changes page

#### Scenario: Scrolling a long list
- **WHEN** Spotify reuses a row for another song while the user scrolls
- **THEN** the icon opens the song the row shows now

#### Scenario: A podcast episode
- **WHEN** a row shows something without both a title and an artist
- **THEN** it has no icon

#### Scenario: The song playing
- **WHEN** a song is playing or paused in the web player
- **THEN** the now-playing bar shows the same chord icon, just before the lyrics button, and it opens that song; with no list behind it, the panel's previous and next have nothing to step through

### Requirement: Find the right song
The extension SHALL look for the song on Cifra Club by title and artist, ignoring additions such as "Remastered 2009", "Ao Vivo" or "feat.", and SHALL open the same song by the same artist when there is one.

#### Scenario: Title with an addition
- **WHEN** the user opens "Here Comes The Sun - Remastered 2009" by The Beatles
- **THEN** the panel shows The Beatles' "Here Comes The Sun"

#### Scenario: Artist known by another name
- **WHEN** the user opens "Garota De Ipanema" by Antônio Carlos Jobim
- **THEN** the panel shows Tom Jobim's "Garota de Ipanema"

#### Scenario: Only by another artist
- **WHEN** Cifra Club has the title only by other artists
- **THEN** the panel shows the closest one and says it is by another artist

#### Scenario: Several results
- **WHEN** more than one result fits
- **THEN** the panel shows the best one and lets the user pick another

#### Scenario: No chords
- **WHEN** Cifra Club has nothing that fits
- **THEN** the panel says so and shows no other song in its place

#### Scenario: Search not available
- **WHEN** Cifra Club's search doesn't answer
- **THEN** the panel says it couldn't be reached, which is not the same message as having no chords, and the user can try again

### Requirement: Side panel with the real page
The side panel SHALL show Cifra Club's own page, unaltered except for the user's remembered settings, the panel's controls placed among Cifra Club's own, and Cifra Club's sheet offering its phone app, which SHALL be closed. Messages the site shows once SHALL stay closed as they do in a tab.

#### Scenario: Open in a tab
- **WHEN** the user presses "open in tab"
- **THEN** the page shown in the panel opens in a new tab

#### Scenario: Feature never turned on
- **WHEN** the feature is off
- **THEN** Chrome's side panel menu doesn't offer the extension

#### Scenario: The site offers its app
- **WHEN** a song opens in the panel and the site opens its sheet offering the Cifra Club app
- **THEN** the sheet is closed straight away and the song shows

#### Scenario: A message the site shows once
- **WHEN** the site shows a message in the panel that it shows only once in a while, such as a campaign, and the user closes it
- **THEN** it doesn't come back on the next song in the panel, as in a tab

### Requirement: The panel's controls look like Cifra Club's
The panel's controls (previous and next, follow what's playing, open in a new tab, other versions) SHALL sit inside Cifra Club's page, where the site puts its own controls, and look like them. There SHALL be no bar of the extension's above the page, except as a fallback when the controls cannot be placed.

#### Scenario: Narrow panel
- **WHEN** a song shows in the panel in Cifra Club's narrow layout
- **THEN** previous and next float above the bottom bar as they do in a Cifra Club list, and the bottom bar shows "Seguir" and "Nova aba" where "Tom" and "Mídia" were; "Opções" lists "Seguir o que está tocando", "Abrir em nova aba", "Mídia", "Tom" and "Versões"

#### Scenario: Wide panel
- **WHEN** a song shows in the panel in Cifra Club's desktop layout
- **THEN** previous and next show at the bottom as in a Cifra Club list, and the sidebar has rows for following, opening in a new tab and other versions, which stay available as icons when the sidebar is collapsed

#### Scenario: Another artist
- **WHEN** the panel shows a version by another artist
- **THEN** a notice says so once, inside the page

#### Scenario: Cifra Club changed its page
- **WHEN** the controls cannot be placed in the page
- **THEN** the panel shows them in a compact bar above the page, and the page stays as Cifra Club rendered it

### Requirement: Walk the list from the panel
The panel SHALL have previous and next controls that open the chords of the neighbouring song in the Spotify list the user started from.

#### Scenario: Next song
- **WHEN** the user presses next
- **THEN** the panel shows the following song in that list, and Spotify scrolls to it and marks it

#### Scenario: End of the list
- **WHEN** there is no further song in that direction
- **THEN** the panel says so and keeps the current song

#### Scenario: The list is gone
- **WHEN** the user has left that list in Spotify, or opened the song from the now-playing bar
- **THEN** the panel says so and keeps the current song

### Requirement: Keys for previous and next
The "," key SHALL open the previous song and the "." key the next, with no modifier, wherever the panel's previous and next apply, and on Cifra Club's own lists. They SHALL do nothing while the user types in a field, and SHALL leave keys with Shift, Ctrl, Alt or Cmd to the site.

#### Scenario: In the side panel
- **WHEN** the focus is in the side panel, on its page or Cifra Club's page in it, and the user presses "."
- **THEN** the panel shows the next song in the Spotify list

#### Scenario: On Spotify
- **WHEN** the user presses "." on Spotify after opening a song from a list there, with the panel open or closed
- **THEN** the panel opens if needed and shows the next song in that list

#### Scenario: On a Cifra Club list
- **WHEN** the user presses "," on a Cifra Club song opened from one of its own lists
- **THEN** the site's previous song opens, as if its own button was pressed

#### Scenario: Typing
- **WHEN** the user types "." in Spotify's or Cifra Club's search
- **THEN** nothing but the typing happens

#### Scenario: Spotify's speed keys
- **WHEN** the user presses Shift + "." on Spotify
- **THEN** Spotify changes the playback speed as usual, and the panel doesn't move

### Requirement: Follow what's playing
The panel SHALL offer to follow the song playing in the Spotify web player. It SHALL be off by default and SHALL be remembered on that computer.

#### Scenario: Following
- **WHEN** following is on and Spotify moves to another song
- **THEN** the panel shows that song's chords

#### Scenario: Not following
- **WHEN** following is off and Spotify moves to another song
- **THEN** the panel keeps the song the user opened

### Requirement: Remembered settings in the panel
Songs in the panel SHALL open with the key, capo, tuning and chord shapes remembered for them, and choices the user makes there with the site's own controls SHALL be remembered as on any song page.

#### Scenario: A song with a remembered key
- **WHEN** the user opens from Spotify a song whose key was changed earlier on Cifra Club
- **THEN** the panel shows it in that key

#### Scenario: A song with a remembered capo and chord shape
- **WHEN** the user opens from Spotify a song for which a capo and a chord shape were picked earlier on Cifra Club
- **THEN** the panel shows it with that capo and that shape

#### Scenario: Changing the capo in the panel
- **WHEN** the user picks a capo in the panel and presses "Aplicar"
- **THEN** the song opens with that capo next time, in the panel and in a tab

#### Scenario: A setting the site doesn't offer there
- **WHEN** the site's narrow layout no longer offers a way to apply a remembered setting
- **THEN** the song shows as the site renders it and the setting stays remembered

### Requirement: Search only what the user asks for
The extension SHALL send to Cifra Club's search only the title and artist names of a song the user opens with the icon or the panel's controls, or that plays while following is on. It SHALL send no cookies, Spotify identifiers, list names or account data, and SHALL send nothing to anyone else.

#### Scenario: Scrolling
- **WHEN** the user scrolls through a Spotify list with default settings
- **THEN** nothing is sent

#### Scenario: Opening one song
- **WHEN** the user activates the icon of one song
- **THEN** only that song's title and artist names are sent

### Requirement: Showing which songs have chords is a separate choice
The popup SHALL offer, off by default, to mark in advance which songs have chords, and SHALL say that this sends the title and artist of every song that appears on screen to Cifra Club's search.

#### Scenario: Turned on
- **WHEN** the user turns it on and opens a Spotify list
- **THEN** each icon shows whether the song has chords, only has them by another artist, or has none, and not by colour alone

#### Scenario: Left off
- **WHEN** it is off
- **THEN** all icons look the same until the user opens a song

### Requirement: No listening history
Search results SHALL be kept only until Chrome closes, and SHALL never be synced.

#### Scenario: Restarting Chrome
- **WHEN** the user closes and reopens Chrome
- **THEN** the extension holds no record of songs seen or opened on Spotify

### Requirement: Never break Spotify
When Spotify's lists can't be recognised, the extension SHALL leave the page as Spotify renders it.

#### Scenario: Spotify changed its markup
- **WHEN** no song rows are recognised
- **THEN** no icons appear and Spotify works as usual
