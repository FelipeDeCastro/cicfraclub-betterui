# Claude Code Guidelines

@AGENTS.md

## Claude-Specific Shortcuts
OpenSpec workflows are skills in `.agent/skills/` (exposed to Claude Code via the `.claude/skills` symlink). Invoke them as slash commands:
- `/openspec-propose` - Propose a new change with all artifacts generated
- `/openspec-apply-change` - Implement tasks from an active change
- `/openspec-update-change` - Update an existing change plan or artifacts
- `/openspec-sync-specs` - Sync delta specs to main specs
- `/openspec-archive-change` - Archive a completed change
- `/openspec-explore` - Clarify ideas and explore requirements
