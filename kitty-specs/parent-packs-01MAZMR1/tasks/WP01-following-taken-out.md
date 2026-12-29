---
work_package_id: WP01
title: Following, taken out and corrected
dependencies: []
requirement_refs:
- FR-005
- FR-006
- NFR-005
planning_base_branch: claude/mission-8-parent-packs
merge_target_branch: claude/mission-8-parent-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-8-parent-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-8-parent-packs unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
history:
- at: '2026-12-29T01:20:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/state/
create_intent:
- web-ui/src/app/features/charter/state/registration-follow.ts
- web-ui/src/app/features/charter/state/registration-follow.spec.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/state/registration-follow.ts
- web-ui/src/app/features/charter/state/registration-follow.spec.ts
- web-ui/src/app/features/charter/state/registration.state.ts
- web-ui/src/app/features/charter/organisms/registration-status.ts
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP01 – Following, taken out and corrected

## ⚡ Do This First: Load Agent Profile

Load `frontend-freddy` with the `/spk-charter-profile-load` skill (or `spec-kitty agent profile show frontend-freddy`) and work by it before reading on. Role: implementer.

## Objective

One function sends and follows a registration and ends in exactly one of three ways: succeeded, refused, or no answer.

## Read before you start

- `kitty-specs/parent-packs-01MAZMR1/`: `spec.md` (scenarios and requirements FR-005, FR-006, NFR-005), `data-model.md`, `plan.md` ("Design", "Every way a run ends"), and `design/` for what a person sees.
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

### T001 – Tests for the ends that exist: five unanswered reads, ten minutes, a status read that Charter refuses

Write them against `RegistrationState` as it is, in `state/registration-follow.spec.ts`, with fake time (see "treats an accepted registration refused with 412 as stale" in `pages/registration.spec.ts` for the pattern). They describe today's behaviour and pass before the move. The refused status read is then changed on purpose in T003.

### T002 – Move sending and following into `state/registration-follow.ts`

```ts
/** How following a registration ended. */
export type RegistrationEnd = 'succeeded' | 'refused' | 'noAnswer';
export function followRegistration(port: CharterPort, request: RegistrationRequest, precondition: RegistrationPrecondition): Observable<RegistrationInHand>;
```

- `RegistrationRequest`, `RegistrationInHand`, `registrationLabel`, `packIdOf`, `isTerminal`, `isStale` and the constants move with it. `registration.state.ts` re-exports what others import from it today, so no import elsewhere changes.
- The function emits first what it is about to follow only if today's stream does; the order of emissions stays the same.
- `RegistrationState` keeps its `requests` subject and its outer `switchMap`: a new request still replaces following the one before (`claude/16-test-gaps` tests this). `claude/explorer-fixes` edits the first lines of that `switchMap`; leave them in this file.
- A pure move: every existing test passes unchanged. Commit it on its own.

### T003 – Add `end`, and the third end

`RegistrationInHand` gets `readonly end?: RegistrationEnd`, set exactly when `following` is false and something was sent.

| What came | `end` |
|---|---|
| status `succeeded` | `succeeded` |
| status `refused` | `refused` |
| the request refused with 4xx, or 503 | `refused` |
| the request answered 500, 502, 504, or any other 5xx but 503 | `noAnswer` |
| the request unanswered | `noAnswer` |
| a status read refused (401, 403, 404, 500, anything) | `noAnswer` |
| five status reads in a row unanswered | `noAnswer` |
| ten minutes | `noAnswer` |

`unsent` has no `end`. Charter's problem stays in `result` as it came. `stale` stays true for a 412 to the request or in a refused status only: a 412 to a status read is not stale.

### T004 – The status view says "no answer" for what it does not know

In `organisms/registration-status.ts`: when `end` is `noAnswer`, the page's sentence is "No answer: it is not known how the registration stands; it may or may not be registered. Read what Charter holds before trying again." (`pages/registration.spec.ts` expects its middle part and stays unchanged) (for a dry run: "No answer: the result of this preview is not known."), with Charter's problem below it under the context "Charter's answer to the status read" or "Charter's answer to the request", never "Charter refused the request". Keep the existing notes for five reads and ten minutes. No badge carries the page's own words.

## Branch Strategy

Planning branch and merge target: `claude/mission-8-parent-packs`. The worktree is given by the lane in `lanes.json`; do not choose a base by hand. Start with `spec-kitty agent action implement WP01 --agent claude --mission parent-packs-01MAZMR1`.

## Definition of Done

- Every step done, with its tests seen red first; the hand-off note names one red message per step.
- In `web-ui`: `npx ng test --watch=false` and `npm run build` pass, without a new warning.
- New code is called from where the plan says (its caller comes with WP04, except what the state already uses).
- Drive the function with fake time through every end, without a page.

## Risks

The rare ends are not tested on this base; test them before moving anything.

## For the reviewer

Read the diff against the scenarios, not against this prompt. Try to break: the rare ends are not tested on this base; test them before moving anything. Check that no test was weakened and that nothing outside the owned files changed without a reason in the hand-off note.
