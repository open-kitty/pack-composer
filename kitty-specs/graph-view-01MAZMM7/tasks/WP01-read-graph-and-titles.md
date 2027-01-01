---
work_package_id: WP01
title: Read the graph and the titles
dependencies: []
requirement_refs:
- FR-001
- FR-005
- FR-006
- FR-008
- FR-011
- NFR-001
- C-001
- C-002
- C-003
- SC-001
- SC-005
planning_base_branch: claude/mission-5-graph-view
merge_target_branch: claude/mission-5-graph-view
branch_strategy: Planning artifacts for this mission were generated on claude/mission-5-graph-view. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-5-graph-view unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
- T006
phase: Phase 1 - Reading
history:
- at: '2026-12-29T01:25:32Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/state/
create_intent:
- web-ui/src/app/features/charter/data-access/graph.models.ts
- web-ui/src/app/features/charter/data-access/effective-graph.spec.ts
- web-ui/src/app/features/charter/state/relations.state.ts
- web-ui/src/app/features/charter/state/urn.ts
- web-ui/src/app/features/charter/state/relations.spec.ts
- web-ui/src/app/features/charter/state/relations.ts
- web-ui/src/app/features/charter/state/relations.state.spec.ts
- web-ui/src/app/features/charter/testing/fixture-graphs.ts
- web-ui/src/app/features/charter/testing/recorded/graph-minimal.json
- web-ui/src/app/features/charter/testing/recorded/graph-java-project.json
- web-ui/src/app/features/charter/testing/recorded/graph-everything.json
- web-ui/src/app/features/charter/testing/recorded/titles-java-project.json
- web-ui/src/app/features/charter/testing/recorded/offering.json
- web-ui/src/app/features/charter/testing/recorded/README.md
- host/test/relations-address.test.mjs
execution_mode: code_change
owned_files:
- web-ui/src/app/features/charter/data-access/graph.models.ts
- web-ui/src/app/features/charter/data-access/charter-port.ts
- web-ui/src/app/features/charter/data-access/charter-http.adapter.ts
- web-ui/src/app/features/charter/data-access/index.ts
- web-ui/src/app/features/charter/data-access/effective-graph.spec.ts
- web-ui/src/app/features/charter/state/relations.state.ts
- web-ui/src/app/features/charter/state/urn.ts
- web-ui/src/app/features/charter/state/relations.spec.ts
- web-ui/src/app/features/charter/state/relations.ts
- web-ui/src/app/features/charter/state/relations.state.spec.ts
- web-ui/src/app/features/charter/state/activation.state.ts
- web-ui/src/app/features/charter/state/index.ts
- web-ui/src/app/features/charter/testing/fixture-charter-port.ts
- web-ui/src/app/features/charter/testing/fixture-graphs.ts
- web-ui/src/app/features/charter/testing/index.ts
- web-ui/src/app/features/charter/testing/recorded/graph-minimal.json
- web-ui/src/app/features/charter/testing/recorded/graph-java-project.json
- web-ui/src/app/features/charter/testing/recorded/graph-everything.json
- web-ui/src/app/features/charter/testing/recorded/titles-java-project.json
- web-ui/src/app/features/charter/testing/recorded/offering.json
- web-ui/src/app/features/charter/testing/recorded/README.md
- host/test/relations-address.test.mjs
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#5'
---

# Work Package Prompt: WP01 - Read the graph and the titles

## ⚡ Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them. If this package was sent back, read the review feedback first; every point of it is work to do.

## Objective

Charter's graph of an activation, and the titles of its directives, reach a feature state unchanged. No page yet: WP02 builds it on what this package exports.

## What WP02 and WP03 rely on

