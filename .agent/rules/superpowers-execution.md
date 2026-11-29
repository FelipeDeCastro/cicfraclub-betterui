---
trigger: always_on
description: Enforce Superpowers execution discipline (TDD, systematic debugging, verification before completion) alongside OpenSpec architecture
---

# Rule: Superpowers & OpenSpec Unified Execution

This repository pairs **OpenSpec** (for architecture and task tracking) with **Superpowers** (for engineering execution discipline). All AI agents MUST strictly comply with this division of responsibility:

## 1. Planning & Specifications: OpenSpec is the Single Source of Truth
- **No competing plan files**: Do NOT create separate `PLAN.md` files or ad-hoc planning documents.
- All proposals, architectural decisions, Gherkin delta specs, and implementation steps MUST live inside `openspec/changes/<change-name>/`:
  - `proposal.md`: Context and intent.
  - `design.md`: Architecture and technical decisions.
  - `specs/`: Domain-level behavioral requirements.
  - `tasks.md`: The definitive task roadmap.
- If scope or design changes during coding, update the OpenSpec artifacts before altering code.

## 2. Implementation Discipline: Superpowers Iron Laws
Whenever implementing tasks from `tasks.md` or fixing issues, the agent MUST invoke and follow the relevant Superpowers skills:

### A. Test-Driven Development (`test-driven-development`)
- **The Iron Law:** NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST.
- Red -> Green -> Refactor cycle:
  1. Write a minimal, focused test demonstrating the expected behavior.
  2. Run the test suite and verify it FAILS for the expected reason.
  3. Write only the minimal production code needed to make the test pass.
  4. Run the test suite and verify it PASSES.
  5. Refactor with confidence under green tests.
- If code is written before a test, delete it and start over with the test.

### B. Systematic Debugging (`systematic-debugging`)
- When a bug, test failure, or unexpected behavior occurs:
  1. Reproduce with a minimal test case or script.
  2. Formulate hypotheses and isolate the root cause before editing code.
  3. Never make speculative or trial-and-error fixes.

### C. Verification Before Completion (`verification-before-completion`)
- **The Iron Law:** NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE.
- Never mark a checkbox `[x]` in `tasks.md`, nor declare a task finished, without running the actual verification command (tests, linter, typecheck, build) and confirming zero failures.
- State the claim along with the concrete execution output in the response.

## 3. Git & Environment Hierarchy
- Superpowers skills that suggest git branch or worktree manipulation MUST yield to the project's **Mandatory Branching Strategy**:
  - Development always happens on `dev` (or `feature/*` branched off `dev`).
  - Work merges into `dev` -> promoted to `test` -> promoted to `main`.
  - Direct commits to `main` or `test` remain strictly forbidden.
