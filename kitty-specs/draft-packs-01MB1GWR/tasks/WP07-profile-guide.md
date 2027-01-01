---
work_package_id: WP07
title: A guide for an agent profile
dependencies:
- WP06
requirement_refs:
- FR-025
- NFR-001
- NFR-002
- NFR-003
- NFR-004
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T031
- T032
- T033
- T034
phase: Phase 4 - Profile
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/draft/profile.spec.ts
- web-ui/src/app/features/charter/draft/profile.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/profile-review.ts
- web-ui/src/app/features/charter/organisms/profile-steps.ts
- web-ui/src/app/features/charter/pages/new-profile.page.ts
- web-ui/src/app/features/charter/pages/new-profile.spec.ts
- web-ui/src/app/features/charter/state/profile-guide.state.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/src/app/features/charter/charter.routes.ts
- web-ui/src/app/features/charter/draft/profile.spec.ts
- web-ui/src/app/features/charter/draft/profile.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/organisms/profile-review.ts
- web-ui/src/app/features/charter/organisms/profile-steps.ts
- web-ui/src/app/features/charter/pages/new-profile.page.ts
- web-ui/src/app/features/charter/pages/new-profile.spec.ts
- web-ui/src/app/features/charter/state/profile-guide.state.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#7'
---

# Work Package Prompt: WP07 - A guide for an agent profile

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person makes an agent profile in four steps from what the pack and its dependencies hold, and sees the exact result before it is added. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP07 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T031 - A profile as a file and lines

Pure: from the answers to the profile file and the lines for the relation file, with the functions of WP04 and WP06.

### T032 - Four steps

Story 5, scenarios 1 to 3, 6 to 10. Guidance from the draft and the packs it depends on. A relation beside each reference unless unticked, with what it brings into force.

### T033 - Review, then add

The profile as it reads, the exact file, the exact lines, what was left out. Leaving half-way asks, and adds nothing.

### T034 - Prove it

Keyboard alone, once with a screen reader, against a running Charter, and tried by people.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are.
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Make "Spring Sam" through the guide only, register, and read the profile in Charter.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

A relation brings much more into force than the person expects.

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
