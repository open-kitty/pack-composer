# Mission Specification: Relations with Charter 0.3.0

**Mission Branch**: `claude/round-2-39`
**Created**: 2026-12-31
**Status**: Implemented
**Input**: The maintainer's landing review of pull request 39 of open-kitty/pack-composer (the relations of an activation and the picture of the packs). The orchestrator's brief replaces the discovery interview.

## Intent Summary

- **Actor**: a person who looks at the relations of what is in force, with Charter 0.3.0 or an older one; and a maintainer who relies on the checks.
- **Trigger**: they open the relations of an activation; or the checks run.
- **Outcome**: directives are found by title, each artefact leads to its page, an incomplete answer is called incomplete, and the checks fail only for a fault.
- **Rule that always holds**: the page says of Charter's answers only what is in them.

## Terms

- **Node**: an artefact in force, or a step of a mission type in force, in Charter's graph of an activation.
- **Own link**: what a node carries to be read: `meta` (how the artefact stands) or `effective-artifact`.
- **Complete, partial**: what Charter says of an answer in `completeness`.

## User Scenarios & Testing

### User Story 1 - Find and open artefacts with Charter 0.3.0 (Priority: P1)

A person types a part of a directive's title and finds it. They choose it, and the card leads to its page.

**Why this priority**: today the page says that no title matches, which Charter did not say.

**Independent Test**: answer with the graph and the titles recorded from Charter 0.3.0.

**Acceptance Scenarios**:

1. **Given** a node with only `meta`, **When** the list is searched by a word of its title, **Then** it is found.
2. **Given** such a node, **When** it is chosen, **Then** its card has a link to its page; and that page's way back finds the node.
3. **Given** a node with both links or with `effective-artifact` alone, **Then** all is as before; a step leads to its mission type.
4. **Given** a title that belongs to no node, **When** nothing matches, **Then** the page does not say that no title in the activation matches.

### User Story 2 - Know that something is missing (Priority: P2)

Charter answers a graph and calls it partial. The person reads that it is not complete, so that a missing relation is not taken for none.

**Independent Test**: answer the small graph as `partial`.

**Acceptance Scenarios**:

1. **Given** a partial graph, **When** the list or a node is shown, **Then** the page says that Charter's answer is not complete.
2. **Given** a complete one, or one that does not say, **Then** nothing is said.
3. **Given** partial titles, **Then** the page does not claim to have looked through all of them.

### User Story 3 - Checks that fail only for a fault (Priority: P1)

**Independent Test**: run the browser checks ten times in full.

**Acceptance Scenarios**:

1. **Given** the change, **When** all browser checks run ten times, **Then** all pass each time.
2. **Given** a view that every page loads by mistake, **Then** the check for it fails and names the view.

### Edge Cases

- An artefact that is called `meta`.
- `meta` cannot be read and `effective-artifact` can.
- A node without any link: no page, as before.

## Requirements

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Page by `meta` | As a person, I want each artefact Charter can show to lead to its page. | High | Done | [fix] #5 | no |
| FR-002 | Titles by `meta` | As a person, I want to find directives by title with Charter 0.3.0. | High | Done | [fix] #5 | no |
| FR-003 | No false "no title" | As a person, I want "no title matches" only when all titles were looked through. | High | Done | [fix] #5 | no |
| FR-004 | Partial is said | As a person, I want to know when Charter's graph is not complete. | Medium | Done | [fix] #5 | no |
| FR-005 | Older services | As a person with an older Charter, I want all to work as before. | High | Done | [ratchet] #5 | yes, paired with FR-001 |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Stable checks | 10 of 10 full runs of the browser checks pass. | Reliability | High | Done |
| NFR-002 | Red first | Each test of new behaviour fails on the code before, for its reason. | Quality | High | Done |
| NFR-003 | Fewer repeated tests | Tests that repeat another go. For each, another test that fails on the same break is named, or that what it tests exists for the test environment alone. | Quality | Medium | Done |
| NFR-004 | Narrow windows whole | At 320 px the whole page is checked, the top bar included, with 0 problems. | Accessibility | Medium | Done |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Nothing derived anew | The page shows no new relation and joins none. | Architecture | High | Done |
| C-002 | Not the artefact's page | How `meta` is read for that page and for the card belongs to `claude/charter-0-3-0`. | Scope | High | Done |
| C-003 | No new dependency | None is added. | Technical | High | Done |

## Success Criteria

### Measurable Outcomes

- **SC-001**: With the recorded answers of Charter 0.3.0, 24 of 24 directives are found by title and 175 of 175 nodes lead to a page. — [fix] · no-op passable: no
- **SC-002**: 10 of 10 full runs of the browser checks pass. — [fix] · no-op passable: no

## Assumptions

- "Needed by" in the picture of the packs stays; the maintainer is asked in the pull request.
- Out of scope: the read of `meta`, the expected version of Charter, and other pages.
