#!/usr/bin/env node
// Guards the single source of truth for AI configuration.
//   AGENTS.md              -> canonical instructions (CLAUDE.md only imports it)
//   .agent/skills          -> canonical skills (.claude/skills is a symlink)
//   (slash commands are skills; .agent/workflows and .claude/commands are forbidden)
//   .mcp.json              -> canonical MCP config (.agent/plugins/*/mcp_config.json symlink)
// Usage: node scripts/check-ai-config.mjs
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const p = (rel) => join(root, rel);
function lstatSyncSafe(rel) {
  try { return lstatSync(p(rel)); } catch { return null; }
}

function requireSymlink(rel, target) {
  const st = lstatSyncSafe(rel);
  if (!st) return errors.push(`${rel} is missing (must be a symlink to ${target})`);
  if (!st.isSymbolicLink()) return errors.push(`${rel} must be a symlink to ${target}, not a copy`);
  if (readlinkSync(p(rel)) !== target) errors.push(`${rel} must point to ${target} (found ${readlinkSync(p(rel))})`);
}

// 1. Instructions: CLAUDE.md only imports AGENTS.md.
if (!existsSync(p('AGENTS.md'))) errors.push('AGENTS.md is missing');
const claude = existsSync(p('CLAUDE.md')) ? readFileSync(p('CLAUDE.md'), 'utf8') : '';
if (!/^@AGENTS\.md\s*$/m.test(claude)) errors.push('CLAUDE.md must import AGENTS.md with a line "@AGENTS.md"');
if (/^##\s+(Mandatory|Core Principle|Technology Stack)/m.test(claude)) {
  errors.push('CLAUDE.md duplicates AGENTS.md content; keep only Claude-specific shortcuts there');
}

// 2. Skills, MCP config: symlinks into the canonical location.
requireSymlink('.claude/skills', '../.agent/skills');
for (const plugin of existsSync(p('.agent/plugins')) ? readdirSync(p('.agent/plugins')) : []) {
  if (existsSync(p(`.agent/plugins/${plugin}/mcp_config.json`)) || lstatSyncSafe(`.agent/plugins/${plugin}/mcp_config.json`)) {
    requireSymlink(`.agent/plugins/${plugin}/mcp_config.json`, '../../../.mcp.json');
  }
}

// 3. Rules: canonical in .agent/rules with required frontmatter; no Claude-side copy.
for (const f of existsSync(p('.agent/rules')) ? readdirSync(p('.agent/rules')) : []) {
  const txt = readFileSync(p(`.agent/rules/${f}`), 'utf8');
  if (!/^---\n[\s\S]*?\btrigger:[\s\S]*?\bdescription:[\s\S]*?\n---\n/.test(txt)) {
    errors.push(`.agent/rules/${f} needs frontmatter with trigger and description`);
  }
}
const stray = ['.claude/rules', '.claude/agents', 'GEMINI.md', '.cursorrules', '.windsurfrules', '.github/copilot-instructions.md'];
for (const rel of stray) {
  const st = lstatSyncSafe(rel);
  if (st && !st.isSymbolicLink()) errors.push(`${rel} is a parallel AI config; put it in AGENTS.md or .agent/ instead`);
}

// 4. Commands/workflows are deprecated; skills (.agent/skills) are the slash commands.
for (const rel of ['.agent/workflows', '.claude/commands']) {
  if (lstatSyncSafe(rel)) errors.push(`${rel} is deprecated; move it into .agent/skills/<name>/SKILL.md`);
}

if (errors.length) {
  console.error('AI config single-source-of-truth check failed:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('AI config single-source-of-truth check passed.');
