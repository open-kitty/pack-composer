# Mission Specification: No offer to replace a pack that is another pack

**Mission Branch**: `claude/mission-no-false-replace`
**Created**: 2026-12-29
**Status**: Draft
**Input**: Upstream issue #42: "Register offers to replace a pack that Charter will never replace".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Not be offered what is not a replacement (Priority: P1)

A person opens "Register packs". Charter holds a pack under the name of one in the Open Packs index, but it is another pack: both descriptor ids are known and they differ. The row says so, offers no replacement, and says what the person can do.

**Why this priority**: The button promised a replacement. Every press ended in a refusal, and nothing said what would help.

**Independent Test**: Show an index beside holdings with the same name and another descriptor id, and read the row and its buttons.

**Acceptance Scenarios**:

1. **Given** Charter holds another pack under the index name, **When** the page is read, **Then** the row says so, shows both descriptor ids, and has no button that registers or replaces.
2. **Given** the same row, with a held revision that was read, **When** the person looks for a way on, **Then** it says that Preview asks Charter, and that the other pack can be removed through Charter's API, not here, if Charter allows it.
3. **Given** the same row, **When** the person presses Preview, **Then** Charter is asked for a dry run at the held revision, and its answer is shown as it came.
4. **Given** the held pack was removed from Charter and the index's pack is held under no other id, **When** the page is read again, **Then** the row says "not held" and offers "Register".

---

### User Story 2 - A pack of your own promises no more than it knows (Priority: P2)

A person enters the id of a held pack under "A pack of your own". The page has not read their archive, so it cannot know whether it is the same pack. The notice says that the held pack is replaced only if Charter accepts the person's pack, and how the person can compare.

**Why this priority**: The notice said "Registering replaces it whole", which is untrue when the archive is another pack.

**Independent Test**: Enter a held id and read the notice and the buttons.

**Acceptance Scenarios**:

1. **Given** Charter holds a pack under the id entered, **When** the notice is shown, **Then** it says that registering replaces it if Charter accepts the person's pack, at which revision, and, where the held descriptor id is known, that it is the `pack_id` in `pack.yaml` and that a pack with another one is another pack.
2. **Given** the same, **When** the person presses "Replace held pack", **Then** the request is sent at the held revision, as before.

### Edge Cases

- The index or the held pack gives no descriptor id: nothing was compared, and the row behaves as before.
- Another pack holds the name and the index's pack is held under a third id: the row says both, and offers no replacement.
- The held revision could not be read: the row says why, as before; where the offering names another descriptor id, it offers no replacement either. Nothing is sent then, a dry run included, so the row does not say that Preview asks Charter; nor when the index names no address for archives.
- Charter refuses the held pack's closure: the row says why, as before.
- A later Charter allows such a replacement, or the index names a wrong descriptor id: Preview shows it, and the person can send the pack from "A pack of your own".

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | No replacement of another pack | As an operator, I want no replace or register button on a row whose two descriptor ids are known and differ, so that I am not offered what is not a replacement. | High | Open | [build] | no |
| FR-002 | Say what can be done | As an operator, I want that row to say what I can do, and that Pack Composer does not remove packs, so that I know where to go on. | High | Open | [build] | no |
| FR-003 | Charter is still asked | As an operator, I want Preview kept on that row and Charter's answer shown as it came, so that Charter and not the page says what is allowed. | High | Open | [ratchet] | yes; paired with FR-001 on the same fixture |
| FR-004 | Own pack: no promise | As an operator, I want the notice for a pack of my own to say that Charter must accept it, and how to compare the ids, so that it promises nothing the page cannot know. | Medium | Open | [build] | no |
| FR-005 | Everything else as before | As an operator, I want every other row, and a held pack without a readable id, unchanged. | High | Open | [ratchet] | yes; paired with FR-001 on the same fixture |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Accessible | The missing offer is explained in text in the row, and read with that row's Preview button; 0 new axe violations on the page. | Accessibility | High | Open |
| NFR-002 | No regressions | 100% of the web UI and host tests pass. A test that pinned the old offer changes only with its reason in research.md. | Quality | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Charter decides | The page does not say what Charter would answer to a replacement, nor what a removal would make possible. | Architecture | High | Open |
| C-002 | Promise only what exists | The page names no action that neither Pack Composer nor Charter offers. | Product | High | Open |
| C-003 | Small diff | Pull request 40 reworks the same table: only the lines this needs change. | Scope | High | Open |

## Success Criteria *(mandatory)*

- **SC-001**: On a row over another pack, 0 buttons send a registration that is not a dry run. - [build] · no-op passable: no
- **SC-002**: That row names the way on, and each statement in it holds when tried on a running Charter rc.10. - [build] · no-op passable: no
- **SC-003**: Rows of every other kind have the same words and buttons as before. - [ratchet] · no-op passable: yes; paired with SC-001

## Assumptions

- The operator decided on 2026-12-28 (decision `01MAYYCCXQ1JSYBWDTGEWYAPG7`) to keep the button on such a row, and on 2026-12-29 (decision `01MB1GTT2PAB9V4B6XARZWG7B9`) to remove it and keep Preview. The later decision holds. Pull request 40 is brought in line with it.
- Removing a pack from Pack Composer is out of scope. The host does not forward that call.
