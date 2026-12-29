---
work_package_id: WP03
title: The run, as a stream
dependencies:
- WP01
- WP02
requirement_refs:
- FR-003
- FR-004
- FR-004a
- FR-005
- FR-006
- FR-007
- NFR-004
planning_base_branch: claude/mission-8-parent-packs
merge_target_branch: claude/mission-8-parent-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-8-parent-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-8-parent-packs unless the human explicitly redirects the landing branch.
subtasks:
- T011
- T012
- T013
history:
- at: '2026-12-29T01:20:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/state/
create_intent:
- web-ui/src/app/features/charter/state/registration-run.ts
- web-ui/src/app/features/charter/state/registration-run.spec.ts
- web-ui/src/app/features/charter/testing/registration-fixtures.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/state/registration-run.ts
- web-ui/src/app/features/charter/state/registration-run.spec.ts
- web-ui/src/app/features/charter/testing/registration-fixtures.ts
- web-ui/src/app/features/charter/testing/index.ts
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP03 – The run, as a stream

## ⚡ Do This First: Load Agent Profile

Load `frontend-freddy` with the `/spk-charter-profile-load` skill (or `spec-kitty agent profile show frontend-freddy`) and work by it before reading on. Role: implementer.

## Objective

What was agreed is sent one by one; the run stops at the first pack that does not succeed and accounts for every pack.

## Read before you start

- `kitty-specs/parent-packs-01MAZMR1/`: `spec.md` (scenarios and requirements FR-003, FR-004, FR-004a, FR-005, FR-006, FR-007, NFR-004), `data-model.md`, `plan.md` ("Design", "Every way a run ends"), and `design/` for what a person sees.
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

### T011 – The run

First `testing/registration-fixtures.ts`, beside the shared fixture port and leaving it as it is: a port that extends `FixtureCharterPort` with answers per pack id and one registration id per request, and the six packs of `event-driven` from Open Packs v0.4.0 as an index, with 26-character descriptor ids. WP04 and WP05 use it too.

```ts
export type RunEnd = 'completed' | 'refused' | 'noAnswer' | 'stopped';
export type RunPackState = 'notSentYet' | 'inHand' | 'succeeded' | 'refused' | 'noAnswer' | 'notSent';
export interface RunPack { readonly agreed: AgreedPack; readonly state: RunPackState; readonly inHand: RegistrationInHand | null }
export interface RegistrationRun {
  readonly packs: readonly RunPack[];
  readonly at: number;                  // 0-based position among the packs sent
  readonly end: RunEnd | null;
}
export function registrationRun(
  packs: readonly AgreedPack[],
  follow: (request: RegistrationRequest, precondition: RegistrationPrecondition) => Observable<RegistrationInHand>,
  stopAsked: () => boolean,
): Observable<RegistrationRun>;
```

- It emits at once on subscribing, with pack 1 `inHand` and its `inHand` null, and again before each later send: `follow` says nothing until the request is answered.
- One subscription, no nested ones; unsubscribing sends nothing more.
- The next pack is sent only on `end: 'succeeded'`. `stopAsked` is looked at before each send, not during.
- It takes nothing from what is held: the agreed packs are all it knows.
- If the last pack succeeds although a stop was asked for, the run is `completed`.

### T012 – One test per row of "Every way a run ends"

See `plan.md`. For each: what every pack reads, what was sent, and that nothing is sent afterwards, also when time goes on.

### T013 – The decisive tests

- What is held changes while pack 1 runs: pack 3 still goes out create-only, and its 412 ends the run as `refused`.
- A status read answered 500 ends as `noAnswer`, not `refused`.
- Stop asked for while a pack is followed: it is followed to its end, nothing after it is sent.
- Unsubscribing while a request is out: no further request, no further status read.
- n packs send n registrations at most, and never two status reads at once.

## Branch Strategy

Planning branch and merge target: `claude/mission-8-parent-packs`. The worktree is given by the lane in `lanes.json`; do not choose a base by hand. Start with `spec-kitty agent action implement WP03 --agent claude --mission parent-packs-01MAZMR1`.

## Definition of Done

- Every step done, with its tests seen red first; the hand-off note names one red message per step.
- In `web-ui`: `npx ng test --watch=false` and `npm run build` pass, without a new warning.
- New code is called from where the plan says (its caller comes with WP04, except what the state already uses).
- A table with every way a run ends, over the fixture port with fake time.

## Risks

The costliest failure of the mission is here: replacing a pack nobody agreed to replace, or a false account.

## For the reviewer

Read the diff against the scenarios, not against this prompt. Try to break: the costliest failure of the mission is here: replacing a pack nobody agreed to replace, or a false account. Check that no test was weakened and that nothing outside the owned files changed without a reason in the hand-off note.
