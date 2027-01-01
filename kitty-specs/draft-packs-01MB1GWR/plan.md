# Implementation Plan: Edit packs as drafts, and make an agent profile from what a pack holds

**Branch**: `claude/mission-6-draft-packs` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/draft-packs-01MB1GWR/spec.md`

The operator chose direction A on 29 December 2026. What B or C would have changed is kept at the end.

## Summary

A new area "Drafts" opens an archive into memory, or starts an empty pack. People change its files as text or through forms made from Charter's published schemas, check the whole draft with Charter's dry run, and register it once. Everything happens in the web UI. The host and Charter do not change. It is built in seven pull requests, each useful alone; the last is issue #7.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone components, signals)
**Primary Dependencies**: those present, and `yaml` (ISC, no dependencies, 30 kB compressed) at run time and `ajv` for development (two small helpers of it ship inside the generated validators), both agreed by the operator
**Storage**: N/A; a draft is in memory
**Testing**: Vitest through `npm test` in `web-ui`, with the fixture port; axe through the setup of `claude/15-axe-checks`; a round trip over a fixture set made from Open Packs; one run against a real Charter per pull request
**Target Platform**: current browsers (compression needs Chrome 80, Firefox 113, Safari 16.4), served by the local host
**Project Type**: web (existing `web-ui`)
**Performance Goals**: 500 kB opened, and packed, in under one second each
**Constraints**: `docs/architecture.md`, project rules PC-001 to PC-015, the host's page policy (`script-src 'self'`), no budget warning
**Scale/Scope**: packs of up to about 500 files; five pages; one draft per tab

## Charter Check

| Rule | How the plan keeps it |
|---|---|
| PC-001 Charter decides | **One exception, below.** Otherwise no rule of Charter is copied: no version comparison, no resolving, no judging of references. No finding of the page blocks a check or a registration |
| PC-002 Words are Charter's | Its answer is shown as it came, in a block of its own. The page never reads meaning out of a `detail` |
| PC-003 Unavailable is never empty | Every read (held pack, its items, dependencies, schemas) has loading, ready, refused and unavailable. "Cannot compare" is not "nothing goes away" |
| PC-004 Never write unseen, never retry | One write. `If-Match` with the revision on screen, or `If-None-Match: *`. A 412 ends it |
| PC-005 The host only carries | No change |
| PC-006 Keep the layers | Pure functions in a new folder `draft/`; state, organisms and pages where they belong today |
| PC-007 Accessible | Focus table below, one announcer, axe on every state, by hand with a screen reader |
| PC-008 Untrusted content | Limits while unpacking, text shown as text, Markdown through the present renderer, YAML with an alias limit |
| PC-010 Documentation | In the commit that changes behaviour |
| PC-014 The operator decides | Direction, the two dependencies, the exception |

**The exception to PC-001.** Checking a file's shape in the browser is a check before Charter's. The maintainer allowed it on 29 December 2026: until charter #918 is built, the published JSON schemas may be used in the browser for one item. It is limited to this: the schemas unchanged, the result under "This page found", nothing blocked, and it goes when #918 comes. It is a pull request of its own (5), so that a "no" drops that one and nothing else. The operator agreed on 29 December 2026 and sees this wording once more before pull request 5.

## Text proposed for `docs/architecture.md`

**Waiting for the maintainer**, who decides on these words. Each pull request brings its part, with the change it describes.

**With 1.** "No pack-source authoring." becomes:

> - No pack-source repository. A pack can be changed here as a **draft**: unsaved state of the page, in one browser tab, never in the host, in browser storage or in Charter. The person can save it as a file. Where a pack has a repository, that stays its source, and the saved file is meant to go there.

In "Rules the code keeps", new:

> - **A draft outlives a change of page.** Its state is provided by the route of the drafts area, not by a page, so that it is still there when the person comes back. It is the only such state besides the connection.

"Pages communicate through the URL" gets: "The pages of the drafts area also share the draft." In the table, `features/charter/state/` gets "plus the draft, provided by its area", and a row is added:

> | `features/charter/draft/` | Pure functions on the files of a draft: archive, change of a YAML value, relations. No Angular, no port | nothing; `state/` may use it, organisms its types only |

**With 3**, in the first text: "It becomes Charter's only through one registration of the whole pack." And a rule:

> - **What Charter says about a draft is shown unchanged**, with the state of the draft it was about. The page compares no versions, resolves no dependency and judges no reference. A held pack is replaced without a question only at the revision the draft is known to build on.

**With 5**, a rule:

> - **What the page finds itself is said to be the page's own.** Until Charter can check a draft item by item, shapes are compared with Charter's published schemas. That blocks nothing.

`README.md`: "Removing packs and authoring pack files are not offered" becomes "Removing packs is not offered", and the note "Authoring pack source … happens in the pack's own repository, not here" becomes a short guide to drafts.

Wayfinder says "Administration is not authoring. Pack source is authored and versioned where it lives, in a pack's own repository." The maintainer said that this needs new wording. That is Wayfinder's change and not part of this.

## Design

### Pages

| Address | Shows |
|---|---|
| `/drafts` | Open or start; or, if there is a draft, go on with it |
| `/drafts/content?file=…` | Files by kind, one of them as form or text |
| `/drafts/check` | Charter's answer, and what the page found |
| `/drafts/register` | Held beside draft, what it does, the press |
| `/drafts/new-profile?step=…` | The guide (pull request 7) |

A file is a query parameter, so no address needs a new shape in the host. After a reload these addresses find no draft and say so, with a way to `/drafts`. With 3, the Register page gets one line that leads to Drafts; `/drafts` has one that leads to the archives of Open Packs. Its flow is not touched.

### The draft

`DraftState` is provided by the parent route of the area. Angular keeps such a provider after the route is left, which is what is wanted (tried with Angular 22 in a browser); a test holds it to that. It has the files as opened, the files now, where it started, what was last saved, and the last answer with the number of the state it was about. Each change makes a new number, so "this answer is about the draft before your last change" is one comparison. Shapes are in [data-model.md](data-model.md).

`beforeunload` is set only while there is something unsaved. "Unsaved" compares contents, not a flag. Saving offers a file named after the one opened, `java-v3.1.0-draft.tar.gz`. Until 2 brings `yaml`, the page does not read the pack's name and version and calls the draft by that file and says "handed to the browser at 14:05".

### Archives

- **Reading**: `DecompressionStream`, counted while it runs, stops at 32 MiB; then a tar reader. It takes files, folders, GNU long names and pax headers, also the global one `git archive` writes. Any link, device or other type, path outside the archive, `\`, absolute path, character Charter does not take (each such file is named), second path that is equal or differs only in case, or more than 10,000 entries: no draft, with the entry named. One top folder is taken off if all files share it.
- **Writing**: tar with fixed time, owner and order, whether a file can be executed kept (five scripts in Open Packs are), long paths split as ustar has it (five in Open Packs are over 100 bytes) and a pax header where that is not enough, then `CompressionStream`. The same files give the same tar bytes. About 100 lines for both, tested against archives from GNU tar, macOS tar, `git archive` and Open Packs' own.
- No package: the two in question bring more than is used here. Zip and folders come later if asked for.
- `pack-manifest.yaml` is left out when anything changed, and kept when nothing did. (Charter minds only a change of a file the manifest lists; leaving it out always is simpler and is accepted.)
- These limits are Charter's, copied as a safety limit for this browser. They are not a judgement: a draft over them can be saved.

### Changing YAML

A form never writes a file anew. It finds the byte range of the value with `yaml`, replaces only that, reads the result again, and compares it with what was meant. If they differ, nothing is written, and the form leads to the text. New text is written plain where that reads back the same, else in double quotes, and as a block when it has several lines. Files with anchors are text only. Research R5 has the numbers.

### Forms and schemas

The schemas of the packs contract that rc.10 reads are copied into the web UI with their licence, version and checksum, and are never edited. One script makes the validators at build time, because the page policy forbids making them at run time. The script bundles them into one module that is committed, and a test compares it with the schemas. One recursive form component reads the schema; there is no component per kind. The shapes it handles are in the spec (story 4). The help texts of our own are one file, keyed by kind and field. The toolguide's guide file is the only special case. Angular's signal forms, preferred by `web-ui/AGENTS.md`, hold a model that is written back whole; here the file is the model, so each field reads from it and writes its own bytes. The fixed forms (start, pack id) use them.

If `/info` names another `packsContractVersion`, the page says that its checks may not fit.

### Checking, and where #918 goes

The page asks for a check through one function: draft in, answer out (problems with pointers, or accepted, or no answer). Today it sends the dry run and follows it with `followRegistration`, which needs a precondition "none", for a dry run only, in the port, its two adapters and the function. When Charter has #918, a second function with the same answer checks one item while it is edited, and the schema checks go. Nothing else has to change.

One thing runs at a time: a check, the question or a registration. Each has its own stream, so that a check can never stop the following of a registration. Following goes on when the person looks at another page of Pack Composer, and the draft's pages show it when they come back.

A pointer is `<file>#<JSON pointer>` or a file. It is looked up in the draft: file and field found, only the file, a file that is not in the draft, or no pointer. The page follows it as far as it goes and never searches in `detail`.

