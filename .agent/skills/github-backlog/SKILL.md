---
name: github-backlog
description: Create and update items on GitHub Project #8 (Cifra Club Better UI backlog) with consistent Status, Priority, Size, Phase, and Conventional Commits titles. Use whenever proposing, starting, reviewing, or completing a change.
---

# GitHub Backlog (Project #8)

All work for `FelipeDeCastro/cicfraclub-betterui` is tracked on **GitHub Project #8** ("Cifra Club Better UI").

## Project & Field IDs

- **Owner**: `FelipeDeCastro`
- **Project Number**: `8`
- **Project ID**: `PVT_kwHOAAzs-84BtqS4`

| Field | Field ID | Options (`name` -> `option-id`) |
|---|---|---|
| **Status** | `PVTSSF_lAHOAAzs-84BtqS4zhrysZg` | `Backlog` -> `f75ad846`, `Ready` -> `61e4505c`, `In progress` -> `47fc9ee4`, `In review` -> `df73e18b`, `Done` -> `98236657` |
| **Priority** | `PVTSSF_lAHOAAzs-84BtqS4zhrysaY` | `P0` -> `79628723`, `P1` -> `0a877460`, `P2` -> `da944a9c` |
| **Size** | `PVTSSF_lAHOAAzs-84BtqS4zhrysac` | `XS` -> `6c6483d2`, `S` -> `f784b110`, `M` -> `7515a9f1`, `L` -> `817d0097`, `XL` -> `db339eb2` |
| **Phase** | `PVTSSF_lAHOAAzs-84BtqS4zhrysaU` | `1-Fixes` -> `8913903c`, `2-Song memory` -> `75b3eafc` |

## Conventions

- **Title**: Conventional Commits prefix matching the work (`feat:`, `fix:`, `chore:`, `test:`, `spike:`, `docs:`, `refactor:`).
- **Body**: Reference the OpenSpec change name (e.g. ``OpenSpec change `pix-buy-me-a-coffee` ``) if applicable, plus a concise summary of what & why.
- **Status lifecycle**:
  - `Backlog`: Idea, unspec'd work, or blocked/deferred item.
  - `Ready`: Spec'd (e.g. OpenSpec `proposal`, `specs`, `design`, `tasks` complete) and ready to implement.
  - `In progress`: Active implementation on `dev` or `feature/*`.
  - `In review`: PR opened or waiting for user/manual verification.
  - `Done`: Merged to `dev` (or completed) and OpenSpec change archived if applicable.
- **Priority**:
  - `P0`: Broken core functionality, security/privacy risk, or blocking release failure.
  - `P1`: Important bug fix, release/CI reliability, or high-value core improvement.
  - `P2`: Nice-to-have feature, polish, or non-urgent test/chore.
- **Size**: `XS` (trivial/single-file), `S` (small, few files), `M` (multi-file feature/module), `L` (cross-cutting), `XL` (major milestone).
- **Phase**: Set if the item clearly belongs to an existing phase (`1-Fixes`, `2-Song memory`), otherwise leave unset or ask if a new phase is needed.

## Commands

### 1. Check existing items (avoid duplicates)
```bash
gh project item-list 8 --owner FelipeDeCastro --format json
```

### 2. Create a Draft Issue in Project #8
```bash
gh project item-create 8 --owner FelipeDeCastro \
  --title 'feat: short conventional title' \
  --body 'OpenSpec change `<change-name>` ...' \
  --format json
```
Capture the returned item `id` (e.g. `PVTI_...`).

### 3. Set Status, Priority, Size (and Phase if applicable)
```bash
gh project item-edit --project-id PVT_kwHOAAzs-84BtqS4 --id <ITEM_ID> \
  --field-id PVTSSF_lAHOAAzs-84BtqS4zhrysZg --single-select-option-id <STATUS_OPTION_ID>

gh project item-edit --project-id PVT_kwHOAAzs-84BtqS4 --id <ITEM_ID> \
  --field-id PVTSSF_lAHOAAzs-84BtqS4zhrysaY --single-select-option-id <PRIORITY_OPTION_ID>

gh project item-edit --project-id PVT_kwHOAAzs-84BtqS4 --id <ITEM_ID> \
  --field-id PVTSSF_lAHOAAzs-84BtqS4zhrysac --single-select-option-id <SIZE_OPTION_ID>
```

### 4. Update Status when work progresses
Run `gh project item-edit` with field `PVTSSF_lAHOAAzs-84BtqS4zhrysZg` using the appropriate status option ID (`In progress`: `47fc9ee4`, `In review`: `df73e18b`, `Done`: `98236657`).
