# Design

## D1. One address per language, in the messages

`whatsNewUrl` is a message, so the page always matches the language the extension itself is shown in, with Chrome's own fallback (Portuguese for any language we don't have). "Ver tudo" opens the page at the top. "Experimentar agora" adds `#v<version>`, the id the website gives each release, using the version in `NEWS`, never text from the message.

The website must have a release before the extension announces it. `test/website.test.js` fails when `NEWS` has no entry there, or when `whatsNewUrl` and the release's id don't match a page the website builds.

## D2. A permanent link in the popup

The news card shows once and then goes away, and nobody already on 2.3.0 would see it for 2.3.1. A quiet link near the PIX trigger keeps the history reachable.

## D3. No bundled copy as a fallback

Offline, the tab shows Chrome's own error. Cifra Club needs a connection too, so a second copy of every text isn't worth keeping.

## D4. Store video

The Chrome Web Store takes a YouTube link, not a file, and accepts one per listing language. Only the widescreen versions are used. Titles and descriptions for YouTube are in the two `store/listing.*.md` files; the links are added there once the videos are up.