### Registering

1. Read all packs Charter holds, also those whose closure it refuses, with the function the Register page has for it, and find the pack by descriptor id. Then read every page of its items. If one read fails, the page does not know, and says so.
2. Show held beside draft, with the version as opened, and each changed file with its text before and after. Say what goes away, what cannot be known, what happens to activations, and `modified` in plain words.
3. Ask for the confirmations. Where it goes, the precondition and the confirmations come from one function ([data-model.md](data-model.md)).
4. Send once, with the precondition. Follow. Show the end as the Register page does, with the same organisms.
5. If it succeeded, the new revision is the known base. If Charter's copy moves after that, the confirmation is back.

"Is this the pack Charter holds?" is a dry run of the files as they were opened, whatever was edited since. If the answer is `unchanged`, the held revision is the known base.

When Charter has #919, "From a pack Charter holds" becomes a way to start: fetch the archive, open it with the same reader, remember its revision. The confirmation is then not needed.

### The profile guide

Four steps and a review over one value in memory: the profile. The review writes the file and the lines for the relation file with the same functions the forms use. Then the guide is done and forgets everything. Items to follow come from the draft, and from the held packs its `depends_on` names. A relation is written beside each reference if the person leaves the tick; the page says what that brings into force. In packs with split relations, the lines are only shown.

