# Implementation Plan: See how artefacts and packs relate

**Branch**: `claude/mission-5-graph-view` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/graph-view-01MAZMM7/spec.md`

The operator chose A (one artefact and what it relates to) and C (the packs and their dependencies) on 2026-12-29, with the titles of directives and without a graph library. Changed since the plan's review: the titles ("Titles of directives" below), the way the typed text is kept, how a first load is told from Back, and the cut into work packages.

## Summary

A new page, `/activations/{id}/relations`, reads Charter's graph of an activation once and shows one node with everything that points at it and everything it points at, grouped by Charter's relation word. Choosing a neighbour changes only the address. The neighbours are lists of links; the lines between them are decoration, drawn as SVG by a small function of our own. The offering page gets a second way to show the same answer: packs in columns, joined by lines, both directions named for the chosen pack. No new dependency, no new store, no change to the host.

## Technical Context

**Language/Version**: TypeScript as pinned in `web-ui/package.json`; Angular 22.1, standalone components, signals
**Primary Dependencies**: those the product has: Angular router, spartan/helm, Tailwind 4, `@ng-icons/lucide`, `@open-kitty/design`. **None is added.**
**Storage**: N/A. Charter's answers live as long as the page that shows them
**Testing**: `ng test` (unit and component tests with the fixture port), `node --test` for the host, Playwright with axe (`npm run test:a11y`), a run against a real Charter before landing
**Target Platform**: the browsers the product supports, served by the loopback host
**Project Type**: web application: `web-ui/` and `host/`
**Performance Goals**: relations of a new node drawn within 200 ms at 762 nodes and 1801 relations (NFR-002)
**Constraints**: the graph is read once per visit; at most 2 reads per chosen node (NFR-001); first load grows by at most 2 kB (NFR-005); usable at 320 CSS pixels (NFR-004)
**Scale/Scope**: one new page, one new view of an existing page, one new port method

## Charter Check

*GATE: checked before research and again after the design.*

| Rule | How the plan meets it |
|---|---|
| PC-001 Charter decides | Every relation is an edge Charter answered, every pack line an entry of `dependsOn`. "What points at it" is the same edges read from the other end. Nothing is joined over two steps or counted between packs. |
| PC-002 Words are Charter's | Kinds, relation words, `when`, `reason` and ids are printed as given. An unknown word gets the neutral icon. |
| PC-003 Unavailable is never empty | The page uses `charterResource` and `CharterViewFrame`. "Not listed in the graph" is a sixth message inside *ready*. |
| PC-004 Never write unseen | No write. |
| PC-005 The host only carries | Unchanged: it already forwards any read. |
| PC-006 Keep the layers | See the structure below. Organisms take inputs, inject nothing, and import only types from `data-access/` and `state/`. |
| PC-007 Accessible for everyone | Links, lists and headings carry every fact; the SVG is `aria-hidden`. New pages and states join the axe run. No rule is switched off. |
| PC-008 Pack content is untrusted | Ids, `when` and `reason` are text by interpolation, never HTML and never part of an SVG string. |
| PC-009 Prove the test | Each behaviour's test is shown red first. |
| PC-010 Documentation moves with behaviour | Same commit as the change: in `docs/architecture.md` the sentence that dependencies are "labelled by the names the same offering gives them, nothing more", the list of organisms, and what axe checks; in `README.md` the offering and the activations; the comment above `offering-table.ts`. With the filter and dotted ids branch merged, also its sentence that a new page whose address holds an id needs its shape in the host: only if the last part can hold a dot. |
| PC-011 Public repository | Fixtures hold Open Packs names only. |
| PC-014 The operator decides | The choices are listed in the hand-over; no library is added. |
| PC-015 Small, boring and clear | Two layout functions of our own, no library. |

No violation to justify.

## Design

### Addresses

| Address | Shows |
|---|---|
| `/activations/{id}/relations` | every node by kind, with a filter by id and directive title |
| `/activations/{id}/relations?node={urn}` | one node |
| `/activations/{id}/relations?artifact={kind}/{artifactId}` | the same node, named the way the artefact's page knows it |
| `/packs?view=picture`, `&pack={packId}` | the packs, and the chosen one |

The artefact's page does not know the URN: `glossary` there is `glossary_context` in the graph. So it passes its own kind and id, and the relations page finds the node whose `effective-artifact` link ends in exactly `/artifacts/{kind}/{artifactId}`. "Exactly" matters: the link of a step starts with that of its mission type. Links are compared after decoding each part.

If both are given, `node` counts. The filter's text is kept in the address as `find`. It is written with `Location.replaceState`, not with a navigation: that is immediate, so a click right after a letter cannot be overtaken by it, it adds no step to the history, and it neither moves the focus nor reads anything. Back to that entry is a navigation, which hands `find` to the page again. The kinds that were opened are kept in the state of the same history entry. The router does not know the typed address, so the field follows the address after every completed navigation. Links are built from the route's own parts or from the graph's link, never from fields of the artefact's answer, because a mission type's answer lacks them. The route has three parts and the artefact page four, so neither can hide the other, and no activation id leads to it. The address ends in `relations`, which has no dot, so the host gives the page also for an activation id with a dot; one host test holds that.

### Reading

- `CharterPort.effectiveGraph(activationId)` → `GET /activations/{id}/graph`. One method, in the port, the HTTP adapter and the fixture port.
- `EffectiveArtifactState` compares its keys by value from now on. Until now one "read again" of the artefact reads the body twice and drops the old one.
- `RelationsState` holds the graph as a `charterResource` keyed by the activation id alone, so choosing a node does not read it again.
- For a chosen node with an artefact page, the existing `EffectiveArtifactState` reads the artefact and its body (2 requests) for title, state, reason and pack. `select` learns to take "nothing", so that the answer about a directive does not stay when a step is chosen. Steps, anti-patterns and step enhancements cause no request. Fields an answer lacks, as for a mission type, are left out of the card. If these reads fail, the relations stay, and the card says in the frame's own words what could not be read.
- If the artefact's answer carries another `revision` or `governanceFingerprint` than the graph, the page says so and offers "Read again". It compares only values that both answers have, and only while neither is being read again. It decides nothing from it.
- "Read again" is one action of `RelationsState`: it reads the graph, the artefact and its body again, so the notice about different moments cannot be caused by the button itself.
- "Read again" keeps the old answer on screen while reading, as everywhere.

### Titles of directives

- `RelationsState` reads `effectiveArtifacts(id, { kind: 'directive', state: 'active', include: 'body', pageSize: 50 })` once the graph is there and lists a directive, and follows `pageInfo` to the end. `EffectiveQuery` gets the two members `include` and `pageSize`. A cursor that repeats ends the reading as incomplete, so it always ends.
- The answer names kind and id, not the URN. A title belongs to the node whose link ends in `/artifacts/directive/{artifactId}`, the matching that `?artifact=` uses. No URN is put together.
- The result is `none` (no directive), `reading`, `complete`, `partly` or `missing`, the last two with the port's own refusal or unavailability. Titles of the pages that did arrive are kept, shown and searched. An item without a title keeps its bare id; that is not a failure.
- A title stands below the id in a row of the list and of a group, after the id in a tension's heading, and after a reconciling artefact. It is part of the link's name.
- The field is called "Find by id or directive title". While titles are being read a line below it says so. If they are missing, it says "The titles of directives could not be read, so directives are found by id only.", and if only some are, it says so, with the frame's words for why, and a button "Read titles again" that reads only the titles. On one node the same notice stands under the summary line.
- The line of matches is polite and changes when late titles change the number. Letters are compared without regard to case.
- The titles carry a revision and a fingerprint too. If either differs from the graph's, it is the same notice about different moments.

### Showing one node

- `relationsOf(graph, urn)` is a pure function: groups by direction and relation in the order Charter first names them, neighbours in Charter's order, tensions apart, replaced versions from `layerOverrides`. A relation from a node to itself is in both directions.
- Reading order is: heading, the chosen node, tensions, what points at it, what it points at. On a wide window the grid places the middle card between the two lists; the order in the document stays.
- Each side is a section with a heading that names the node: "What points at DIRECTIVE_034", "What DIRECTIVE_034 points at". Each group's heading is a small sentence with Charter's word unchanged: "`requires` DIRECTIVE_034" on the left, "DIRECTIVE_034 `requires`" on the right. Its list is tied to it. A tension's heading is "`tension` with DIRECTIVE_025". A link's name is the id and the kind.
- Above 15 neighbours a group shows 12 and a button "Show all 48", which says to a screen reader which group it opens. The focus goes to the first row that was hidden, because the button goes away.
- Kind is shown by an icon **and** the word. `suggests` is drawn dashed, and the word stands at the group.
- Lines are drawn only in the two gaps between the columns, never over text. The first prototype laid one drawing over everything: axe could then not judge the contrast of the text below, and the project's axe test counts "cannot decide" as a fault. With the lines in the gaps axe has nothing left undecided.
- Lines are measured from the laid-out boxes after rendering and again on resize, and only on wide windows. Without them nothing is lost.
- Focus goes to the page's heading, "Relations of …", after every navigation inside the application: choosing a neighbour, Back between nodes, and Back from an artefact's page, which builds the page anew. Only the first load of the document leaves focus alone: the shell makes the page after that navigation has ended, so the page does not hear of it. Changing the filter is not a navigation, so it never moves the focus. The heading is a new element for each address, never for a late answer, so that a screen reader announces it even when the old heading had the focus.
- The application's header is fixed and 57 pixels high. The page's own headings, links and buttons get a scroll margin of that height, so that neither the heading nor a link reached backwards with Tab is hidden behind it.
- The document's title names the node. It is a title function of the route, which reads the address alone, and the route is told to run it again when only the query changes. So no page code competes with the router for the title.
- The list to start from has rows of at least 24 pixels, cuts a kind above 15 to 12, and has a line with the number of matches, or "No id in this activation contains …", announced politely.

### Showing the packs

- `packColumns(packs)` is a pure function: a pack's column is one more than the highest column of the packs it depends on. If the answer ever held a circle or an unknown dependency, such a line is left out of the placing, and the dependency is named in words as the list does. The function always ends.
- Boxes are links in document order by column. Lines run through the gaps between boxes, so that no line passes behind another pack.
- The chosen pack's panel stands above the picture, with "Depends on" and "Needed by" as lists with ranges. Choosing a pack, and Back, puts the focus on the panel's heading; picture and panel are then in view together. In the picture the chosen pack's lines are strong and the other lines toned down; the boxes keep their contrast. A box also says "needed" or "needs it" after its version.
- The sentence that packs stand "in the order it lists them" is shown with the list only.
- "List" and "Picture" are links with the current one marked; the list stays the default and is unchanged.
- The translation from `descriptorPackId` to `packId` moves out of `offering-table.ts` into one small function both use. The mission of issue 8 reads the published index and uses nothing of this.

### The states

| State | Relations page | Packs picture |
|---|---|---|
| Loading | the frame | the frame |
| Ready | list, or one node, or "Charter's graph of this activation does not list …" | the picture |
| Empty | "Charter lists nothing in force under this activation." | as the offering says today |
| Refused | Charter's words, for example `activation_not_found` | as today; refused closures stand above the picture |
| Unavailable | who could not answer, and "Try again" | as today |

### Back from "not listed"

An address with `artifact=` names the artefact's page, so the message links to it, and to the list. An address with a `node` that the graph does not list names no page: Charter gave no link for it, so only the list is offered.

## Project Structure

### Documentation (this mission)

```
kitty-specs/graph-view-01MAZMM7/
├── spec.md
├── plan.md
├── research.md      # measurements, Charter's answers, libraries compared
├── data-model.md    # the shape of the graph and what the page makes of it
├── quickstart.md    # how to check the finished work
└── design/          # pictures of the directions
```

There is no `contracts/` folder: the contract is Charter's, and this mission changes nothing in it.

### Source Code (repository root)

```
web-ui/src/app/features/charter/
├── charter.routes.ts                       # + activations/:activationId/relations, loaded on demand
├── data-access/
│   ├── graph.models.ts                     # new: EffectiveGraph, GraphNode, GraphEdge, LayerOverride
│   ├── charter-port.ts                     # + effectiveGraph()
│   └── charter-http.adapter.ts             # + effectiveGraph()
├── state/
│   ├── urn.ts                              # new: idOf(), without any import, for the routes
│   ├── relations.ts                        # new: relationsOf(), nodesByKind(), the shapes organisms take
│   ├── relations.state.ts                  # new: the graph, the titles, the chosen node, one "read again"
│   ├── activation.state.ts                 # EffectiveArtifactState.select() also takes nothing
│   └── offering.state.ts                   # unchanged
├── organisms/
│   ├── kind-icon.ts                        # new
│   ├── node-list.ts                        # new: every node by kind, with the filter
│   ├── node-relations.ts                   # new: one node, its groups, tensions and lines
│   ├── pack-names.ts                       # new: descriptorPackId to packId
│   ├── pack-picture.ts                     # new: packColumns() and the picture
│   └── offering-table.ts                   # uses pack-names.ts
├── pages/
│   ├── relations.page.ts                   # new
│   ├── activation.page.ts                  # + link "Relations"
│   ├── effective-artifact.page.ts          # + link "Relations"
│   └── offering.page.ts                    # + List / Picture
└── testing/
    ├── fixture-graphs.ts                   # new: small graphs by activation id, and the artefacts they link to
    ├── recorded/                           # new: Charter's graphs of 21, 175 and 762 nodes, the offering of 19 packs
    └── fixture-charter-port.ts             # + effectiveGraph(), answers chosen by activation id
