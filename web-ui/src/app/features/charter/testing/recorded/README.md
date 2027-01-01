# Recorded answers

Answers of a running Charter, service release `service-v0.1.0-rc.10`, with the 19 packs of [Open Packs](https://github.com/open-kitty/open-packs) v0.4.0 registered. Open Packs is published under the MIT licence.

| File                       | Answer                                                                                         | Holds                     |
| -------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------- |
| `graph-minimal.json`       | `GET /activations/minimal/graph`                                                               | 21 nodes, 32 relations    |
| `graph-java-project.json`  | `GET /activations/java-project/graph`                                                          | 175 nodes, 455 relations  |
| `graph-everything.json`    | `GET /activations/everything/graph`                                                            | 762 nodes, 1801 relations |
| `titles-java-project.json` | `GET /activations/java-project/artifacts?kind=directive&state=active&include=body&pageSize=50` | 24 directives             |
| `offering.json`            | `GET /offering`                                                                                | 19 packs, 41 dependencies |

Answers of Charter 0.3.0, with the 20 packs of Open Packs v0.8.0 registered. The activation has the packs `general-purpose` and `java`, the preset `minimal`, and `java-jenny` selected with all that profile leads to.

| File                        | Answer                                                                                          | Holds                    |
| --------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------ |
| `graph-charter-0-3-0.json`  | `GET /activations/charter-0-3-0/graph`                                                          | 175 nodes, 446 relations |
| `titles-charter-0-3-0.json` | `GET /activations/charter-0-3-0/artifacts?kind=directive&state=active&include=body&pageSize=50` | 24 directives            |

Whitespace is removed from all of them. The graphs and the offering are otherwise complete. The titles are cut: the answer keeps `activationId`, `revision`, `governanceFingerprint`, `completeness` where Charter gives it, `items` and `pageInfo`, and an item keeps `kind`, `artifactId`, `packId`, `state` and of its `body` the `completeness` and `directive.title`.
