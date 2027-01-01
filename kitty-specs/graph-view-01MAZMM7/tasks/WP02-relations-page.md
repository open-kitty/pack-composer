---
work_package_id: WP02
title: The relations page
dependencies:
- WP01
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-008
- FR-009
- FR-010
- FR-011
- NFR-001
- NFR-003
- NFR-004
- NFR-005
- C-001
- C-002
- C-003
- C-004
- SC-002
- SC-003
planning_base_branch: claude/mission-5-graph-view
merge_target_branch: claude/mission-5-graph-view
branch_strategy: Planning artifacts for this mission were generated on claude/mission-5-graph-view. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-5-graph-view unless the human explicitly redirects the landing branch.
subtasks:
- T007
- T008
- T009
- T010
- T011
- T012
- T013
phase: Phase 2 - Pages
history:
- at: '2026-12-29T01:25:32Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/pages/
create_intent:
- web-ui/src/app/features/charter/organisms/kind-icon.ts
- web-ui/src/app/features/charter/organisms/node-list.ts
- web-ui/src/app/features/charter/organisms/node-list.spec.ts
- web-ui/src/app/features/charter/organisms/node-relations.ts
- web-ui/src/app/features/charter/organisms/node-relations.spec.ts
- web-ui/src/app/features/charter/pages/relations.page.ts
- web-ui/src/app/features/charter/pages/relations.page.spec.ts
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/organisms/kind-icon.ts
- web-ui/src/app/features/charter/organisms/node-list.ts
- web-ui/src/app/features/charter/organisms/node-list.spec.ts
- web-ui/src/app/features/charter/organisms/node-relations.ts
- web-ui/src/app/features/charter/organisms/node-relations.spec.ts
- web-ui/src/app/features/charter/organisms/index.ts
- web-ui/src/app/features/charter/pages/relations.page.ts
- web-ui/src/app/features/charter/pages/relations.page.spec.ts
- web-ui/src/app/features/charter/pages/activation.page.ts
- web-ui/src/app/features/charter/pages/effective-artifact.page.ts
- web-ui/src/app/features/charter/charter.routes.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#5'
---

# Work Package Prompt: WP02 - The relations page

## ⚡ Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them. If this package was sent back, read the review feedback first; every point of it is work to do.

## Objective

`/activations/{id}/relations` works as the pictures `design/a-*.png` show and as the plan's sections "Addresses", "Titles of directives", "Showing one node", "Back from not listed" and "The states" say. The pictures are of a prototype; where picture and plan differ, the plan counts. The list to start from has titles too, which no picture shows.

## Subtasks

### T007 - Route, address and title

- One lazy route directly before `activations/:activationId/:kind/:artifactId`. It must work whether "new activation" lives at `activations/new` or `activations/-/new`: do not touch that route.
- Inputs `node`, `artifact`, `find`. `artifact` is split at its first `/`. If both are given, `node` counts.
- The document's title comes from a title function of the route ("Relations", "Relations of DIRECTIVE_034"), run again when only the query changes (`runGuardsAndResolvers: 'pathParamsOrQueryParamsChange'`). It imports `state/urn.ts` directly, because the routes are in the first load. Test with the router: list → node → other node → Back.

### T008 - The list to start from (`node-list.ts`)

- Kinds in Charter's order, each a section with icon, word, number and list. Above 15: 12 and "Show all N", whose accessible name says of what, and the focus then goes to the first row that was hidden. While the list is narrowed, the kind's number and "Show all" count the matches ("Show all 19 matching tactic"), and a cut group stays cut. A directive's title below its id, inside the link.
- Field "Find by id or directive title", without regard to case. Line of matches, `role="status"`: "175 listed", "29 of 175 match", or, when nothing matches, one sentence for each status of the titles: complete or none: "No id and no directive title in this activation contains “zzz”."; reading: "No id contains “zzz”. The titles of directives are still being read."; missing: "No id contains “zzz”. The titles of directives could not be read."; partly: "No id and none of the titles that could be read contains “zzz”.". Titles that arrive late change the number.
- The typed text and the opened kinds are kept with one call: `location.replaceState(url, '', { ...location.getState(), opened })`, the text as `find` in the address, the kinds in the history entry. Opening a kind calls it too. They are read back on every completed navigation, from the address and from `router.currentNavigation()?.extras.state`; so they return from a node, and from an artefact's page two steps on, where the page is built anew.
- The router does not know the typed address. So the field follows the address after every completed navigation and never only the input `find`: list, type, choose a node, "All in force" must show an empty field. No link uses `queryParamsHandling`.
- Clearing the field removes `find`. Typing adds no history entry, causes no read, and never moves the focus. If a lazily loaded page fails to load, the router puts its own address back and the text is lost from it; that is accepted.
- Rows at least 24 pixels high.

### T009 - One node (`node-relations.ts`)

