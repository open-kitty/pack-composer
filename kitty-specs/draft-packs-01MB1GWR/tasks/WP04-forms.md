---
work_package_id: WP04
title: Forms from Charter's published schemas
dependencies:
- WP03
requirement_refs:
- FR-019
- FR-020
- FR-021
- FR-022
- NFR-001
- NFR-003
- NFR-004
- NFR-005
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T019
- T020
- T021
- T022
- T023
- T024
phase: Phase 3 - Forms
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/draft/help-texts.ts
- web-ui/src/app/features/charter/draft/schema-fields.spec.ts
- web-ui/src/app/features/charter/draft/schema-fields.ts
- web-ui/src/app/features/charter/draft/schemas/README.md
- web-ui/src/app/features/charter/draft/yaml-edit.spec.ts
- web-ui/src/app/features/charter/draft/yaml-edit.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/pack-form.ts
- web-ui/src/app/features/charter/organisms/schema-form.spec.ts
- web-ui/src/app/features/charter/organisms/schema-form.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-forms.spec.ts
- web-ui/src/app/features/charter/state/draft.state.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/src/app/features/charter/draft/help-texts.ts
- web-ui/src/app/features/charter/draft/schema-fields.spec.ts
- web-ui/src/app/features/charter/draft/schema-fields.ts
- web-ui/src/app/features/charter/draft/schemas/README.md
- web-ui/src/app/features/charter/draft/yaml-edit.spec.ts
- web-ui/src/app/features/charter/draft/yaml-edit.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/organisms/pack-form.ts
- web-ui/src/app/features/charter/organisms/schema-form.spec.ts
- web-ui/src/app/features/charter/organisms/schema-form.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-forms.spec.ts
- web-ui/src/app/features/charter/state/draft.state.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#6'
---

# Work Package Prompt: WP04 - Forms from Charter's published schemas

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person makes and changes items and `pack.yaml` without knowing the format. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP04 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T019 - The schemas

Copied unchanged, with licence, version and checksum. A test compares the checksums.

### T020 - YAML edits for lists and nested values

Set, clear, add, remove, move; comments between entries stay; anchors refused. The fixture set of T007.

### T021 - One form for all kinds

One recursive component. Required first, the schema's names, its descriptions, else a help text marked as the page's. A value the schema does not allow is shown as its own choice.

### T022 - Form or text, without loss

Both show the same. A text that cannot be read keeps what was typed. Fields the form cannot show are named. Markdown preview for guides.

### T023 - New items, and the pack itself

Eight kinds (FR-019), a toolguide with its guide file. Name, version, dependencies chosen from what Charter holds.

### T024 - Tried by people

Two or three people who do not know the format. What stops them is written down.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are.
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Make a pack with one item of each kind that has a form, without touching text, and register it.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

The form shows one thing and the file says another. **Does not start before the maintainer's word on copying the schemas.**

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
