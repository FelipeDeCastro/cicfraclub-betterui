# Agent Guidelines: Cifra Club Better UI

A Chrome extension (Manifest V3) for [cifraclub.com.br](https://www.cifraclub.com.br) and [cifraclub.com](https://www.cifraclub.com). It remembers the song-page display settings the site forgets between songs ("Dividir em colunas"; per song, the key, capo, tuning and text size set in the sidebar and the chord shapes chosen in "Variar") and applies them every time. Optionally ("Cifras no Spotify", off until the user turns it on), it opens a song's chords from the Spotify web player's lists in Chrome's side panel, where those settings apply too.

## Core Principles
- **Zero running cost.** No servers, no paid services, and no analytics in the extension. Everything runs in the browser; GitHub Actions stays on the free tier.
- **Nothing leaves the browser, unless the user turns on "Cifras no Spotify".** Preferences and per-song settings (key, capo, tuning, text size, chord shapes) live in `chrome.storage.sync` (capped at 400 songs, least recently used forgotten first); whether the release news was seen, and the Spotify settings, live in `chrome.storage.local`. The extension never reads account data. It sends nothing, with one opt-in exception: with "Cifras no Spotify" on, a song's title and artist names go to Cifra Club's own search (`solr.sscdn.co`, without cookies) when the user asks for that song (its chord icon, the panel's arrows, "follow what's playing"), and for every song on screen only while "Mostrar quais músicas têm cifra" is also on. No Spotify ID, list name or account data is sent; search results stay in `chrome.storage.session`, emptied when Chrome closes. Also, to decide whether Cifra Club will let "Dividir em colunas" through, it checks the page's subscriber flag (`html[data-sponsor]`) and the ad-pass cookie, and stores neither. Permissions: `storage`, `sidePanel`, `scripting` and the two Cifra Club hosts; Spotify is optional, asked for only when the user turns the feature on. The search needs no host permission: it allows any origin without cookies, so it is read under CORS.
- **Follow the site, never fight it.** Apply the user's choice through the site's own controls and state, so the site's UI stays the single place where settings are shown. Never restyle or hide parts of the site the user did not ask about.
- **Fail quietly.** When Cifra Club changes its markup and a setting can't be applied, leave the page as the site rendered it. Never break the page.

---

## Mandatory Git Branching & Environment Strategy

All AI agents (Claude Code, Antigravity, and any automated tooling) MUST follow this 3-tier model:

```
[ feature/* ] ──(PR)──> [ dev ] ──(Promote)──> [ test ] ──(Promote)──> [ main ]
                        (Dev build)            (Test build)            (Production / Chrome Web Store)
```

### 1. The Three Tiers
- **`dev` (Development)**: integration branch. New work happens on `feature/<name>` branched off `dev` (or directly on `dev` for trivial fixes). Run `npm run build:dev` (or `npm run dev` to rebuild on save) and load `dist/dev/` unpacked in Chrome. The Dev build is named "Cifra Club Better UI (Dev)" so it can sit next to the store version.
- **`test` (Staging)**: receives only merges from `dev`. CI builds `dist/test/` ("… (Test)") and uploads it as a workflow artifact; install it unpacked to check the release candidate on the live site before promoting.
- **`main` (Production)**: receives only merges from `test`. When the version is new, CI builds the production zip, attaches it to the GitHub Release `v<version>`, uploads it to the Chrome Web Store and submits it for review (published once Google approves). Listing text and images are edited by hand in the developer dashboard from `store/`. **NEVER** commit directly to `main` or `test`.

### 2. Mandatory Rules for AI Agents Before Writing Code or Making Commits
1. **Check the active branch first**: `git branch --show-current`. On `main` or `test`, switch to `dev` or a new `feature/*` branch from `dev` before editing or committing.
2. **No ad-hoc long-lived branches**: never push `claude/*` or session branches to origin.
3. **Conventional Commits**: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
4. **Versioning**: `package.json` `version` is the only version; the build writes it into the manifest. Bump it (semver) in the change that is released, never automatically on build.

### 3. Pull Requests & Promotion (AI Agents)
GitHub branch protection is not used, so these rules are enforced by tracked local hooks (`.githooks/`, enable once per clone with `npm run setup`) and the `PR Guard` workflow. Never bypass them (`--no-verify`, force pushes, changing the default branch).
- **Allowed PRs only**: `feature/*` → `dev`, `dev` → `test`, `test` → `main`. Always pass the base explicitly (`gh pr create --base dev --head feature/<name>`); the GitHub default branch is `main`, so an omitted base is wrong.
- **Never** push to `main` or `test`, open a PR from any other head, or delete `dev`/`test`/`main`. Only `dev` and `feature/*` may be pushed.
- **Merge** only when `CI` and `PR Guard` pass and the user has approved. Never enable auto-merge unless asked. Promotions (`dev` → `test` → `main`) happen only when the user asks.
- Use a merge commit for promotions so branches stay comparable; delete `feature/*` branches after merge.
- PR titles use Conventional Commits.
- Publishing to the Chrome Web Store happens only through the `release` job on `main` (a version bump promoted by the user). Agents never upload or publish by hand and never touch the store credentials (`CWS_SERVICE_ACCOUNT_JSON` secret, `CWS_PUBLISHER_ID`/`CWS_EXTENSION_ID` variables). The one thing agents may do with the store is read its numbers with `npm run stats`, which uses the user's own read-only `gcloud` login (README, "Reading store stats"), never those credentials. Never store that login, its client JSON or the publisher ID in the repo.

### 4. AI Configuration: Single Source of Truth
Every AI tool reads the same files. Never create a parallel copy.

| Concern | Canonical location | Tool-specific entry (never edit directly) |
|---|---|---|
| Instructions & rules of work | `AGENTS.md` | `CLAUDE.md` only imports it (`@AGENTS.md`) and lists Claude-only shortcuts |
| Always-on rules | `.agent/rules/*.md` | none; no `.claude/rules` |
| Skills | `.agent/skills/` | `.claude/skills` is a symlink to it |
| Slash commands / workflows | `.agent/skills/` (skills are the slash commands; `.agent/workflows/` and `.claude/commands/` are forbidden) | `.claude/skills` symlink |
| MCP servers | `.mcp.json` (none yet) | `.agent/plugins/*/mcp_config.json` would be symlinks to it |
| Secrets | GitHub Actions secrets only (`CWS_SERVICE_ACCOUNT_JSON`); the extension itself has none | never in the repo or config files |

Rules for any change to AI instructions, skills, commands, rules or MCP config:
1. Edit the canonical file only; never edit through a tool-specific entry or replace a symlink with a copy.
2. Run `npm run check:ai` before committing. The pre-commit hook and `PR Guard` run it too; a failure blocks the commit/PR.
3. New AI-tool config goes in via symlink, never a duplicated copy. Update the table above when adding a new concern.
4. If `openspec update` regenerates `.agent/workflows/` or `.claude/commands/`, delete them (`openspec config set delivery skills` prevents it); `npm run check:ai` fails while they exist.
5. Like all code, these changes land on `dev` (or `feature/*`) first.

---

## Technology Stack & Architecture
- **Extension**: Chrome Manifest V3, plain JavaScript (ES modules where Chrome allows them) type-checked with `// @ts-check` and `tsc --noEmit`. No bundler and no runtime dependencies.
- **Layout**: `extension/` is exactly what ships (manifest, background service worker, content script, popup, icons). What's new in a release is `extension/src/release-notes.js` (`NEWS`) and its one-line messages, replaced by the next release with news; the full text is the website's release history, which the extension links to (`whatsNewUrl`), so the site must have the release before the extension ships. `scripts/build.mjs` copies it to `dist/<env>/`, writes the version and the environment's name into the manifest, and zips production builds.
- **Storage**: `chrome.storage.sync` (follows the user's Chrome profile across devices).
- **Tests**: Vitest + jsdom for all logic and DOM code, against fixtures captured from the live site (`test/fixtures/`). Every change ships with tests.
- **Website**: `website/` is [cfbetterui.decastrofelipe.com](https://cfbetterui.decastrofelipe.com), static, Portuguese at the root and English under `/en`, hosted on Vercel's free tier, which builds it from `main` (`node website/build.mjs`). Texts are in `website/src/copy.js`; the history of what's new in every release is `website/src/releases.js`, which gains an entry with each release that has news (a test checks it). Visits are counted with Google Analytics (`website/src/analytics.js`), on the website only: asked first in Europe, turned off from the footer.
- **Store listing**: copy, screenshots and promo images live in `store/`; the README and the listing are rewritten together.
- **Specifications & Governance**: OpenSpec (`openspec/`).

---

## Superpowers Execution Framework
This repository pairs **Superpowers** engineering discipline with the OpenSpec workflow:
1. **Planning vs Execution Separation**:
   - **OpenSpec** owns specifications, architecture, and task roadmaps (`tasks.md`). Never create redundant `PLAN.md` files.
   - **Superpowers** governs implementation discipline, TDD, debugging, and verification.
2. **Iron Law of TDD (`test-driven-development`)**: write a failing test before any production code. Red → Green → Refactor.
3. **Verification Before Completion (`verification-before-completion`)**: never mark a task `- [x]` in `tasks.md` or declare completion without running fresh verification (`npm run check`, and for behaviour on the site, a check in Chrome with the Dev build) and showing the output.
4. **Systematic Debugging (`systematic-debugging`)**: isolate root causes before fixing. Speculative fixes are forbidden. When the site changes, capture a new fixture first and reproduce in a test.

---

## Product Design Reasoning (Layers)
Vendored from [jamiemill/layers-skills](https://github.com/jamiemill/layers-skills) (MIT) at commit `a201dc8`, kept unmodified in `.agent/skills/layers-*`. Installed: `layers-intro`, `layers-orient`, `layers-conceptual-model`, `layers-interaction-flow`, `layers-surface`.
1. **When**: UX-affecting changes (popup, settings vocabulary, store listing, error states), during `/openspec-explore` and before `/openspec-propose`. Load `/layers-intro` first. Skip for pure build or CI work.
2. **Precedence over `brainstorming`**: for UX design reasoning, layers skills replace Superpowers `brainstorming`; do not run both on the same question.
3. **Capture goes into OpenSpec, never a parallel doc**: decisions go into the active change's `design.md` (and settled vocabulary into its `specs/` delta).
4. **Problem-space layers are not installed**. If `/layers-orient` recommends one, handle it briefly in conversation (the user is Felipe, a guitarist who reads songs on Cifra Club).
