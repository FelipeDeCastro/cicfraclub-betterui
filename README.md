# Cifra Club Better UI

A Chrome extension that remembers how you split songs into columns, and the chord shapes you pick, on [Cifra Club](https://www.cifraclub.com.br), and applies them every time.

![Every song opens in columns, with the extension's popup showing what it remembers](store/screenshot-2-todas.png)

Cifra Club's "Dividir em colunas" setting resets on every song: open another one and it's back to one long column. This extension keeps your choice and puts it back each time, including when you move between songs inside the site.

Unofficial; not affiliated with Cifra Club.

## Use it

1. Install it from the [Chrome Web Store](https://chromewebstore.google.com/search/Cifra%20Club%20Better%20UI).
2. Open any song on cifraclub.com.br or cifraclub.com, open **Dividir em colunas** and pick **Dividir na tela normal** or **Dividir em tela cheia**. Adjust **Altura da coluna** and **Largura da coluna** if you like.
3. That's it: every song now opens split the same way.

To change it, pick another option in the same menu. **Não dividir** or **Restaurar padrões** turn it off.

**Chord shapes:** on any song, tap a chord, **Variar**, pick a shape and **Aplicar**. That shape is remembered for that song and instrument, including its Simplificada version and when you open it from a list. Applying the default shape again forgets it. Up to 400 songs are kept, and the ones used longest ago are forgotten first.

When the extension saves a choice, a notice like Cifra Club's own confirms it ("Colunas salvas em todas as cifras.", "Formato de Bm salvo nesta cifra.").

The toolbar button (pin it from Chrome's puzzle-piece menu) shows what is remembered, pauses the extension, and has **Esquecer** and **Esquecer formatos** to forget the split or the shapes.

**Full screen:** browsers only enter full screen on your own click, so a remembered "Dividir em tela cheia" is applied in the normal window.

**Privacy:** the extension stores only your column choice, your chord shapes per song, and its on/off switch, in your Chrome profile (synced to your other computers when Chrome sync is on). It collects nothing, sends nothing, and runs only on Cifra Club pages. Permissions: `storage` and the two Cifra Club sites.

## How it works

- It learns from your own clicks in the site's "Dividir em colunas" menu and "Variar" picker. It never learns from its own changes.
- On every song page (a fresh load or an in-site song change), it opens those controls out of sight: it picks your split, sets height and width, applies your chord shapes, and closes them again.
- Everything that depends on Cifra Club's markup is in [`extension/src/site.js`](extension/src/site.js). When the site changes, that file and [`test/fixtures/song-page.html`](test/fixtures/song-page.html) are what to update. If the controls can't be found, the page is left as the site rendered it.

The behavior is specified in [`openspec/`](openspec/) (specs `song-display-memory` and `chord-shape-memory`).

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

This repo follows the same workflow as Family Finance; [`AGENTS.md`](AGENTS.md) has the full rules.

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

### One-time Chrome Web Store setup

Until this is done, releases are still created and the store upload is skipped with a warning.

1. In [Google Cloud](https://console.cloud.google.com/), create a project (or reuse one) and enable the **Chrome Web Store API**.
2. Create a service account in that project, with no roles, and add a JSON key for it.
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

## License

[MIT](LICENSE)
