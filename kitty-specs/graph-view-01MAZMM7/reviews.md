# Reviews of the specification and the plan

Six fresh reviewers, each with a profile loaded and without the author's conclusions. All findings were accepted; none was deferred.

## Specification

**Requirements** (10 findings): the direction of a tension, measurable limits, unreachable states, the wording for a node that is not listed, glossaries, contrast that axe does not judge, and the packs half as a separable story. Changed in the text; the last one is a choice for the operator.

**Charter's answers** (8 findings):

| Finding | Done |
|---|---|
| The graph leaves out relations to things not in force; "no relations" would be false | Terms, US1, edge cases; the page says it and links to all references |
| Two scenarios about packs Charter refuses cannot occur | Replaced |
| Titles cost 4 requests, not 16, from the same moment | Measured again; now a choice for the operator |
| `revision` alone does not identify the answer | The fingerprint is compared too |
| A tension has no direction and can lack a reconciling artefact | US1 |
| Several versions can be replaced | US1, FR-006 |
| Pictures and readability numbers were missing | Added |
| No recorded activation has an empty graph | Hand-made answer |

## Plan

**Accessibility and design** (10 findings):

| Finding | Done |
|---|---|
| `requires` stood on both sides and read as the opposite direction | Headings are small sentences; pictures redone |
| Choosing a pack showed its result below the window | Panel above the picture, focus on its heading |
| The filter was silent and could leave an empty page | A line with the number of matches |
| Links under 24 pixels | NFR-003 and a measured test; list and panel redone |
| The text was unfair to the map | Picture at 38 nodes, wording |
| The fixed header can hide the focus | Scroll offset and a test |
| Back lost the typed text | Kept in the address |
| Toned-down boxes missed the contrast rule | Boxes keep their contrast |
| Two choices of the operator had no picture | Titles and "Needed by" pictured |
| Unclear names | Reworded |

**Architecture** (9 findings):

| Finding | Done |
|---|---|
| `main` has no browser tests | Open the pull request after 22; until then proof in the throwaway merge |
| A mission type's answer lacks the fields the page expects | Links from the route, missing fields left out, a test with a real answer. The fault of the existing page is reported |
| Focus after Back from another page | Every navigation inside the application |
| "Read again" read only the graph | One action for all three |
| Requirements without a test | Rows added |
| The fixtures could not give the states | Answers by activation id |
| The concerns were not as separate as said | List and address moved into IC-02 |
| More documentation changes than listed | Listed |
| Two open branches disagree on the route `activations/new` | Recorded for the merge |

## Changed parts of the plan, and the work packages

**Architecture** (9 findings, tried out against the installed router):

| Finding | Done |
|---|---|
| "Read again" would read the body twice and drop the old one | Keys compared by value, WP01 |
| No mechanism kept the opened kinds | In the state of the history entry |
| Two packages at once in one checkout | One after the other |
| Nothing chosen looks like loading for ever | `artifactChosen` |
| Choosing what is chosen moves no focus | Not a link |
| The typed text can disagree with the address | The field follows the address after each navigation |
| Tests of Back would test nothing | The harness has to listen to the history |
| Values that organisms may not import, types not given | Written out; `urn.ts` without imports |
| A failed navigation removes the text from the address | Accepted and noted |

**Tests and spec** (12 findings):

| Finding | Done |
|---|---|
| The picture would be tested with 2 packs | A switch to the recorded 19 |
| Line tests would pass without lines | The lines are counted first |
| "No relation" on a node that has a tension | Condition and a fixture |
| Focus lost while the graph or the offering is still read | Heading by address; the panel is waited for |
| Focus lost when a pressed button goes away | A target for each |
| Two false sentences about titles | One wording for each status |
| Revision, fingerprint and the way to the list in no package | WP02 T012 |
| Kind of a tension's other side | Links with kind and title |
| A step did not say what the graph leaves out | Said for every node |
| Numbers in a narrowed list | They count the matches |
| New notices not heard and not checked | One live region; states added to the axe run |
| An old title vanishing on "Read again" | Tested with promises held back |

Found by the author while checking: lines drawn over text keep axe from judging the contrast below. They are now drawn only in the gaps.

## Work packages, built

Each package was built test first by one agent and reviewed by another that had not seen it before. All four were approved in the first round. What the reviews found was small and went into the next package.

| Package | Found in review | Done |
|---|---|---|
| WP01 | Three guards worked but no test held them | Tests, WP02 |
| WP02 | A sentence without a name for a wrong address; a guard that never applied; no singular | WP03 |
| WP03 | The ends of the picture's lines held by no unit test; List and Picture alike in forced colours; an empty offering explained the picture | WP04 |
| WP04 | Arrow heads held by no test; one phrase of the documentation inexact | After the second opinion |

Two counts in the published notes are wrong: for WP03, 37 (not 38) of 46 trial breaks failed a test; for WP04, of 21 breaks 16 failed a browser test, 2 more a unit test, and 3 none. One of those three now fails a test; the other two (lines or icons made see-through) are not noticed.

## Second opinion on the whole change

Two fresh reviewers, before acceptance, so that the repairs belong to the mission.

| Finding | Done |
|---|---|
| Every page loaded the new views, 43.5 kB more: the build's "initial total" does not show the chunk that all pages share | Not exported from the index files; a browser test that fails without this |
| Licences of the copied icons incomplete | `web-ui/THIRD-PARTY-NOTICES.md`, shipped with the application |
| The list does not say what to do; two phrases hard to read | Reworded |
| Tests that repeat each other | Taken out |
| Arrows point to what is needed on the relations page, and to what needs it in the picture | Left as the operator chose it from the pictures; the sentence above the picture says it. Passed on as a question for later |
| A node with only a tension also says that nothing points at it | Left: a tension has no direction |

Not done by anyone: a run with a real screen reader, and with a browser other than Chromium.

## Landing check

Two fresh reviewers looked at the finished change as a maintainer would. Both would land it. Nothing they found was blocking or major.

| Finding | Done |
|---|---|
| A pack Charter refuses was called "not held" when the address names it | The page says that Charter refuses its closure; an unknown pack "is not among the packs listed". Tests |
| "Needed by (0) no pack" claims too much: a refused pack may need it | "No listed pack declares a dependency on it" |
| Charter composes over `depends_on` and `parent_pack`; the offering names only the first | Confirmed in the contract (`OfferingPack.dependsOn`, `OfferingRefusedClosure`). Page and architecture say that the offering names no parent. Nothing is guessed |
| No test held activation and kind in the comparison of keys in `EffectiveArtifactState` | Direct tests; leaving out activation, kind or id each fails one |
| An artefact the graph lists without a link was called "not listed" | "has no link to", and that it may be in the list; test with an anti-pattern |
| A condition in `node-relations.ts` that is always true | Removed |
| Safari throws when the address changes too often while typing | Caught: the search goes on, and the next change that is let through brings the address up to date. Test |
| The page did not name the exception of a circle | Named in the architecture. Not on the page: Charter refuses packs that need each other in a circle, so none is listed |
| In a narrow window the chosen pack could be out of sight | The frame scrolls sideways to it when the choice changes, and the page stays. Browser test, failed by four breaks |

A fresh reviewer of these repairs found nothing that must be fixed. The wording was made plainer once more, and with very large letters the frame now shows the beginning of the chosen pack.
