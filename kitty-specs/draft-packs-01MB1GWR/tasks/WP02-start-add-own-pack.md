---
work_package_id: WP02
title: Start empty, add files, and make a pack one's own
dependencies:
- WP01
requirement_refs:
- FR-003
- FR-024
- FR-027
- FR-028
- NFR-001
- NFR-002
- NFR-003
- NFR-005
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T007
- T008
- T009
- T010
- T011
phase: Phase 1 - Draft
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/draft/draft-files.ts
- web-ui/src/app/features/charter/draft/yaml-edit.spec.ts
- web-ui/src/app/features/charter/draft/yaml-edit.ts
- web-ui/src/app/features/charter/organisms/draft-bar.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/draft-file-list.ts
- web-ui/src/app/features/charter/organisms/draft-start-form.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-files.spec.ts
- web-ui/src/app/features/charter/pages/draft-start.spec.ts
- web-ui/src/app/features/charter/pages/drafts.page.ts
- web-ui/src/app/features/charter/state/draft.state.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/package-lock.json
- web-ui/package.json
- web-ui/src/app/features/charter/draft/draft-files.ts
- web-ui/src/app/features/charter/draft/yaml-edit.spec.ts
- web-ui/src/app/features/charter/draft/yaml-edit.ts
- web-ui/src/app/features/charter/organisms/draft-bar.ts
- web-ui/src/app/features/charter/organisms/draft-file-actions.ts
- web-ui/src/app/features/charter/organisms/draft-file-list.ts
- web-ui/src/app/features/charter/organisms/draft-start-form.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/draft-files.spec.ts
- web-ui/src/app/features/charter/pages/draft-start.spec.ts
- web-ui/src/app/features/charter/pages/drafts.page.ts
- web-ui/src/app/features/charter/state/draft.state.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#6'
---

# Work Package Prompt: WP02 - Start empty, add files, and make a pack one's own

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person starts an empty pack, adds, renames and removes files, and says whether an opened pack becomes a new version or a pack of their own. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP02 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T007 - Change one text value of a YAML file

Add `yaml`. `draft/yaml-edit.ts` finds the byte range of a top-level value, replaces only that, reads the result again and compares. If it differs, nothing is written. Plain where that reads back the same, else double quotes. Alias limit on. Every YAML file of a fixture set made from Open Packs: no byte outside the value changes.

### T008 - Start an empty pack

Id by the schema's rule, "Spring Rules" offered as `spring-rules`; version; a new descriptor id, shown. The draft holds `pack.yaml` alone.

### T009 - A new version, or a pack of one's own

Asked when an archive is opened (story 6). The version, or the name and descriptor id, are written with T007. The licence reminder with the files whose name says licence, notice or readme; a line for `README.md` offered, seen and edited by the person.

### T010 - Add, rename, remove, take back

Text files by path, with the path rules of the archive reader. A removal can be taken back until the draft is discarded. `._` files and `.git` can be removed at once. Focus as in the table of the plan.

### T011 - Version not changed, and what to delete

"The version is still 3.1.0…" on save. The list of files to delete in the repository: the manifest, and everything removed or renamed.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are.
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Open a pack, choose each way, and read `pack.yaml` in the saved archive.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

A YAML value written so that it reads back differently.

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
