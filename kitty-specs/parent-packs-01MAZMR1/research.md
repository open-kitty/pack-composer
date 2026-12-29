# Research: what Charter answers when packs a pack builds on are missing

Recorded on 2026-12-29 against the released `service-v0.1.0-rc.10` jar (contract `0.2.0-rc.10`, packs contract `0.1.0-rc.5`) on Java 25, with an empty configuration root, registration on, and Open Packs' published archives. Every registration named `If-None-Match: *` or `If-Match`. Small made-up packs stood in where Open Packs has no example; they are marked (made up).

## R1. Missing packs

| Case | Charter's answer |
|---|---|
| `event-driven`, nothing held, dry run | `202`, then `refused`: `422 pack_dependency_unknown` |
| the same, for real | the same answer; nothing stored |
| `general-purpose` v0.6.0, nothing held, dry run | `422 pack_dependency_unknown`, "(7 fault(s); every one is in violations)", one violation for each of its seven direct dependencies |
| `architecture`, only `foundation` held | names the two that are missing, not the held one |
| a pack in no index (made up) | the same code |
| `parent_pack` names a pack that is not held (made up) | `422 pack_parent_unresolved` |
| content that breaks the schema **and** a missing pack (made up) | `422 validation_failed` only: content is judged first |
| one pack missing, another out of range (made up) | one refusal, both faults in `violations`, each with its own code |

The sentence, unchanged: "In the closure rooted at event-driven: pack `event-driven` (01M6MF4FV4FEBPHD67V9PECGTD) depends on pack `01M75PCTDT75M19ZMXHRES4CSJ`, which no configured pack declares".

- The missing pack is named by descriptor id only, and only inside `detail`. `packs` names the pack that depends, never the missing one, and `pointer` is empty. There is no field to read it from. Charter's contract (`Problem.yaml`) says of `detail`: "it is for a person to read; a client branches on the status, never on the detail". So a page that looks ids up in it goes against the letter of the contract unless it only labels.
- Only direct dependencies are named. What a missing pack itself needs is unknown to Charter until it sees that pack.
- A dry run therefore cannot preview a whole list: every pack but the first is refused until the ones before it are held.

## R2. Following the refusals with dry runs

Starting from `event-driven` and asking for a dry run of each pack the last refusal named, looked up in the index by descriptor id, found all six packs in six dry runs and 5.5 seconds, each fetched by Charter over https. The order still has to come from somewhere: from the depth of the walk, or from the index.

## R3. Held, but not fitting

| Case | Charter's answer |
|---|---|
| range `>=5`, held 4.0.0, dry run and real | `422 pack_dependency_out_of_range`: "requires pack `foundation` (…) in range `>=5`, but `foundation` is at version 4.0.0" |
| the pack is held under another id (made up, placed by hand) | succeeded: Charter goes by descriptor id |
| registering a held descriptor id under a second id | `409 registration_conflict`: "The pack_id … is held by the stored pack foundation." |
| a held pack whose own closure is refused (made up) | `422 pack_dependency_unknown`, naming the held pack and what *it* misses |
| `If-None-Match: *` on a held id | `412` at once, no code |
| a stale `If-Match` | `412` at once, no code |
| Open Packs v0.6.0 `testing` 5.1.0 or `python` 3.2.0 with `foundation` 4.0.0 held | `422 pack_dependency_out_of_range`, naming range and held version |
| `foundation` held, then `testing` sent while somebody else has registered `writing`, then `writing` with `If-None-Match: *` | `testing` succeeded, `writing` `412`; the held one is untouched |
| an older version over a held one | `409 pack_version_conflict` |
| same version, other content | `409 pack_version_conflict` |

## R4. A family that pins exact versions cannot be upgraded by registering

Open Packs' foundation family pins exact versions of each other (`testing` 4.0.0 asks `foundation ==4.0.0`). With both held at 4.0.0 and the archives re-labelled 4.1.0 (made up from the published ones):

- `foundation` 4.1.0 first: `422 pack_dependency_out_of_range`, because held `testing` asks `==4.0.0`;
- `testing` 4.1.0 first: `422 pack_dependency_out_of_range`, because held `foundation` is 4.0.0.

