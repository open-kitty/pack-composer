# Implementation Plan: Register a pack together with the packs it builds on

**Branch**: `claude/mission-8-parent-packs` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/parent-packs-01MAZMR1/spec.md`

The plan is for direction A, which the user approved on 29 December 2026.

## Summary

The Register page gets a list between the press and the first registration. A pure function makes it from the index and what Charter holds. A run sends its entries one after the other with the stream that already follows a single registration, and stops at the first that does not succeed. Everything stays in the Charter feature of the web UI; the host and Charter do not change.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone components, signals), Node.js 22.22 for the host
**Primary Dependencies**: those present: Angular, RxJS, the helm primitives, Tailwind. None is added
**Storage**: N/A; the run lives in the page and is gone when it is left
**Testing**: Vitest through `npm test` in `web-ui`, with the fixture port; Node's test runner in `host`; axe through the setup the axe work brings
**Target Platform**: current browsers, served by the local host
**Project Type**: web (existing `web-ui` and `host`)
**Performance Goals**: the list appears without a request; at most one registration and one status read at a time
**Constraints**: `docs/architecture.md`, the project charter PC-001 to PC-015, WCAG 2 AA, no budget warning
**Scale/Scope**: an index of about 20 packs, lists of 2 to 8; one page

**Base**: `claude/18-registration-display` at `9b37023`, merged into the mission branch; landing waits until it is on `main` ("Build order and branches"). It brings the matching of held packs by descriptor id, refused closures, `stale` and the focus rule this plan builds on. Other open branches are listed there too.

## Charter Check

| Rule | How the plan keeps it |
|---|---|
| PC-001 Charter decides | The list says what the index names; no version is compared, no order worked out, no run blocked on a guess. "Ask Charter for this pack alone" always stays, except in a list for a pack of one's own |
| PC-002 Words are Charter's | State, outcome, notices and problems are shown as they came; the page's own words are never put in a badge |
| PC-003 Unavailable is never empty | The list has loading, ready, refused and unavailable; an index that was not read is never "not in the index" |
| PC-004 Never write unseen, never retry | The entries and their preconditions are fixed at the press; a stop ends the run; going on is a new list |
| PC-005 The host only carries | No change in `host/` |
| PC-006 Keep the layers | Pure functions and signals in `state/`, organisms without services, the page connects them |
| PC-007 Accessible | One announcer, a written focus table, axe on every state |
| PC-008 Untrusted content | Index and refusal text is bound as text; an id is matched against the index's ids, never turned into a link or address |
| PC-010 Documentation | `docs/architecture.md` and `README.md` change in the commits that change behaviour |
| PC-014 The operator decides | Two decided, one awaits the Architect, below |

**One conflict to settle first.** `docs/architecture.md` says "Dependencies are labelled by the names the same offering gives them, nothing more". The list goes further. If the operator agrees, the text becomes:

> **No composition in the frontend.** The offering is shown in Charter's order; what is in force is read per activation from Charter. Dependencies are labelled by the names the same offering gives them. One list goes further, and only this far: before a registration from the index, the page follows the descriptor ids in the index's `depends_on` to the packs Charter does not hold, stops at each held one, and shows them in the order the index publishes. It compares no version with a range, sorts nothing and chooses no version. The person agrees to the list; Charter decides on each pack.

"The index is discovery only; Charter says what is registered" stays true and stays as it is. "Only the registration in hand is shown" becomes "Only the registration or the run in hand is shown".

**The rulings of 24 December 2026** (Q-4, Q-5, Q-6, quoted in the spec) are kept as they stand: nothing stored, the index for discovery, no version matching and no ordering in the page. Whether following `depends_on` from pack to pack is "resolution logic" in the sense of Q-6 is not settled by it. The spec has the question for the Architect and what is built if the answer is no: the walk is replaced by adding packs by hand, which also changes the button and the first requirements (listed there), and the architecture text above is then not changed. The walk is one function in a commit of its own.

**Decisions**

**Decided** (the user, 29 December 2026): one agreed list, direction A, as drawn. <!-- decision 01MAZMSNGZGQPDT8R050EW6SX3 -->
[NEEDS CLARIFICATION: whether following the index's `depends_on` from pack to pack agrees with Q-6. The user approved the screen that needs it; the wording of Q-6 is the Architect's, whose answer is awaited. It is built as drawn, with the gathering in one small pure function, so that the "no" variant stays a small change] <!-- decision_id: 01MAZMSSTQYSNMGCZJ0S8BBXVF -->
**Decided** (the user, 29 December 2026): the page may show names for the descriptor ids in Charter's sentence, as a label beside the unchanged refusal. The approved picture (`design/own-pack-light.png`) also has the button "Show what testing needs": it opens the list with the named packs that are in the index. Nothing is sent from the ids without agreement to that list. <!-- decision 01MAZMSYCYQ2JND7PHS6RHKP28 -->

## Design

```mermaid
stateDiagram-v2
    [*] --> Table
    Table --> Single: Register (nothing listed is missing)
    Table --> List: Register with n others…
    List --> Table: close
    List --> Single: ask Charter for this pack alone
    List --> Run: agree (entries fixed here)
    Run --> Run: Charter says succeeded, send the next
    Run --> Ended: all succeeded
    Run --> Ended: refused, no answer, or stop asked for
    Ended --> List: show what is still missing (new reading, new agreement)
    Ended --> Table: close
