---
trigger: always_on
description: Keep GitHub Project #8 (Cifra Club Better UI backlog) in sync whenever proposing, implementing, reviewing, or completing changes
---

# Rule: GitHub Backlog Sync

All planned changes (OpenSpec changes, features, fixes, chores, spikes) MUST be tracked on **GitHub Project #8** (`Cifra Club Better UI`, owner `FelipeDeCastro`):

1. **When proposing or capturing a change**: Create a Draft Issue (or add the linked Issue) in Project #8 if one does not already exist, with a Conventional Commits title (`feat:`, `fix:`, `chore:`, `test:`, `spike:`), `Status` (`Backlog` for unspec'd ideas, `Ready` once OpenSpec planning is complete), `Priority` (`P0`/`P1`/`P2`), and `Size` (`XS`/`S`/`M`/`L`/`XL`).
2. **When status changes**: Update `Status` on the Project #8 item as work progresses:
   - Starting implementation -> `In progress`
   - PR opened / awaiting review -> `In review`
   - Merged / archived / completed -> `Done`
3. **Reference**: Load the `github-backlog` skill (`.agent/skills/github-backlog/SKILL.md`) for exact project/field/option IDs and `gh` CLI commands.
