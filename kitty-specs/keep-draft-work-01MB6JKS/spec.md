# Mission Specification: A draft is not called saved until the person has the file

**Mission Branch**: `claude/mission-round-3-73`
**Created**: 2026-12-31
**Status**: Draft
**Input**: The maintainer's review of open-kitty/pack-composer#73 and the questions that followed. The orchestrator's brief and its answers to the plan replace the discovery interview. The record of the first step, `draft-packs-01MB1GWR`, is an archive and is not continued.

## Intent Summary

- **Actor**: a person who changes a pack as a draft in one browser tab, some of them with the keyboard, a screen reader or a narrow window.
- **Trigger**: "Save as a file" counted as saved as soon as the page had handed the file to the browser. A person who then cancelled the browser's dialog could close the tab without a question, and the work was gone.
- **Outcome**: work in a draft is called saved only when the person says that they have the file. The page says what it knows itself, and leaves to Charter what Charter decides.
- **Rule that always holds**: when the page does not know whether work is kept, it says so and keeps asking.

## Terms

- **Handed over**: the page gave the browser a file. What the browser did with it, no page can see.
- **Unsaved**: a file of the draft differs from what the person has: the last file they said they have, or else the archive they opened.

## User Scenarios & Testing

### User Story 1 - Nothing is lost behind a cancelled save (Priority: P1)

A person changes a text, presses "Save as a file", and cancels the browser's dialog. They forget about it and close the tab. The browser asks first.

**Why this priority**: lost work is the worst that can happen here.

**Independent Test**: change, save, and close the tab without having confirmed anything.

**Acceptance Scenarios**:

1. **Given** a changed draft that was handed over, **When** the person closes the tab without having said that they have the file, **Then** the browser asks first.
2. **Given** the same, **When** the person presses "I have the file", **Then** the draft counts as saved as it was handed over, and the browser no longer asks.
3. **Given** a text that was changed after the file was handed over, **When** the person says that they have the file, **Then** the later change still counts as unsaved.
4. **Given** a file the person has and a second one that was handed over and not confirmed, **Then** only what differs from the first counts as unsaved.
5. **Given** a file that was handed over, **When** the person hides the notice, **Then** nothing counts as saved for that.
6. **Given** a notice of an earlier file and a save that fails, **Then** the notice goes, so that nothing offers "I have the file" for a file that was not made.
7. **Given** a confirmed file, **When** the person changes more and saves again, **Then** everything starts anew: unsaved until they say that they have the new file.
8. **Given** unsaved changes, **When** the person wants to discard the draft or to open another, **Then** the question says that they are not saved, and, where a file was handed over, that the person has not said that they have it.
9. **Given** a file that was handed over and a later change, **Then** the page and both questions say that the later change is not in that file.

### User Story 2 - An unsaved draft is seen from every page (Priority: P2)

A person changes a draft and goes on to the offering. The link "Drafts" in the top bar shows that something there is not saved.

**Independent Test**: change a draft, go to another page, look at the bar and read the link's name.

**Acceptance Scenarios**:

1. **Given** unsaved changes, **When** any page is open, **Then** the link "Drafts" has a mark, and its name says "unsaved changes".
2. **Given** none, **Then** it has neither.
3. **Given** forced colours or a bar of two rows, **Then** the mark is still seen, and moves nothing.
4. **Given** the five links and the longest usual status, **When** the window is wide enough for one row, **Then** the bar is one row and stays, also in a window of 768 px with a scrollbar; below that it wraps and scrolls away.

### User Story 3 - The page says what it knows (Priority: P2)

A person reads on the page what is not kept in a saved file, and what nobody has checked yet.

**Independent Test**: open, change and save a pack, and read the page.

**Acceptance Scenarios**:

1. **Given** a file that was handed over, **Then** the page says that dates, owners and permissions of the files are not in it, only whether a file can be executed.
2. **Given** the same, **Then** the page says that it does not have Charter check the draft, and that "Preview" on the Register page asks Charter without registering.
3. **Given** an archive over one of the limits, **Then** the page says that this page does not open it. It does not say what Charter would do.
4. **Given** a changed draft with a manifest, **Then** the page says that the manifest is left out because its checksums no longer fit.
5. **Given** an open draft, **Then** its files are listed by the folder of the pack they are in, first those in no folder.

