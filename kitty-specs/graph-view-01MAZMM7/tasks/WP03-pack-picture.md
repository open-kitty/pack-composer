---
work_package_id: WP03
title: The packs and their dependencies
dependencies:
- WP01
- WP02
requirement_refs:
- FR-007
- FR-008
- FR-009
- NFR-001
- NFR-003
- NFR-004
- C-001
- C-005
- SC-004
planning_base_branch: claude/mission-5-graph-view
merge_target_branch: claude/mission-5-graph-view
branch_strategy: Planning artifacts for this mission were generated on claude/mission-5-graph-view. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-5-graph-view unless the human explicitly redirects the landing branch.
subtasks:
- T014
- T015
- T016
- T017
- T018
phase: Phase 2 - Pages
history:
- at: '2026-12-29T01:25:32Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/organisms/
create_intent:
- web-ui/src/app/features/charter/organisms/pack-names.ts
- web-ui/src/app/features/charter/organisms/pack-picture.ts
- web-ui/src/app/features/charter/organisms/pack-picture.spec.ts
- web-ui/src/app/features/charter/pages/offering-picture.spec.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/organisms/pack-names.ts
- web-ui/src/app/features/charter/organisms/pack-picture.ts
- web-ui/src/app/features/charter/organisms/pack-picture.spec.ts
- web-ui/src/app/features/charter/organisms/offering-table.ts
- web-ui/src/app/features/charter/pages/offering.page.ts
- web-ui/src/app/features/charter/pages/offering-picture.spec.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#5'
---

# Work Package Prompt: WP03 - The packs and their dependencies

## ⚡ Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them. If this package was sent back, read the review feedback first; every point of it is work to do.

## Objective

The offering can be seen as a picture, as `design/c-packs*.png` show and the plan's section "Showing the packs" says. The list stays the default and unchanged. No request is added. The registration page is another mission's.

## Subtasks

### T014 - Names (`pack-names.ts`)

- The translation from `descriptorPackId` to `packId`, moved out of `offering-table.ts`, which uses it from now on and shows the same as before. Also "needed by": the same `dependsOn` entries read from the other end, with their ranges, in Charter's order. Pure functions.

### T015 - Columns

- `packColumns(packs)`: a pack's column is one more than the highest of the packs it depends on. A circle, a dependency on itself and a dependency the offering has no pack for are left out of the placing. It always ends, holds every pack exactly once, and does not take exponential time. No column is empty.
- Tests: the recorded offering (19 packs, 41 dependencies, every pack right of all it needs), a circle of two and of three, itself, unknown, none.

### T016 - The picture (`pack-picture.ts`)

- Boxes are links in document order by column; id, version, and after a choice "needed" or "needs it". The box of the chosen pack is marked `aria-current` and is not a link, because the router ignores a navigation to where it is. Lines run in the gaps, never behind a box. The chosen pack's lines are strong with arrows, the others toned down; without a choice all are plain and at least 3:1. Boxes keep their contrast.
- Panel **above** the picture: heading with the pack's id, version, "Open pack", "Depends on (n)" and "Needed by (n)" with ranges, "no pack" where there is none. An unknown dependency is named without a link. A `pack` the offering does not hold: "The offering does not hold …".
- The picture scrolls inside its own frame, which can be reached and scrolled by keyboard and has a name. The panel stands outside of it.
- The frame that scrolls must not hide the focused box; links and buttons at least 24 by 24 pixels, with the same scroll margin under the application's header as on the relations page.
- Observer released; nothing breaks without `ResizeObserver`; the paths' arithmetic is a pure, tested function.

### T017 - The page

- `view` and `pack` from the address. "List" and "Picture" are links in a named `nav`, the current one marked. Any other value of `view` is the list. The sentence "in the order it lists them" only with the list; with the picture its own sentence on how to read it. Refused closures stand above both. The states stay the frame's.
- Focus: choosing a pack, and Back to one, puts it on the panel's heading, a new element for each pack; Back to no pack puts it on the page's `h1`; switching List and Picture leaves it on the link; the first load leaves it alone (router's navigation number 1). Back from a pack's own page builds the page anew while the offering is still being read: the focus waits for the panel. Test this with a held promise and real navigations; the harness needs `router.setUpLocationChangeListener()`, see WP02 T011.
- Test that refused closures stand above the picture.

### T018 - Both directions for every pack

- For each of the 19 packs the panel's two lists, with ranges, equal the offering, built in the test without the code under test; together 41 in each direction. Reads: only what the page asked before.

## Notes

- `organisms/index.ts` belongs to WP02. Add exactly the one line for `pack-picture` directly after `offering-table`, and say so in the report.
- `offering-table.ts` is used on the activation's page as well: its look must not change there.

## Reviewer guidance

- Is any line or number worked out rather than read? "Needed by" is the same entries from the other end; a count over two steps would be wrong.
- Does the picture hold for a circle, one pack, and forty?

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP03` names. Planning base and merge target: `claude/mission-5-graph-view`. Lanes come from `lanes.json`.

## Rules for every package

- Read `spec.md`, `plan.md`, `data-model.md`, `AGENT.md`, `web-ui/AGENTS.md` and `docs/architecture.md` first.
- Test first. For each behaviour write the test, see it fail on the assertion it is about, then make it pass. Keep the failure messages; hand them over in your report as "red proof". A test that passes at once is a guard: prove it by breaking the finished code.
- Every "nothing happens" check has a positive control on the same set-up. No real waiting in tests.
- Follow the existing specs: Vitest globals, `TestBed`, `FixtureCharterPort`, titles that are plain sentences. Strict types, no `any`, no `ngClass`, no explicit `OnPush`, no `standalone: true`.
- Organisms take inputs, give outputs, inject no service, and import **types only** from `data-access/` and `state/`.
- Text from Charter goes through interpolation. Nothing from Charter goes into an SVG path, a selector string, an element id or `innerHTML`.
- Comments say why, briefly. No issue numbers, mission names, machine paths, personal data or AI model names in product or test files.
- No new dependency. `npx playwright install` is never run. Change only owned files; a small edit elsewhere needs a one-line reason in the report.
- Before hand-over: whole suite (`npm test -- --watch=false`), host tests (`node --test` in `host/`), `npx tsc --noEmit -p tsconfig.app.json` and `-p tsconfig.spec.json`, `npm run build` without a new warning. Prettier with the project's settings on new files only; do not reformat existing files.
- Commit trailers as in the mission's other commits. No AI model name.
