# Work Packages: Register a pack together with the packs it builds on

**Inputs**: spec.md, plan.md, research.md, data-model.md, design/. Tests are required, red first.

WP01 and WP02 can go side by side; the rest follow one another. `registration.state.ts` belongs to WP01, `index-table.ts` to WP02 and the page to WP04; the packages after them edit those files too, never at the same time.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Tests for the ends that exist: five unanswered reads, ten minutes, a status read that Charter refuses | WP01 | |
| T002 | Move sending and following into `state/registration-follow.ts` | WP01 | |
| T003 | Add `end`, and the third end | WP01 | |
| T004 | The status view says "no answer" for what it does not know | WP01 | |
| T005 | Action and precondition from one function | WP02 | |
| T006 | Gather what is missing: the walk, in a commit of its own | WP02 | |
| T007 | The list | WP02 | |
| T008 | What is agreed to | WP02 | |
| T009 | Ranges in the index table | WP02 | |
| T010 | Width of the index table, in a commit of its own | WP02 | |
| T011 | The run | WP03 | |
| T012 | One test per row of "Every way a run ends" | WP03 | |
| T013 | The decisive tests | WP03 | |
| T014 | One thing in hand | WP04 | |
| T015 | The list and the run, one organism | WP04 | |
| T016 | The buttons of the index table | WP04 | |
| T017 | Focus | WP04 | |
| T018 | Announcements | WP04 | |
| T019 | Every state of the list | WP04 | |
| T020 | Documents | WP04 | |
| T025 | Page tests | WP04 | |
| T021 | Ids of a refusal | WP05 | |
| T022 | The help below the refusal | WP05 | |
| T023 | The list for one's own pack | WP05 | |
| T024 | Document it | WP05 | |

## Work Package WP01: Following, taken out and corrected (Priority: P1)

**Goal**: One function sends and follows a registration and ends in exactly one of three ways: succeeded, refused, or no answer.
**Independent test**: Drive the function with fake time through every end, without a page.
**Prompt**: `tasks/WP01-following-taken-out.md`
**Requirement Refs**: FR-005, FR-006, NFR-005

T001 Tests for the ends that exist: five unanswered reads, ten minutes, a status read that Charter refuses (WP01)
T002 Move sending and following into `state/registration-follow.ts` (WP01)
T003 Add `end`, and the third end (WP01)
T004 The status view says "no answer" for what it does not know (WP01)

**Dependencies**: none
**Risks**: The rare ends are not tested on this base; test them before moving anything.

## Work Package WP02: The list, as a function; ranges and width of the index table (Priority: P1)

**Goal**: A pure function says what would be registered, in which order, with which action and precondition, beside what is held.
**Independent test**: Tables of cases for the function; no page, no port.
**Prompt**: `tasks/WP02-the-list.md`
**Requirement Refs**: FR-002, FR-004, FR-011, FR-014, FR-015, FR-017, C-001, C-002

T005 Action and precondition from one function (WP02)
T006 Gather what is missing: the walk, in a commit of its own (WP02)
T007 The list (WP02)
T008 What is agreed to (WP02)
T009 Ranges in the index table (WP02)
T010 Width of the index table, in a commit of its own (WP02)

**Dependencies**: none
**Risks**: An odd index must not make the walk endless; the row and the precondition must not come from two places.

## Work Package WP03: The run, as a stream (Priority: P1)

**Goal**: What was agreed is sent one by one; the run stops at the first pack that does not succeed and accounts for every pack.
**Independent test**: A table with every way a run ends, over the fixture port with fake time.
**Prompt**: `tasks/WP03-the-run.md`
**Requirement Refs**: FR-003, FR-004, FR-004a, FR-005, FR-006, FR-007, NFR-004

T011 The run (WP03)
T012 One test per row of "Every way a run ends" (WP03)
T013 The decisive tests (WP03)

**Dependencies**: Depends on WP01, WP02
**Risks**: The costliest failure of the mission is here: replacing a pack nobody agreed to replace, or a false account.

## Work Package WP04: List and run on the page (Priority: P1)

**Goal**: A person sees the list, agrees, watches the run and reads how it ended, with the keyboard alone and with a screen reader.
**Independent test**: The page over the fixture port: list, agree, run, refusal, no answer, stop, second list.
**Prompt**: `tasks/WP04-list-and-run-on-the-page.md`
**Requirement Refs**: FR-001, FR-006, FR-007, FR-008, FR-008a, FR-009, FR-010, FR-011, FR-013, FR-015, FR-016, NFR-001, NFR-002, NFR-003, C-003, C-004, C-005

T014 One thing in hand (WP04)
T015 The list and the run, one organism (WP04)
T016 The buttons of the index table (WP04)
T017 Focus (WP04)
T018 Announcements (WP04)
T019 Every state of the list (WP04)
T020 Documents (WP04)
T025 Page tests (WP04)

**Dependencies**: Depends on WP03
**Risks**: Several live regions speaking at once; focus on a button that is disabled when the run ends.

## Work Package WP05: Names for what one's own pack misses (Priority: P2)

**Goal**: Below Charter's unchanged refusal, each pack it says is not held is named, and can be listed to register first.
**Independent test**: Refuse an upload for one pack the index lists and one it does not, and read the page.
**Prompt**: `tasks/WP05-own-pack.md`
**Requirement Refs**: FR-012, FR-013, C-001

T021 Ids of a refusal (WP05)
T022 The help below the refusal (WP05)
T023 The list for one's own pack (WP05)
T024 Document it (WP05)

**Dependencies**: Depends on WP04
**Risks**: The ids come out of a sentence; when Charter words it differently, the help must disappear and nothing else change.
