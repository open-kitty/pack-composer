---
work_package_id: WP05
title: Names for what one's own pack misses
dependencies:
- WP04
requirement_refs:
- FR-012
- FR-013
- C-001
planning_base_branch: claude/mission-8-parent-packs
merge_target_branch: claude/mission-8-parent-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-8-parent-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-8-parent-packs unless the human explicitly redirects the landing branch.
subtasks:
- T021
- T022
- T023
- T024
history:
- at: '2026-12-29T01:20:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/state/
create_intent:
- web-ui/src/app/features/charter/state/unheld-packs.ts
- web-ui/src/app/features/charter/state/unheld-packs.spec.ts
- web-ui/src/app/features/charter/organisms/unheld-packs.ts
- web-ui/src/app/features/charter/organisms/unheld-packs.spec.ts
- web-ui/src/app/features/charter/pages/registration-own-pack.spec.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/state/unheld-packs.ts
- web-ui/src/app/features/charter/state/unheld-packs.spec.ts
- web-ui/src/app/features/charter/organisms/unheld-packs.ts
- web-ui/src/app/features/charter/organisms/unheld-packs.spec.ts
- web-ui/src/app/features/charter/pages/registration-own-pack.spec.ts
role: implementer
tags: []
task_type: implement
tracker_refs: []
---

# Work Package Prompt: WP05 – Names for what one's own pack misses

## ⚡ Do This First: Load Agent Profile

Load `frontend-freddy` with the `/spk-charter-profile-load` skill (or `spec-kitty agent profile show frontend-freddy`) and work by it before reading on. Role: implementer.

## Objective

Below Charter's unchanged refusal, each pack it says is not held is named, and can be listed to register first.

## Read before you start

- `kitty-specs/parent-packs-01MAZMR1/`: `spec.md` (scenarios and requirements FR-012, FR-013, C-001), `data-model.md`, `plan.md` ("Design", "Every way a run ends"), and `design/` for what a person sees.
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

### T021 – Ids of a refusal

```ts
export type UnheldPack = { readonly id: string; readonly pack: IndexPack | null };
export function unheldPacks(problem: Problem, index: readonly IndexPack[] | null, held: ReadonlyMap<string, HeldPack> | null): readonly UnheldPack[];
```

Only faults coded `pack_dependency_unknown` or `pack_parent_unresolved`: from `violations`, or the problem itself if it has none. Ids are 26 characters of Crockford's alphabet between word boundaries. Leave out ids in `packs`, held ones, the dependent's own id (the one in parentheses after the pack's name, see `research.md` R1) and repeats. A reworded sentence gives an empty list. The function labels; no other code branches on the sentence.

### T022 – The help below the refusal

`organisms/unheld-packs.ts`, as drawn in `design/own-pack-*.png`: descriptor id beside name and version in the index, or "not in Open Packs v…" with what to do (story 3 scenario 8), or, when the index was not read, that it cannot be told, with a button to read it. Also for a preview. "Show what testing needs" / "Show what these n packs need" opens the list for those in the index, with `keepHeld`.

### T023 – The list for one's own pack

The list does not hold the own pack and says that Charter has not said which version it asks for. While list or run is shown the state keeps its name and refusal; the closing sentence says that it was not sent and that its form is still filled in. File and fields are untouched. Nothing sends it but its own button.

### T024 – Document it

One sentence in `docs/architecture.md` beside the list's: ids in a refusal are labelled with the index's names and decide nothing.

## Branch Strategy

Planning branch and merge target: `claude/mission-8-parent-packs`. The worktree is given by the lane in `lanes.json`; do not choose a base by hand. Start with `spec-kitty agent action implement WP05 --agent claude --mission parent-packs-01MAZMR1`.

## Definition of Done

- Every step done, with its tests seen red first; the hand-off note names one red message per step.
- In `web-ui`: `npx ng test --watch=false` and `npm run build` pass, without a new warning.
- New code is called from where the plan says.
- Refuse an upload for one pack the index lists and one it does not, and read the page.

## Risks

The ids come out of a sentence; when Charter words it differently, the help must disappear and nothing else change.

## For the reviewer

Read the diff against the scenarios, not against this prompt. Try to break: the ids come out of a sentence; when Charter words it differently, the help must disappear and nothing else change. Check that no test was weakened and that nothing outside the owned files changed without a reason in the hand-off note.
