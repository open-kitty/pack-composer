# Work Packages: Registration display: held packs by identity, and Retry-After

**Inputs**: spec.md, plan.md, research.md, data-model.md. Tests are required, red first.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Fixture index entries carry descriptor ids | WP01 | |
| T002 | Read offering and revisions as one answer | WP01 | |
| T003 | Treat a 412 of an accepted registration as stale | WP01 | |
| T004 | Match index entries by identity and render the rows | WP01 | |
| T005 | Show the held descriptor id in the own-pack form | WP01 | |
| T006 | Carry Retry-After on a refusal | WP02 | |
| T007 | Say the delay in the problem view | WP02 | |
| T008 | Pass it from the three kinds of write | WP02 | |
| T009 | Host test and architecture document | WP02 | |

## Work Package WP01: Held match by identity (Priority: P1)

**Goal**: Say which pack Charter holds, and leave the refusal of another pack to Charter; name the current revision.
**Independent test**: the registration page over holdings that differ in id, descriptor id, both and neither.
**Prompt**: `tasks/WP01-held-match-by-identity.md`
**Requirement Refs**: FR-001, FR-002, FR-002a, FR-003, FR-004, FR-005, FR-006, FR-006a

T001 Fixture index entries carry descriptor ids (WP01)
T002 Read offering and revisions as one answer (WP01)
T003 Treat a 412 of an accepted registration as stale (WP01)
T004 Match index entries by identity and render the rows (WP01)
T005 Show the held descriptor id in the own-pack form (WP01)

**Dependencies**: none
**Risks**: keying the precondition on the descriptor id would name another pack's revision.

## Work Package WP02: Show how long Charter asks to wait (Priority: P2)

**Goal**: Show Retry-After with every refused write; never act on it.
**Independent test**: refuse each kind of write with a delay and read the page.
**Prompt**: `tasks/WP02-show-retry-after.md`
**Requirement Refs**: FR-007, FR-008, FR-009

T006 Carry Retry-After on a refusal (WP02)
T007 Say the delay in the problem view (WP02)
T008 Pass it from the three kinds of write (WP02)
T009 Host test and architecture document (WP02)

**Dependencies**: Depends on WP01 (the document describes both).
**Risks**: lenient date parsing.
