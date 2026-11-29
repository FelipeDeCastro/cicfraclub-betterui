---
trigger: always_on
description: Enforce the three-tier branching strategy (dev -> test -> main) for all code changes and commits
---

# Rule: Branching Strategy Enforcement

1. **Active Branch Verification**:
   - The agent MUST verify the current branch using `git branch --show-current` before making code modifications or commits.
   - The agent MUST NEVER make direct commits to `main` (Production) or `test` (Staging).
   - If the active branch is `main` or `test`, the agent MUST checkout `dev` or a new `feature/*` branch from `dev` before writing files or running commit commands.

2. **Branch Hierarchy**:
   - `dev`: Primary development branch. All feature work, bug fixes, and tasks are implemented here.
   - `test`: Pre-production testing branch. Only receives merges from `dev`.
   - `main`: Live production branch. Only receives merges from `test`.

3. **No Ad-Hoc Branches**:
   - Do not create unmanaged exploratory branches or agent-session branches on remote origin.