```ts
// data-access/graph.models.ts (kinds and relation words are plain strings)
interface GraphNode { urn: string; kind: string; _links?: Links }
interface GraphEdge { source: string; relation: string; target: string; when?: string; reason?: string; reconciledBy?: string[] }
interface LayerOverride { artifact: string; winner: { packId: string }; loser: { packId: string } }
interface EffectiveGraph { activationId: string; revision: string; governanceFingerprint: string; nodes: GraphNode[]; edges: GraphEdge[]; layerOverrides: LayerOverride[]; _links?: Links }

// state/urn.ts: no import at all, because charter.routes.ts uses it in the first load
idOf(urn: string): string                       // after the first ':'

// state/relations.ts: pure functions and the shapes organisms take as inputs
interface NodeRef { urn: string; kind: string; id: string; title?: string }
interface NodeGroup { direction: 'in' | 'out'; relation: string; nodes: NodeRef[] }
interface NodeTension { other: NodeRef; when?: string; reason?: string; reconciledBy: NodeRef[] }
interface NodeRelations { node: NodeRef; page: NodePage | null; groups: NodeGroup[]; tensions: NodeTension[]; replaced: { winner: string; losers: string[] }[] }
interface KindGroup { kind: string; nodes: NodeRef[] }
interface NodePage { kind: string; artifactId: string; step: boolean }
pageOf(node: GraphNode): NodePage | null                                   // from its link only
nodeAt(graph, kind, artifactId): GraphNode | undefined                     // the exact match for ?artifact=
relationsOf(graph, urn, titles?): NodeRelations | undefined
nodesByKind(graph, titles?): KindGroup[]

// state/relations.state.ts
type TitlesStatus = 'none' | 'reading' | 'complete' | 'partly' | 'missing'
class RelationsState {
  graph: CharterResource<EffectiveGraph>;
  titles: Signal<ReadonlyMap<string, string>>;      // by URN
  titlesStatus: Signal<TitlesStatus>;
  titlesProblem: Signal<CharterView<unknown> | null>;  // refused or unavailable, for the frame's words
  artifactChosen: Signal<boolean>;                  // false: there is nothing to wait for
  differentMoments: Signal<boolean>;
  select(activationId); choose(urn | undefined); readAgain(); readTitlesAgain();
}
```

Organisms may import only types from `state/`, so the page builds the rows with these functions and passes them in. Names may be improved while building; say so in the report, because WP02 starts from them.

## Subtasks

### T001 - Types and the two reads

- `CharterPort.effectiveGraph(activationId)` → `GET /activations/{id}/graph`, id encoded.
- `EffectiveQuery` gets `include?: 'body'` and `pageSize?: number`; the adapter sends them only when they are set, so that today's requests stay the same to the letter.
- Adapter tests in the new `effective-graph.spec.ts`: both addresses, an id with a space and a slash, unchanged address of a query without the new members, a refusal kept, an unreachable host as unavailable.

### T002 - Recorded answers and fixtures

- `testing/recorded/`: the graphs of `minimal` (21/32), `java-project` (175/455) and `everything` (762/1801), the offering of 19 packs, and the directive titles of `java-project` cut to what the state reads (kind, artifactId, packId, state, `body.directive.title`, `pageInfo`, revision, fingerprint). No whitespace. A short README says: Charter service release, Open Packs release and licence, what was cut.
- `fixture-graphs.ts`: answers by activation id. `my-project` gets a small hand-made graph whose nodes include `DIRECTIVE_001` (title "Architectural Integrity", as the port's body has it) and `generic-agent`, with a tension between a directive and a tactic that a procedure reconciles, a tension without a reconciling artefact and with a `when`, a node whose only relation is a tension, two relations on one pair, a relation from a node to itself, a glossary (`glossary_context` with a link to `/artifacts/glossary/...`), a mission type with a step, an anti-pattern without a link, a group of 16 and one of exactly 15, a node without relations, and an override replaced twice. `minimal`, `java-project`, `everything`: the recorded ones, each loaded by a dynamic `import()` only when asked for, so that a browser run does not carry 305 kB everywhere. `gone`: refused with `activation_not_found` as Charter words it. For the states a browser must see: `titles-refused`, `titles-partly` (the second page fails), `moved` (the artefact's answer has another fingerprint), `nothing` (no nodes), `unavailable`. Any other id: the small graph under that id.
- The offering has no id to choose by. The fixture port answers the recorded 19 packs when the browser's `localStorage` holds `pack-composer-fixture-offering` = `recorded`, which only a browser test sets; without it, and without `localStorage`, the answer is today's.
- The fixture port answers `effectiveGraph` from there. For an artefact that such a graph links, `effectiveArtifact` answers a detail with the graph's revision and fingerprint, and for a mission type the real shape: `kind`, `id`, `packId`, `missionType`, `_links` and nothing else. `effectiveArtifacts` with `kind: 'directive'` and `include: 'body'` answers titles. An override given to the constructor still wins, and every existing test and default answer stays as it is.