- Order in the document: heading, chosen node, tensions, what points at it, what it points at. The grid places the card in the middle on wide windows only.
- Headings as sentences: "What points at X (17)", "What X points at (10)", "`requires` X", "X `requires`", "`tension` with X". No two group headings of a page are the same. Mind that the template compiler drops whitespace between elements: test the text content for the spaces.
- A relation of a node to itself is text ("itself"), not a link, because the router ignores a navigation to where it is.
- Tensions: the other side and every reconciling artefact are links with id, kind in words, and a directive's title. "Charter names nothing in force that reconciles them." when the list is empty.
- Card: title, id, kind, and only those of state, reason and pack that the answer has. "Open artefact", or for a step "Open its mission type", or "Charter offers no page for this kind.". For **every** node the sentence "Only relations between things in force are here.", also for a step, an anti-pattern, and when the artefact could not be read; the link "All it refers to, in its pack" follows when page and pack are known. Links from the route or from the graph's link, never from `e.kind` or `e.artifactId`.
- Replaced versions: "The version of `packA` is in force. It replaced those of `packB` and `packC`.", with nothing said when Charter lists none.
- Empty sides: "Charter lists nothing in force that points at it." and its counterpart; when both are empty **and there is no tension**, one sentence that Charter lists no relation between it and anything else in force.
- Groups above 15 as in the list, focus to the first row that was hidden. Element ids by index, not by relation word.
- Failed reads of the artefact: the relations stay, and the card shows the frame's own words. While it loads, the card shows id and kind and does not jump about. A node without an artefact has no such frame at all (`artifactChosen`).

### T010 - Lines

- Decoration, `aria-hidden`, only on wide windows and only inside the two gaps, never over text. One path for each group, `suggests` dashed. Re-measured when size, titles or opened groups change; the observer is released when the view goes. Without `ResizeObserver` (jsdom) nothing breaks.
- The arithmetic from boxes to paths is a pure function with a unit test.

### T011 - Focus

- After every navigation inside the application the `h1` has the focus. It is a new element for each **address**, not for each answer: it stands while the graph is still being read, takes the focus then, and is the same element when the graph arrives: neighbour chosen, Back between nodes, to the list and from it, Back from an artefact's page. On the first load of the document the focus is left alone (router's navigation number 1). Not after filtering, not when graph, titles or artefact arrive, not after "Read again".
- A button that goes away while it has the focus hands it on: "Show all" to the first new row, the frame's "Try again" and the notices' buttons to the `h1`. "Read titles again" stays in place while reading (`aria-disabled`), and hands on when the notice leaves. Test `document.activeElement` for each.
- Scroll margin for headings, links, buttons and the field under the 57 pixel header. The heading comes into view; the page does not jump if it is in view already.
- Tests with `RouterTestingHarness` and real navigations, including Back. The harness does not listen to the browser's history: call `router.setUpLocationChangeListener()`, wait for `NavigationEnd` after `location.back()`, and begin with one navigation elsewhere, because the harness's first is number 1. Hold the graph's promise back in one test, and check the focus before and after it resolves.

### T012 - States and notices

- The five states through `CharterViewFrame`; the `h1`, the breadcrumb and "Read again" stand in each of them.
- "Not listed": "Charter's graph of this activation does not list …", with the way back to the artefact when the address came from `artifact=`, and the list.
- Revision and governance fingerprint under the heading, both whole, wrapping on narrow windows. "All in force", the way to the list, stands on every node.
- Titles: reading: a line that says so. Missing: "The titles of directives could not be read, so directives are found by id only." Partly: "Some titles of directives could not be read. Those directives are found by id only." Each with why, and "Read titles again".
- Two moments: "Charter's answers on this page are of different moments." with "Read again". Everything keeps the chosen node.
- One polite live region stands on the page from the start and is empty; missing titles and different moments are written into it, so that they are heard after the focus went to the heading. The routine reading of titles is not announced. Test that the region is there before its text.
- `app-loading-indicator` and the other state components appear only for the state of the page itself or of the card, so that a check for "ready" can look for them.

### T013 - Ways in

- "Relations" on the activation's page beside "Read again", and on the artefact's page beside its heading with `?artifact={kind}/{artifactId}` from the route's own inputs. One link each and nothing else in these two files, because open branches change them. For a glossary and for a mission type it arrives at the right node (test both by following the link).

## Definition of Done

- Every row of the plan's test table marked "component" for these requirements has its test. The first load does not grow by more than 2 kB (compare `npm run build` before and after; put both numbers in the report).
- The page was looked at in Chromium with fixture answers, light and dark, at 1360, 390 and 320 pixels.

## Reviewer guidance

- Read the accessibility tree without the picture: is any fact missing?
- Which facts on the page did Charter not answer?
- Is any test green because the fixture is too kind: a mission type, a glossary, an id with a dot, a title that arrives late?

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP02` names. Planning base and merge target: `claude/mission-5-graph-view`. Lanes come from `lanes.json`.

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
