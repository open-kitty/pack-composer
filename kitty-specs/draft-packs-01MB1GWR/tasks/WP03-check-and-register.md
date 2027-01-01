---
work_package_id: WP03
title: Check with Charter, and register once
dependencies:
- WP02
requirement_refs:
- FR-010
- FR-011
- FR-012
- FR-013
- FR-014
- FR-015
- FR-016
- FR-017
- FR-018
- FR-029
- NFR-001
- NFR-002
- NFR-003
- NFR-008
- C-002
- C-004
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T012
- T013
- T014
- T015
- T016
- T017
- T018
phase: Phase 2 - Charter
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/draft/pointer.spec.ts
- web-ui/src/app/features/charter/draft/pointer.ts
- web-ui/src/app/features/charter/draft/text-diff.spec.ts
- web-ui/src/app/features/charter/draft/text-diff.ts
- web-ui/src/app/features/charter/organisms/draft-bar.ts
- web-ui/src/app/features/charter/organisms/draft-changes.ts
- web-ui/src/app/features/charter/organisms/draft-findings.ts
- web-ui/src/app/features/charter/organisms/draft-text-field.ts
- web-ui/src/app/features/charter/organisms/held-beside-draft.ts
- web-ui/src/app/features/charter/pages/draft-charter.spec.ts
- web-ui/src/app/features/charter/pages/draft-check.page.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-register.page.ts
- web-ui/src/app/features/charter/state/draft-check.spec.ts
- web-ui/src/app/features/charter/state/draft-check.ts
- web-ui/src/app/features/charter/state/draft-registration.spec.ts
- web-ui/src/app/features/charter/state/draft-registration.ts
- web-ui/src/app/features/charter/state/draft.state.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/src/app/features/charter/charter.routes.ts
- web-ui/src/app/features/charter/data-access/charter-http.adapter.ts
- web-ui/src/app/features/charter/data-access/charter-port.ts
- web-ui/src/app/features/charter/data-access/charter.models.ts
- web-ui/src/app/features/charter/draft/pointer.spec.ts
- web-ui/src/app/features/charter/draft/pointer.ts
- web-ui/src/app/features/charter/draft/text-diff.spec.ts
- web-ui/src/app/features/charter/draft/text-diff.ts
- web-ui/src/app/features/charter/organisms/draft-bar.ts
- web-ui/src/app/features/charter/organisms/draft-changes.ts
- web-ui/src/app/features/charter/organisms/draft-findings.ts
- web-ui/src/app/features/charter/organisms/draft-text-field.ts
- web-ui/src/app/features/charter/organisms/held-beside-draft.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/pages/draft-charter.spec.ts
- web-ui/src/app/features/charter/pages/draft-check.page.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-register.page.ts
- web-ui/src/app/features/charter/state/draft-check.spec.ts
- web-ui/src/app/features/charter/state/draft-check.ts
- web-ui/src/app/features/charter/state/draft-registration.spec.ts
- web-ui/src/app/features/charter/state/draft-registration.ts
- web-ui/src/app/features/charter/state/draft.state.ts
- web-ui/src/app/features/charter/state/registration.state.ts
- web-ui/src/app/features/charter/testing/fixture-charter-port.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#6'
---

# Work Package Prompt: WP03 - Check with Charter, and register once

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person asks Charter about the whole draft as often as they like, goes from a problem to its place, and registers once, at a revision they saw. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP03 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T012 - A dry run without a precondition

A precondition "none", accepted for a dry run only, in the port, both adapters and `followRegistration`. A real registration cannot be sent with it: the types forbid it, and a test proves it.

### T013 - The check page

Before the press: nothing is stored, and which right it needs. Charter's answer unchanged; what the page found apart from it. An older answer says so, above it. One thing runs at a time.

### T014 - From a problem to its place

`draft/pointer.ts`: field, file, a file not in the draft, or nowhere. Never searches in `detail`. Tested with every refusal of research R3.

### T015 - Where it goes, with what precondition, and what is asked

One pure function for the whole table of `data-model.md`; a test for each row. "Held" is looked up among all packs, those with a refused closure included.

### T016 - The register page

Held beside draft, each changed file with before and after, what goes away, what cannot be known, activations, `modified`. Sent once. A 412 ends it. Focus and announcements from the plan.

### T017 - "Is this the pack Charter holds?"

A dry run of the files as opened. Only `unchanged` sets the known base.

### T018 - Prove it against Charter

Every scenario of stories 2 and 3 against a running Charter; keyboard alone; once with a screen reader. Needs the branches for #18 and #8 merged first.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are.
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Register as new, as a replacement, with a stale revision, an old version, a changed descriptor id and an id held by another pack; read the page each time.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

A colleague's work replaced unseen. This is the only package that writes to Charter.

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
