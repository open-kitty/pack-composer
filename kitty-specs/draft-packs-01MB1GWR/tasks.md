# Work Packages: Edit packs as drafts, and make an agent profile

**Inputs**: [spec.md](spec.md), [plan.md](plan.md), [data-model.md](data-model.md), [research.md](research.md), [quickstart.md](quickstart.md), [design/](design/README.md)

One package for each build step of the plan, and one pull request for each package. They follow one another, because most of them extend the same pages; WP05 and WP06 could change places if one of the waits below lasts.

**What waits**: WP01 is built with the architecture text as proposed and does not merge before the maintainer agrees. WP04 does not start before the maintainer's word on the schemas, WP05 not before the operator has seen the exact words of the exception.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Read and write archives safely, as pure functions | WP01 | |
| T002 | Hold a draft: what was opened, what is there now, what was handed out | WP01 | |
| T003 | Change text without touching anything else | WP01 | |
| T004 | The pages: open, content, save, discard | WP01 | |
| T005 | Architecture page and guide | WP01 | |
| T006 | Prove it | WP01 | |
| T007 | Change one text value of a YAML file | WP02 | |
| T008 | Start an empty pack | WP02 | |
| T009 | A new version, or a pack of one's own | WP02 | |
| T010 | Add, rename, remove, take back | WP02 | |
| T011 | Version not changed, and what to delete | WP02 | |
| T012 | A dry run without a precondition | WP03 | |
| T013 | The check page | WP03 | |
| T014 | From a problem to its place | WP03 | |
| T015 | Where it goes, with what precondition, and what is asked | WP03 | |
| T016 | The register page | WP03 | |
| T017 | "Is this the pack Charter holds?" | WP03 | |
| T018 | Prove it against Charter | WP03 | |
| T019 | The schemas | WP04 | |
| T020 | YAML edits for lists and nested values | WP04 | |
| T021 | One form for all kinds | WP04 | |
| T022 | Form or text, without loss | WP04 | |
| T023 | New items, and the pack itself | WP04 | |
| T024 | Tried by people | WP04 | |
| T025 | Validators made at build time | WP05 | |
| T026 | Findings beside the field, and on the check page | WP05 | |
| T027 | Another version of the schemas | WP05 | |
| T028 | Write the relation file | WP06 | |
| T029 | The form | WP06 | |
| T030 | Files that still mention an item | WP06 | |
| T031 | A profile as a file and lines | WP07 | |
| T032 | Four steps | WP07 | |
| T033 | Review, then add | WP07 | |
| T034 | Prove it | WP07 | |

## Work Package WP01: Open a pack, change its text, save it (Priority: P1)

**Prompt**: [tasks/WP01-open-change-save.md](tasks/WP01-open-change-save.md)
**Goal**: A person opens a pack archive in the browser, reads every file, changes text, and saves the result as an archive in which only their changes differ. Nothing is sent anywhere.
**Independent test**: Open an archive, change one sentence, save, and compare every file of both archives.
**Dependencies**: none

T001 Read and write archives safely, as pure functions (WP01)
T002 Hold a draft: what was opened, what is there now, what was handed out (WP01)
T003 Change text without touching anything else (WP01)
T004 The pages: open, content, save, discard (WP01)
T005 Architecture page and guide (WP01)
T006 Prove it (WP01)

**Risks**: An archive made to harm; line ends changed by the text field; a draft lost without a word.

## Work Package WP02: Start empty, add files, and make a pack one's own (Priority: P1)

**Prompt**: [tasks/WP02-start-add-own-pack.md](tasks/WP02-start-add-own-pack.md)
**Goal**: A person starts an empty pack, adds, renames and removes files, and says whether an opened pack becomes a new version or a pack of their own.
**Independent test**: Open a pack, choose each way, and read `pack.yaml` in the saved archive.
**Dependencies**: Depends on WP01

T007 Change one text value of a YAML file (WP02)
T008 Start an empty pack (WP02)
T009 A new version, or a pack of one's own (WP02)
T010 Add, rename, remove, take back (WP02)
T011 Version not changed, and what to delete (WP02)

**Risks**: A YAML value written so that it reads back differently.

## Work Package WP03: Check with Charter, and register once (Priority: P1)

**Prompt**: [tasks/WP03-check-and-register.md](tasks/WP03-check-and-register.md)
**Goal**: A person asks Charter about the whole draft as often as they like, goes from a problem to its place, and registers once, at a revision they saw.
**Independent test**: Register as new, as a replacement, with a stale revision, an old version, a changed descriptor id and an id held by another pack; read the page each time.
**Dependencies**: Depends on WP02

T012 A dry run without a precondition (WP03)
T013 The check page (WP03)
T014 From a problem to its place (WP03)
T015 Where it goes, with what precondition, and what is asked (WP03)
T016 The register page (WP03)
T017 "Is this the pack Charter holds?" (WP03)
T018 Prove it against Charter (WP03)

**Risks**: A colleague's work replaced unseen. This is the only package that writes to Charter.

## Work Package WP04: Forms from Charter's published schemas (Priority: P2)

**Prompt**: [tasks/WP04-forms.md](tasks/WP04-forms.md)
**Goal**: A person makes and changes items and `pack.yaml` without knowing the format.
**Independent test**: Make a pack with one item of each kind that has a form, without touching text, and register it.
**Dependencies**: Depends on WP03

T019 The schemas (WP04)
T020 YAML edits for lists and nested values (WP04)
T021 One form for all kinds (WP04)
T022 Form or text, without loss (WP04)
T023 New items, and the pack itself (WP04)
T024 Tried by people (WP04)

**Risks**: The form shows one thing and the file says another. **Does not start before the maintainer's word on copying the schemas.**

## Work Package WP05: The page's own checks of shape (Priority: P3)

**Prompt**: [tasks/WP05-own-checks.md](tasks/WP05-own-checks.md)
**Goal**: A person sees a missing field while typing, said to be the page's own finding. Nothing is blocked.
**Independent test**: Break one field of each kind: the finding stands under "This page found", and the check can still be sent.
**Dependencies**: Depends on WP04

T025 Validators made at build time (WP05)
T026 Findings beside the field, and on the check page (WP05)
T027 Another version of the schemas (WP05)

**Risks**: The page is taken for Charter. **Does not start before the operator has seen the exact words of the exception to PC-001.**

## Work Package WP06: Relate items (Priority: P3)

**Prompt**: [tasks/WP06-relations.md](tasks/WP06-relations.md)
**Goal**: A person adds, changes and removes relations of an item, and learns which files still mention a removed one.
**Independent test**: Relate two items, register, and read the relation in Charter.
**Dependencies**: Depends on WP05

T028 Write the relation file (WP06)
T029 The form (WP06)
T030 Files that still mention an item (WP06)

**Risks**: A relation that leads nowhere is accepted by Charter without a word.

## Work Package WP07: A guide for an agent profile (Priority: P2)

**Prompt**: [tasks/WP07-profile-guide.md](tasks/WP07-profile-guide.md)
**Goal**: A person makes an agent profile in four steps from what the pack and its dependencies hold, and sees the exact result before it is added.
**Independent test**: Make "Spring Sam" through the guide only, register, and read the profile in Charter.
**Dependencies**: Depends on WP06

T031 A profile as a file and lines (WP07)
T032 Four steps (WP07)
T033 Review, then add (WP07)
T034 Prove it (WP07)

**Risks**: A relation brings much more into force than the person expects.