With the six packs of `event-driven` held, the first case names 12 faults. By Charter's contract the way out is outside registering: remove the dependents first (`DELETE` is refused with `pack_has_dependents` otherwise), or place the files. Pack Composer offers neither.

## R5. Which Open Packs release rc.10 accepts

| Release | Result |
|---|---|
| v0.6.0 (the latest, which the Register page lists unless told otherwise) | `foundation` 5.1.0: `422 validation_failed`, 8 faults. Every pack in the index builds on it, so none can be registered |
| v0.5.0 | `foundation` 5.0.0: `422 validation_failed`, 2 faults |
| v0.4.0 | all 19 packs registered in the index's order, in 12 seconds |

## R6. Sources

| Case | Charter's answer |
|---|---|
| registration switched off | `503 pack_source_unavailable` at once; the detail names the property to set |
| https source switched off | `503 pack_source_unavailable` at once; the detail names the property to set |
| host not on the allowlist | `202`, then `422 pack_source_refused`, "host_not_allowed: …" |
| digest differs | `202`, then `422 pack_source_refused`, "digest_mismatch: …" |
| `packId` is not the name the pack declares | `202`, then `422 pack_source_refused`, "name_mismatch: …" |
| status read after a restart | `404 registration_not_found` |

From the index over https, `event-driven` and the five packs it builds on took 5.5 seconds, about one second each.

## R7. The index

Each entry has `name`, `asset`, `sha256`, `descriptor_pack_id`, `version`, `level` and `depends_on` (`name`, `range`, `descriptor_pack_id`). In v0.4.0, v0.5.0 and v0.6.0 every entry comes after the ones it depends on, which is also what the Register page says about it. It has no `parent_pack`; no pack of Open Packs sets one.

## Decisions

- **Order.** Decision: use the published order. Rationale: Open Packs states it and the page already shows it; the page then sorts nothing. Rejected: a topological sort in the page, which is resolving.
- **Which packs.** Decision: follow the descriptor ids in `depends_on`, as Charter does, until a held pack. Rationale: it is reading a published list, and gives no verdict. Rejected: following refusals with dry runs (R2), which fetches every archive twice and has to read ids out of a sentence for the main path; kept as direction C for the operator.
- **Versions.** Decision: show held version and asked range side by side. Rationale: comparing them is Charter's work and its rule on prereleases is its own.
- **Going on after a stop.** Decision: a new list from what is held now. Rationale: resuming would send, unseen, something the person agreed to under other circumstances.
- **Following order after acceptance.** Decision: wait for `succeeded` before the next. Rationale: a pack is refused while the one before it is not held.
- **Dry run of the whole list.** Decision: later. Rationale: R1 shows it would answer `pack_dependency_unknown` for all but the first. It would find faulty content early (content is judged first), but a stopped run harms nothing: registered packs are valid alone and no activation takes them up.

## Reviews of the specification

Two fresh reviewers, architecture boundary and user/accessibility, 20 findings.

| Finding | Disposition |
|---|---|
| Preconditions must be fixed at the press; the present code derives them from the latest reading and would replace a pack unseen | accepted: FR-004a, story 2 scenario 3 |
| "No activation has taken them up" is false when the wanted pack is replaced; notices dropped | accepted: story 2 scenarios 7 and 8, FR-006 |
| A refused status read is not a refused registration | accepted: story 2 scenario 2 |
| Reading ids from the sentence is against the contract's advice and can pick the wrong ids | accepted: decision text, FR-012 |
| Blocking a run because another pack holds an id judges in Charter's place | accepted: the block is gone, FR-015 |
| C-002 was not true as worded; follow the descriptor id | accepted |
| A held pack's own missing packs are not in the list | accepted as a stated limit |
| The claim about exact pins was too broad | accepted: narrowed |
| One's own pack may need another version than the index offers | accepted: story 3 scenario 5 |
| `modified` packs lose edits when replaced | accepted: story 2 scenario 8 |
| When the list opens, and what the short path shows | accepted: the list opens only when a pack is not held; the range is shown in the index table |
| The end of a run was never announced; nested live regions | accepted: NFR-002 |
| Focus rule untestable | accepted: NFR-001 |
| Refusals that lead back to themselves | accepted: story 4 scenario 1, FR-009, FR-016 |
| "Not in the index" when the index was not read | accepted: story 3 scenario 6 |
| One button, two behaviours | accepted: story 1 scenarios 1 and 5 |
| Cut "only this pack" | declined, relabelled: without it the index, not Charter, would have the last word |
| List states and silent change | accepted |
| Leaving had no requirement | accepted: FR-008a |
| Wording: "not known", "asked", "waiting" | accepted: Domain Language, FR-006 |

