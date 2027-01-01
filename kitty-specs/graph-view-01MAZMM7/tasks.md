# Work Packages: See how artefacts and packs relate

**Inputs**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [quickstart.md](quickstart.md), [design/](design/README.md)

Four packages, one after the other: the mission has one checkout, and each package has to pass the whole suite.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Types and the two reads | WP01 | |
| T002 | Recorded answers and fixtures | WP01 | |
| T003 | Relations of a node, and the way to its page | WP01 | |
| T004 | State of the relations page | WP01 | |
| T005 | Titles of directives | WP01 | |
| T006 | Two moments, and the host's answer to the address | WP01 | |
| T007 | Route, address and title | WP02 | |
| T008 | The list to start from | WP02 | |
| T009 | One node | WP02 | |
| T010 | Lines | WP02 | |
| T011 | Focus | WP02 | |
| T012 | States and notices | WP02 | |
| T013 | Ways in | WP02 | |
| T014 | Names of packs, both directions | WP03 | |
| T015 | Columns | WP03 | |
| T016 | The picture | WP03 | |
| T017 | List and picture on the offering page | WP03 | |
| T018 | Both directions for every pack | WP03 | |
| T019 | Browser tests | WP04 | |
| T020 | Keyboard walk | WP04 | |
| T021 | Documentation | WP04 | |
| T022 | Looking at it | WP04 | |

## Work Package WP01: Read the graph and the titles (Priority: P1)

**Prompt**: [tasks/WP01-read-graph-and-titles.md](tasks/WP01-read-graph-and-titles.md)
**Goal**: Charter's graph and the titles of directives reach a state unchanged, with recorded answers for tests.
**Independent test**: for every node of three recorded graphs the relations equal the edges that touch it; the reads are counted.
**Dependencies**: none

T001 Types and the two reads (WP01)
T002 Recorded answers and fixtures (WP01)
T003 Relations of a node, and the way to its page (WP01)
T004 State of the relations page (WP01)
T005 Titles of directives (WP01)
T006 Two moments, and the host's answer to the address (WP01)

**Risks**: open branches change the adapter and the fixture port; a double read of the body on "Read again".

## Work Package WP02: The relations page (Priority: P1)

**Prompt**: [tasks/WP02-relations-page.md](tasks/WP02-relations-page.md)
**Goal**: from an activation or an artefact to its relations, from one to the next, and back.
**Independent test**: stories 1, 2 and 4 with fixture answers and real navigations.
**Dependencies**: Depends on WP01

T007 Route, address and title (WP02)
T008 The list to start from (WP02)
T009 One node (WP02)
T010 Lines (WP02)
T011 Focus (WP02)
T012 States and notices (WP02)
T013 Ways in (WP02)

**Risks**: focus on Back; text of the address overtaking what is typed; whitespace lost in headings.

## Work Package WP03: The packs and their dependencies (Priority: P2)

**Prompt**: [tasks/WP03-pack-picture.md](tasks/WP03-pack-picture.md)
**Goal**: which pack builds on which, both directions named for the chosen one.
**Independent test**: for all 19 packs both lists equal the offering; every pack stands right of all it needs.
**Dependencies**: Depends on WP01, WP02

T014 Names of packs, both directions (WP03)
T015 Columns (WP03)
T016 The picture (WP03)
T017 List and picture on the offering page (WP03)
T018 Both directions for every pack (WP03)

**Risks**: the offering table is shared with the activation's page.

## Work Package WP04: Browser proof and documentation (Priority: P1)

**Prompt**: [tasks/WP04-browser-proof-and-docs.md](tasks/WP04-browser-proof-and-docs.md)
**Goal**: accessibility, keyboard, size and speed shown in a browser; the documentation true.
**Independent test**: the browser tests pass in light and dark in a merge with pull request 22.
**Dependencies**: Depends on WP02, WP03

T019 Browser tests (WP04)
T020 Keyboard walk (WP04)
T021 Documentation (WP04)
T022 Looking at it (WP04)

**Risks**: the runner is not on `main` yet.
