---
trigger: always_on
description: PR flow (feature -> dev -> test -> main) and single-source-of-truth for all AI configuration
---

# Rule: Pull Requests & AI Configuration

The full rules live in `AGENTS.md` sections "Pull Requests & Promotion" and "AI Configuration: Single Source of Truth". Summary:

1. Only `feature/*` → `dev`, `dev` → `test`, `test` → `main` PRs. Always pass `--base` explicitly; never push to `main`/`test`.
2. Edit AI config (instructions, rules, skills, commands, MCP) only in its canonical location listed in `AGENTS.md`; never duplicate it for a specific tool.
3. Run `npm run check:ai` before committing any such change.
