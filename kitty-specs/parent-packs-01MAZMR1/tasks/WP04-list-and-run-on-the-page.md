---
work_package_id: WP04
title: List and run on the page
dependencies:
- WP03
requirement_refs:
- FR-001
- FR-006
- FR-007
- FR-008
- FR-008a
- FR-009
- FR-010
- FR-011
- FR-013
- FR-015
- FR-016
- NFR-001
- NFR-002
- NFR-003
- C-003
- C-004
- C-005
planning_base_branch: claude/mission-8-parent-packs
merge_target_branch: claude/mission-8-parent-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-8-parent-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-8-parent-packs unless the human explicitly redirects the landing branch.
subtasks:
- T014
- T015
- T016
- T017
- T018
- T019
- T020
- T025
history:
- at: '2026-12-29T01:20:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/organisms/
create_intent:
- web-ui/src/app/features/charter/organisms/registration-list.ts
- web-ui/src/app/features/charter/organisms/registration-list.spec.ts
- web-ui/src/app/features/charter/pages/registration-list.spec.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/organisms/registration-list.ts
- web-ui/src/app/features/charter/organisms/registration-list.spec.ts
- web-ui/src/app/features/charter/organisms/problem-view.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/pages/registration.page.ts
- web-ui/src/app/features/charter/pages/registration-list.spec.ts
- web-ui/src/app/ui/loading-indicator.ts
- docs/architecture.md
- README.md
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP04 – List and run on the page

## ⚡ Do This First: Load Agent Profile

Load `frontend-freddy` with the `/spk-charter-profile-load` skill (or `spec-kitty agent profile show frontend-freddy`) and work by it before reading on. Role: implementer.

## Objective

A person sees the list, agrees, watches the run and reads how it ended, with the keyboard alone and with a screen reader.

## Read before you start

- `kitty-specs/parent-packs-01MAZMR1/`: `spec.md` (scenarios and requirements FR-001, FR-006, FR-007, FR-008, FR-008a, FR-009, FR-010, FR-011, FR-013, FR-015, FR-016, NFR-001, NFR-002, NFR-003, C-003, C-004, C-005), `data-model.md`, `plan.md` ("Design", "Every way a run ends"), and `design/` for what a person sees.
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

### T014 – One thing in hand

In `state/registration.state.ts` (owned by WP01, edited here after it): the value `none`, `single`, `list` or `run`.

- `openList(wanted: readonly string[], own?: { name: string; problem: Problem })`, `closeList()`, `agree()`, `askAlone()`, `stop()`, `showMissing()`. `submit` does nothing while a run is not ended; `agree()` and `askAlone()` do nothing unless `canSubmit()`, which is also false while what is held is being read again; `busy` is true for the whole run, also between packs.
- `askAlone()` sends the wanted entry's own `AgreedPack`, request and precondition, never through `preconditionFor`. Test: another pack holds the wanted id, and `If-None-Match: *` goes out. Without a single wanted pack of the index there is no such button.
- `agree()` copies `agreed(list)` at that moment and keeps the whole list as it stood, for the held rows of the run.
- Test: with the first request unanswered, a second `agree()` and a `submit()` send nothing.
- Closing a list or run opened from one's own pack shows that pack's refusal again (used by WP05). The open list is computed from index and holdings; when it comes out different while open, a flag says so for the announcer.
- What is held is read again once when the run ends. After a run, the next list gets `keepHeld` (unless the wanted pack was agreed to be replaced) and `unanswered`.
- The run has its own subscription; a single submit cannot cancel it. Leaving the page ends it.

### T015 – The list and the run, one organism

`organisms/registration-list.ts`, as drawn in `design/a-*.png`: columns #, Pack, "Builds on, says the index", "Charter holds", "If you agree" / "How it stands". Packs that are not sent have "–" for a number. Every sentence in `spec.md` about what stays, leaving, held packs, a replacement, `modified`, a taken id and "not in this index" is there. Charter's state, outcome, notices and problem as they came; badges only for Charter's words. Inputs: the list, and the run or null. Outputs only; no service. "Stop after <pack>" is there while a run is going, and says so once pressed. While a run is going it holds no link: archive names are plain text then, whatever the picture shows. The next step at the end follows "Every way a run ends" in `plan.md`, with its own words for 412, a taken id and `pack_dependency_out_of_range`. With nothing left to send it says so and has no agree button.

### T016 – The buttons of the index table

"Register with n others…" when `othersMissing` is not 0, "Replace with n others…" when the wanted pack would be replaced, otherwise as today. The accessible name begins with the visible words. It opens the list and sends nothing; the other buttons do as today.

### T017 – Focus

One small function on the page instead of the two blocks there: move always (list opened, agreed, closed) or only if focus was lost (a control disappeared), scroll only for the keyboard, fall back to the page's heading if the target is gone or disabled. NFR-001 is the list of targets.

### T018 – Announcements

One `role="status"` element on the page, always there, empty at first, visually hidden, outside today's `aria-live` region. Sentences and moments as NFR-002; the last pack and the end are one sentence. The list and the run stand outside today's `aria-live` region. While a list or run is shown, ended or not: `ProblemView` and `LoadingIndicator` get an input that takes their role away, and "Reading what Charter holds again…" is no live region. A list that comes out different while it is open is announced once. Test the exact sequence for a full run, a refused one, no answer and a stop.

### T019 – Every state of the list

Loading, being read again, refused, unavailable and ready of index and holdings: agreeing is impossible with the reason, for exactly the reasons of FR-015. A misfit never blocks.

### T020 – Documents

`docs/architecture.md`: the text in `plan.md`, "Charter Check", and "Only the registration or the run in hand is shown". `README.md`, "Running locally": what the list does and where its line is, that a stopped run is not undone, and what to do about packs that pin each other's exact version. In the commit that changes the behaviour.

### T025 – Page tests

Through the page, over the fixtures of WP03, at least:

- six packs, two presses: order, sources, digests and preconditions of all requests (SC-001);
- opening and closing the list sends nothing; "ask alone" sends one;
- the list changes while open: said once, and what goes out is what stood there at the press;
- stop, no answer, refusal: what each row reads, what was sent, what the page says next;
- the second list after each of these: made from what is held now, nothing offered as a replacement that was to be created, the note on the pack that read "no answer", nothing left to send;
- the wanted pack held and `modified`: the warning, and Charter's notices for every pack at the end;
- everything held: no list, today's button and request.

Then axe on list, middle, refusal, no answer and end, in both themes, with `claude/15-axe-checks` merged in a scratch copy; write the result into the hand-off note.

## Branch Strategy

Planning branch and merge target: `claude/mission-8-parent-packs`. The worktree is given by the lane in `lanes.json`; do not choose a base by hand. Start with `spec-kitty agent action implement WP04 --agent claude --mission parent-packs-01MAZMR1`.

## Definition of Done

- Every step done, with its tests seen red first; the hand-off note names one red message per step.
- In `web-ui`: `npx ng test --watch=false` and `npm run build` pass, without a new warning.
- New code is called from where the plan says.
- The page over the fixture port: list, agree, run, refusal, no answer, stop, second list.

## Risks

Several live regions speaking at once; focus on a button that is disabled when the run ends.

## For the reviewer

Read the diff against the scenarios, not against this prompt. Try to break: several live regions speaking at once; focus on a button that is disabled when the run ends. Check that no test was weakened and that nothing outside the owned files changed without a reason in the hand-off note.
