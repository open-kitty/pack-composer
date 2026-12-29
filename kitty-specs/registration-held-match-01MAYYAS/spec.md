# Mission Specification: Registration display: held packs by identity, and Retry-After

**Mission Branch**: `claude/mission-18-registration-display`
**Created**: 2026-12-28
**Status**: Draft
**Input**: Upstream issue #18, notes from a landing review: the index table matches held packs by name only, and the retry delay of Charter's 503 refusals is not shown.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See which pack Charter really holds (Priority: P1)

A person opens "Register packs" and compares the packs of an Open Packs release with what Charter holds. For each one they learn whether Charter holds that same pack, another pack under the same name, or the same pack under another id.

**Why this priority**: A wrong match claims a pack is held when it is not, and offers a replacement that Charter always refuses.

**Independent Test**: Show an index beside holdings that differ in id, in descriptor id, in both and in neither, and read each row.

**Acceptance Scenarios**:

1. **Given** Charter holds the pack under the index name with the same descriptor id, **When** the page is read, **Then** the row shows it as held with version, state and revision, and offers "Replace".
2. **Given** Charter holds another pack (another descriptor id) under the index name, **When** the page is read, **Then** the row says that another pack holds this id, shows both descriptor ids, and still offers to replace, under an accessible name that says another pack is held; Charter's refusal is shown as it came.
3. **Given** Charter holds the same descriptor id under another id only, **When** the page is read, **Then** the row says under which id it is held, and offers "Register", never "Replace"; such a registration can only create.
4. **Given** Charter holds neither, **When** the page is read, **Then** the row says "not held" and offers "Register".

---

### User Story 2 - Replace again after the holdings changed (Priority: P2)

A person whose replacement was refused as stale, or who has just replaced a pack, sees the pack's current revision and can replace it from there.

**Why this priority**: Today the page keeps the old revision until it is reloaded, so every further replacement is refused.

**Independent Test**: Change the held revision between two reads and compare the revision the next replacement names.

**Acceptance Scenarios**:

1. **Given** a replacement was refused as stale, at the request or later by the accepted registration, **When** what Charter holds has been read again, **Then** the page shows the new revision and the next replacement names it.
2. **Given** a replacement succeeded, **When** what Charter holds has been read again, **Then** the same holds.
3. **Given** what Charter holds is being read again, **When** the person looks at the page, **Then** the rows stay as they were and no registration can be sent until the new answer, revisions included, is in.

---

### User Story 3 - Know how long Charter asks to wait (Priority: P2)

A person whose request Charter refuses because it is busy sees how long Charter asks them to wait, next to the refusal.

**Why this priority**: The refusal says "shortly"; Charter gave the exact delay and the page drops it.

**Independent Test**: Refuse a write with a delay in seconds, with a date, with an unreadable value and with none, and read the refusal.

**Acceptance Scenarios**:

1. **Given** Charter refuses a registration with a delay of 5 seconds, **When** the refusal is shown, **Then** it says that Charter asked to wait 5 seconds.
2. **Given** the delay is a date, **When** the refusal is shown, **Then** it names that date as Charter sent it, time zone included.
3. **Given** no delay, or one that is neither seconds nor a date, **When** the refusal is shown, **Then** nothing is said about waiting.
4. **Given** a delay was shown, **When** it passes, **Then** the page has sent nothing by itself.

### Edge Cases

