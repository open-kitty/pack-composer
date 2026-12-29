# Research

## What Charter does (service-v0.1.0-rc.10, source and running service)

- **Replacing**: `PackRegistrationService.requireSameIdentity` refuses a pack whose `pack_id` is not the stored one. Tried on the running service, `If-Match` at the held revision: 422 `validation_failed`, "The pack foundation is stored with pack_id …; a replace keeps the pack_id, and the upload declares …." The dry run gets the same answer.
- **Another id**: the same archive under another id gets 409 `registration_conflict`, "The name foundation is held by the stored pack foundation." From a source, the declared name must be the target id (`name_mismatch`). So registering under another id is no way out, and the page does not suggest it.
- **Removing**: `DELETE /packs/{packId}` exists. It needs `offering:publish`, registration switched on, and `If-Match` (or `*`). While an activation named the pack, the running service refused it: 409 `pack_has_dependents`. It also refuses while another pack or its artefact depends on the pack, and for a pack in a read-only location.
- **Pack Composer** does not offer removal: `host/src/operations.mjs` does not list `deletePack`, so the host refuses the call.

## Decisions

- **Decision** (the operator, 2026-12-29, `01MB1GTT2PAB9V4B6XARZWG7B9`): leave out the write button on an `other` row and keep Preview. **Alternatives**: withhold Preview too (hides Charter's answer; untrue without notice if Charter changes); keep the button (the operator's earlier decision of 2026-12-28, now replaced; the row then says two opposite things).
- **Decision**: leave the button out instead of disabling it. **Rationale**: a disabled button hides its reason from keyboard users, and "Replace" is the wrong word here.
- **Decision**: the own-pack form keeps its button. **Rationale**: the page does not read the archive, so nothing is known to differ.
- **Decision**: say nothing about what a removal makes possible. **Rationale**: Charter keeps the version history of a removed pack, the pack can be held under a third id, or miss a dependency.

## Tests that pinned the old offer

All in `web-ui/src/app/features/charter/pages/registration.spec.ts`. None is deleted without its claim being kept elsewhere.

| Test | Change | Reason |
|---|---|---|
| "says another pack holds the id, and still offers to replace it" | expects only Preview and the way on | It pinned the offer issue #42 reports. |
| "replaces at the held revision of the pack id, whatever the descriptor id" | sends from the own-pack form, and also expects Charter's refusal of that write as it came | The row has no such button. The claim (the precondition follows the pack id) still matters there. |
| "shows Charter's refusal to replace another pack as it came" | presses Preview | Preview is what the row still sends; Charter gives the same refusal to a dry run. |
| "says both when another pack holds the id and this pack is held under another" | expects only Preview | As the first. |

The notice of the form keeps the words "Registering replaces it whole", which the browser check of the branches `claude/15-axe-checks` and `claude/5-graph-view` looks for, and "only if it is still at revision", which tests here look for. A first wording without the former failed that browser check in the trial merge. "If Charter accepts your pack" keeps the sentence from being a promise.

## Squad after the plan (contract lens, person lens): dispositions

| Finding | Disposition |
|---|---|
| "The id is free only once that pack is removed" is not always true and copies a rule | Folded: sentence dropped |
| Removal through Charter is not always possible (a link, a read-only location, dependents) | Folded: "if Charter allows it" |
| Preview sends nothing when the held revision could not be read | Folded: the sentence about Preview is left out there |
| The operator rejected this very option; the plan did not say so | Folded: Charter Check |
| "Register" stays on a pack held under another id, which Charter refuses too | Folded: Charter Check says why the two differ |
| "The id", "that pack": unclear beside two descriptor ids and a third id | Folded: "the other pack", as in the row's first line |
| The notice's `pack_id` and the form's "Pack id" are two things | Folded: the notice says that the descriptor id is the `pack_id` |
| The comparison needs a held id | Folded: shown only with one, tested both ways |
| A screen reader user on Preview does not hear why the other button is missing | Folded: `aria-describedby` |
| Missing tests: unreadable revision, refused closure, held pack gone after a new read | Folded: WP01, T001 |
| The paragraph above the table says "replaced only if it is still at the revision shown" | Left: it names a condition, promises no replacement, and pull request 40 has the same paragraph |

## Check after the tasks: dispositions

| Finding | Disposition |
|---|---|
| No test where the index names no address for archives | Folded: WP01, T001 |
| WP01 names no owner for axe and the running Charter | Folded: Definition of Done |
| The description would pass with duplicate ids | Folded: a test with two such rows |

## The built page against Charter rc.10 (Open Packs v0.4.0, another pack placed as `foundation`)

| Step | Before | After |
|---|---|---|
| Buttons of the row | Preview, "Replace the other pack held as foundation" | Preview |
| Preview | Charter's 422, shown as it came | the same |
| Removing the other pack through Charter's API, then reading the page again | not tried | 409 while an activation names it; then 204; the row says "not held" and offers "Register", which succeeds |
| axe on the page, both tabs | 1 `color-contrast` | the same 1 |

