# Second opinion on the whole change

Three fresh reviewers, after all five work packages were approved: W what is written to Charter, B boundaries and simplicity, P a person with a real Charter and only the README. All three would merge it once the points below marked "must" are done. W ran 1,500 random sequences against a simulated Charter: nothing was sent or replaced that was not shown and agreed to.

## Taken

| No. | Finding | What is done |
|---|---|---|
| P1 must | "Registering puts nothing in force" is false after a replacement: an activation that used the pack changed | Say it only when nothing was replaced and no notice names an affected activation; otherwise that activations that use the pack may have changed. Also for a single registration |
| B1 must | The ids in Charter's sentence also decide what the list opens with, while the docs say they decide nothing | The docs and comments say both: a label, and what the list opens with when the person asks for it; nothing is sent from them without agreement. The button is in the approved picture |
| B2 must | An organism imports a value from `state/` | The import goes |
| B3 | The walk shares a function with ordering and "asked by" | A function of its own, with the open question in its comment |
| P2 | After the run for one's own pack, closing shows only the old refusal, as if nothing had helped | One sentence: Charter now holds the packs named, and the pack can be sent again |
| P3 | The same notice for every pack fills the page | One closed "details" for all, open when an activation is affected |
| P5, B6 | "Agree again" is advised where asking again cannot help | Asking again is advised after a 412 or a refusal Charter says may be retried; otherwise that it helps only once what Charter names has changed, and the button is not the main one |
| P6 | A taken id gives no way out | Name the way: remove the other pack through Charter first. (First done as "use Replace in its row", as the finding proposed; the review tried it, and Charter refuses that: a replacement keeps the descriptor id) |
| P7 | "Charter holds" in an ended run can be older than the sentence beside it (SC-002) | Filled from the reading after the run |
| W1 | A single registration without an answer leaves "not held", and nothing on the page reads again | Read again, and offer "Read it again" |
| W2 | With a name twice in the index, the table's own "Replace" can mean another pack | Matches go by entry, not by name |
| W3 | "After ten minutes" counted 600 reads, which can take hours | Ten minutes by the clock |
| P4, B4 | The README leads into refusals and does not name everything | One ready command, both hosts, the release that rc.10 takes; the list and one's own pack under a heading of their own |
| P11, B7 to B9 | Hard or repeated sentences, duplicates, tests that repeat others | Taken where small |

## Not taken

| No. | Why |
|---|---|
| W4 | A list for every row gets slow from some 400 packs. Open Packs has 20. A lookup table helps when that changes |
| P8 | "Create an activation with it" opens an empty form. The link is older than this mission; carrying the pack over is a feature of the activation page |
| P9 | Names for the ids when a pack of the index is refused alone. The plan keeps this help to one's own pack; the row's "Register with n others…" is the way |
| P10 | Below 975 px the table scrolls in its container, as every table of the page. The button that agrees names a replacement in words |
| B, "no" variant | Not built. Tried: 5 files, about 70 lines, and the tests that take their packs from the walk |

## Review of the fixes

The 16 commits that fold the table above were reviewed again, with a real Charter, and rejected once. What is sent, its order and its conditions were right. Three new sentences were false: "use Replace in its row" (see P6); "Charter now holds the packs named here" on a reading older than the refusal; and "asking again helps only once ..." for a pack that was held when the list was made and is gone.

Older than this mission, and left alone: the index table's button "Replace the other pack held as ..." cannot succeed with Charter rc.10 when both descriptor ids are known, because a replacement keeps the id. It deserves an issue of its own.

The second round approved the change, with nothing left that must change: each of the three was tried again with Charter rc.10, 11 scenarios by the implementer and 6 by the reviewer, and every sentence the page shows after a refusal or an end was checked for a state of Charter in which it would be false. Two are accepted that can be false for a moment: "the form is still filled in" when the person edits it while the list is open, and "Charter holds X" when X is removed before the page reads again; that corrects itself at the next refusal.

## Landing check

On the finished tree: 551 web UI and 20 host tests, a build without warnings from a clean install, the six steps of [quickstart.md](quickstart.md) with Charter rc.10, and 98 axe checks in a copy with the axe branch (pull request 22). [research/axe-scenes.patch](research/axe-scenes.patch) holds the axe checks for the list, the run and the help; it applies on that branch. They were run with `npx playwright test`; the type check of `npm run test:a11y` still needs Node's types for `Buffer` and `process`.

The mission is not accepted yet: the question to the Architect in the spec is open, and Spec Kitty rightly refuses while it is.

