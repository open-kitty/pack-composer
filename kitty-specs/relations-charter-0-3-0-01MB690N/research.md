# Findings

Charter 0.3.0 (release `v0.3.0`) was run with the 20 packs of Open Packs `v0.8.0`, and its published contract was read (`charter-openapi.yaml` of the same release).

## Evidence

| Question | Answer |
|---|---|
| Which links does a node of an activation's graph carry? | `meta` for each kind the pack-scoped artefact routes serve; `effective-artifact` as well for a kind with a read of its own; a step only `effective-artifact`; any other node none (`EffectiveGraphNode`). Seen: of 175 nodes under one activation 159 carry `meta` alone, 3 both, 13 (the steps) `effective-artifact` alone. |
| Where does `meta` lead? | To `…/artifacts/{kind}/{id}/meta`: how the artefact stands under the activation. The address without the last part answers 404 for a directive. |
| Is the first point of the review right? | Yes. With these answers the page finds no title and offers no page for 159 of 175 nodes, and says that no title matches. |
| What is `completeness`? | `complete` or `partial`; a client is told to check it on each answer that carries it. Under an activation it is always `complete` today, and may be `partial` later. On the offering it is `partial` exactly when `refusedClosures` is not empty. |
| Is `refusedClosures[].root` the id a pack is configured under? | Yes. Seen in a real answer: with the pack `foundation` taken away, the 19 others are listed, `root` being `analysis-research`, `cave-kitty` and so on, and `completeness` is `partial`. The contract requires it. |
| Why does "the first page loads neither …" fail now and then? | The test reads the text of each script from the browser. The development server loads one more small script for each component (`component?c=…`) after the heading is there: seen in 8 of 8 loads, some up to and after the moment the page counts as ready. If the test opens the next page while the text of such a script is being read, the browser no longer has it. |
| Does anything else fail after main is merged? | One check, every time: "the focus is never hidden: the picture on a narrow window". Since main's change of the top bar, the bar scrolls away in a narrow window. The helper of the test took the lower edge of the bar, now far above the window, for the upper edge of the free place. |
| Is the top bar still too wide for a narrow window? | No. At 320 px three pages are 320 px wide. What the tests and the documentation leave out because of it can go. |

## Decisions

1. **A node's page is found by `meta`, without its last part, else by `effective-artifact`.** Both forms stay, so older services work too. A link that cannot be read does not hide a good one.
2. **A graph that is `partial` is called that**, above the list and above a node. The offering needs no new words: it is `partial` exactly when it lists refusals, and the page shows those.
3. **Titles that belong to no node are not passed over.** Then the page does not say that no title matches. This closes the way the fault came about, not only its cause of today.
4. **The scripts are asked for by the page itself**, after it has come to rest and before the next one is opened. The check stays: it is the only one that names a view that slips into what every page loads, which happened once (43.5 kB), and the list of the build does not show it.
5. **"Needed by" stays.** Whether the page may show it is for the maintainer to say; the pull request asks.
6. **The time among 762 nodes stays checked**, with 20 times the room it needs. Nothing else would notice a page that gets slow with size.

## Open

The page that opens from a node, and what the card of a node reads, need the read of `meta`. That is the change on `claude/charter-0-3-0`, which is merged later. Until then the card shows Charter's refusal for a directive on 0.3.0.
