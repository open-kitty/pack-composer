---
work_package_id: WP04
title: Browser proof and documentation
dependencies:
- WP02
- WP03
requirement_refs:
- FR-002
- FR-009
- NFR-002
- NFR-003
- NFR-004
- C-006
- SC-003
planning_base_branch: claude/mission-5-graph-view
merge_target_branch: claude/mission-5-graph-view
branch_strategy: Planning artifacts for this mission were generated on claude/mission-5-graph-view. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-5-graph-view unless the human explicitly redirects the landing branch.
subtasks:
- T019
- T020
- T021
- T022
phase: Phase 3 - Proof
history:
- at: '2026-12-29T01:25:32Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/e2e/
create_intent:
- web-ui/e2e/relations.spec.ts
execution_mode: code_change
owned_files:
- web-ui/e2e/accessibility.spec.ts
- web-ui/e2e/relations.spec.ts
- docs/architecture.md
- README.md
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#5'
---

# Work Package Prompt: WP04 - Browser proof and documentation

## ⚡ Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them. If this package was sent back, read the review feedback first; every point of it is work to do.

## Objective

What only a browser can show is shown, and the documentation says what is now true.

Pull request 22, which brings the runner, the fixture build and `accessibility.spec.ts`, is merged into this branch, because this mission's pull request is stacked on it. The browser tests run here. `accessibility.spec.ts` fails until the new route is in its `PAGES`; plan.md has the entry.

## Subtasks

### T019 - `web-ui/e2e/relations.spec.ts`

First `accessibility.spec.ts`: the entry for `activations/:activationId/relations` in `PAGES`, nothing else.

Then `relations.spec.ts`. It uses the runner's two projects (light and dark) and aborts `/api/charter` and `/host`, as `accessibility.spec.ts` does.

- Every check of the picture uses the recorded 19 packs, by the fixture port's switch in `localStorage` (WP01 T002), and first asserts that 19 packs are there.
- axe, no violation **and nothing undecided**: list, list narrowed, one node, tension, long group opened, step, not listed, titles missing, titles partly missing, two moments, nothing in force, refused, unavailable, picture, picture with a chosen pack.
- Every link and button of the new views at least 24 by 24 CSS pixels, except the breadcrumb, which is older.
- Contrast of lines and shapes from the computed colours, at least 3:1 in both themes, without the toned-down ones.
- 320 pixels: the content of the relations page needs no sideways scrolling, with the longest id of the recorded graphs. The picture scrolls only inside its frame.
- 762 nodes: from the click to the drawn relations, reported; fails above 1 second.
- Lines are there before anything is said about them: at 1360 pixels one path for each group of a node, `suggests` dashed; in the picture 41, each from the box of the pack that is needed to the box of the pack that needs it; for `planning-analysis` exactly 5 strong ones. Then: they cross no text and no box (compare rectangles along the path).

### T020 - Keyboard walk

Stories 1 to 3 by keys alone, in the same file: Tab to the field, type, Tab to a row, Enter, the heading has the focus, Tab into a group, Enter, Back (Alt+Left or the browser's Back), "Show all", "Open artefact", "Relations" there. Offering: Picture, a pack, Back. "Read titles again". The picture's frame scrolled by the arrow keys on a narrow window. At every stop the focused element is visible, not covered by the header, also backwards with Shift+Tab.

### T021 - Documentation

- `docs/architecture.md`: the sentence "Dependencies are labelled by the names the same offering gives them, nothing more" (now also read from the other end and placed in columns by them); one rule on relations: they are Charter's edges, nothing is joined over several steps, and what the graph leaves out is said; organisms in the table; titles of directives as a second read that may be missing.
- `README.md`: the offering as a picture, and the relations, in the list of what it does today.
- Simple sentences. Do not describe the prototype or the mission.

### T022 - Looking at it

Screenshots of the finished views, light and dark, looked at and handed to the orchestrating session.

A fault found here is repaired here, in the file it is in, with a line in the report on why.

### From the reviews of WP02 and WP03

- The ends of the picture's lines are held by no unit test: swapped ends, or every pack in one place, stay green. The browser check above must fail for both.
- A unit test for the lane a line takes in `pack-layout.ts`: the nearest one, from where it last ran.
- Forced colours: the current one of List and Picture is told apart by more than background and shadow.
- An offering without packs does not explain how to read the picture.
- `pack-picture.spec.ts`: the comment about circles of two says what the test does, one large circle.
- `pack-panel.ts`: choosing a pack logs Angular's warning NG0956; avoid it if it takes no more code.

## Reviewer guidance

- Take out one safeguard at a time (scroll margin, new heading element, gap-only lines): does a browser test fail?

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP04` names. Planning base and merge target: `claude/mission-5-graph-view`. Lanes come from `lanes.json`.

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