### User Story 4 - Choosing a file in a narrow window (Priority: P3)

A person with the keyboard moves through the selection field of files. Nothing else changes until they press "Show".

**Independent Test**: change the field with the arrow keys, then press the button.

**Acceptance Scenarios**:

1. **Given** the selection field, **When** its value changes, **Then** the page stays as it is.
2. **Given** a chosen file, **When** "Show" is pressed, **Then** that file is shown and the focus is on its name.

### Edge Cases

- The browser blocks the download, or the disk is full: as after a cancelled dialog, the draft stays unsaved.
- The draft was handed over without a change: nothing is unsaved, and there is nothing to confirm, also not after a later change.
- The person says that they have the file, and does not: the page takes their word. The draft stays in the tab until it is discarded or closed.
- The browser drops a tab in the background, or crashes: the draft is lost. No page can ask then. The page says from the start that the draft is only in this tab.
- A pack without folders: one group.

## Requirements

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Handed over is not saved | As a person, I want a draft to stay unsaved until I say that I have the file. | High | Open | [fix] | no |
| FR-002 | My word counts for what was handed over | As a person, I want to say that I have the file, for exactly what was in it. | High | Open | [fix] | no |
| FR-003 | Questions before losing work are true | As a person, I want the questions before discarding to say what is not saved and why the page cannot be sure. | High | Open | [fix] | no |
| FR-004 | A mark on every page | As a person, I want to see from every page that a draft has unsaved changes. | Medium | Open | [build] | no |
| FR-005 | The bar has room for five links | As a person, I want the top bar in one row only where it fits. | Medium | Open | [fix] | no |
| FR-006 | What is not kept is said | As a person, I want to know what a saved file does not carry over. | Medium | Open | [fix] | no |
| FR-007 | No word for Charter | As a person, I want limits and left-out files explained by what this page does and knows, and to know that Charter has not checked the draft. | Medium | Open | [fix] | no |
| FR-008 | Groups by folder | As the maintainer, I want no copy of Charter's kinds in the page. | Medium | Open | [refactor] | no |
| FR-009 | Choosing is not going | As a person with the keyboard, I want the selection field to change nothing by itself. | Medium | Open | [fix] | no |
| FR-010 | Layers | As the maintainer, I want the state to know no browser, and no page to import a value from another page. | Medium | Open | [refactor] | yes, paired with NFR-002 |
| FR-011 | No test depends on the clock | As the maintainer, I want the test for slow archives to count work, not time. | Medium | Open | [refactor] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Red first | Every test for a [fix] or [build] fails before the change, on the assertion it is about. | Quality | High | Open |
| NFR-002 | Nothing lost | All web UI, host and browser checks pass, 0 skipped. A test that goes is replaced by one that fails on the same fault. | Quality | High | Open |
| NFR-003 | Accessible | axe finds 0 violations in both themes on the drafts pages: empty, refused, changed, handed over, confirmed, and in a narrow window. | Accessibility | High | Open |
| NFR-004 | The same bytes | Each pack of Open Packs v0.8.0, opened, changed in one value and saved, differs in that value only, but for the manifest. | Reliability | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Nothing kept elsewhere | A draft stays in the tab: not in browser storage, the host or Charter. | Scope | High | Open |
| C-002 | Not here | Checking and registering a draft with Charter is a change of its own. | Scope | High | Open |
| C-003 | One behaviour in every browser | No interface that only some browsers have decides what is saved. | Compatibility | Medium | Open |
| C-004 | Documentation follows | `docs/architecture.md` and `README.md` change with the behaviour. | Documentation | High | Open |

## Success Criteria

### Measurable Outcomes

- **SC-001**: In 0 orders of changing, saving, hiding and confirming does the tab close without a question while a change is in no file the person said they have. — [fix] · no-op passable: no
- **SC-002**: 0 sentences on the drafts pages say what Charter will accept or refuse. — [fix] · no-op passable: no
- **SC-003**: The bar is one row from the width at which it fits, and at no width does a link or the status run over another. — [fix] · no-op passable: no

## Assumptions

- The words for the draft in `docs/architecture.md` are a proposal. The maintainer has a question on them open, and this mission does not wait for the answer.
