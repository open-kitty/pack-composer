# Red proof

## Red before the change

With the recorded answers and the tests, but without the change, 11 of 859 web tests fail:

| Test | Message |
|---|---|
| The page of a node is read from the link to how the artefact stands | expected null to deeply equal `{ kind: 'tactic', … }` |
| … is there for every node Charter 0.3.0 answers | `directive:DIRECTIVE_001`: expected null not to be null |
| Titles are all placed with Charter 0.3.0 | expected 0 to be 24 |
| Titles have gaps when one belongs to no node; when a page of them is partial | expected `complete` to be `gaps` (2 tests) |
| The list says so | "No id and no directive title in this activation contains …" |
| A directive of Charter 0.3.0 is found by its title | expected "No id and no directive title in this activation contains “integrity”." to be "1 of 175 match" |
| The page says that the graph is not complete: list, node, node not listed, empty graph | expected "" to be "Charter says that its answer is not complete, …" (4 tests) |

Found by the review and also seen red first: with a graph that is not complete the list claimed that nothing in the activation matches (7 tests: each state of the titles, and the page).

## The check of what the first page loads

The failure of the review was not seen in 3 full runs and 60 runs of this check alone. It was then brought about: 100 further scripts, one ending every 10 ms, are put on the first page before the next one is opened.

- The check as it was: 9 of 10 runs fail with `response.text: Protocol error (Network.getResponseBody): No resource with given identifier found`, the words of the review.
- The check now: 10 of 10 pass.

One script that is merely still arriving does not bring it about. Its text has to end while the next page takes over.

## Breaks

Each was made alone, on the change as it is.

| Break | Tests that fail |
|---|---|
| `meta` is not read | 4 web |
| `effective-artifact` is not read | 62 web |
| A title without a node is passed over | 1 web |
| A partial page of titles counts as whole | 1 web |
| Silence about completeness counts as partial | 12 web |
| Every page loads the list of the relations | the check of what the first page loads |
| No room below the top bar | 3 browser checks of the hidden focus |

## Tests that went

| Test | Break | Still fails |
|---|---|---|
| Relations: the focus goes to a new heading for each address | no focus after a navigation; the same element kept | browser: every relation is followed by keys alone; for the first also 1 web test |
| Relations: … on Back from the page of an artefact | no focus after a navigation | the same |
| Titles that fail again leave the button | the button is taken away while reading | browser: titles are read again by keys; 1 web test |
| Packs: the focus goes to the chosen pack, and on Back | no focus after a choice; none on Back to no pack; the same element kept | browser: packs are chosen by keys alone; for two of the three also web tests |
| Picture: works where sizes cannot be observed | `ResizeObserver` taken for granted | none, and no web test fails without the guard either. Every browser the page supports has `ResizeObserver`; the test environment lacks it and swallows the error |

The other focus tests of the two pages stay. They hold an answer back, let one fail, or name what is not listed; the browser checks cannot do the first two, and do not do the third.

## With Charter 0.3.0

The built page was opened with a running Charter 0.3.0 and 20 packs: 175 nodes, "integrity" finds DIRECTIVE_001, its card leads to its page, and the way back finds the node. The card and the artefact's page still show "Not Found 404" for a directive: they read the address that Charter 0.3.0 no longer answers. `claude/charter-0-3-0` repairs that.

## Whole suites

- 861 web tests and 39 host tests pass; the build gives no warning.
- Ten full runs of the browser checks on the finished change, one after another: 10 of 10 pass, each with 163 passed and 19 skipped. After them only a comment changed.
