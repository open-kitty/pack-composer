# Implementation Plan: A draft is not called saved until the person has the file

**Branch**: `claude/mission-round-3-73` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/keep-draft-work-01MB6JKS/spec.md`

## Summary

The draft remembers two things apart: what was handed to the browser, and what the person said they have. Only the second counts as saved. The other points of the review are settled in the same package.

## Technical Context

**Language/Version**: TypeScript 6.0 with Angular 22.1
**Primary Dependencies**: none added
**Storage**: N/A
**Testing**: Vitest 4 through `ng test` with jsdom and `TestBed`; Playwright with axe in Chromium
**Target Platform**: browser UI
**Project Type**: web
**Performance Goals**: no page but the drafts loads more than the mark in the top bar
**Constraints**: nothing of a draft leaves the tab but by the person's own save
**Scale/Scope**: about 12 product files, 2 documents, about 6 test files

## Charter Check

- PC-001, PC-002: no sentence says what Charter will refuse; no table repeats its kinds.
- PC-003: "not known" is shown as not known.
- PC-006: the browser's download and its question before closing stand behind the data-access layer; the table of layers says so.
- PC-007: focus after each button, names, axe in the new states.
- PC-009, PC-010: red first; the documents in the same commit.
- PC-015: a table, a flag and a special case for the focus go.

No violations.

## Design

### Saved, by whose word

| | Before | From now on |
|---|---|---|
| The page handed over a file | counts as saved | still unsaved |
| The person says "I have the file" | – | saved, as it was handed over |
| The person hides the notice | nothing | nothing |
| A second file handed over, not confirmed | counts as saved | compared with the first, which the person has |

`Draft.handedOver` stays what the notice tells of. `Draft.confirmed` is the last file the person said they have. `unsavedFiles` compares with `confirmed`, or else with what was opened. Everything that asks or warns already reads `unsaved`, so it follows.

Not chosen: the browser's own save dialog as an interface (`showSaveFilePicker`). It reports a cancelled save, but only Chromium has it, so the same button would mean two things. Not chosen: always asking before closing, also when the person has the file. A question that comes every time is no longer read.

### The mark

A small state in the root, `UnsavedDraft`, holds one yes or no. `DraftState` writes it, the shell reads it. The draft itself stays in the part that is loaded on demand.

It is new visible behaviour, so it is a commit of its own that can be taken back alone.

### What the page still limits

32 MiB packed and unpacked, 10,000 entries, paths of 4,096 characters, and names of plain characters stay, as this page's own limits. The first three protect the browser. Plain characters make sure that a name can be compared without regard to case and is written back as it was read. Links, devices, paths that lead out and doubled names stay refused, because nothing may be left out unseen.

### Layers

`data-access/browser-tab.ts` hands a file to the browser and asks before the tab closes. `DraftState` uses it and touches neither `document` nor `window`. The word that goes with the navigation to discard a draft moves from the page to the state.

### The test that measured time

It guards two faults: listing every folder of every path, and copying a large header for each entry. The new tests count what is put into sets and maps while an archive with deep paths is read, and look at what is kept of a large header. Each is shown to fail with its fault put back.

## Known limits

- The person can say that they have a file and be wrong, also by pressing "I have the file" for one just as the next one is ready.
- A crash or a tab dropped by the browser loses the draft.
- The dates and permissions of the files are not kept.

## Project Structure

### Documentation (this mission)

```
kitty-specs/keep-draft-work-01MB6JKS/
├── spec.md, plan.md, tasks.md
├── red-proof.md, landing-review.md, pull-request.md
└── traces/              # approach, design decisions, tooling friction
```

No interface to Charter changes, so there is no `contracts/`, no `data-model.md` and no `quickstart.md`.

### Source Code (repository root)

```
README.md, docs/architecture.md
web-ui/e2e/accessibility.spec.ts
web-ui/src/app/layout/app-shell.ts
web-ui/src/app/features/charter/{data-access,draft,organisms,pages,state,testing}/
```

**Structure Decision**: the code is changed where it is; two small files are new.

## Implementation Concern Map

### IC-01 — What counts as saved, and what the page says

- **Purpose**: no work lost behind a save that did not happen; no word for Charter.
- **Relevant requirements**: FR-001 to FR-011
- **Affected surfaces**: as above
- **Sequencing/depends-on**: none
- **Risks**: a way to close or replace a draft that does not ask; a focus lost with a button that goes; a bar that breaks at some width.