## Trial merge with all open pull requests

A throwaway merge of this branch with the newest heads: 18-registration-display 9b37023, 15-axe-checks 4053d64, 16-test-gaps d9e075e, explorer-fixes f20b903, markdown-fixes e3292be, filter-and-dot-ids 4b4a608, 17-https-allowlist 6d630c9, mission-type-page 2a5e494, readable-links d8ed2f3, 5-graph-view 8560f95, 8-parent-packs dede24f.

| Check | Result |
|---|---|
| Conflict from this change | `index-table.ts` only, with 8-parent-packs |
| Host tests | 39 of 39 |
| Web tests | 1043 of 1048; the 5 others pin the old offer in 8-parent-packs (below) |
| Build | without warnings |
| Browser checks | 93 passed, 19 skipped, 6 failed; the 6 are the known clash of 15-axe-checks and explorer-fixes over `activations/new` and fail without this change |

## What must change in pull request 40 (`claude/8-parent-packs`)

Its list of packs to register still replaces nothing, but promises "Register" for an id that another pack holds, and its row keeps the "with others" way to the same refused write. Tried in a throwaway tree; not pushed there.

1. **Row** (`index-table.ts`, the conflict): on `kind === 'other'` show neither the write button nor "with others…"; keep Preview and its `aria-describedby`; drop `writeLabel`.
2. **List state**: `ListAction` gains `{ kind: 'taken' }`. `actionFor` returns it for `match.kind === 'other'`, after the check that the index has the pack and before `create`. `isTaken` reads that kind.
3. **List as a whole**: a list with a taken entry cannot be agreed to; the reason is "Another pack holds the id <name>". "Ask Charter for … alone" stays usable when only another entry is taken, and is withheld only when the wanted pack itself is taken: the operator decided about replacing another pack, not about asking for this one. So the reason must not go into `blocked` as it is: `blocked` also disables that button (`cannotAgree`) and empties `agreed()`, from which `askAlone` takes its pack. `alone` also needs `toSend > 1`, which does not count a taken entry, so it must count one. The throwaway tree did put it into `blocked` and so withheld that button too; this better form was not tried.
4. **List view**: the case `taken` says "not sent" and "Another pack holds this id, and is not replaced from here."; the text about it under `create` goes.
5. **What then serves nothing**: `takenId` and the `isTaken` branch in `nextStep`, the `!isTaken` condition in `entry-holdings.ts`, and the `taken` flag of `askAlone` were for a taken pack that was sent. `heldElsewhere` looks only at `create`, so a pack both taken and held under another id needs `taken` there too, and the line that shows it stands under `create`. Then `isTaken` itself can go.
6. **README and architecture**: in the README, "Register with n others…, or Replace with n others…" needs the exception for a row over another pack. In `docs/architecture.md`, "A run sends what was agreed to" should say that a list with a taken id cannot be agreed to. "Still leaves the decision to Charter" changes by itself in the merge.
7. **Tests that pin the old behaviour**: 5 for the row (`registration.spec.ts`, "with one name twice in the index, sends for each row what that row says", 4 cases; `registration-list.spec.ts`, "says that another pack holds the id when the wanted pack is asked for alone and refused") and 12 for the list (`registration-list-words` 2, `organisms/registration-list` 3, `state/registration-list` 6, `registration.state` 1). In the throwaway tree, with steps 1, 2 and 4 and the simpler form of step 3, no other test failed.

## Landing pass (code lens, words lens): dispositions

| Finding | Disposition |
|---|---|
| This change reverses an operator decision that is not decided again yet | Closed: the operator decided on 2026-12-29 (`01MB1GTT2PAB9V4B6XARZWG7B9`), before the pull request branch was pushed |
| With one name twice in the index, every row of that name shows the match of the last one, so a row can lose a true "Replace" | Left: the wrong comparison is older than this change. New with this change is that such a row can lose a true "Replace": before, it kept a button that worked, wrongly labelled. The form for a pack of your own can still replace the pack. Pull request 40 matches by entry, which corrects it |
| "Yours" and "Preview asks Charter about it" have nothing to refer to | Folded: "your pack", "how it would answer a replacement" |
| "Nothing on the page becomes untrue" claims too much: the row relies on Charter offering removal | Folded: Charter Check |
| The record still described the first wording of the notice | Folded: spec, plan, tasks |
| The section about pull request 40 named sentences that are not there, and left out what then serves nothing | Folded: steps 5 and 6 |
| No test for a row while the holdings are unknown, nor for Preview disabled without an address | Folded: both tested, and red when the condition is changed |
| `docs/architecture.md` argued more than it stated | Folded: shortened; the reasons are in the plan |
| WP01 was approved before the notice was worded again | Folded: a second look at the folded changes |

With the tests as they are now, 8 fail on the unfixed code and all 171 pass with the change.
