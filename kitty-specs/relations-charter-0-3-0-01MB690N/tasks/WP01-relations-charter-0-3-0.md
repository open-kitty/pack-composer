---
work_package_id: WP01
title: Relations with Charter 0.3.0
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
planning_base_branch: claude/round-2-39
merge_target_branch: claude/round-2-39
branch_strategy: Planning artifacts for this mission were generated on claude/round-2-39. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/round-2-39 unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
phase: Phase 1 - Fix
history:
- at: '2026-12-31T15:00:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/testing/recorded/graph-charter-0-3-0.json
- web-ui/src/app/features/charter/testing/recorded/titles-charter-0-3-0.json
execution_mode: code_change
owned_files:
- docs/architecture.md
- web-ui/e2e/relations.spec.ts
- web-ui/src/app/features/charter/data-access/charter.models.ts
- web-ui/src/app/features/charter/data-access/graph.models.ts
- web-ui/src/app/features/charter/organisms/node-list.spec.ts
- web-ui/src/app/features/charter/organisms/node-list.ts
- web-ui/src/app/features/charter/organisms/pack-picture.spec.ts
- web-ui/src/app/features/charter/pages/offering-picture.spec.ts
- web-ui/src/app/features/charter/pages/offering.page.ts
- web-ui/src/app/features/charter/pages/relations.page.spec.ts
- web-ui/src/app/features/charter/pages/relations.page.ts
- web-ui/src/app/features/charter/state/relations.spec.ts
- web-ui/src/app/features/charter/state/relations.state.spec.ts
- web-ui/src/app/features/charter/state/relations.state.ts
- web-ui/src/app/features/charter/state/relations.ts
- web-ui/src/app/features/charter/testing/fixture-graphs.ts
- web-ui/src/app/features/charter/testing/recorded/README.md
- web-ui/src/app/features/charter/testing/recorded/graph-charter-0-3-0.json
- web-ui/src/app/features/charter/testing/recorded/titles-charter-0-3-0.json
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 - Relations with Charter 0.3.0

## Objective

Do what `spec.md` asks, in the way `plan.md` lays down. The facts about Charter 0.3.0 are in `research.md`. Read `AGENTS.md`, `web-ui/AGENTS.md` and the files you own first.

## Subtasks

### T001 - Recorded answers and red tests

- Record the graph and the titles of one activation of Charter 0.3.0, cut as `testing/recorded/README.md` says.
- `pageOf` and `nodeAt`: `meta` alone, both, `meta` that cannot be read beside a good link, an artefact called `meta`.
- All 24 directives are found by title, and all 175 nodes have a page.
- The list, when a title belongs to no node or a page of titles is partial. The page, when the graph is partial, whole, or does not say.

### T002 - The change

As in the table of `plan.md`, with the sentence in `docs/architecture.md`.

### T003 - The browser checks

- Prove the cause first: a script that comes late and slowly makes the test of the first page fail as in the review. Then repair it.
- The free place for the focus; the whole page in narrow windows; the new state in the list of states.

### T004 - Repeated tests

For each test that goes: break what it looks at, and name the test that still fails.

### T005 - Proof

In `red-proof.md`: red messages, breaks, counts, ten full runs, the look at the page with Charter 0.3.0.

## Rules

- Only `owned_files` change, and `red-proof.md` in the mission's folder.
- No test or accessibility rule is skipped or weakened. No personal data, machine paths, AI model names or mission names in product or test files.

## Definition of Done

- Code, tests and documentation together, green, with red proof. Whole suites and build pass.

## Review guidance

- Undo each product edit alone: does a test fail for that reason?
- Does the page now say anything Charter did not?
- Was a test taken away that was the only one to see something?