```

**The list** is a pure function of the wanted packs, the index, the holdings and the archive address. It walks `depends_on[].descriptor_pack_id`, looks each id up first among what Charter holds, under whatever pack id, then in the index, stops at held packs, and filters the index in its own order by the ids found, so the published order is kept without sorting. An id found in neither becomes an entry of its own, "not in this index", before the first pack that asks for it. Where an entry gives no descriptor id, the name it gives is looked up in the index, as the table's own matching does. The function also takes the run before, for its "no answer" packs. When the list comes out different while it is open, the page's announcer says so once.

**The table's button** reads "Register with n others…" when that function finds packs that are neither held nor the wanted one, and as today otherwise. An id in no index counts, so the list opens and says so. If the wanted pack would be replaced it reads "Replace with n others…". The button's accessible name begins with the words it shows; today's `aria-label` would hide them.

**The run** takes a frozen copy: for each entry to send, the source with address and digest, and the precondition. Action and precondition come from one function (data-model.md, "Action and precondition"), so a row cannot say one thing and send another. The run never reads the holdings while it goes, and the page says that the table below shows what was held before. They are read once, when it ends.

**One thing in hand.** Single registration, list and run are one value in the state. `submit` and `agree` both refuse while a run is going, also between two packs. A single registration keeps today's rule, which `claude/16-test-gaps` tests: a new one replaces following the one before. The run has its own stream, so that a single submit cannot cancel it.

**Following** is today's stream, taken out of the constructor as a function from request and precondition to `RegistrationInHand`, used by both the single registration and the run. It ends in one of three ways: succeeded, refused, or no answer with a reason. The run goes to the next only on succeeded. "No answer" covers what today reads as a refused registration or as still running: a status read that Charter refuses (401, 403, 404, 500), five unanswered reads, ten minutes of following, and a 500, 502 or 504 to the request. Charter's problem, if any, stays beside it.

**Stop** sets a flag that is looked at before each send. **Leaving** destroys the page's injectable, which ends the stream; the request that is out runs on in Charter.

**One's own pack.** A pure function takes a problem, the index and what is held, and returns the ids of faults coded `pack_dependency_unknown` or `pack_parent_unresolved` (from `violations`, or the problem itself when there are none), without held ones and those in `packs`, each as found, not in the index, or index not read. It looks for descriptor ids by their form, 26 characters of the ULID alphabet. It shows a label and offers the list; it decides nothing else. The form stays mounted and keeps its file. The refusal stays in the state while its list or run is shown, for the closing sentence and for "no answer".

**Announcing.** The page has one visually hidden `role="status"` element that is always there and empty at first, outside the region that is `aria-live` today. The last pack and the end are one sentence, since two in the same moment would lose the first. Everything else is silent during a run: `ProblemView`, an alert today, and `LoadingIndicator`, a status today, get an input for it, and "Reading what Charter holds again…" is not a live region while a run is shown.

**Focus** follows NFR-001. Opening, agreeing and closing move it always; the page's two present code blocks move it only if it was lost, which is right for controls that disappear and for nothing else. They become one small function with that choice and with a fallback to the page's heading. Opening and closing a list scroll everybody, since the list stands above the table whose button opened it; otherwise only keyboard users are scrolled. Because the page moves under the pointer, no button that sends or opens takes the second click of a double click.

**The index table** lets "Depends on" wrap and shows each range there, which brings the buttons back on screen.

### Every way a run ends

| What happens | The pack reads | Those after it | Next step the page names |
|---|---|---|---|
| all succeeded | Charter's `succeeded` and outcome | none | browse it, or create an activation |
| request refused (4xx, or Charter's own 503) | refused, with the problem | not sent | what the problem says; for 412: somebody registered it, show the list again |
| accepted, then `refused` | refused, with the problem | not sent | show what is still missing; for `pack_dependency_out_of_range`: asking again gives the same list, link to the guide |
| the request got no answer | no answer | not sent | read again what Charter holds |
| the request got 500, 502 or 504 | no answer, with Charter's problem | not sent | the same |
| the status could not be read | no answer, with Charter's problem if any | not sent | the same |
| followed for ten minutes, still `pending` or `running` | no answer, with Charter's last state | not sent | the same |
| stop asked for | as Charter ends it | not sent | show what is still missing |
| page left | (page gone) | not sent | on return, the table shows what is held |

### What changes with another direction

- **B, one at a time**: the list function, the index table, the own-pack part and the documents stand. The run goes; the list stays on screen and each entry has its own button. About a third less.
- **C, ask Charter first**: the run, following and announcing stand. The list function is replaced by dry runs whose refusals are read for ids, so the third decision becomes a condition. Every archive is fetched twice. About a quarter more.

## Project Structure

### Documentation (this mission)

```
kitty-specs/parent-packs-01MAZMR1/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md
├── design/          # pictures and README
├── checklists/  decisions/  traces/
└── tasks.md         # not made yet
```

### Source Code (repository root)

```
web-ui/src/app/features/charter/
├── state/
│   ├── registration-list.ts        # new: the list, pure
│   ├── registration-follow.ts      # new: following one registration, taken out of registration.state.ts
│   ├── registration-run.ts         # new: the run, one registration after the other
│   ├── unheld-packs.ts             # new: ids of a "not held" refusal, pure
│   └── registration.state.ts       # the list in hand, the run in hand
├── organisms/
│   ├── registration-list.ts        # new: list and run, one table
│   ├── unheld-packs.ts             # new: below a refusal
│   ├── index-table.ts              # button text, ranges, wrapping
│   ├── registration-status.ts      # a status that could not be read
│   └── problem-view.ts             # an input: do not announce
├── pages/registration.page.ts      # connects them; focus; the announcer
└── testing/fixture-charter-port.ts # answers per pack
docs/architecture.md, README.md
```

**Structure Decision**: the existing Charter feature. No new folder, route or shared component. The graph view (issue #5) shows what the offering holds; this list shows what the index names and is not held. Neither imports the other.

## Implementation Concern Map

### IC-01: Following, taken out and corrected

- **Purpose**: One way to send and follow a registration, for one or many, that never takes an unread status for a refusal.
- **Relevant requirements**: FR-005, FR-006, NFR-005
- **Affected surfaces**: `state/registration-follow.ts`, `state/registration.state.ts`, `organisms/registration-status.ts`
- **Sequencing/depends-on**: none
- **Risks**: moves a stream whose rare ends are not tested on this base. Tests for five unanswered reads, ten minutes and a refused status read come first, then the move, then the correction

### IC-02: The list, as a function

- **Purpose**: What would be registered, in order, beside what is held; and the index table's ranges and width.
- **Relevant requirements**: FR-002, FR-004, FR-011, FR-014, FR-015, FR-017, C-002
- **Affected surfaces**: `state/registration-list.ts`, `organisms/index-table.ts` (ranges, wrapping; not its buttons)
- **Sequencing/depends-on**: none
- **Risks**: an index may be odd (circle, missing ids, twice the same name); the walk must end

### IC-03: The run, as a stream

- **Purpose**: Send what was agreed, one by one, stop rightly and account for every pack. Tested without a page.
- **Relevant requirements**: FR-003, FR-004, FR-004a, FR-005, FR-006, FR-007, NFR-004
- **Affected surfaces**: `state/registration-run.ts`
- **Sequencing/depends-on**: IC-01, IC-02
- **Risks**: the costliest failure is here: a precondition taken after the press, or one that does not match its row

### IC-04: List and run on the page

- **Purpose**: Everything a person meets: the button, opening, agreeing, the run, its end, focus, announcements, documents. The button's new words and what it opens come together.
- **Relevant requirements**: FR-001, FR-006 to FR-011, FR-013, FR-015, FR-016, NFR-001, NFR-002, NFR-003
- **Affected surfaces**: `state/registration.state.ts` (one thing in hand), `organisms/registration-list.ts`, `organisms/index-table.ts` (buttons), `organisms/problem-view.ts`, `ui/loading-indicator.ts`, `pages/registration.page.ts`, `docs/architecture.md`, `README.md`
- **Sequencing/depends-on**: IC-03
- **Risks**: several voices at once; focus on a button that is disabled when the run ends

### IC-05: One's own pack

- **Purpose**: Say which packs Charter misses for an upload, git or directory registration.
- **Relevant requirements**: FR-012, FR-013
- **Affected surfaces**: `state/unheld-packs.ts`, `organisms/unheld-packs.ts`, `state/registration.state.ts`, `pages/registration.page.ts`
- **Sequencing/depends-on**: IC-04
- **Risks**: can be left out without touching the rest

## Test Strategy

- **Pure functions**: tables of cases for the list (nothing held; some; under another id; another pack on the id; diamond; circle; id in no index; no descriptor id; changed versions give the same list) and for the ids of a refusal (one fault, many, mixed with out of range, `parent_pack`, the dependent's own id, a reworded sentence gives nothing).
- **The run**, against the fixture port with fake time: every row of the table above. Every row of "Action and precondition", comparing the words shown with the header sent. The decisive ones: somebody registers pack 3 while pack 1 runs, and pack 3 still goes out as create-only; a refused status read ends as "no answer"; nothing is sent after a stop; a single submit between two packs is not sent; a pack that finished after "no answer" is `leave` in the next list.
- **The page**: focus after each event of NFR-001; the exact sequence of announced sentences for a full run and for a refused one; axe in list, middle, refusal and end, in both themes; the button's accessible name.
- **Against the real Charter**: `quickstart.md`, by hand, before landing.

Each test is seen to fail first.

| Requirement | Concern | Checked by | Picture |
|---|---|---|---|
| FR-001, FR-002 | IC-02, IC-04 | list function cases; page: nothing sent on opening | a-plan |
| FR-003, FR-004, FR-004a, FR-005, FR-007 | IC-03 | run tests, header against row | a-middle, a-replaces |
| FR-006 | IC-03, IC-04 | one test per row of the ways a run ends | a-refused, a-noanswer, a-end |
| FR-008, FR-008a | IC-04 | page: the sentences before, during and after; no link inside a running run | a-plan, a-middle, a-refused |
| FR-009 | IC-02, IC-04 | second list after each kind of end | a-refused |
| FR-010 | IC-04 | page: only the wanted pack is sent, once | a-plan |
| FR-011 | IC-02, IC-04 | same fixture with everything held: no list | none |
| FR-012 | IC-05 | cases of refusals | own-pack |
| FR-013 | IC-05 | page: file and fields still there, nothing sent | own-pack |
| FR-014 | IC-02 | list and table show range and held version, whatever they are | a-misfit |
| FR-015 | IC-02 | one test per reason, and one that a misfit does not block | none |
| FR-016 | IC-04 | review of the two documents against the spec | none |
| FR-017 | IC-02 | browser check at 1280 px: table no wider than its container | all |
| NFR-001, NFR-002, NFR-003 | IC-04 | focus and announcement tests, axe | all |
| NFR-004 | IC-03 | requests counted in the run tests | none |
| NFR-005 | all | both suites and the build | none |

Story 1 scenario 7 (the list changed) and story 2 scenario 9 (the note after "no answer") are tested with IC-04 and IC-02. Not drawn: a run stopped by the person, and an index that was not read; both use the words of the spec in layouts already shown.

## Build order and branches

The build follows in this mission once the direction is chosen, without waiting for pull request 21.

- The product work builds on `claude/18-registration-display` at `9b37023`, which rewrites the same page and state. It is merged into the mission branch once, before the first product commit; that merge has no conflicts today.
- Our own commits stay apart from it: none mixes a change to that branch's own work with ours, so that they can be moved onto `main` once 21 is merged.
- The clean branch `claude/8-parent-packs` is made once, at the end, by moving our commits alone onto it. Until 21 is on upstream `main` its base has to be 21's branch; the pull request waits for 21, and if 21 lands changed or squashed, the same commits are moved onto `main` and the tests run again.
- "Merges with the other open branches" is proved by merging and running both suites, not by a merge without conflicts.

Open branches that touch the same files:

| Branch | What it touches here | Who adapts |
|---|---|---|
| `claude/16-test-gaps` | tests that a new single registration replaces following the one before, and the form | we keep both as they are |
| `claude/explorer-fixes` | the start of the stream IC-01 moves: a submit that cannot be sent ends following; one line each in the form and the status view | whoever lands second; IC-01 keeps that start of the stream in `registration.state.ts` |
| `claude/15-axe-checks` | brings the axe set-up; heading levels in `problem-view.ts`; richer fixtures | NFR-003 is checked with that branch merged in; our own scenes are added to its test once it is on `main` |

If review changes 21, this is what would need rework:

| Changed there | Rework here |
|---|---|
| `HeldPack`, `HeldMatch` or how held packs are matched | IC-02: action and precondition, and their tests |
| the `requests` stream, `RegistrationInHand`, `stale` | IC-01, and IC-03 where it uses the result |
| columns or buttons of the index table | IC-02: ranges, width; IC-04: button text and name |
| the focus code or the live region of the page | IC-04 |
| the form's inputs | IC-05 |
| the fixture port | test set-up everywhere |

The way a run goes, what it says and the ids of a refusal (`unheld-packs.ts`) do not depend on it.

## Rough size

About 900 lines of product code and 1,400 of tests in five work packages, one page touched, no host change. An estimate, not measured; the first one (650 and 1,000) left out what the reviews of this plan found.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| The page follows dependencies in the index, which `docs/architecture.md` does not allow today | The need of the issue: nobody should work out the order by hand | One at a time (B) still needs to know which pack is next; asking Charter (C) needs ids out of a sentence the contract says not to rely on |
