---
work_package_id: WP01
title: Held match by identity
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-002a
- FR-003
- FR-004
- FR-005
- FR-006
- FR-006a
- NFR-001
- NFR-002
- C-001
- C-003
planning_base_branch: claude/mission-18-registration-display
merge_target_branch: claude/mission-18-registration-display
branch_strategy: Planning artifacts for this mission were generated on claude/mission-18-registration-display. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-18-registration-display unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
history:
- at: '2026-12-28T18:40:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent: []
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/state/registration.state.ts
- web-ui/src/app/features/charter/organisms/index-table.ts
- web-ui/src/app/features/charter/organisms/registration-form.ts
- web-ui/src/app/features/charter/pages/registration.page.ts
- web-ui/src/app/features/charter/pages/registration.spec.ts
- web-ui/src/app/features/charter/testing/fixture-charter-port.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 - Held match by identity

## ⚡ Do This First: Load Agent Profile

Load the assigned profile (`frontend-freddy`) with `/spk-charter-profile-load` (or `spec-kitty agent profile show frontend-freddy`) before anything else. Then read `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md`, and this mission's `spec.md` and `plan.md`.

## Branch Strategy

Planning branch and merge target: `claude/mission-18-registration-display`. Work where `spec-kitty agent action implement` says; the topology is a single branch.

## Objective

Each index row says which pack Charter really holds and leaves the refusal of another pack to Charter; the revision a replacement names is always the one last read.

## Context

Charter judges `If-Match` and `If-None-Match: *` against the pack stored under the target **pack id**. A replacement never changes the **descriptor id**. So `preconditionFor(packId, held)` must stay exactly as it is; the descriptor id decides only what a row says and offers.

## Subtasks

### T001 - Fixture

In `testing/fixture-charter-port.ts` give the index entries `descriptor_pack_id` (`D-F` for foundation, `D-R` for rust), matching the offering. Change nothing else.

### T002 - Holdings as one read (FR-006)

Replace the chained `offering` / `heldIds` / `revisions` in `RegistrationState` with one `charterResource` that reads the offering, then `port.pack(id)` for each pack, and answers the `Map<string, HeldPack>`. An offering that is refused or unavailable is passed on as it is; a pack that cannot be read has revision null. `held` is that map when the view is ready, else null. While the view is `refreshing` the map stays, but `canSubmit` is false and `submit()` returns at once: `inHand` is unchanged and no further read starts. Keep the existing "could not be read" branch for a held pack whose revision is null. All places that reloaded the offering reload this.

Tests in `pages/registration.spec.ts`:
- after a 412 at the request, with `port.pack` now answering another revision, `held()` shows it and the next submit names it in `If-Match`;
- the same after a successful replacement;
- while the second read is pending (a promise the test holds), rows stay, `canSubmit()` is false, and `submit()` makes no register call, leaves `inHand` alone and starts no read.

### T003 - Stale after acceptance (FR-006a)

Where a polled status ends `refused` with `problem.status === 412`, set `stale` as for a 412 at the request, so the holdings are read again. Test it with `registration` answering `ok({ registrationId, state: 'refused', packId, acceptedAt, problem: { title, status: 412 } })`, not a `refused(...)` Result: `stale` is true, the offering and `port.pack` are read again, and the next submit names the new revision. The same `ok` shape with `problem.status` 409 is not stale.

### T004 - The match and the rows (FR-001 to FR-004)

In `state/registration.state.ts` add:

```ts
export type HeldMatch =
  | { kind: 'same'; held: HeldPack; compared: boolean; elsewhere: readonly string[] }
  | { kind: 'other'; held: HeldPack; elsewhere: readonly string[] }
  | { kind: 'elsewhere'; elsewhere: readonly string[] }
  | { kind: 'none' };
export function matchHeld(entry: IndexPack, held: ReadonlyMap<string, HeldPack>): HeldMatch
```

`elsewhere` lists every other pack id that holds the entry's descriptor id. An entry without a descriptor id matches by id with `compared: false`. Expose `matches`, a computed `ReadonlyMap<string, HeldMatch> | null` by entry name (null while the holdings are not known), and pass it to `app-index-table` in place of `held`.

| Match | "Charter holds" cell | Buttons |
|---|---|---|
| same | version, state, revision as today; when not compared, also "matched by id only: the index names no descriptor id"; when also elsewhere, "also held as <ids>" | Preview, Replace |
| other | "another pack holds this id", its version and state, "held <descriptor id>", "index <descriptor id>"; when also elsewhere, "this pack is held as <ids>" | Preview, Replace (named "Replace the other pack held as <name>") |
| elsewhere | "held as <ids>" | Preview, Register |
| none | "not held" | Preview, Register |

The `other` row keeps its replace button: the page warns, Charter decides (operator decision). Text carries the meaning, not colour alone.

Tests (render the page with holdings and index overridden): one per match kind, plus other-and-elsewhere, same-and-elsewhere, and elsewhere with two ids, asserting text, which buttons exist, and that each keeps its pack-specific `aria-label`. On the `other` row also click Preview and assert `If-Match` with the held revision and `dryRun` true: the precondition follows the pack id (FR-005). On the `elsewhere` row click Register and assert `If-None-Match: *`.

### T005 - Own pack form (FR-002a)

In the replacement warning of `registration-form.ts` add the held descriptor id and that Charter replaces a pack only with one that declares the same id. Test it.

## Rules

- Test first. Run the new tests against the unchanged code and keep the failing output (assertion failures, not compile errors) for the handoff note; then implement. Write the red tests through the page and existing state members, not through `matchHeld` or `matches`, so that they compile today. The compared `same`, `none`, FR-005 and 409 cases are ratchets that pass at once; list them as such.
- Tests land in the same commit as the code. Never weaken, skip or delete a test.
- Do not move or reformat unrelated code. Another mission adds registration tests in new spec files: put yours in the existing ones named here.
- Organisms import only types from `state/` and `data-access/`. No `any`, no `ngClass`, no explicit `OnPush`.
- No model names, personal details or machine paths in code or commits.

## Definition of Done

`cd web-ui && npm run build && npm test -- --watch=false` and `cd host && npm test` pass; the red output is quoted in the handoff note. The orchestrator runs axe on the built page; do not claim an axe result.
