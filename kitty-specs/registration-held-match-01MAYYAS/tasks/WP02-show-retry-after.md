---
work_package_id: WP02
title: Show how long Charter asks to wait
dependencies:
- WP01
requirement_refs:
- FR-007
- FR-008
- FR-009
- NFR-002
- C-001
- C-002
planning_base_branch: claude/mission-18-registration-display
merge_target_branch: claude/mission-18-registration-display
branch_strategy: Planning artifacts for this mission were generated on claude/mission-18-registration-display. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-18-registration-display unless the human explicitly redirects the landing branch.
subtasks:
- T006
- T007
- T008
- T009
history:
- at: '2026-12-28T18:40:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent: []
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/data-access/result.ts
- web-ui/src/app/features/charter/data-access/charter-http.adapter.ts
- web-ui/src/app/features/charter/data-access/charter-http.adapter.spec.ts
- web-ui/src/app/features/charter/state/activation-editor.ts
- web-ui/src/app/features/charter/state/activation-editor.spec.ts
- web-ui/src/app/features/charter/organisms/problem-view.ts
- web-ui/src/app/features/charter/organisms/registration-status.ts
- web-ui/src/app/features/charter/organisms/write-outcome.ts
- web-ui/src/app/features/charter/organisms/organisms.spec.ts
- web-ui/src/app/features/charter/pages/new-activation.page.ts
- web-ui/src/app/features/charter/pages/pages.spec.ts
- host/test/host.test.mjs
- docs/architecture.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 - Show how long Charter asks to wait

## ⚡ Do This First: Load Agent Profile

Load the assigned profile (`frontend-freddy`) with `/spk-charter-profile-load` (or `spec-kitty agent profile show frontend-freddy`) before anything else. Then read `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md`, and this mission's `spec.md` and `plan.md`.

## Branch Strategy

Planning branch and merge target: `claude/mission-18-registration-display`. Work where `spec-kitty agent action implement` says; the topology is a single branch.

## Objective

A refused write says how long Charter asked to wait. The page never retries by itself.

## Subtasks

### T006 - Carry the header (FR-008)

`Refused` gains `readonly retryAfter?: string`, and `refused(problem, retryAfter?)`. The problem stays unchanged. In `CharterHttpAdapter.request`, pass the `retry-after` header of Charter's own refusals; never for an answer the host marks as its own. Keep the header only when it is `^\d+$` or an IMF-fixdate (`Wed, 21 Oct 2026 07:28:00 GMT`), checked by pattern; never use `Date` to decide. Anything else is undefined.

Adapter tests: `5`, `0`, the date above, and `-1`, `1.5`, `soon 1`, `5, 5`, absent (all undefined), and a host refusal with the header (undefined). Assert that the problem is unchanged.

### T007 - Say it (FR-007)

`ProblemView` gains an optional input `retryAfter`. Seconds: "Charter asked to wait 5 seconds before trying again." ("1 second", "0 seconds"). Date: "Charter asked to wait until <the value as sent>." Nothing otherwise. No timer and no countdown.

### T008 - Three writes (FR-007, FR-009)

Pass it from `registration-status.ts` (the refused request), `write-outcome.ts` (add `retryAfter?` to the refused `WriteOutcome` in `performIntent`) and `new-activation.page.ts`. In `pages/pages.spec.ts` render `RegistrationPage`, `ActivationPage` and `NewActivationPage`, click the real write with a refused answer that carries `5`, and assert the exact sentence in the DOM. A `performIntent` test is additional, not a substitute. In the registration case install fake timers only after the page has rendered, advance past the delay with `advanceTimersByTimeAsync` and `detectChanges`, and assert that no second register call was made.

### T009 - Host and docs

Extend `host/test/host.test.mjs` to pin that `Retry-After` comes back from Charter (existing behaviour; it passes at once, say so in the note).

In `docs/architecture.md`, under "Registration names a precondition too", add: a row compares the index's descriptor id with the held one; where another pack holds the id it says so and leaves the decision to Charter; the revisions are read again together with the offering, and nothing is sent meanwhile; a 412 of an accepted registration counts as stale. Under "Words are Charter's" or the port rule, add that a refusal carries Charter's `Retry-After`, which is shown and never acted on. Keep the document's style and line width.

## Rules

- Test first. Run the new tests against the unchanged code and keep the failing output (assertion failures, not compile errors) for the handoff note; then implement. First add only the declarations (`Refused.retryAfter?`, the second parameter of `refused`, `WriteOutcome.retryAfter?`, the unused `ProblemView` input) with no behaviour, and take the red output against that.
- Tests land in the same commit as the code. Never weaken, skip or delete a test.
- Do not move or reformat unrelated code. Another mission adds registration tests in new spec files: put yours in the existing ones named here.
- Organisms import only types from `state/` and `data-access/`. No `any`, no `ngClass`, no explicit `OnPush`.
- No model names, personal details or machine paths in code or commits.

## Definition of Done

`cd web-ui && npm run build && npm test -- --watch=false` and `cd host && npm test` pass; the red output is quoted in the handoff note.
