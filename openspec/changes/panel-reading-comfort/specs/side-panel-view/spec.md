# side-panel-view Specification Delta

## ADDED Requirements

### Requirement: The side panel shows at 100%
The side panel SHALL show Cifra Club at 100% whatever zoom Chrome applies to it, and SHALL lay the page out at the panel's real width.

#### Scenario: Chrome zooms the panel
- **WHEN** Chrome gives the panel a zoom of 150%
- **THEN** the song shows at the same size as in a tab at 100%

### Requirement: Chords in view when a song opens in the panel
When a song opens in the side panel, it SHALL scroll so the chords are in view: fully when they fit, otherwise from their first line. It SHALL stop as soon as the user scrolls or presses something.

#### Scenario: Song in columns
- **WHEN** a song opens in columns
- **THEN** the page is scrolled to where Cifra Club itself puts the columns

#### Scenario: Long song in one column
- **WHEN** a song longer than the panel opens in one column
- **THEN** it starts right under the chord diagrams

### Requirement: Labels on one line
The labels the extension adds to Cifra Club's bottom bar SHALL stay on one line.

#### Scenario: New tab
- **WHEN** the panel shows the bottom bar
- **THEN** "Nova aba" is on one line
