# Proposal

## Why

Felipe, reading songs in the side panel (2026-12-23): the page is zoomed in with no way to change it, the chords start below the fold, and "Nova aba" breaks in two lines. When he needs bigger chords he uses the site's own "Texto", which the site keeps for every song at once.

## What changes

- The side panel always shows at 100%, whatever zoom Chrome gives it.
- The size set in "Texto" is remembered per song, in a tab and in the panel; other songs keep their usual size.
- "+" and "-" change that size in a Cifra Club tab and in the panel, also while Spotify has the focus.
- When a song opens in the panel, it scrolls so the chords are in view. In columns, in a tab too, the site's own scroll to the columns is no longer undone.
- The labels the panel adds to the bottom bar stay on one line.

## Impact

- New: `panel-zoom.js`, `text.js`, `place.js`. Changed: `controller.js`, `apply.js`, `shapes-store.js` (field `t`), `prefs.js` (`textBase`), `site.js`, the panel, its CSS and two notices.
- No new permission. Version 2.3.2, without a What's new entry.