## Landing pass

Two fresh reviewers looked at the finished tree as a maintainer would. What is sent was found right. They asked for:

| Finding | Outcome |
|---|---|
| A wanted pack that Charter holds under another id was offered as new, though rc.10 always refuses a second id | The row says so before agreeing; Charter still decides |
| No test held the note about a replacement without an answer | Test added |
| "Ask Charter for ... alone", in a list for a pack of one's own, dropped that pack's refusal without a word | Not offered there |
| A descriptor id listed twice in the index opened the first entry's list from the second row | Row, count and opened list are all made from that very entry |
| After agreeing, the run was out of view for a pointer user | Agreeing scrolls everybody to the run |
| The README gave Charter's refusal words it does not say | The order is now the README's own advice |
| The decision on the ids said "as a label only", while the approved picture has a button that uses them | Noted in the decision, the spec and the plan |
| The issue matrix said "design only", and "fixed" for a mission that is not accepted | Scope brought up to date; the verdict is "in-mission" until acceptance |

A fresh reviewer approved these changes: 16 breaks of the new code, of which the three that no test caught change nothing for a correct index; 3,000 random indexes with the same lists and requests as before; and rc.10 tried again. On the finished tree: 560 web UI and 20 host tests, 98 axe checks in the copy with pull request 22, and 1,042 web UI and 39 host tests merged on trial with all nine open branches.

Left as it is: when Charter holds the wanted pack under another id and yet another pack holds its own id, the row names both before agreeing, but after the refusal the page advises only to remove the other pack. Asking for the list again then says that nothing is left to send, because Charter holds the pack.

## After issue 42

On 29 December 2026 the operator decided, as relayed by the orchestrator, that the page no longer offers to replace a pack where Charter holds a different one under the same id, and that this pull request is to match. Issue #42 does it for the index table; its mission, `no-false-replace`, lists what this one needs. What is decided here within that:

| Point | Decision |
|---|---|
| The wanted pack's id is taken | No write in its row, with or without others; Preview stays. A list for it, as after a run, cannot be agreed to |
| The id of a pack that is only built on is taken | The list opens, says so, and cannot be agreed to. The page only ever asks to create there, so that pack could only fail, after the ones before it were registered for good |
| "Ask Charter for ... alone" in such a list | Possible while only the id of a pack it builds on is taken: the wanted pack replaces nothing, and Charter decides. Not possible when its own id is taken |
| The id gets taken after the person agreed | As before: Charter's `412` ends the run, and the next list says so |
| The wanted pack is held under another id and its own is free | As before: offered as new, with the sentence that Charter refuses a second id. The decision was about another pack under the id |
| Tests | Those that held the old behaviour change, because the decision they held was replaced; the claims that still hold are kept |

This replaces, in the tables above, what P6 and the landing pass say about a taken id.

### Tests that held the old behaviour

| Tests | Change | Reason |
|---|---|---|
| `pages/registration.spec.ts`, one name twice in the index (4 cases) | expect no write in the row of the pack whose id is taken | The row offers none |
| `pages/registration-list.spec.ts`, the wanted pack asked for alone and refused | replaced by tests of the blocked list, of asking for the wanted pack alone, and of an id taken later | A pack whose id is known to be taken is not sent any more |
| `state/registration-list.spec.ts` (6) | the action is `taken` instead of `create`; nothing is sent | The decision |
| `state/registration.state.spec.ts` (1) | nothing is sent; that a new pack is only ever created is held by a test of its own, with a free id | As above |
| `organisms/registration-list.spec.ts` (3), `organisms/registration-list-words.spec.ts` (2) | say that the pack is not sent; what was said after its refusal is gone | A run with a pack whose id was known to be taken cannot happen any more |

### Review

A fresh reviewer approved the change: 19 breaks of the code, all caught by tests; 200,000 random lists without a request for a pack whose id was known to be taken; and the running Charter rc.10 with a taken wanted pack, one and two taken packs it builds on, a taken pack in the list for a pack of one's own, removal by the README's command and going on, and an id taken during a run.

| Finding | Disposition |
|---|---|
| Where the index gives one name to two packs, one taken id was named twice | Fixed, with a test |
| After an id was taken during a run, the page still says "look at what is still missing and agree again", though that list cannot be agreed to | Left, as decided above: the list it leads to says why, and what can be done |
| Going on after a removal needs the page to be loaded again; an open list has no button for it | Left: the README says so. A button would be a new part of the screen |