- Another pack holds the index name and the index's pack is held under a third id: the row says both.
- An index entry carries no descriptor id: the row matches by id as before and says that the identity could not be compared.
- The revision of a held pack could not be read: nothing is sent, as before.
- A registration refused after it was accepted carries no delay in Charter's status, so none is shown.
- A delay of one second reads "1 second"; "0" reads "0 seconds"; a date already past is still shown as sent.
- "-1", "1.5" and "soon 1" are neither seconds nor a date, so nothing is said.
- Several ids hold the same descriptor id (packs placed by hand): the row names them all.
- The host's own refusals never say that Charter asked to wait.
- "A pack of your own" cannot compare identities, because the page does not read the archive: its replacement warning shows the held descriptor id for the person to compare.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Match by identity | As an operator, I want an index pack shown as held only when id and descriptor id both agree (FR-004 aside), so that a namesake is not taken for it. | High | Open | [build] | no |
| FR-002 | Another pack holds the id | As an operator, I want a row to say that another pack holds the id, with both descriptor ids, and to leave the replace to Charter, so that I am warned and Charter decides. | High | Open | [build] | no |
| FR-003 | Held under another id | As an operator, I want a row to name the id under which Charter holds the same pack, so that I know why Charter would refuse a second one. | Medium | Open | [build] | no |
| FR-004 | No descriptor id to compare | As an operator, I want a row to say when the index gives no descriptor id, so that a match by id is not taken for a match by identity. | Low | Open | [build] | no |
| FR-002a | Own pack: show the held identity | As an operator, I want the replacement warning for a pack of my own to show the held descriptor id, so that I can compare it. | Medium | Open | [build] | no |
| FR-005 | Precondition by id | As an operator, I want a registration's precondition to follow what Charter stores under the target id, so that nothing is replaced unseen. | High | Open | [ratchet] | yes; paired with FR-002 on the same fixture |
| FR-006 | Revisions read again | As an operator, I want the revisions read again whenever the holdings are, and sending held back until they are in, so that a replacement names the current one. | High | Open | [build] | no |
| FR-006a | Stale after acceptance | As an operator, I want an accepted registration that ends refused with status 412 treated as stale too, so that I am offered the current revision. | High | Open | [build] | no |
| FR-007 | Show the delay | As an operator, I want the delay Charter names shown with its refusal of a write (registration, activation change, new activation), so that I know when to try again. | High | Open | [build] | no |
| FR-008 | Seconds, date or nothing | As an operator, I want whole seconds and HTTP dates both understood and anything else left out, so that I am never told a wrong delay. | Medium | Open | [build] | no |
| FR-009 | Never retry | As an operator, I want the page to send nothing by itself after a refusal, so that every write is mine. | High | Open | [ratchet] | yes; paired with FR-007 on the same fixture |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Accessible | Every new state is readable as text, not by colour alone; a button that would replace another pack says so in its name; 0 new axe violations on the page. | Accessibility | High | Open |
| NFR-002 | No regressions | 100% of the existing web UI and host tests pass, none skipped or weakened. | Quality | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Charter decides | The page decides no authority and stores nothing; Charter's words are shown unchanged. | Architecture | High | Open |
| C-002 | No new dependency | No runtime dependency is added. | Technical | High | Open |
| C-003 | Small diff | Unrelated code is not moved or reformatted; asset URL and digest handling stay as they are. | Scope | High | Open |

## Domain Language

- **Pack id** (`packId`): the id a pack is registered under. The index `name` is the id to register under, and the name the pack declares. Charter judges preconditions against it.
- **Descriptor id** (`descriptorPackId`, the index `descriptor_pack_id`): the identity the pack declares; a replacement never changes it.

## Success Criteria *(mandatory)*

- **SC-001**: In all four combinations of id and descriptor id, the row states what Charter holds correctly. - [build] · no-op passable: no
- **SC-002**: A row whose descriptor id differs from the held one always says so, and a replacement sent from it names the held revision. - [build] · no-op passable: no
- **SC-003**: After a stale refusal, the next replacement succeeds without reloading the page. - [build] · no-op passable: no
- **SC-004**: A refusal that carries a delay shows it on all three kinds of write. - [build] · no-op passable: no

## Assumptions

- Charter sends the delay on refused writes only; its contract declares none on reads, so reads are not changed.
- A held pack may declare a name other than its id (placed by hand). A row does not compare that third key; Charter's refusal names the pack.
- The holdings are as of the last read; a reload of the page reads them anew.
- The operator decided both Decision Moments: a row over another pack warns and leaves the refusal to Charter; the revisions are fixed here.
