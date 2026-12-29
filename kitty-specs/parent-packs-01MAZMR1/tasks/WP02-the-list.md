---
work_package_id: WP02
title: The list, as a function; ranges and width of the index table
dependencies: []
requirement_refs:
- FR-002
- FR-004
- FR-011
- FR-014
- FR-015
- FR-017
- C-001
- C-002
planning_base_branch: claude/mission-8-parent-packs
merge_target_branch: claude/mission-8-parent-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-8-parent-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-8-parent-packs unless the human explicitly redirects the landing branch.
subtasks:
- T005
- T006
- T007
- T008
- T009
- T010
history:
- at: '2026-12-29T01:20:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/state/
create_intent:
- web-ui/src/app/features/charter/state/registration-list.ts
- web-ui/src/app/features/charter/state/registration-list.spec.ts
- web-ui/src/app/features/charter/organisms/index-table.spec.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/state/registration-list.ts
- web-ui/src/app/features/charter/state/registration-list.spec.ts
- web-ui/src/app/features/charter/organisms/index-table.ts
- web-ui/src/app/features/charter/organisms/index-table.spec.ts
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP02 – The list, as a function; ranges and width of the index table

## ⚡ Do This First: Load Agent Profile

Load `frontend-freddy` with the `/spk-charter-profile-load` skill (or `spec-kitty agent profile show frontend-freddy`) and work by it before reading on. Role: implementer.

## Objective

A pure function says what would be registered, in which order, with which action and precondition, beside what is held.

## Read before you start

- `kitty-specs/parent-packs-01MAZMR1/`: `spec.md` (scenarios and requirements FR-002, FR-004, FR-011, FR-014, FR-015, FR-017, C-001, C-002), `data-model.md`, `plan.md` ("Design", "Every way a run ends"), and `design/` for what a person sees.
- `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md`.
- The present code: `web-ui/src/app/features/charter/state/registration.state.ts`, `pages/registration.page.ts`, `organisms/`, `pages/registration.spec.ts`, `testing/fixture-charter-port.ts`.

## Rules that hold for every step

- Charter decides. No version is compared with a range, nothing is sorted, nothing is sent again by itself.
- Test first: see each test fail for the right reason, then pass. Tests are in the same commit as the code. No existing test is weakened, skipped or changed, unless a step here says so.
- Signals, `input()`/`output()`, no `any`, no nested subscriptions, organisms without services.
- The words of the page are plain and those of the spec. Charter's words are shown as they came.
- Conventional commits with the trailers the repository's log shows. No model names, personal details, company names or machine paths.
- Nothing is pushed.

## Steps

### T005 – Action and precondition from one function

```ts
export type ListAction =
  | { kind: 'leave' }
  | { kind: 'create'; precondition: { ifNoneMatch: '*' } }
  | { kind: 'replace'; precondition: { ifMatch: string }; revision: string }
  | { kind: 'none' }                      // held nowhere and in no index
  | { kind: 'blocked'; reason: string };  // the wanted pack is held, its revision could not be read
```

Follow "Action and precondition" in `data-model.md` line by line, including its order (same, elsewhere, other, none). It takes the `HeldMatch` the state already computes. `ifMatch` is the revision in double quotes, as `preconditionFor` writes it. Do not call `preconditionFor`: it goes by pack id only. Do not compare versions anywhere.

### T006 – Gather what is missing: the walk, in a commit of its own

One small exported function, documented with the open question of the spec ("Rulings this design is bound by"): given the wanted index entries, the index and what is held, return the entries and ids reached by `depends_on`, each once. A wanted pack is walked even when it is held, unless `keepHeld` leaves it alone; the walk stops at every other held pack. Test: the wanted pack is held and its new version builds on one that is not: `create`, then `replace`, `othersMissing` 1. By descriptor id; where the index gives none, by the name it gives. It must end on a circle and on duplicate names. Nothing else in the code base follows `depends_on`.

### T007 – The list

```ts
export interface ListEntry {
  readonly key: string;                 // descriptor id, else name
  readonly pack: IndexPack | null;      // null: not in this index
  readonly name: string | null;
  readonly askedBy: readonly { name: string; range?: string }[];
  readonly match: HeldMatch;
  readonly heldAs: readonly { packId: string; held: HeldPack }[];
  readonly wanted: boolean;
  readonly action: ListAction;
  readonly url: string | null;          // null: the index names no address for archives
  readonly unanswered: boolean;         // it read "no answer" in the run before
}
export interface RegistrationList {
  readonly entries: readonly ListEntry[];
  readonly toSend: number;
  readonly othersMissing: number;       // neither held nor wanted, in the index or not
  readonly blocked: string | null;      // why it cannot be agreed to; never a misfit
}
export function registrationList(input: {
  wanted: readonly string[];            // descriptor ids or names of index entries
  index: readonly IndexPack[];
  matches: ReadonlyMap<string, HeldMatch>;
  held: ReadonlyMap<string, HeldPack>;
  assetBaseUrl: string | null;
  keepHeld?: boolean;                   // after a run, or for one's own pack: a held wanted pack is left alone
  unanswered?: ReadonlySet<string>;
}): RegistrationList;
```

Order: the index's, by filtering it. An id in no index stands before the first entry that asks for it. A held pack that is not in the index has its own row. `askedBy` is filled for every entry, whatever its version. Take only types from `registration.state.ts`; that file will import this one.

### T008 – What is agreed to

```ts
export interface AgreedPack { readonly key: string; readonly name: string; readonly request: RegistrationRequest; readonly precondition: RegistrationPrecondition }
export function agreed(list: RegistrationList): readonly AgreedPack[];
```

Only `create` and `replace` entries, in order, with the precondition of the entry's own action. One test per row of the data model's table, with the expected precondition written out (`{ ifMatch: '"sha256:p"' }`, `{ ifNoneMatch: '*' }`), not read from the action.

### T009 – Ranges in the index table

In "Depends on", show each dependency's name and its range as published (FR-014), one per line. No verdict beside it.

### T010 – Width of the index table, in a commit of its own

FR-017. "Depends on" and "Archive" wrap, so that the table is no wider than its container and the buttons are on screen at 1280 px. Commit message `fix(web-ui): keep the index table's buttons on screen`. Nothing else in that commit: it may be taken out of this mission. jsdom has no layout; measure in the browser with Open Packs v0.4.0 (`scrollWidth` against `clientWidth` of `[hlmTableContainer]`) and write both numbers, before and after, into the hand-off note.

## Branch Strategy

Planning branch and merge target: `claude/mission-8-parent-packs`. The worktree is given by the lane in `lanes.json`; do not choose a base by hand. Start with `spec-kitty agent action implement WP02 --agent claude --mission parent-packs-01MAZMR1`.

## Definition of Done

- Every step done, with its tests seen red first; the hand-off note names one red message per step.
- In `web-ui`: `npx ng test --watch=false` and `npm run build` pass, without a new warning.
- New code is called from where the plan says (its caller comes with WP04, except what the state already uses).
- Tables of cases for the function; no page, no port.

## Risks

An odd index must not make the walk endless; the row and the precondition must not come from two places.

## For the reviewer

Read the diff against the scenarios, not against this prompt. Try to break: an odd index must not make the walk endless; the row and the precondition must not come from two places. Check that no test was weakened and that nothing outside the owned files changed without a reason in the hand-off note.
