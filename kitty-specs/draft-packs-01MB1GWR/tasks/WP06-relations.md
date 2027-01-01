---
work_package_id: WP06
title: Relate items
dependencies:
- WP05
requirement_refs:
- FR-023
- NFR-001
- NFR-005
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T028
- T029
- T030
phase: Phase 3 - Forms
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/draft/relations.spec.ts
- web-ui/src/app/features/charter/draft/relations.ts
- web-ui/src/app/features/charter/draft/yaml-edit.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/relation-form.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-relations.spec.ts
- web-ui/src/app/features/charter/state/draft.state.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/src/app/features/charter/draft/relations.spec.ts
- web-ui/src/app/features/charter/draft/relations.ts
- web-ui/src/app/features/charter/draft/yaml-edit.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/organisms/relation-form.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-relations.spec.ts
- web-ui/src/app/features/charter/state/draft.state.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#6'
---

# Work Package Prompt: WP06 - Relate items

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person adds, changes and removes relations of an item, and learns which files still mention a removed one. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP06 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T028 - Write the relation file

Add and remove nodes and edges by splicing. Makes the file and names it in `pack.yaml` if a pack has none. Packs with split relations are text only.

### T029 - The form

Relation, target from the draft and the packs it depends on, when and why. What `requires` brings into force is said.

### T030 - Files that still mention an item

Named when an item is removed or its id is changed.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are.
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Relate two items, register, and read the relation in Charter.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

A relation that leads nowhere is accepted by Charter without a word.

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
