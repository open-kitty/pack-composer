# Research: See how artefacts and packs relate

Measured 2026-12-29 on a running Charter `service-v0.1.0-rc.10` (the released jar, its checksum verified, Java 25) with the 19 packs of Open Packs v0.4.0. Each pack was registered by uploading its released archive, after its checksum was verified. All 19 registrations succeeded.

## Is the issue still real?

Yes. The product, with all open branches merged, shows one thing about relations: the outgoing references of one artefact, on its page in a pack. What points at an artefact is shown nowhere, nor is any relation under an activation. The offering's table lists what each pack depends on, and not what depends on it.

## What Charter answers

`GET /activations/{id}/graph` (`getEffectiveGraph`), scope `activation:read`:

- `nodes`: `urn`, `kind`, and a link `effective-artifact` where there is a page for it. **No title and no pack.** Kinds seen without a link: `anti_pattern` and `step_enhancement`. A step (`action:<mission type>/<step>`) links to the step of its mission type.
- `edges`: `source`, `relation`, `target`. **An edge is left out if either end is not in force.** In `java-project` 34 nodes lose 112 references this way (99 `rejects`, 8 `suggests`, 4 `requires`, 1 `specializes_from`, the last from `java-jenny` to `implementer-ivan`). Only a `tension` has more: `reconciledBy`, and `when` and `reason` if written.
- `layerOverrides`: for each replaced version, the artefact, the winning pack and the losing one. An artefact replaced twice has two entries. A version displaced by a settlement has none.
- `revision` (of the activation's document alone), `governanceFingerprint` (moves when a pack changes too) and an entity tag. Entity tags belong to one read and cannot be compared between reads.
- Templates, assets, guards and lifecycles are not nodes. The answer is not paged.

`GET /activations/{id}/artifacts/{kind}/{artifactId}/references` (`listEffectiveArtifactReferences`) answers what one artefact refers to, in force or not, with the holding pack of each. It does not answer what points at the artefact, and does not exist for steps. The artefact's page in its pack already shows the same references, so the view links there and does not read this.

The host needs no change: it already forwards every read.

For a mission type, `GET /activations/{id}/artifacts/mission_type/{id}` answers the definition: no `artifactId`, `state`, `reason`, `revision` or `governanceFingerprint`. The product's page for it expects them today, shows an empty state and "Required: no", and links to `/packs/foundation/mission_type/undefined`. That is a fault of the existing page, outside this issue; it matters here because the link of every step leads there.

`glossary_context` in the graph is `glossary` in the address of its page, so the way to a page is taken from Charter's link, not made from the URN.

## Sizes

| Activation | Packs named | Nodes | Relations | Neighbours: median / 90% / most | Within two steps: median / most | Answer |
|---|---|---|---|---|---|---|
| `fresh`, nothing selected | general-purpose | 1 | 0 | 0 | 0 | 0.5 kB |
| preset `minimal` | general-purpose | 21 | 32 | 2 / 7 / 13 | 13 / 20 | 7 kB |
| preset `default` | general-purpose | 38 | 32 | 1 / - / 13 | - | 10 kB |
| presets `default` and `qa` | general-purpose, java, quality-assurance | 51 | 39 | 1 / - / 13 | - | 13 kB |
| `minimal`, one directive selected with cascade | general-purpose, java | 165 | 415 | 4 / 12 / 27 | 21 / 112 | - |
| `minimal`, profile `java-jenny` selected with cascade | general-purpose, java | 175 | 455 | 4 / 12 / 31 | 22 / 121 | - |
| `minimal`, one directive and `software-dev` selected with cascade | general-purpose | 215 | 599 | 4 / 11 / 43 | 28 / 149 | - |
| everything selected | all 19 | 762 | 1801 | 2 / 12 / 48 | 20 / 267 | 305 kB |

Each graph was answered in 80 to 120 ms.

Selecting **one** artefact with cascade turns 21 nodes into 165 or more. An activation of this size is the normal case to design for, not an extreme.

Kinds in the largest graph: 271 `anti_pattern`, 148 `tactic`, 96 `procedure`, 63 `directive`, 47 `action`, 42 `styleguide`, 33 `agent_profile`, 28 `toolguide`, 12 `paradigm`, 6 `mission_type`, 5 each of `glossary_context`, `skill` and `step_enhancement`, 1 `routing_catalog`. Relations: 619 `suggests`, 490 `requires`, 331 `scope`, 305 `rejects`, 30 `refines`, 7 `specializes_from`, 6 `tension`, 6 `reconciles_tension`, 5 `enhances`, 2 `vocabulary`. 12 nodes have no relation. No recorded graph holds a layer override or two relations on one pair, so these need hand-made fixtures from Charter's contract examples.

## Packs

19 packs, 41 dependencies, 6 levels: `foundation`; then `cave-kitty`, `testing`, `writing`; then 8 packs; `architecture`; `event-driven`, `planning-analysis`, `spdd`; `general-purpose`, `quality-assurance`, `spec-kitty-internal`. `foundation` is needed directly by 17 packs, `testing` by 10. `GET /offering` answers all of it. Its `packs` hold only packs whose dependencies compose. A pack in a circle, or one that needs a pack Charter does not hold, is listed under `refusedClosures` with a code and a detail, and without what it depends on. None of the 19 is refused.

## A pack that no activation holds

What can be asked: the pack's artefact list, then the references of each artefact.

| Pack | Artefacts | Requests | Relations found |
|---|---|---|---|
| foundation | 163 | 167 | 513 |
| spec-kitty-internal | 59 | 61 | 260 |
| writing | 57 | 59 | 184 |
| java | 4 | 5 | 28 |
| all 19 | 465 | 489 | 1687 |

For `foundation` this took 7.8 s with six requests at a time. It would still not be the pack's graph:

- Steps and anti-patterns are not in the artefact list, so nothing a step points at is found. `foundation`'s own graph documents hold 185 relations that start at a step.
- What points **at** an artefact from another pack is found only by reading every pack.
- The answers come from many moments, not one.

So nothing is built for it. What can honestly be shown today is what the artefact page shows: what one artefact refers to, in one request.

**Worth asking Charter for:**

1. A title and the holding pack on each node of the effective graph. Without a title, a person reads `DIRECTIVE_034` and has to open it to learn that it is Test-First Development.
2. A graph read for one pack (`GET /packs/{packId}/graph`), in the shape of the effective graph.

The first helps more people. Nothing here waits for either.

### Could the page find the titles itself?

Yes. The activation's artefact list answers them, with the same `revision` and `governanceFingerprint` as the graph, so the page can check that both describe the same moment.

| Activation | Titles (`state=active&include=body&pageSize=50`) | Packs only (`state=active&pageSize=200`) |
|---|---|---|
| 175 nodes | 4 requests, 719 kB, 1.0 s; bodies for 159 of 162 artefacts | 1 request, 62 kB |
| 762 nodes | 15 requests, 1960 kB, 3.4 s; bodies for 389 of 715 | 4 requests, 217 kB |

Titles of directives alone (`kind=directive` added): 1 request, 85 kB, 24 titles at 175 nodes; 2 requests, 214 kB, 63 titles at 762. These are the ones worth having: `DIRECTIVE_034` says nothing, while `red-first-bug-reproduction` says the same as its title.

Measured one request after another. Profiles, mission types and anti-patterns come without a body. An early estimate of 16 requests for the smaller case was wrong. Titles for every node are not recommended because of the weight for one line of text each; titles of directives are. It is the operator's choice.

## When does a drawing stop being readable?

Every node drawn as a dot with its name in 12 px, laid out by a force layout (d3-force) on 880 × 720 px, the room the page has:

| Nodes | Relations | Names that overlap another | Room the names need, of all there is | Crossing lines |
|---|---|---|---|---|
| 21 | 32 | 0 % | 8 % | 12 |
| 38 | 32 | 16 % | 13 % | 0 |
| 51 | 39 | 35 % | 16 % | 0 |
| 165 | 415 | 90 % | 77 % | 2762 |
| 175 | 455 | 97 % | 81 % | 3627 |
| 215 | 599 | 97 % | 98 % | 4800 |
| 762 | 1801 | 99 % | 355 % | 33859 |

A better layout moves these numbers a little; from about 200 nodes the names alone fill the room. The limit lies between 38 and 51 nodes, and one cascade passes it. Zoom makes names legible again, but then only a part is seen, which is what the view of one node shows without zoom. The pictures are in [design/README.md](design/README.md).

## Ways to draw it

Sizes were measured by bundling and minifying each with esbuild on 2026-12-29. Release dates are from the npm registry.

| Way | Licence | Size, minified / gzip | Accessibility | Angular 22 | Upkeep |
|---|---|---|---|---|---|
| **Own HTML with SVG lines** | ours | a few kB, in a page loaded on demand | Links and lists of the page itself; lines are decoration | plain components | ours to keep: about 150 lines of layout |
| Cytoscape.js 3.35.1 | MIT | 452 kB / 144 kB; with its dagre layout 498 kB / 160 kB | Draws on a canvas: nothing for keyboard or screen reader; a second, complete text version is needed | no wrapper needed; used from an effect | active, December 2026 |
| d3 modules (force, selection, zoom, drag, shape) | ISC | 104 kB / 32 kB | SVG, so labels are possible; keyboard and focus are ours to write | d3 changes the page's elements beside Angular | stable |
| @dagrejs/dagre 3.1.5, layout only | MIT | 51 kB / 17 kB | none of its own: we draw | plain function | active, December 2026 |
| @swimlane/ngx-graph 13.0.0 | MIT | not measured | SVG by its own templates; keyboard ours | supports 19 to 22; asks for `@angular/animations`, which this project does not have | last release July 2026 |
| ngx-vflow 3.0.1, @foblex/flow 19.5.0 | MIT | not measured | made for editing flows; keyboard partly | support 22 | active, December 2026 |
| elkjs 0.12.2, layout only | EPL-2.0 or GPL-3.0-or-later | 1496 kB / 451 kB | none of its own | plain function | active |

For comparison, this project's first load may be at most 700 kB before the build warns.

**Recommendation: no library.** The view of one node is two lists and lines between them. The picture of the packs is six columns. Neither needs a layout engine. A library earns its place only for a whole activation in one drawing, and that drawing does not answer the need at real sizes.

## Address of the view

`/activations/{id}/relations?node=<urn>`. The host gives the page for an address whose last part has no dot, so an activation id with a dot loads. The URN stays in the query, so a dot or slash in it does not matter to the host. `/activations/{id}/{kind}/{artifactId}` has one part more, so the two never meet.
