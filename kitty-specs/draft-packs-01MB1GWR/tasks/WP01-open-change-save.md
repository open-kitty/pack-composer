---
work_package_id: WP01
title: Open a pack, change its text, save it
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-004
- FR-005
- FR-006
- FR-007
- FR-008
- FR-009
- FR-026
- NFR-001
- NFR-002
- NFR-003
- NFR-004
- NFR-006
- NFR-007
- NFR-008
- NFR-009
- C-001
- C-003
- C-005
planning_base_branch: claude/mission-6-draft-packs
merge_target_branch: claude/mission-6-draft-packs
branch_strategy: Planning artifacts for this mission were generated on claude/mission-6-draft-packs. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into claude/mission-6-draft-packs unless the human explicitly redirects the landing branch.
subtasks:
- T001
- T002
- T003
- T004
- T005
- T006
phase: Phase 1 - Draft
history:
- at: '2026-12-29T19:10:00Z'
  actor: system
  action: Prompt generated via /spec-kitty.tasks
agent_profile: frontend-freddy
authoritative_surface: web-ui/src/app/features/charter/
create_intent:
- web-ui/src/app/features/charter/draft/archive.spec.ts
- web-ui/src/app/features/charter/drafts.routes.ts
- web-ui/src/app/features/charter/draft/archive.ts
- web-ui/src/app/features/charter/draft/draft-files.spec.ts
- web-ui/src/app/features/charter/draft/draft-files.ts
- web-ui/src/app/features/charter/draft/tar.spec.ts
- web-ui/src/app/features/charter/draft/tar.ts
- web-ui/src/app/features/charter/draft/text-edit.spec.ts
- web-ui/src/app/features/charter/draft/text-edit.ts
- web-ui/src/app/features/charter/organisms/draft-bar.ts
- web-ui/src/app/features/charter/organisms/draft-file-list.ts
- web-ui/src/app/features/charter/organisms/draft-text-field.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/drafts.page.ts
- web-ui/src/app/features/charter/pages/drafts.spec.ts
- web-ui/src/app/features/charter/state/draft.state.spec.ts
- web-ui/src/app/features/charter/state/draft.state.ts
- web-ui/src/app/features/charter/testing/archives.ts
execution_mode: code_change
owned_files:
- README.md
- docs/architecture.md
- web-ui/src/app/features/charter/charter.routes.ts
- web-ui/src/app/features/charter/drafts.routes.ts
- web-ui/src/app/features/charter/testing/index.ts
- web-ui/src/app/app.spec.ts
- web-ui/src/app/features/charter/draft/archive.spec.ts
- web-ui/src/app/features/charter/draft/archive.ts
- web-ui/src/app/features/charter/draft/draft-files.spec.ts
- web-ui/src/app/features/charter/draft/draft-files.ts
- web-ui/src/app/features/charter/draft/tar.spec.ts
- web-ui/src/app/features/charter/draft/tar.ts
- web-ui/src/app/features/charter/draft/text-edit.spec.ts
- web-ui/src/app/features/charter/draft/text-edit.ts
- web-ui/src/app/features/charter/organisms/draft-bar.ts
- web-ui/src/app/features/charter/organisms/draft-file-list.ts
- web-ui/src/app/features/charter/organisms/draft-text-field.ts
- web-ui/src/app/features/charter/pages/draft-content.page.ts
- web-ui/src/app/features/charter/pages/drafts.page.ts
- web-ui/src/app/features/charter/pages/drafts.spec.ts
- web-ui/src/app/features/charter/pages/registration.page.ts
- web-ui/src/app/features/charter/state/draft.state.spec.ts
- web-ui/src/app/features/charter/state/draft.state.ts
- web-ui/src/app/features/charter/testing/archives.ts
- web-ui/src/app/layout/app-shell.ts
role: implementer
tags: []
task_type: implement
tracker_refs:
- '#6'
---

# Work Package Prompt: WP01 - Open a pack, change its text, save it

## Do This First: Load Agent Profile

Run `spec-kitty agent profile show frontend-freddy` and `spec-kitty charter context --action implement --json`, and work by them.

## Objective

A person opens a pack archive in the browser, reads every file, changes text, and saves the result as an archive in which only their changes differ. Nothing is sent anywhere. One pull request.

Read `spec.md`, `plan.md`, `data-model.md`, `research.md`, the pictures in `design/`, `AGENT.md`, `web-ui/AGENTS.md`, `docs/architecture.md` and the files you own.

## Branch Strategy

Work in the workspace that `spec-kitty agent action implement WP01 --mission draft-packs-01MB1GWR` names. Planning base and merge target: `claude/mission-6-draft-packs`.

## Subtasks

### T001 - Read and write archives safely, as pure functions

`draft/tar.ts` and `draft/archive.ts`, without Angular.

