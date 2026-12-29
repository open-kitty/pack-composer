---
work_package_id: WP01
title: Offer no replacement of another pack
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
- NFR-001
- NFR-002
- C-001
- C-002
- C-003
planning_base_branch: claude/mission-no-false-replace
merge_target_branch: claude/mission-no-false-replace
branch_strategy: Planning artifacts for this mission were generated on claude/mission-no-false-replace. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-no-false-replace unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
history:
- at: '2026-12-29T18:30:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent: []
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/organisms/index-table.ts
- web-ui/src/app/features/charter/organisms/registration-form.ts
- web-ui/src/app/features/charter/pages/registration.spec.ts
- docs/architecture.md
- README.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 - Offer no replacement of another pack

## ⚡ Do This First: Load Agent Profile

Load the assigned profile (`frontend-freddy`) with `/spk-charter-profile-load` (or `spec-kitty agent profile show frontend-freddy`) before anything else. Then read `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md`, and this mission's `spec.md`, `plan.md` and `research.md`.

## Objective

A row of the index over another pack (match `other`) offers Preview only and says what the person can do. The notice of "A pack of your own" says that the held pack is replaced only if Charter accepts the person's pack, and how to compare the ids. The words are in `plan.md`, "Design".

## Subtasks

### T001 - Tests first

In `pages/registration.spec.ts`. Change the pinned tests exactly as the table in `research.md` says. Add: the row's words and that they describe Preview; another pack whose revision could not be read, or whose closure Charter refuses, has no write button, and in the first case no word about Preview; once the held pack is gone after a new read, the row offers Register; the notice says how to compare, only where a held id is known; no word about Preview where the index names no address for archives; two such rows each describe their own Preview. Run them against the unchanged code and keep the assertion failures.

### T002 - The row

In `organisms/index-table.ts`: leave out the write button when the match is `other`, and drop the `other` case of `writeLabel` and of the `replaces` line. Add the words after the two descriptor ids. Correct the class comment.

### T003 - The notice

In `organisms/registration-form.ts`: the changed words of the plan. The button stays.

### T004 - Documents

`docs/architecture.md`, "Registration names a precondition too": the row offers no write there, why, and that Preview still asks Charter. `README.md`, "Register packs": the same for a reader, and that removal is done through Charter.

## Rules

- Tests land in the same commit as the code. Never weaken, skip or delete a test.
- Change only the lines this needs: pull request 40 reworks the same table.
- No state, port or host change. `preconditionFor` stays.
- No model names, personal details or machine paths in code or commits.

## Definition of Done

`cd web-ui && npm run build && npm test -- --watch=false` and `cd host && npm test` pass; the red output is quoted in the handoff note. The orchestrator runs axe and the running Charter rc.10 on the built page; do not claim either.
