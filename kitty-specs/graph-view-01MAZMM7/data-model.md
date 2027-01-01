# Data: the graph of an activation

Read-only. Nothing here is stored.

## What Charter answers (`EffectiveGraph`)

| Field | Meaning |
|---|---|
| `nodes[]`: `urn`, `kind`, `_links["effective-artifact"]?` | an artefact in force, or a step of a mission type in force. The link is missing for kinds without a page |
| `edges[]`: `source`, `relation`, `target` | a relation between two of these nodes |
| only for `tension`: `reconciledBy[]`, `when?`, `reason?` | no direction: written once, from the smaller URN. `reconciledBy` can be empty |
| `layerOverrides[]`: `artifact` (URN), `winner.packId`, `loser.packId` | one entry for each replaced version, so an artefact replaced twice has two |
| `revision`, `governanceFingerprint` | which activation document, and which state of all packs, the answer belongs to |

Kinds and relation words are plain strings: Charter may add to them.

No recorded answer holds a layer override; its fields are taken from Charter's contract.

## What the page makes of it

| Thing | Made from | Rule |
|---|---|---|
| Id of a node | `urn` after the first `:` | shown as given |
| Way to a page | the node's link | `/artifacts/{kind}/{id}` gives the artefact, `/artifacts/{kind}/{id}/…` the artefact before the step |
| Group | all edges with the same relation and direction at the chosen node | order of first appearance |
| Tension | an edge `tension` at either end | shown apart, without direction |
| Column of a pack | `dependsOn` in the offering | one more than the highest of the packs it needs |

Nothing else is worked out.