Found while drawing: the index table is 1432 px wide in a container of at most 1248 px, so "Preview" and "Register" are off screen at every window width (measured on the registration display branch with v0.4.0; `main` has the same column markup, not measured) (FR-017).

## Reviews of the plan

Two fresh reviewers, front end and reviewer, 20 findings, several found by both. Both said: revise. All are folded in.

| Finding | Disposition |
|---|---|
| A list could say "create" and send a replacement, or the reverse, when another pack holds the wanted pack's id (both reviewers) | accepted: action and precondition from one function, a list never replaces another pack; story 4 scenario 4, SC-003 |
| A list made after "no answer" could offer to replace a pack that was only to be created | accepted: story 2 scenario 6 |
| Ten minutes of following ends in no defined state (both) | accepted: a third end, "no answer" |
| A 500 to the request does not prove a refusal | accepted: "no answer" for 500, 502, 504 |
| A single registration could be sent during a run | accepted: one thing in hand, checked in the state |
| The present focus code cannot do NFR-001 | accepted |
| Several live regions, and the last pack's sentence lost | accepted: one standing announcer, one last sentence |
| Requirements without a design or a test | accepted: table in the plan, fields in the data model |
| The button's accessible name would hide its new words | accepted |
| Quickstart: two steps could not give their stated result, and it could not be run from its text (both) | accepted: rewritten; the answers of the two steps recorded against Charter |
| Pictures against the text: no archive, range not beside the held version, a note only on a difference, the table changed during a run (both) | accepted: drawn again; two pictures added |
| The directions were not presented fairly | accepted: one table for all three |
| Falling back to names breaks C-002 | accepted: removed |
| The run was too large for one package, the size too low | accepted: split, about 900 and 1,400 lines |

## Review of the changed plan

One fresh reviewer, architecture, on what changed after the reviews above. Eight findings: revise.

| Finding | Disposition |
|---|---|
| The action table was wrong when another pack holds the id and the right one is held elsewhere; a 412 there was explained wrongly | accepted |
| Refusing a new single registration while one is followed reverses what `claude/16-test-gaps` tests | accepted: only a run refuses |
| C-006 and the plan's base contradicted the build order | accepted |
| The button changed before anything opened; nobody owned the value in hand | accepted: concerns cut again, the button comes with the page |
| Two meanings of "held" | accepted: one function; a held pack that is not in the index has a row |
| The "no" variant costs more than said | accepted: listed |
| The rulings lacked their question and standing | accepted |
| Other open branches were not named | accepted: table in the plan |

One earlier disposition is taken back: names are used where the index gives no descriptor id. The table's matching does the same, and the shared fixtures have such an entry. C-002 says so now.

## Review of the tasks

One fresh reviewer, planning, ten findings: revise. All folded into the work packages. The ones that would have become defects: "ask Charter for this pack alone" could have gone out as a replacement of another pack; a held wanted pack would never have listed what its new version misses; nothing said that a run is in hand before its first answer; the test of the preconditions compared a value with itself.

## Review of WP04

Two fresh reviewers, both: reject. The worst: a double click on "Register with n others…" could register or replace the pack of another row, because the list pushes the table down under the pointer. NFR-001 changed: opening and closing a list scroll mouse users too, since a list that opens out of sight looks like a button that does nothing. NFR-002 got one more moment. All findings are in the review record of WP04.

## Review of WP05, and the page against a real Charter

One fresh reviewer: reject. A refusal can be about a pack other than one's own, so the page no longer says who asks for the missing pack. The six steps of `quickstart.md` were done with the real service and the published archives. That showed one thing no fixture had: Charter gives a notice for every pack, and these pushed the next steps of a finished run out of view. They now stand before the notices, as in the approved picture.