- Reading: gunzip with `DecompressionStream`, counting while it runs, and stop at 32 MiB unpacked. A file over 32 MiB packed is refused before it is read. Then the tar reader: files, folders, GNU long names (`L`), pax headers for one entry (`x`, `path` and `size`) and for all (`g`).
- Refused, with the entry and the reason in plain words: a link, a device or any other type; an absolute path, `..`, `\`; a path with a character other than `A-Z a-z 0-9 . _ - /`; two paths that are equal or differ only in case; a file where another path needs a folder; more than 10,000 entries; a header whose checksum is wrong; an archive that ends too early; one that is no gzip; one without files. All unusable paths are named, up to ten, with the number of the rest.
- One top folder is taken off if every file is in it and `pack.yaml` is not at the top.
- An empty folder cannot be kept. The answer names it, and the page says so.
- Writing: sorted by code point, fixed time and owner, and of the mode only whether a file can be executed, ustar prefix for paths over 100 bytes, a pax header where that is not enough. The same files give the same tar bytes.
- Tests: archives made by hand in `testing/archives.ts`, each refusal, and a round trip. Break each limit in turn and see its test fail.

### T002 - Hold a draft: what was opened, what is there now, what was handed out

`draft/draft-files.ts` (pure) and `state/draft.state.ts`.

- A file: path, bytes now, bytes as opened. "Changed" compares contents: typing a change back makes the file unchanged. Untouched files keep the same array, so this is cheap.
- Text is decoded strictly as UTF-8 and keeps a byte order mark. A file that is no UTF-8, or holds a NUL, is "not text".
- `pack-manifest.yaml` is in the archive only while nothing is changed. It cannot be edited; the page says why.
- Files are grouped by what their names say (`*.styleguide.yaml`, `*.agent.yaml`, `*.guide.md`), and the page says that this grouping is its own.
- `DraftState` is provided by the route of the area. It asks the browser to ask before closing only while something is not handed out, and stops when the draft is discarded.
- Nothing is written to browser storage, and no port is injected. A test looks at both.

### T003 - Change text without touching anything else

`draft/text-edit.ts`: a text field turns every line end into `\n`. The edit is found as the one stretch that differs, and spliced into the file's own text; new lines take the line end the file mostly uses. Tests with `\n`, `\r\n`, mixed ends, a byte order mark, and no last line end; for each, every byte outside the edit is the same.

### T004 - The pages: open, content, save, discard

`/drafts` and `/drafts/content?file=…`, with the organisms `draft-bar`, `draft-file-list` and `draft-text-field`. The pictures `design/a-start-*`, `a-edit-*` and `a-edit-narrow-light` show the look; what later packages bring is left out, not shown greyed.

- Start: one file field. After opening, the content page. If there is a draft, `/drafts` leads on to it, and opening another asks first. What does not work yet (starting from what Charter holds) is said in one sentence, with a link to the published archives on the Register page.
- Bar on each draft page: which file it came from, that it is only in this tab, how many files differ from what was last handed out and from what was opened, "Save as a file", "Discard".
- After saving: "handed to the browser at 14:05", never "saved"; that `pack-manifest.yaml` was left out, why, and that it has to be deleted in the repository too; what to do next, with the warning that registering replaces the whole pack, changes made in Charter included.
- Files that are not text show their size. A `file` the draft does not have, and a page without a draft (after a reload), say so and lead on.
- Text field: a plain `textarea` with line numbers beside it, a label, no wrapping, and a line that says that Tab leaves it.
- Narrow: the list becomes one selection field. Nothing scrolls sideways at 320 px but the text field's own lines.
- Focus: the page's heading when a draft starts or none is there; the file's heading when another file is opened; the message when an archive is refused; the button or heading when a dialog closes. One polite announcer.
- The link "Drafts" in the top bar. One sentence on the Register page leads here; its flow stays.

### T005 - Architecture page and guide

`docs/architecture.md`: the text under "With 1" in `plan.md`, word for word. It waits for the maintainer. `README.md` as the plan says. In the same commit as the behaviour.

### T006 - Prove it

Red first for each test, on the assertion it is about. Then by hand in a browser: every archive of Open Packs opened, one byte changed, saved and compared file by file with GNU tar; 500 kB opened and packed in under one second; `java` with a changed version accepted by Charter's dry run; axe in both themes; 320 px; keyboard alone. Trial merges with the open branches.

## Rules

- Only `owned_files` change; anything else needs one line of reason in the record. Existing specs stay as they are, but for the list of links in `app.spec.ts`, which gets "Drafts".
- Tests first: Vitest globals, `TestBed`, `FixtureCharterPort`, plain sentence titles that say the behaviour. Strict types, no `any`, no real waiting. Every "nothing happens" check has a positive control.
- Names and text of an archive are shown as text.
- No personal data, machine paths, issue numbers, AI model names or mission names in product or test files.

## Definition of Done

- The independent test holds: Open an archive, change one sentence, save, and compare every file of both archives.
- Whole suite, host tests and production build pass, without a budget warning. axe finds nothing new on the pages touched, in both themes.
- Documentation changes in the commit that changes the behaviour.

## Risks

An archive made to harm; line ends changed by the text field; a draft lost without a word.

## Review guidance

- Revert each product edit alone: does a test fail for that reason?
- Read every sentence on the page as a person who does not know the pack format. Is it true?