### Focus and announcements

| When | Focus goes to |
|---|---|
| A draft starts | the heading of the content page |
| Another file, form to text, another step | the heading of what opened |
| "Go to scope" | the field; in text, the line; if there is no such field, the file's heading |
| An item is added | its first field |
| A list entry is moved / removed | stays on its button / the next entry, or "Add" |
| A dialog closes | the button that opened it, or the page's heading if that is gone |
| A check or registration ends, refused or not | nowhere; it is announced. If the pressed button is gone, the heading of the step |
| An archive is refused | the message, which names the entry |
| A file was read, and the choices appear | the heading over them |
| A file is removed / taken back | the next file in the list / that file |
| "Next" with a required field empty | that field |
| A draft page after a reload | the heading, which says that there is no draft |

One polite announcer in the area. `ProblemView` is used with its `quiet` input. Tab leaves the text field, and a line beside it says so. A text field turns every line end into `\n`; an edit is therefore spliced into the file's own text, so that line ends elsewhere stay. The text editor is a plain text field with line numbers beside it; a code editor package would add weight and a keyboard trap.

On narrow windows the file list becomes one selection field. The header of today is too wide for phones; that is being fixed elsewhere, and one more link has to fit into that fix.

## Project Structure

```
web-ui/src/app/features/charter/
├── draft/        # new, pure: tar, archive, draft, yaml-edit, pointer, text-diff, shape, relations, schemas/
├── state/        # draft.state.ts, draft-check.ts, draft-registration.ts
├── organisms/    # file list, text field, schema form, findings, held beside draft, profile steps
├── pages/        # drafts, draft-content, draft-check, draft-register, new-profile
└── testing/      # archives of small packs
```

`web-ui/src/app/layout/app-shell.ts` gets the link. `docs/architecture.md` and `README.md` as above.

## Build steps, one pull request each

Sizes are estimates, in lines, without generated files. The parent-packs work was about 900 lines and tests.