### T003 - `relationsOf` and the way to a page

- Groups by direction and relation in order of first appearance, neighbours in Charter's order with urn, id and kind. Tensions apart, with the other side, `when`, `reason` and the reconciling nodes; `reconciledBy` is always there on a tension and may be empty. A relation to itself stands in both directions. Two relations on one pair are two entries. Replaced versions: Charter answers one record for each replaced version, and one version is in force; group by winner all the same.
- Test against a plain filter of the edges for **every** node of all three recorded graphs: none missing, none added, no duplicate. The test must build its expectation without using `relationsOf`.
- `pageOf` reads the node's `effective-artifact` link, part by part, each decoded. `/artifacts/{kind}/{id}` is the artefact; with more parts it is a step and names what comes before. A broken escape gives `null`, not an exception.
- `nodeAt` compares decoded parts exactly. A step never matches for its mission type. Test glossary, step beside mission type, ids with a dot, a colon and `%2F`.

### T004 - `RelationsState`

- The graph is a `charterResource` keyed by the activation id alone. Empty means no nodes.
- `choose` selects the artefact in `EffectiveArtifactState`, which the page provides beside this one; a step, or a node without a page, selects nothing. `EffectiveArtifactState.select` takes `undefined` for that, after which no earlier answer is visible.
- `readAgain` reads the graph, the titles, and the chosen artefact with its body, each exactly once, and keeps every old answer on screen meanwhile. Two things in `EffectiveArtifactState` prevent this today, and both are changed here:
  - `select` stores a new object each time, so the same key is read again. The key gets value equality.
  - `body` builds new `params` whenever `effective.view()` changes, so one reload of the artefact reads the body twice and drops the old one. Its key gets value equality too (a `computed` with `equal`).
  With both, `reload()` of the artefact and of the body give one read each. The one exception: if the new answer names another pack, the body is read once more for that pack.
- Test with promises you hold back: the calls are counted, and the old title, state and body stay readable until the new ones are in.
- `charterResource` shows an idle read as loading. So `artifactChosen` says whether there is anything to wait for, and nothing in this state or on the page waits for an artefact that was not chosen.

### T005 - Titles of directives

- As in the plan's section "Titles of directives": once, after the graph, only if it lists a directive, page by page to the end. Status: none (no directive), reading, complete, partly (some pages arrived, a later one failed), missing (none arrived), the last two with the refusal or unavailability that caused them. A repeated cursor ends it as partly.
- Keyed by the activation id and a counter of its own, not by the graph's answer object, which changes when the graph is read again.
- A late answer for another activation, or from before "read again", is dropped.
- Titles are keyed by URN for the page, found through `nodeAt`, never by putting a URN together. An item without a title is left out.
- `readTitlesAgain` reads titles only. `charterResource` or `pagedList` are to be used if they fit; do not bend them.

### T006 - Two moments, and the host

- `differentMoments`: true when the artefact's answer or the titles carry another `revision` or `governanceFingerprint` than the graph. Only values that both have are compared, and only while none of them is being read. A mission type's answer has neither value: nothing is claimed. An artefact that was not chosen, or whose read failed, does not hold the comparison of graph and titles back: test a step with titles of another revision.
- `host/test/relations-address.test.mjs`: `/activations/my.project/relations` and the same with `?node=directive:a.b` give the page. If `main` answers this already, it is a guard; prove it by a break of the host's code that you undo.

## Definition of Done

- Reads counted: opening = 1 graph + 1 titles page; 8 choices = 0 graphs, 0 titles, at most 16 reads; "Read again" = 1 graph, 1 of each titles page, 1 artefact, 1 body.
- No existing spec changed. The report lists red proof, exported names, and anything the plan got wrong.

## Reviewer guidance

- Does anything here work out a relation Charter did not answer?
- Would a title ever be shown at a wrong node? Would a missing title be taken for a complete reading?
- Break each guard in the code: does a test fail for that reason?

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP01` names. Planning base and merge target: `claude/mission-5-graph-view`. Lanes come from `lanes.json`.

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
