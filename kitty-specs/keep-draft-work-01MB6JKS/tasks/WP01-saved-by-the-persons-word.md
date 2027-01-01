---
work_package_id: WP01
title: Saved by the person's word, and the points of the review
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-007
- FR-008
- FR-009
- FR-010
- FR-011
planning_base_branch: claude/mission-round-3-73
merge_target_branch: claude/mission-round-3-73
branch_strategy: Planning artifacts for this mission were generated on claude/mission-round-3-73. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-round-3-73 unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
- T006
- T007
- T008
phase: Phase 1 - Fix
history:
- at: '2026-12-31T17:40:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/data-access/browser-tab.ts
- web-ui/src/app/features/charter/state/unsaved-draft.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/e2e/accessibility.spec.ts
- web-ui/src/app/app.spec.ts
- web-ui/src/app/layout/**
- web-ui/src/app/features/charter/**
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 - Saved by the person's word, and the points of the review

## Do This First: Load Agent Profile

Load `frontend-freddy` and work by it. Read `spec.md`, `plan.md`, `AGENTS.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the project charter.

## Objective

Make the changes of `plan.md`, test first, with their lines in `docs/architecture.md` and `README.md` in the same commits.

## Subtasks

### T001 - Handed over is not saved

`Draft.confirmed` holds the last file the person said they have. `unsavedFiles` compares with it, or else with what was opened. The notice of a file that was handed over offers "I have the file" while something is unsaved, and "Hide this" always. Both close it and move the focus to the heading. A save that fails takes the notice away. `lossOf` says that something is not saved, and when a file was handed over, that the person has not said that they have it, and that later changes are not in it.

### T002 - What the page says

As story 3 of `spec.md`. The table of kinds in `draft-files.ts` goes; the groups are the first folder of each path.

### T003 - "Show"

The selection field changes nothing. "Show" beside it goes to the file and moves the focus as a link of the list does. The special case for the focus goes.

### T004 - Layers

`data-access/browser-tab.ts` hands a file to the browser and asks before the tab closes. `DISCARD` moves to the state.

### T005 - Work, not time

Two tests in place of the one, each shown red with its fault put back.

### T006 - Five links

One row from 47rem, with tight links up to 50rem, so that a window of 768 px with a scrollbar keeps one row. Measured in a browser at the widths around it. axe for a draft that is handed over, that the person has, and in a narrow window.

### T007 - The mark

A commit of its own. `UnsavedDraft` in the root, written by `DraftState`, read by the shell. The dot takes no room, is seen in forced colours, and is words for a screen reader.

### T008 - Proof

`red-proof.md` holds the message of each new test on the code as it was. Build, web UI, host and browser checks. Each pack of Open Packs v0.8.0: open, change, save, compare.

## Rules

- No test is skipped or weakened, and no guarantee is held by two tests.
- Plain sentence titles, strict types, no `any`, no real waiting.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.
- `npx playwright install` is never run.

## Definition of Done

- Green suites, the record, and a commit for the mark that can be taken back alone.

## Review guidance

- Take each product edit back alone: does a test fail for that reason?
- Find an order of changing, saving, failing, hiding, confirming, opening and discarding in which work goes without a question.
- Read every sentence of the drafts pages: is it true, and does the page know it?
- Where is the focus after each button that goes?