web-ui/e2e/relations.spec.ts                # new; runs once the browser checks are there (see below)
host/test/relations-address.test.mjs        # new: dotted activation id with /relations
docs/architecture.md, README.md
```

**Structure Decision**: the existing layers, no new folder. The two layout functions stay beside the organism that draws with them. `relationsOf()` belongs to the state because it reads Charter's answer; the organism receives its result.

## Tests

| What | Where | Proves |
|---|---|---|
| `relationsOf()` over every node of the recorded graphs of 21, 175 and 762 nodes against a plain filter of the edges | unit | FR-001, SC-001 |
| Hand-made answers: two replaced versions, `tension` with and without reconciling artefact, two relations on one pair, a relation to itself, unknown kind and word, no nodes | unit and component | FR-005, FR-006, SC-005 |
| Matching a node by the artefact's address: glossary, a step beside its mission type, an id with `%2F`, a dot and a colon | unit | FR-004, SC-002 |
| Reads counted on the fixture port: 1 graph; 8 choices add 0 graphs, 0 reads of titles and at most 16 reads | component | NFR-001 |
| Focus after choosing, after Back between nodes, after Back from an artefact's page, after "Show all", and in the picture; none on the first load; backwards with Tab nothing is hidden by the header | component and browser | FR-002, FR-007, FR-009, NFR-003 |
| The list by kind, its cut, the filter, its line of matches, "no id contains", and all of it after Back | component | FR-003 |
| Titles: beside the id in list, group and tension; found by title in any case; reading, refused, unavailable, the second page failing, a repeated cursor, an item without a title, no directive (no request); "Read titles again" reads only the titles | unit and component | FR-003, FR-011, NFR-001 |
| Loading, empty, refused, unavailable and "not listed": the words and the ways out of each | component | FR-008 |
| Two moments: other revision, other fingerprint, a value missing, while reading again, and after "Read again" | component | FR-008 |
| A real answer about a mission type: no empty state line, no comparison, no `undefined` in a link; a failed read of the artefact leaves the relations | component | FR-001, FR-004, FR-008 |
| "Charter offers no page", the link to the pack's page, the document's title after a change of the query alone | component | FR-002, FR-004 |
| No two group headings of a page have the same name; each list has a name | component | FR-009, SC-003 |
| Every link and button of the new views is at least 24 by 24 pixels | browser | NFR-003 |
| `packColumns()` on the recorded offering: 41 dependencies, every pack right of all it needs; a circle and an unknown dependency end | unit | FR-007 |
| For each of the 19 packs both lists in words, with ranges, equal to the offering; no request beyond the offering's | component | FR-007, SC-004, NFR-001 |
| axe, light and dark: start list, one node, tension, long group opened, not listed, refused, picture, picture with a chosen pack | browser | NFR-003 |
| Lines at least 3:1 against the page, computed from the theme in both modes | browser | NFR-003 |
| No sideways scrolling of the content at 320 pixels with the longest id | browser | NFR-004 |
| 200 ms for a choice at 762 nodes: measured in the browser and reported; the test fails only above 1 s, so that a slow runner does not make it flaky | browser | NFR-002 |
| Stories 1 to 3 by keyboard alone, once by hand; once with a screen reader | by hand, noted in the landing pass | SC-003 |
| Size of the first load before and after | build output | NFR-005 |

The browser tests run the application with the fixture port, whose answers depend on the activation id: one small graph, one with a tension and a long group, one refusal, and the recorded one of 762 nodes, which is loaded only when that id is opened. Every node a test chooses has an artefact answer.

The recorded graphs are Charter's answers for Open Packs, which is MIT. The one of 762 nodes is 305 kB; it is stored without whitespace and links are kept, because the way to a page depends on them.

## Building beside the open branches

The build starts from upstream `main`, not from the open branches; pull request 22 joins before the last package.

- **New files first.** New types, state, organisms, page, fixtures and every test are new files. These shared files get small additions: `charter.routes.ts`, `charter-port.ts`, `charter-http.adapter.ts`, `fixture-charter-port.ts`, the `index.ts` files, `offering-table.ts`, the three pages, `docs/architecture.md`, `README.md`.
- **Where open branches change the same files:** `charter.routes.ts`, `activation.page.ts` and `docs/architecture.md` (explorer fixes, filter and dotted ids), `effective-artifact.page.ts` and the fixture port (axe checks), the adapter and the fixture port (registration display), `README.md` (axe checks, registration display, https allow list).
- **Proof that it merges.** A throwaway branch merges `main`, every open branch and this one; there the unit, host and browser tests run. Conflicts and how they were joined are written into the landing notes. Issue 8's branch joins this proof once it has code. This is done in the landing check, by the session that leads the mission.
- **The pull request branch** `claude/5-graph-view` is made at the end from the branch of pull request 22 and pushed once. Its tree is the tree of the mission's branch.

### The entry for the browser accessibility checks

`web-ui/e2e/accessibility.spec.ts` (pull request 22) fails when a route is not in its list. The route this mission adds needs this entry in `PAGES`:

```ts
'activations/:activationId/relations': {
  url: '/activations/my-project/relations',
  heading: 'Relations',
  ready: (page) => [link(page, 'DIRECTIVE_001 Architectural Integrity'), textbox(page, 'Find by id or directive title')],
},
```

Upstream `main` has no browser tests at all; pull request 22 brings them. The pull request of this mission is stacked on 22: its branch starts from the branch of 22, and 22 is merged into the mission's branch before WP04. So the entry above and `relations.spec.ts` are written and run here. When 22 is merged as one commit, the commits of this mission are moved onto `main` alone (`git rebase --onto`); this is tried before the hand-over.

Pull request 29 moves `activations/new` to `activations/-/new`, which 22 still lists by its old name. Both pull requests say so, and whichever is merged second joins them; this mission leaves it alone. The route of this mission works with either. The offering's entry stays as it is, because the list stays the default. One node, a tension, an opened group, "not listed", a refusal and the picture are checked in the new `relations.spec.ts`, which uses the same rule: no violation and nothing undecided.

## Implementation Concern Map

### IC-01 — Reading the graph

- **Purpose**: Charter's graph reaches the page unchanged, typed from the contract, with a fixture for tests.
- **Relevant requirements**: FR-001, FR-008, NFR-001
- **Affected surfaces**: `data-access/`, `state/relations.state.ts`, `testing/`, `host/test/`
- **Sequencing/depends-on**: none
- **Risks**: open branches also change the port's adapter, the models and the fixture port. The types and the recorded graph go into new files; the shared ones get one method each.

### IC-02 — The relations page

- **Purpose**: the list to start from, one node with its lists, tensions, replaced versions and lines, and finding the node an address names. The route is complete when it ships.
- **Relevant requirements**: FR-001 to FR-006, FR-008 to FR-011, NFR-001 to NFR-005
- **Affected surfaces**: `organisms/node-list.ts`, `organisms/node-relations.ts`, `organisms/kind-icon.ts`, `pages/relations.page.ts`, `state/relations.state.ts`, `state/activation.state.ts`, `charter.routes.ts`, `e2e/`, `docs/architecture.md`
- **Sequencing/depends-on**: IC-01
- **Risks**: focus on Back; measuring lines before fonts are ready.

### IC-03 — Ways in

- **Purpose**: the link "Relations" on the activation's page and on the artefact's page, built from the route.
- **Relevant requirements**: FR-004
- **Affected surfaces**: `pages/activation.page.ts`, `pages/effective-artifact.page.ts`, `README.md`
- **Sequencing/depends-on**: IC-02
- **Risks**: both pages are changed by open branches. Each gets one link and nothing else. The existing page of a mission type shows an `undefined` link today; that is reported as an issue of its own, and nothing here depends on its repair.

### IC-04 — The packs and their dependencies

- **Purpose**: the offering as a picture, with both directions named.
- **Relevant requirements**: FR-007, FR-009, NFR-001, NFR-003
- **Affected surfaces**: `organisms/pack-picture.ts`, `organisms/pack-names.ts`, `organisms/offering-table.ts`, `pages/offering.page.ts`, `e2e/`, `docs/architecture.md`, `README.md`
- **Sequencing/depends-on**: none in behaviour. It shares `docs/architecture.md`, `organisms/index.ts`, the fixture port and the browser tests with the others, so it is not built at the same moment
- **Risks**: issue 8 changes the same paragraph of `docs/architecture.md`. Above about 40 packs the picture grows tall; the list remains.

### How the concerns become work packages

| Package | Holds | After |
|---|---|---|
| WP01 | IC-01 and the reading of titles: port, adapter, state, recorded answers, host test | |
| WP02 | IC-02 and IC-03: the page, its three organisms, the route, the two links | WP01 |
| WP03 | IC-04: the picture of the packs | WP02, because there is one checkout |
| WP04 | the browser tests, the documentation, the keyboard walk | WP02, WP03 |

A file belongs to one package. `organisms/index.ts` belongs to WP02; WP03 adds one line to it, which is noted there. Documentation stands in WP04 while the packages are built, and moves into the commit of the change it describes when the history is folded.

## Rough size

The prototype took about 350 lines for A and C, without focus handling, replaced versions, comparison of moments or tests. For the product: about 800 lines of code, 1000 to 1200 lines of tests, the recorded graphs, and some 40 lines of documentation, in about four work packages. IC-04 is roughly a third of it.
