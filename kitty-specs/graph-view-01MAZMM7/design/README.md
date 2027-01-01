# Pictures for the choice of direction

Screenshots of a throwaway prototype, taken 2026-12-29 at twice the pixel density. The prototype ran in the product as it is with the open branches merged, against Charter `service-v0.1.0-rc.10` with the 19 packs of Open Packs v0.4.0. Every name, number and relation is Charter's answer. The prototype is not in this repository.

The operator chose A and C, with the titles of directives. Chosen after these pictures: the titles stand in the list to start from as well, and the list finds a directive by its title.

## A. One artefact and what it relates to (recommended)

What points at the chosen artefact stands on the left, what it points at on the right, each group under Charter's own word. Choosing a neighbour puts it in the middle. It reads the same at every size, because it always shows one node's surroundings.

| Picture | Shows |
|---|---|
| a-one-artefact, [light](a-one-artefact-light.png), [dark](a-one-artefact-dark.png) | `DIRECTIVE_034` among 175 nodes, with 27 relations; nine in ten nodes have at most 12 |
| a-tension, [light](a-tension-light.png), [dark](a-tension-dark.png) | a tension with its reason and the directive that reconciles it, among 762 nodes |
| a-long-group, [light](a-long-group-light.png), [dark](a-long-group-dark.png) | a mission step with 30 relations of one kind, cut to 12 |
| a-start-list, [light](a-start-list-light.png), [dark](a-start-list-dark.png), [a-find](a-find-light.png) | where a person starts without an artefact in mind, and the same list narrowed |
| [a-way-in](a-way-in-light.png) | the button on an artefact's page |
| [a-narrow](a-narrow-light.png) | 390 pixels wide: the same lists in one column, without lines |
| [a-not-listed](a-not-listed-light.png), [a-refused](a-refused-light.png) | an artefact the graph does not list; an activation Charter does not know |

### Choice within A: titles beside the ids

| Picture | Cost for 175 / 762 nodes |
|---|---|
| [a-titles-none](a-titles-none-light.png): ids only | nothing |
| [a-long-group](a-long-group-light.png): titles of directives (recommended; all other pictures of A show this) | 1 / 2 requests, 85 / 214 kB |
| [a-titles-all](a-titles-all-light.png): every title Charter answers | 4 / 15 requests, 719 / 1960 kB |

A numbered directive says nothing without its title. Most other ids say what their title says.

## B. The whole activation as one map

Every node at once, its kind as a shape, with a list beside it for the chosen node.

| Picture | Shows |
|---|---|
| [b-whole-activation-38](b-whole-activation-38-light.png) | the preset `default`: readable, and it shows four mission types with their steps at a glance, which A cannot |
| [b-whole-activation-175](b-whole-activation-175-light.png) | one profile selected with cascade |
| [b-whole-activation-762](b-whole-activation-762-light.png) | everything selected |

A map can be read up to about 40 nodes. Selecting one artefact with cascade passes that: at 175 nodes 97 % of the names overlap another, with every name drawn and without zoom. Zoom, which is not built here, makes names readable again but shows only a part. B needs a layout library, and a second, complete version in words for keyboard and screen reader.

## C. The packs and their dependencies (recommended together with A)

The offering as a picture, beside the list it has today. It answers "what builds on this pack?", which no page answers now.

| Picture | Shows |
|---|---|
| c-packs, [light](c-packs-light.png), [dark](c-packs-dark.png) | all 19 packs and 41 dependencies |
| c-packs-chosen, [light](c-packs-chosen-light.png), [dark](c-packs-chosen-dark.png) | one pack chosen, both directions named above the picture |
| [c-needed-by-column](c-needed-by-column-light.png) | the smaller choice: a column "Needed by" in the list. It would come without the switch to a picture |

## What the prototype does not do

- In B, zoom and drag are described on the page but not built.
- The heading takes no focus, and Back does not restore it. The typed text of the list is not in the address.
- It does not read the replaced versions and does not compare two moments.
- "Not listed" has no way back to the artefact yet. The link to the reconciling artefact in a tension is 16 pixels high; the plan asks for 24.
- Loading, empty and unavailable are not pictured: they are the product's existing frame, unchanged.

## What was checked on it

- axe, light and dark: 0 violations on A (one artefact, tension, start list), B and C. On A and C there was also nothing axe could not decide. axe does not judge whether a drawing can be used without seeing it, and did not report the small links above.
- Contrast of lines with the page behind them: A 6.5:1 light and 7.9:1 dark; C 3.8:1 light and 4.2:1 dark. In C, lines that do not belong to the chosen pack are toned down to 1.3:1 and 1.5:1 on purpose.
- Choosing a neighbour among 762 nodes: 13 to 32 ms, and no second read of the graph.
- At 320 pixels the content of A fits.
- Not checked: a screen reader, a walk by keyboard alone, Firefox and Safari.

The pictures were reduced to 256 colours to keep them small.
