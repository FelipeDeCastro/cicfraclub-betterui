# Cifra Club Better UI

A Chrome extension that remembers how you like to read songs on [Cifra Club](https://www.cifraclub.com.br) and puts it back on every song: the column split, and the key, capo, tuning and chord shapes you pick per song. If you like, it also opens a song's chords straight from Spotify's lists, in Chrome's side panel.

![Every song opens in columns, with the extension's popup showing what it remembers](store/screenshot-2-todas.png)

Cifra Club forgets these choices from one song to the next. **Dividir em colunas** goes back to one long column, and the **Tom**, **Capotraste** and **Afinação** you set, and a chord shape picked in **Variar**, go back to the default. This extension remembers them and applies them for you, also when you move between songs inside the site or from a list.

Unofficial; not affiliated with Cifra Club.

## Install

See it in action at [cfbetterui.decastrofelipe.com](https://cfbetterui.decastrofelipe.com), or install it from the [Chrome Web Store](https://chromewebstore.google.com/search/Cifra%20Club%20Better%20UI). Then pin it from Chrome's puzzle-piece menu so its button stays in the toolbar.

## Columns on every song

1. On any song on cifraclub.com.br or cifraclub.com, open **Dividir em colunas** and pick **Dividir na tela normal** or **Dividir em tela cheia**. Adjust **Altura da coluna** and **Largura da coluna** if you like.
2. That's it: every song now opens split the same way. That includes fresh pages, links, and the list's **next/previous** buttons.

To change it, pick another option in the same menu. **Não dividir** or **Restaurar padrões** turn it off.

**Full screen:** browsers only enter full screen on your own click, so a remembered **Dividir em tela cheia** is applied in the normal window.

**Cifra Club's ad for columns:** without a subscription, Cifra Club asks you to watch a short ad before it splits a song ("Assista um anúncio rápido…"). After one ad, columns are unlocked for 24 hours on that site. The extension never brings that prompt up itself. It applies your split only when Cifra Club will let it through: for subscribers, and during those 24 hours. Otherwise songs open in one column, and the toolbar button explains why. It never skips or hides the ad.

## Your key, capo and tuning, per song

![Tom in C with Capotraste on the 2nd fret: "Tom: C (com forma de Bb)"](store/src/captures/key-capo.png)

1. On any song, set **Tom**, **Capotraste** or **Afinação** in the site's sidebar.
2. Whenever you come back to that song, it opens in your key, with your capo and tuning.

- **Each version keeps its own.** A song's **Simplificada** is often arranged in another key or with its own capo, so what you set on one version doesn't touch the others.
- **Kept per instrument.** The site offers a capo on guitar only and a tuning on guitar and viola caipira.
- **Lists keep their key.** A song opened from a list shows the list's key; your capo and tuning still apply.
- **To forget a setting,** set it back to what the page opens with.

## Your chord shapes, per song

![Picking a chord shape in Variar; the extension keeps it for that song](store/screenshot-3-formatos.png)

1. On any song, hover or tap a chord diagram, press **Variar**, pick a shape and press **Aplicar**.
2. Whenever you come back to that song, the chord is already in your shape. This also holds for its **Simplificada** version and when you open it from a list.

- **Shapes are kept per song and instrument.** A chord that isn't in the song (after a key change, say) is left alone, and its shape is kept for when it comes back.
- **To forget a shape,** apply the default one again: it's the first shape **Variar** offers. **Restaurar** in the picker followed by **Aplicar** does the same.
- **Up to 400 songs are kept** in your Chrome profile, counting songs with a remembered key, capo, tuning, text size or shape together. When more room is needed, the songs used longest ago are forgotten first.

## Chords from Spotify (optional)

Off until you turn it on. In the toolbar button, **Cifras no Spotify** → **Ativar**; Chrome then asks for access to Spotify.

1. Open a playlist, album, artist, radio, search results or the queue on [open.spotify.com](https://open.spotify.com).
2. Tap the chord icon next to a song. Its Cifra Club page opens in Chrome's side panel, without playing the song, with your remembered key, capo, tuning and chord shapes.

- **The panel's controls** sit among Cifra Club's own: in the sidebar of a wide panel, in the bottom bar and **Opções** of a narrow one. Its arrows (at the bottom, like the ones Cifra Club shows in its lists) open the previous or next song of that Spotify list. **Seguir o que está tocando** moves the panel along with the song Spotify plays.
- **Keys:** **,** opens the previous song and **.** the next, in the panel and on Spotify (where they open the panel if it's closed). On a Cifra Club song opened from one of your Cifra Club lists, they press the site's own previous and next, with or without the Spotify feature.
- **Other results:** when Cifra Club has several versions, or the song only by another artist, the panel says so and lets you pick (**Versões**). **Abrir em nova aba** opens the page in a tab.
- **Columns** follow Cifra Club's layout: a narrow panel has none; widen the panel past about 970 px and your split applies as in a tab.
- **Mostrar quais músicas têm cifra** marks, in the list, which songs have chords on Cifra Club and which don't. Off by default, because it searches every song that stays on screen (see Privacy).
- **Desativar** gives the access back; the icons go away. The pause switch hides them too.

## The toolbar button

It shows what is remembered, in the site's own words. It also has:

- a switch to pause the extension;
- **Esquecer**, to forget the split;
- **Ajustes por música**, how many songs have a remembered key, capo, tuning, text size or shape, and **Esquecer ajustes** to forget them all.

After an update that brings something new, the button shows a **Novo** badge until you open it, and the popup starts with a short "Novidades" card. The first song you open also shows that card once, with **Experimentar agora**. **Ver tudo** opens the [release history](https://cfbetterui.decastrofelipe.com/novidades) on the website, and so does **Novidades** at the bottom of the popup, at any time. Nothing opens by itself.

## Privacy

The extension stores only your column choice, your key, capo, tuning, text size and chord shapes per song and its on/off switch, in your Chrome profile (synced to your other computers when Chrome sync is on), plus whether you've seen what's new and the Spotify settings, on this computer only. It collects nothing. To know whether Cifra Club will let columns through, it checks two things on the page, the site's subscriber flag and its 24-hour ad-pass cookie, and keeps neither.

By default it sends nothing and runs only on Cifra Club pages. **Chords from Spotify** is the one exception, and only once you turn it on:

- It then runs on open.spotify.com too, to add the icons.
- When you ask for a song (its icon, the panel's arrows, or "follow what's playing"), that song's title and artist names go to Cifra Club's search, without cookies. Nothing else: no Spotify ID, list name or account data.
- With **Mostrar quais músicas têm cifra** also on, the title and artists of every song that stays on screen for a moment are searched.
- Search results are kept only until Chrome closes, so no listening history is stored.
- In the side panel, cookies Cifra Club writes to remember a message it showed ("don't show again") are marked so the panel keeps them, as a tab does.

Permissions: `storage`, `sidePanel`, `scripting` and the two Cifra Club sites; access to Spotify is asked for only when you turn the feature on. Cifra Club's search needs no permission.

## How it works

- It learns from your own clicks in the site's "Dividir em colunas" menu, the sidebar's "Tom", "Capotraste" and "Afinação", and the "Variar" picker. It never learns from its own changes.
- On every song page (a fresh load or an in-site song change), it uses those controls out of sight: it picks your split, sets height and width, then tuning, key and capo, applies your chord shapes, and closes the menus again.
- During a song change it keeps the song hidden from its first frame until all of that is done, then fades it in. It holds the sidebar where it was through the site's brief one-column layout.
- It never acts while you are using the site's menu or picker yourself.
- In Chrome's side panel the page is framed by the extension: it works the same, and in Cifra Club's narrow layout it uses the narrow controls (the floating bar and its sheets) instead of the sidebar. It closes the "Mais praticidade no app do Cifra Club" sheet, which offers a phone app.
- Everything that depends on Cifra Club's markup is in [`extension/src/site.js`](extension/src/site.js), and on Spotify's in [`extension/src/spotify-page.js`](extension/src/spotify-page.js). When a site changes, that file and its fixtures in [`test/fixtures/`](test/fixtures/) are what to update. If the controls can't be found, the page is left as the site rendered it.

The behavior is specified in [`openspec/`](openspec/) (specs `song-display-memory`, `song-key-memory`, `chord-shape-memory` and `spotify-song-lists`).

## Develop

Requires Node 22+ and Chrome.

```bash
npm ci
```

```bash
npm run setup
```

`npm run setup` enables the tracked git hooks (no commits on `main`/`test`, AI config check).

```bash
npm run dev
```

This builds `dist/dev/` and rebuilds on save. In `chrome://extensions`, turn on Developer mode, click **Load unpacked** and pick `dist/dev`. It shows up as "Cifra Club Better UI (Dev)" next to any store copy; press its reload button after each rebuild.

To try what users see after an update, build an older version first, load it, then rebuild and press the extension's reload button:

```bash
npm run build:dev -- --version 1.0.10
```

```bash
npm run build:dev
```

```bash
npm run check
```

This runs lint, typecheck (`tsc` on JSDoc-typed JavaScript), the Vitest suite (jsdom, against a fake Cifra Club page that mirrors the live one) and the production build. CI runs the same.

| Script | What it does |
|---|---|
| `npm run build:dev`, `build:test`, `build` | Build `dist/dev`, `dist/test`, or `dist/prod` plus `dist/cifraclub-betterui-v<version>.zip` |
| `npm test`, `npm run test:watch` | Tests once, or on save |
| `npm run check:ai` | Checks that the AI configuration has one source of truth (see below) |

### Workflow

[`AGENTS.md`](AGENTS.md) has the full rules.

- **Branches:** work on `feature/<name>` off `dev`, then open a PR to `dev`. Promote `dev` → `test` → `main` with PRs (`PR Guard` rejects any other direction). The hooks block commits on `main`/`test` and pushes to them.
- **Environments:**

  | Branch | Environment | Build |
  |---|---|---|
  | `dev` | Dev | `npm run dev`, loaded unpacked |
  | `test` | Test | CI artifact "cifraclub-betterui-test-…", installed unpacked to check before release |
  | `main` | Production | GitHub Release and Chrome Web Store |

- **Specs first:** changes start as an [OpenSpec](https://github.com/Fission-AI/OpenSpec) proposal in `openspec/changes/`, using the `/openspec-propose` → `/openspec-apply-change` → `/openspec-archive-change` skills. Implementation follows the Superpowers skills in `.agent/skills/`: test first, verify before calling anything done.
- **AI tools:** instructions live in `AGENTS.md`; `CLAUDE.md` imports it, and `.claude/skills` links to `.agent/skills`.

## Release

1. Bump `version` in `package.json` (the build writes it into the manifest) in the change being released.
2. Promote to `main`. CI then builds the zip, creates the GitHub Release `v<version>`, uploads the zip to the Chrome Web Store and submits it for review. Google publishes it once approved. A `main` push with an already-released version does nothing.
3. Listing text and images can't be changed through the API. When they change, paste them from [`store/listing.pt_BR.md`](store/listing.pt_BR.md) and [`store/listing.en.md`](store/listing.en.md) and upload the images from `store/` in the developer dashboard.

Images are rendered from `store/src/` with headless Chrome. To update a screenshot, replace its capture in `store/src/captures/`, then render:

```bash
bash store/src/render.sh
```

### Website

`website/` holds [cfbetterui.decastrofelipe.com](https://cfbetterui.decastrofelipe.com), in Portuguese and English. Vercel builds and publishes it when `main` changes. To see it locally:

```bash
node website/build.mjs && npx serve website/dist
```

For each release with news, add an entry at the top of `website/src/releases.js`.

Each video is four files in `website/public/video/`: `<name>-{pt,en}[-vertical].mp4`, for `better-ui`, `spotify` and `how-to`. Their first pictures are in `website/public/img/`, as `poster-<name>-{pt,en}[-vertical].webp` (`poster-{pt,en}…` for `better-ui`).

Visits are counted with Google Analytics (property "Cifra Club Better UI website"), on the website only, never in the extension. `website/src/analytics.js` has the measurement ID and the rules: in Europe nothing loads until the visitor says yes, elsewhere it counts and the footer turns it off. Vercel previews send too, so a change can be checked in Analytics' Realtime report, but data filters in the property keep them out of the other reports. A local copy sends nothing. `install_click` and `pix_copy` are the property's key events. Besides Google's page views, scrolling and outbound clicks, it sends:

| Event | When | Detail |
|---|---|---|
| `install_click` | "Adicionar ao Chrome" is clicked | `placement`: `home`, `whats_new`, `how_to` |
| `pix_copy`, `pix_amount` | the PIX code is copied, an amount is picked | `amount` |
| `video_watched` | a video reaches 25, 50, 75 and 95% for the first time | `video`: `intro`, `spotify`, `how-to`; `percent` |
| `video_sound_on` | a video's sound is turned on | `video` |
| `section_view` | a section of the home page is reached | `section` |
| `faq_open` | a question is opened | `question` |
| `callout_click` | a call-out on the home page is clicked | `placement`: `how_to`, `spotify` |
| `language_switch` | the other language is clicked | |

### One-time Chrome Web Store setup

Until this is done, releases are still created and the store upload is skipped with a warning.

1. In [Google Cloud](https://console.cloud.google.com/), create a project (or reuse one) and enable the **Chrome Web Store API** and the **IAM Service Account Credentials API**.
2. Create a service account in that project and add a JSON key for it. Give it no project roles, but grant the service account itself the **Service Account Token Creator** role on itself (IAM → Service accounts → the account → Permissions → Grant access → its own email). The release job uses the key to ask Google for a short-lived access token in the account's name, and without that role Google answers `iam.serviceAccounts.getAccessToken` denied.
3. In the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole), open **Account** and add the service account's email. Note your **publisher ID** there, and the extension's **item ID** from its page.
4. Add them to the GitHub repository. The key is a secret; the IDs are variables:

```bash
gh secret set CWS_SERVICE_ACCOUNT_JSON < path/to/key.json
```

```bash
gh variable set CWS_PUBLISHER_ID --body "<publisher id>"
```

```bash
gh variable set CWS_EXTENSION_ID --body "<item id>"
```

Delete the local key file afterwards. If you change the item's visibility in the dashboard, publish once by hand before the next automated release.

### Metrics

The extension collects nothing. Installs, uninstalls, weekly users (with retention by country, language, OS and version), listing page views and ratings are in the developer dashboard under **Analytics**, exportable as CSV. For listing traffic in Google Analytics, opt in under **Store listing → Additional metrics**; the store manages that property and shares only aggregate data.

#### Reading store stats

`npm run stats` prints the dashboard's numbers (daily users, uninstalls, impressions, page views) in the terminal, so a release can be judged without opening the dashboard. It is a local tool, not part of the extension. It signs in as you with a read-only Google login and never uses the release credentials (`CWS_*`).

One-time setup:

1. In the same Google Cloud project, open **Google Auth Platform** and configure the consent screen: user type **External**, publishing status **Testing**. Under **Audience**, add your own Google account as a **test user**.
2. Under **Clients**, create a client of type **Desktop app** and download its JSON outside the repo (Google names it `client_secret_….json`). Never commit it.
3. Install the Google Cloud CLI (`brew install --cask gcloud-cli`) and sign in once, read-only:

   ```bash
   gcloud auth application-default login --client-id-file="<path to the client JSON>" --scopes=https://www.googleapis.com/auth/chromewebstore.readonly,https://www.googleapis.com/auth/cloud-platform
   ```

   Google warns that the app is not verified; that is expected for a Testing app only you use. Continue, after checking that the only store permission asked is to view your items. Google expires the login of a Testing app after 7 days, so repeat this command about once a week; publishing the app instead needs a homepage and privacy policy on a domain you own, which this project doesn't have.
4. Set `STORE_PUBLISHER_ID` to the ID right after `/devconsole/` in the developer dashboard address (it is an identifier, not a secret, but keep it out of the repo).

Then:

```bash
npm run stats                                          # the last 28 days, ending yesterday
npm run stats -- --split 2026-11-29                    # daily average before and after a release
npm run stats -- --by app-version --from 2026-12-19    # users per version
npm run stats -- --json                                # the store's rows as they are
```

The newest day is usually missing. `installs` looks like a running total, not new installs, so follow `users`. To remove the login: `gcloud auth application-default revoke`. The script header lists the API's other quirks.

## Author

Made by [Felipe Castro](https://www.linkedin.com/in/felipepvc/).

## Support (PIX)

This extension is completely free, open source, and collects nothing. If it helps you play, you can optionally buy me a coffee via **PIX** (Brazil) — scan the QR code below (any amount) or use the Copia e Cola / random key:

<img src="store/pix-qr.svg" alt="PIX QR Code" width="180" />

- **PIX key (random):** `d042103a-2c2b-47b9-9b04-71749695f391`
- **PIX Copia e Cola (any amount):**
  ```text
  00020126580014br.gov.bcb.pix0136d042103a-2c2b-47b9-9b04-71749695f3915204000053039865802BR5913Felipe Castro6006Brasil62070503***63045497
  ```

## License

[MIT](LICENSE)
