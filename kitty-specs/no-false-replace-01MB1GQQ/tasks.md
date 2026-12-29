# Work Packages: No offer to replace a pack that is another pack

**Inputs**: spec.md, plan.md, research.md. Tests are required, red first.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Tests for the row over another pack and for the form notice, shown red | WP01 | |
| T002 | Leave out the write button on such a row and say what can be done | WP01 | |
| T003 | Let the form notice promise nothing and say how to compare | WP01 | |
| T004 | README and architecture document | WP01 | |

## Work Package WP01: Offer no replacement of another pack (Priority: P1)

**Goal**: A row over another pack offers Preview only and says what the person can do; the own-pack notice promises nothing the page cannot know.
**Independent test**: the registration page over holdings with the index name and another descriptor id.
**Prompt**: `tasks/WP01-no-replacement-of-another-pack.md`
**Requirement Refs**: FR-001, FR-002, FR-003, FR-004, FR-005

T001 Tests for the row over another pack and for the form notice, shown red (WP01)
T002 Leave out the write button on such a row and say what can be done (WP01)
T003 Let the form notice promise nothing and say how to compare (WP01)
T004 README and architecture document (WP01)

**Dependencies**: none
**Risks**: a sentence that states Charter's rule; a conflict with pull request 40.