| # | Pull request | A person can | Requirements | Code | Tests |
|---|---|---|---|---|---|
| 1 | Open, change, save | open a pack from a file, read every file, change its text, save it | FR-001, 002, 004 to 009; NFR-006 to 008 | 800 | 650 |
| 2 | Start, add, make it one's own | start empty, add, rename and remove files, choose new version or own pack | FR-003, 024, 027, 028; NFR-005 for single values | 550 | 500 |
| 3 | Check and register | check with Charter, go to the problem, register once | FR-010 to 018, 029 | 1,100 | 1,000 |
| 4 | Forms | make and change items and `pack.yaml` without knowing the format | FR-019 to 022; NFR-005 | 1,200 | 800 |
| 5 | The page's own checks | see a missing field while typing | FR-012, FR-020; needs the exception | 250 | 250 |
| 6 | Relations | relate items | FR-023 | 450 | 350 |
| 7 | Profile guide (**#7**) | make a profile from what is there | FR-025 | 800 | 600 |

FR-013, FR-026, NFR-001 to 004 and NFR-009 hold for every one. By hand with a screen reader: 3 and 7. Tried by people: 4 and 7.

- **Before 1 can start**: the direction and the maintainer's word on the text. **Before 2**: the `yaml` package. **Before 4**: the copies of the schemas. **Before 5**: the exception. **Before 7**: relations beside references.
- **After 1 and 2** there are no Check and Register tabs. After saving, the page says what to do next: put the file in the repository, or register it on the Register page. It says there that the whole pack is replaced, and that changes made in Charter are lost, because the form for one's own file there does not say the latter (the list from the index does). These two are for people who know the format, and the page says that forms are to come.
- **2** brings the function that changes one text value of a YAML file; 4 extends it to lists and nested values.
- **3** names files too large for Charter before sending, and has the shared reading of held packs.
- **6** also makes the relation file and names it in `pack.yaml` when a pack has none, and names the files that still mention a removed item. It can wait. **7** needs 4 and the writing part of 6; if it comes first, it brings that.

## Which open pull requests are needed first

| Branch | Why | For |
|---|---|---|
| `claude/15-axe-checks` (22) | the axe setup | none to build. The axe entries for the drafts pages follow when it is in |
| `claude/18-registration-display` (21) | matching by descriptor id, `stale` | 3 |
| `claude/8-parent-packs` (40, draft) | `followRegistration` as a function; quiet `ProblemView`; reading refused closures | 3 |
| `claude/markdown-fixes` (30) | the preview of Markdown files, which comes with the guide's text field | 4 |

Pull request 1 stands on `main` alone. `claude/filter-and-dot-ids` (33) was named here before; its code touches only the activation page, and a file name is a query parameter. `claude/16-test-gaps`, `explorer-fixes`, `17-https-allowlist`, `mission-type-page`, `readable-links` and `5-graph-view` are not needed. Several touch `docs/architecture.md` and the navigation, so they will conflict there in small ways. If 40 waits long, its first commit, which only takes the function out, could land alone.

## Risks

| Risk | What is done |
|---|---|
| A person loses a draft | Said on every page; unsaved changes counted; the browser asks; saving is one press |
| A colleague's work is replaced | Found by descriptor id, revision named, confirmation unless the held revision is the one the draft is known to build on |
| A form damages a file | Only the value's bytes; read back and compared; round trip over the fixture set |
| The schemas and Charter drift apart | Version compared with `/info`; findings never block |
| An archive made to harm | Limits while unpacking; nothing executed, nothing linked |
| The generic form is hard to use | Help texts; tried by people before 4 lands; text is always there |
| Charter's API changes with #918 or #919 | One function for the check, one more way to start |

## If another direction is chosen

- **B, editing in place**: 1 to 3 stay in substance. The pages of the explorer need a second source, the draft, and every one of them a sign for which is shown. About 40% more in 1 and 4, and it conflicts with four open pull requests. Files without a page of their own (`pack.yaml`, relations, guides) need one.
- **C, one question at a time**: 1 to 3 stay in substance. Forms become sequences with their own texts per kind, so 4 grows by about half and no longer follows the schema alone. It suits 7 best; A's guide already takes that from it.

## Decisions open

Five were made by the operator. Two wait for the maintainer: pull request 1 is built with the text as proposed and does not merge before the maintainer agrees; pull request 4 does not start before the word on the schemas.

- Decided by the operator, 29 December 2026: **Direction A, a workbench**, is built (`01MB1H3CPRP754DRY60M9QAKJV`).
- Decided by the operator, 29 December 2026: The web UI takes the `yaml` package as a runtime dependency (`01MB1H3EZ78VXARW10BH1TP1CA`).
- Decided by the operator, 29 December 2026: The page checks shape itself, labelled as its own findings and never blocking, with a written exception to PC-001. The operator sees its exact wording before pull request 5 (`01MB1H3H7SJK26693TC55N94DH`).
- Decided by the operator, 29 December 2026: Starting from a held pack waits for charter #919 (`01MB1H3KFV97XKAB4NM3H87EB8`).
- Decided by the operator, 29 December 2026: The profile guide writes a relation beside each reference, unless it is unticked (`01MB1H3NQ9SK751SJ10H2GMW36`).
[NEEDS CLARIFICATION: **maintainer**: the architecture text above] <!-- decision_id: 01MB1H3QVARVZ94HEXV9F6QW50 -->
[NEEDS CLARIFICATION: **maintainer**: copies of the published schemas] <!-- decision_id: 01MB1H3T50PSDZS6293KW7KVA5 -->
