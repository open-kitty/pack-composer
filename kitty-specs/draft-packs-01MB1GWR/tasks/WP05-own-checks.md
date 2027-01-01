---
work_package_id: WP05
title: The page's own checks of shape
dependencies:
- WP04
requirement_refs:
- FR-012
- FR-020
- NFR-007
- C-002
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T025
- T026
- T027
phase: Phase 3 - Forms
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/scripts/build-validators.mjs
- web-ui/src/app/features/charter/draft/schemas/validators.js
- web-ui/src/app/features/charter/draft/shape.spec.ts
- web-ui/src/app/features/charter/draft/shape.ts
- web-ui/src/app/features/charter/organisms/draft-findings.ts
- web-ui/src/app/features/charter/organisms/schema-form.ts
- web-ui/src/app/features/charter/pages/draft-check.page.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
execution_mode: code_change
owned_files:
- docs/architecture.md
- web-ui/package-lock.json
- web-ui/package.json
- web-ui/scripts/build-validators.mjs
- web-ui/src/app/features/charter/draft/schemas/validators.js
- web-ui/src/app/features/charter/draft/shape.spec.ts
- web-ui/src/app/features/charter/draft/shape.ts
- web-ui/src/app/features/charter/organisms/draft-findings.ts
- web-ui/src/app/features/charter/organisms/schema-form.ts
- web-ui/src/app/features/charter/pages/draft-check.page.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#6'
---

# Work Package Prompt: WP05 - The page's own checks of shape

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person sees a missing field while typing, said to be the page's own finding. Nothing is blocked. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP05 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T025 - Validators made at build time

One script makes one self-contained module from the schemas. It is committed, and a test makes it again and compares.

### T026 - Findings beside the field, and on the check page

In the page's words, never in Charter's place. No finding disables a button.

### T027 - Another version of the schemas

If `/info` names another version, the page says that its checks may not fit, and names both.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are.
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Break one field of each kind: the finding stands under "This page found", and the check can still be sent.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

The page is taken for Charter. **Does not start before the operator has seen the exact words of the exception to PC-001.**

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
