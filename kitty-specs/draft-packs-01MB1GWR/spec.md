# Mission Specification: Edit packs as drafts, and make an agent profile from what a pack holds

**Mission Branch**: `claude/mission-6-draft-packs`
**Created**: 2026-12-29
**Status**: Direction A chosen by the operator on 29 December 2026. Two points wait for the maintainer
**Input**: Upstream issues #6 "Editing and authoring capability for doctrine packs" and #7 "Agent profile creation". The needs are kept: change existing content, create packs and artefacts, with forms; and a guided way to make a profile from what a pack holds. Their technical text describes an earlier version and is not followed. The maintainer's answers of 29 December 2026 on both are.

The pictures are in `design/`. What was measured is in `research.md` (R1 to R8).

## The idea in short

A person opens a pack from a file, or starts an empty one. It becomes a **draft**, which lives only in this browser tab. They change items in a form or as text. They ask Charter to check the whole draft as often as they like; that stores nothing. When it is ready they register it, once. They can save the draft as a file at any time: the same archive Charter registers.

```mermaid
stateDiagram-v2
    [*] --> Draft: start empty, or open an archive
    Draft --> Draft: edit
    Draft --> Draft: check with Charter (stores nothing)
    Draft --> File: save as a file
    File --> Draft: open it again
    Draft --> Held: register, once
    Draft --> [*]: discard, or close the tab
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Change a pack and keep the result (Priority: P1)

A person downloads `java` from Open Packs, opens it, corrects one sentence of a styleguide, and saves the draft as a file.

**Why this priority**: Everything else needs a draft that is whole and does not get lost unseen. It is useful alone: the file can be put in the pack's repository or uploaded on the Register page.

**Independent Test**: Open an archive, change one value, save, and compare every file of both archives.

**Acceptance Scenarios**:

1. **Given** an archive of `java`, **When** it is opened, **Then** every file is listed, by kind, also those the page has no form for. The page groups them by file name and says that this grouping is its own; which files Charter does not hold is Charter's answer, and shown after a check. Nothing was sent.
2. **Given** that draft, **When** one value is changed and the draft is saved, **Then** the saved archive differs in that value only, and in `pack-manifest.yaml`, which is left out. The page says that it is left out and why. Comments, key order and unknown fields are as they were.
3. **Given** an archive with a link, a path that leads outside, two paths that differ only in case, or more than the limits, **When** it is opened, **Then** no draft is made, and the page names the entry and the reason. Nothing is ever left out silently.
4. **Given** unsaved changes, **When** the person closes or reloads the tab or leaves for another site, **Then** the page asks the browser to ask first. **When** they go to another page of Pack Composer and come back, **Then** the draft is as they left it.
5. **Given** a draft, **When** the person looks at any of its pages, **Then** it says that the draft exists only in this tab, how many files changed since it was last saved, and offers to save it.
6. **Given** a draft is open, **When** the person opens another archive or starts anew, **Then** they are asked first whether to discard the one that is open.
7. **Given** a saved file, **When** it is opened again, **Then** the draft holds the same files. What cannot be known from the file is said (scenarios 3 and 6 of story 3).
8. **Given** the saved file is meant for the pack's repository, **When** it is saved, **Then** the page lists the files to delete there: `pack-manifest.yaml` and every file removed or renamed in the draft. Unpacking over a folder deletes nothing, and a manifest left there makes Charter refuse the pack once a file it lists has changed.
9. **Given** a draft opened from a file with changes and an unchanged `pack_version`, **Then** the pack form, the save and the Register step say: "The version is still 3.1.0. Charter refuses other content under a version it holds." The page compares nothing with what Charter holds; it only sees that the field was not changed.
10. **Given** a draft, **When** the person adds a text file by path, removes or renames one, **Then** the list shows it, and a removal can be taken back until the draft is discarded.

---

### User Story 2 - Know what is wrong, and who says so (Priority: P1)

A person has changed four items. They ask Charter to check the draft, read two problems, and go from each to the place it names.

**Why this priority**: Without it a person learns only at the end that the pack is refused.

**Independent Test**: Break the draft in each way of research R3 and compare what is shown with Charter's answer.

**Acceptance Scenarios**:

1. **Given** a draft, **When** the person presses "Check with Charter", **Then** the whole draft is sent as a dry run, the page follows it to its end, and shows Charter's answer unchanged. It says before the press that nothing is stored and which right it needs. A check names no revision, so that a moved copy in Charter does not hide the answer.
2. **Given** a problem with a pointer, **When** the person follows it, **Then** they are at that file and field, with focus there. **Given** a problem that names only a file, **Then** they are at the file. **Given** one that names a file the draft does not have (a missing guide), **Then** the page says so and offers to add it as text. **Given** one that names none, **Then** it is shown without a link and the page does not guess.
3. **Given** the page finds something itself (a file is no YAML, a required field is missing by Charter's published schema), **Then** that stands apart, under "This page found", never in Charter's words or place, and never stops the person from asking Charter. If `pack.yaml` itself cannot be read, the check goes to the pack id last known, or asks for one.
4. **Given** Charter answered, **When** the draft is changed after that, **Then** the answer stays, and above it stands that it is about the draft before the last changes.
5. **Given** Charter reports broken files, **Then** the page says that Charter judges version, dependencies and references only once every file is right, so more may follow. This stands outside Charter's answer.
6. **Given** the token may not register, registration is off, Charter does not answer, or following ends, **Then** the page says which, in Charter's words where it has them, and the draft is untouched.
7. **Given** Charter reads another version of the pack schemas than the page has, **Then** the page says that its own checks may not fit, and names both.

---

### User Story 3 - Register once, knowing what it replaces (Priority: P1)

The draft is ready. The person sees what Charter holds of that pack, what the draft holds, and what it means, and registers.

**Why this priority**: This is the only step that changes Charter. Changing something the person did not see is the costliest failure the project charter names.

**Independent Test**: Register as new, as a replacement, with a stale revision, an old version, a changed descriptor id and an id held by another pack; read the page each time.

**Acceptance Scenarios**:

1. **Given** a draft, **When** the step opens, **Then** the page looks for the held pack by the draft's descriptor id (`pack_id`) among all packs Charter holds, those included whose closure it refuses, and sends to that pack's id in Charter. If one of them cannot be read, the page says that it does not know, and nothing is registered. If none is held, the pack id is the draft's `name`, shown and changeable, and it can only be created. If another pack holds that pack id, the page names it and asks for another. If the draft's `name` differs from the held one, the page says before the press that this renames the pack.
2. **Given** Charter holds one, **When** the step opens, **Then** its version, state and revision stand beside the draft's. **When** the person registers, **Then** it is replaced only if it is still at that revision.
3. **Given** a replacement, **Then** the version the file had when it was opened stands beside the held one, and the page asks for an extra confirmation, unless the held revision is the one the draft is known to build on: the one for which Charter answered `unchanged` to the files as opened, or the one this tab registered itself. If Charter's copy moved after either, the confirmation is back. Where Charter's copy moved while the draft was open, the page says that, with both versions. A reopened draft always needs the confirmation: its file does not say what it began from.
4. **Given** Charter's copy changes between reading and sending, **Then** Charter refuses, nothing is replaced, the draft stays, and nothing is sent again by itself.
5. **Given** items Charter lists for the held pack that the draft does not have, **Then** they are named before the press as items the replacement removes. Items are matched by kind and by the id in the file, over every page of Charter's list. If the list or a file cannot be read, the page says that it cannot compare. It also names the kinds Charter does not list, and says that differences from Charter's copy inside items both have are not shown. What the person changed since opening is listed by file, each with its text before and after.
6. **Given** a draft opened from a file, **Then** the page says that it cannot know from the file whether it began from what Charter holds now, and offers at any time to ask: "Is this the pack Charter holds?" sends the files as they were opened, not as they are now, as a dry run and shows Charter's outcome.
7. **Given** a replacement, **Then** the page says before the press that activations that use the pack follow at once, changed text included, and that Charter names only those whose set of items in force changes. An empty list never reads as "nothing changes".
8. **Given** Charter registered it, **Then** outcome, version, notices and files not held are shown as they came, the draft stays open and continues from the revision just registered. It still counts as unsaved if it was not saved: Charter's copy cannot be fetched back whole.
9. **Given** the held pack is `modified`, **Then** the page says in plain words that changes made in Charter since its registration will be gone, that Charter cannot give them back and does not say which they are, and asks for a confirmation of its own.
10. **Given** the request got no answer, **Then** the page says that it may or may not be registered and reads again what Charter holds.

---

### User Story 4 - Make something new, with a form (Priority: P2)

A person starts an empty pack, adds a directive and a tactic with forms, and lets the pack depend on `foundation`.

**Why this priority**: It is half of the need of #6. Text editing makes it possible before; forms make it possible for people who do not know the format.

**Independent Test**: Make a pack with one item of each kind that has a form, without touching text, and register it.

**Acceptance Scenarios**:

1. **Given** no draft, **When** the person starts an empty pack, **Then** they give its id (the schema's `name`: small letters, digits and hyphens, up to 63; the rule is shown and "Spring Rules" is offered as `spring-rules`) and a version; the page makes the descriptor id and shows it.
2. **Given** a draft, **When** they add an item of a kind, **Then** they give its id, and get a form with the fields of Charter's published schema, under the schema's names, required ones first. The schema's description is shown where there is one. Most required fields have none; those get a short help text, marked as this page's words. `schema_version` is filled in.
3. **Given** a form, **When** they change to "Text" and back, **Then** both show the same content. If the text cannot be read, the form says so, keeps what was typed and does not show old values.
4. **Given** a field the form cannot show, **Then** the form names it, says that it is kept, and leads to the text.
5. **Given** the pack's dependencies, **When** the person adds one, **Then** they choose from what Charter holds and give the range, with the held version beside it and one example explained. The page compares no version.
6. **Given** two items, **When** they relate them, **Then** they choose relation, target, and optionally when and why. Targets come from the draft and from the packs it depends on.
7. **Given** a new toolguide, **Then** the form also makes its `<id>.guide.md`, sets the path to it, and has a field for the guide's text with the structure Charter asks for.
8. **Given** the fields the form has to handle, **Then** these are: text, choice, number, yes or no, lists of these, lists of objects and objects in objects, moving list entries, and a field that is required only because of another's value. `considerations` starts folded. `applicability`, free maps and fields that may be a list or an object go to the text.

---

### User Story 5 - Make an agent profile from what the pack holds (Priority: P2, second step: issue #7)

A person wants "Spring Sam", an implementer for Spring who builds on `implementer-ivan` and follows two directives, a tactic and a procedure.

**Why this priority**: It is #7. It needs a draft (story 1) and can be built and reviewed alone after it.

**Independent Test**: Make a profile through the guide only and register the pack. The profile Charter answers holds what was chosen.

**Acceptance Scenarios**:

1. **Given** a draft, **When** the person starts the guide, **Then** four steps lead them: who it is (name, id, role, purpose, focus, what it leaves to others, when its work is good); what it builds on (another profile, or none); what it is given to follow (directives, tactics, toolguides, styleguides, procedures); how it works (what it does, what it delivers, hand-overs, modes). These are the fields at least 26 of the 33 profiles in Open Packs have, but for the priority, and the procedures. The priority is named among what was left out. Only what the schema requires is required.
2. **Given** the third step, **When** they look for guidance, **Then** they see the items of the draft and of the packs it depends on, by pack and kind, with title and what they say, and can filter. Items of a pack it does not depend on are not offered; the page says how to add a dependency.
3. **Given** a chosen item, **Then** the person writes why this profile follows it. The page suggests no reason. A procedure has no place for one in the format, and the page says so.
4. **Given** the last step, **When** they review, **Then** they see the profile as it reads, the exact file and the exact lines added to other files, what this page found, and which optional fields were left out, with a way to the form. Only then "Add to the draft".
5. **Given** the profile was added, **Then** it is an item like any other, with form and text. The guide keeps nothing of its own.
6. **Given** roles used in the draft and the packs it depends on, **Then** they are offered as suggestions, and any other role can be typed.
7. **Given** the guide is left half-way, **Then** the person is asked, and nothing was added.
8. **Given** the second step, **Then** the page says that nothing is copied from the profile it builds on. **Given** a relation, in the second or third step, **Then** it says what the relation does: whoever puts this profile in force *with what it requires* also gets that item, and what it requires in turn, also through the profile it builds on. Without the relation the item stays a mention in the file. (On rc.10, `java-jenny` alone puts 1 item in force, with everything it requires 103.)
9. **Given** a dependency Charter does not hold, or Charter does not answer, **Then** the third step says so for that pack and offers what the draft holds. A reference can be written later in the form.
10. **Given** a pack whose relations are split over several files (`foundation`, `writing`), **Then** the guide says at the start that it writes no relation there. It shows the lines, with a way to the right file, and adds only the profile.

---

### User Story 6 - Somebody else's pack (Priority: P2)

A person opens `java`, made by the Open Kitty Community, to change it for their team.

**Independent Test**: Open a pack, choose each way, and read `pack.yaml` and the page.

**Acceptance Scenarios**:

1. **Given** an archive was opened, **When** the draft starts, **Then** the person chooses: **"A new version of this pack"** (ids stay, and the page asks for the new version) or **"A pack of my own, based on it"** (new name and descriptor id). The page says what each means: the first replaces the pack where it is held and looks like a release of its makers.
2. **Given** a pack of one's own based on another, **Then** the page offers a line for `README.md` that names the pack, version and descriptor id it is based on. The person sees, edits or leaves it.
3. **Given** any opened pack, **Then** the page says that Charter's pack format has no field for licence or authors, that they are the person's to keep, and shows the files whose name says licence, notice or readme.

### Edge Cases

- **Reload, crash, the browser discarding a tab in the background, the session ending**: the draft is lost. The page says so from the start. The browser's question before closing does not come in every case, and the page does not promise it.
- **Two tabs**: each has its own draft and does not know of the other. If both register, the second is refused, because Charter's copy moved.
- **"Saved"**: the page can hand a file to the browser, not see whether it was kept. It says "handed to the browser at 14:05", never "saved".
- **A file that is no text** (an image): kept as it is, shown with its size. It can be removed, not edited.
- **A file the page cannot parse**: opens as text, listed under its file name.
- **YAML with anchors, or a change the page cannot place exactly**: the form refuses to write it and leads to the text. It never writes a file whose content would differ from what the form shows.
- **A value the list of choices does not have** (`scope: nonsense`): shown as a choice of its own, marked "not allowed by the schema", never replaced by another.
- **A check or a registration is running**: the other cannot be started. What is sent is a copy; editing goes on.
- **An item is removed**: the page names the files of the draft that still mention its id. Charter accepts relations that lead nowhere without a word (R3).
- **An id is changed**: only in the text. The page says which files mention the old one.
- **A pack whose relations are split over several `*.graph.yaml` files** (`foundation`, `writing`): shown, and edited as text only.
- **The draft is larger than Charter takes**: said before sending, with both sizes. It can still be saved.
- **An empty draft**: a pack of `pack.yaml` alone. Charter accepts it.
- **What Charter holds is being read, refused or unavailable**: editing and saving work without Charter. Registering waits, and says why.

## Requirements *(mandatory)*

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery |
|----|-------|------------|----------|--------|----------|
| FR-001 | Open an archive | As an author, I want to open a `.tar.gz` of a pack from disk as a draft with every file in it, so that nothing is lost on the way. | High | Open | [build] |
| FR-002 | Refuse a doubtful archive | As an author, I want an archive with links, outside paths, colliding paths or too much in it refused with the entry named, so that opening one is safe. | High | Open | [build] |
| FR-003 | Start empty | As an author, I want to start a pack from a name and a version, so that I need no file to begin. | High | Open | [build] |
| FR-004 | See the whole draft | As an author, I want every file listed by kind, with what changed since opening, so that I know what I have. | High | Open | [build] |
| FR-005 | Edit as text | As an author, I want to edit every text file as text, so that no kind is out of reach. | High | Open | [build] |
| FR-006 | Untouched stays untouched | As an author, I want only the bytes of what I changed to change, so that comments, order and unknown fields survive. | High | Open | [build] |
| FR-007 | Save as a file | As an author, I want to save the draft as the archive Charter would be sent, so that I can keep, publish or reopen it. | High | Open | [build] |
| FR-008 | Told about loss | As an author, I want to be told on every draft page that the draft is only in this tab, and asked before I lose unsaved changes, so that I am not surprised. | High | Open | [build] |
| FR-009 | Manifest left out | As an author, I want `pack-manifest.yaml` left out once something changed, and told so, so that Charter does not refuse the pack for it. | High | Open | [build] |
| FR-010 | Check with Charter | As an author, I want to send the draft as a dry run and see Charter's whole answer, so that I know before I register. | High | Open | [build] |
| FR-011 | From problem to place | As an author, I want to go from a problem to the file and field its pointer names, so that I can fix it. | High | Open | [build] |
| FR-012 | Two voices | As an author, I want what this page found and what Charter answered apart and named, and an old answer marked, so that I know whom to believe. | High | Open | [build] |
| FR-013 | Charter always can be asked | As an author, I want no finding of the page to stop a check or a registration, so that Charter decides. | High | Open | [build] |
| FR-014 | Register once, at a known revision | As an operator, I want the held pack found by its descriptor id and replaced only at the revision I was shown, and any other only created, so that nothing is replaced unseen. | High | Open | [build] |
| FR-015 | What changed meanwhile | As an operator, I want to see the version I opened beside the one held, and to confirm unless Charter said both are the same, so that I do not undo somebody's work unawares. | High | Open | [build] |
| FR-016 | What goes away | As an operator, I want the held items that the draft lacks named before I replace, with the kinds this cannot be said for, so that nothing vanishes silently. | High | Open | [build] |
| FR-017 | What it means in force | As an operator, I want to read that activations follow at once and what Charter's list of affected ones leaves out, so that I am not misled by an empty one. | High | Open | [build] |
| FR-018 | Is it the one Charter holds? | As an author, I want to ask Charter whether the files I opened are the pack it holds, so that I know what I build on. | Medium | Open | [build] |
| FR-019 | New item from a form | As an author, I want to add a directive, tactic, procedure, styleguide, toolguide, paradigm, anti-pattern or agent profile with a form, so that I need not know the format. | High | Open | [build] |
| FR-020 | One form for all | As an author, I want fields, names and allowed values taken from Charter's published schemas, with its descriptions or, where it has none, a help text marked as the page's, so that the form says what Charter says. | High | Open | [build] |
| FR-021 | Form or text | As an author, I want to change between form and text at any time without losing anything, so that I can use what suits. | High | Open | [build] |
| FR-022 | The pack itself | As an author, I want a form for name, version and dependencies, chosen from what Charter holds, so that `pack.yaml` is no riddle. | High | Open | [build] |
| FR-023 | Relate items | As an author, I want to add, change and remove relations of an item in the pack's relation file, so that items work together. | Medium | Open | [build] |
| FR-024 | Whose pack is it | As an author, I want to choose between a new version and a pack of my own when I open one, and be reminded of licence and origin, so that I do not pass off a changed copy as the original. | High | Open | [build] |
| FR-025 | Guide for a profile | As an author, I want a guide in four steps with a review of the exact result, so that I can make a profile from what the pack and its dependencies hold. | High | Open | [build], second step (#7) |
| FR-027 | Add, remove, rename files | As an author, I want to add a text file by path, remove or rename one and take a removal back, so that no part of a pack is out of reach. | High | Open | [build] |
| FR-028 | Version not changed yet | As an author, I want to be told when the version is still the one I opened, and which files to delete in my repository, so that the result can be registered and kept. | High | Open | [build] |
| FR-029 | Changes made in Charter | As an operator, I want a plain warning and an own confirmation before I replace a `modified` pack, so that I do not destroy what cannot be fetched back. | High | Open | [build] |
| FR-026 | Documentation | As an operator, I want the guide and the architecture page to say what a draft is, where it lives, that its state outlives a change of page, and where the line to Charter runs. | High | Open | [build] |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Keyboard and focus | WCAG 2.2 AA. One scripted run per story uses the keyboard alone, list order included. Going to a problem puts focus on the field, or on the text at the line. Adding an item puts it on the first field; removing one, on the list. A check that ends does not move focus. Changing between form and text, or guide steps, puts it on the heading of what opened; a dialog gives it back. Tab leaves the text editor, and a line beside it says so. | Accessibility | High | Open |
| NFR-002 | Announcements | One polite announcer: a check started, its end with the number of problems or that it failed or was lost, a registration started and its end, the answer to "Is this the pack Charter holds?", a file handed over, an archive refused, an item added or removed, the new position of a moved entry. Typing announces nothing. | Accessibility | High | Open |
| NFR-003 | Not by colour alone | Every state is a word. Every state passes axe in both themes. Every field has a label; its help text and its problem are tied to it. Repeated groups have names ("Step 2 of 5, Choose the layer"). Stories 2 and 5 are gone through once with a screen reader by hand. | Accessibility | High | Open |
| NFR-004 | Narrow windows | At 320 px wide, and at 200% zoom, everything can be used without scrolling sideways, except the text editor's own lines. | Accessibility | High | Open |
| NFR-005 | Fidelity | For every YAML file of a fixture set made from Open Packs, an edit through the form changes no byte outside the edited value, and reads back as intended. This covers text, choices, clearing a field, and adding, removing and moving list entries; comments between entries stay. | Quality | High | Open |
| NFR-006 | Speed | A draft of 500 kB opens, and is packed again, in under one second on a common laptop. | Performance | Medium | Open |
| NFR-007 | Page weight | Other pages load nothing for drafts. No budget warning. | Performance | High | Open |
| NFR-008 | Nothing leaves | Before "Check with Charter", "Is this the pack Charter holds?" or "Register", no content of a draft is sent anywhere or written to browser storage. | Security | High | Open |
| NFR-009 | No regressions | 100% of the existing tests pass, none skipped or weakened. | Quality | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | No draft store | A draft is unsaved state of the page (Wayfinder Q-4). No browser storage, nothing in the host. | Governance | High | Open |
| C-002 | Charter decides | No rule of Charter is copied: no version comparison, no resolving, no checking of references or relations. Checking shape uses Charter's own published schemas, unchanged. That is a check before Charter's, which project rule PC-001 forbids; the maintainer allowed it on 29 December 2026 for one item until charter #918 is built. The plan records it as an exception. | Governance | High | Open |
| C-003 | Untrusted content | Names and text of an archive are shown as text; Markdown only through the existing renderer. YAML is read as data, with limits. | Security | High | Open |
| C-004 | The Register page stays | Its flow belongs to pull request 40 and is not changed here. | Scope | High | Open |
| C-005 | No change in Charter or in what the host carries | The operations are listed in the host already, and no page address holds an id: the file shown is a query parameter. | Scope | High | Open |
| C-006 | Nobody else's repository | Wayfinder's and Charter's texts are not changed by this mission. | Scope | High | Open |

### Key Entities

- **Draft**: the files of one pack, by path, with the bytes they were opened with. At most one per tab.
- **File**: a path and its bytes. Changed, added, removed or untouched.
- **Item**: a file that by its name is an artefact of a kind, known by the id inside it; may have companion files (a guide).
- **Start**: where the draft came from: empty or a file name, the version it had, and what Charter held under its descriptor id at that moment, if it could be read.
- **Three ids**: the *pack id* in Charter's address, the `name` in `pack.yaml`, and the *descriptor id* (`pack_id` in `pack.yaml`). Charter lets the first two differ (R3). The descriptor id says which pack it is.
- **Finding**: something this page noticed: file, place, words of the page.
- **Answer**: what Charter said about one state of the draft: unchanged, with the state it was about.

## Success Criteria *(mandatory)*

- **SC-001**: One scripted run corrects one sentence of a published pack, raises its version and saves an archive Charter accepts, with nothing but the browser.
- **SC-002**: In 100% of the test edits, a comparison of old and new files shows the intended change and nothing else.
- **SC-003**: For 100% of the refusals in research R3, Charter's words are shown unchanged, and each pointer to a file of the draft leads there, and to the field where it names one.
- **SC-004**: In none of the tested sequences is a held pack replaced at a revision that was not on screen.
- **SC-005**: One scripted run makes a pack with one item of each kind that has a form, that Charter accepts, without opening the text; another makes a profile through the guide. Before the forms land, and again before the guide does, two or three people who do not know the format try the same; what stops them is written down.

## What the first version does not do

- **Start from a pack Charter holds.** It cannot be read back whole (R1). It waits for charter #919 and then becomes one more way to start. Until then the page says so and where a published archive can be found.
- **Rebuild a pack from the single reads**, not even with a warning.
- **Check one item with Charter.** Waits for charter #918. The whole-pack dry run stands in.
- **Fetch the registered pack for publishing.** Waits for #919. The saved file is the author's source and holds more.
- **Forms** for presets, glossaries, mission types, guards, lifecycles, routing catalogs, step enhancements, skills, assets, policy and facets. All of these can be edited as text, and stay whole.
- **Add or replace files that are not text**, open a zip or a folder, compare with Charter's copy line by line, undo beyond what the text field does, more than one draft at a time.
- **Open an existing profile in the guide.** It has the form.
- **Write to a Git repository**, or change single items in Charter.

## Assumptions

- The open pull requests are merged first; the plan names which are needed.
- Authors have the pack as an archive: Open Packs publishes them, and `tar czf pack.tar.gz --exclude=.git <folder>` makes one. Extra headers some tools write (pax, macOS `._` files) are read and named; `._` files and `.git` are shown and can be removed at once.

## Decisions

Recorded in `decisions/`. Those marked "maintainer" cannot be made by the operator alone.

- Decided by the operator, 29 December 2026: **Direction A, a workbench**, is built (`01MB1H3CPRP754DRY60M9QAKJV`).
- Decided by the operator, 29 December 2026: The web UI takes the `yaml` package as a runtime dependency (`01MB1H3EZ78VXARW10BH1TP1CA`).
- Decided by the operator, 29 December 2026: The page checks shape itself, labelled as its own findings and never blocking, with a written exception to PC-001. The operator sees its exact wording before pull request 5 (`01MB1H3H7SJK26693TC55N94DH`).
- Decided by the operator, 29 December 2026: Starting from a held pack waits for charter #919 (`01MB1H3KFV97XKAB4NM3H87EB8`).
- Decided by the operator, 29 December 2026: The profile guide writes a relation beside each reference, unless it is unticked (`01MB1H3NQ9SK751SJ10H2GMW36`).
- [NEEDS CLARIFICATION: **maintainer**, three questions: (a) is the new text for "No pack-source authoring" right (plan.md); (b) does saving a draft as a file agree with Q-4, which was asked about drafts of *activations*; recommended: yes, the file is the person's and nothing is stored here; (c) who changes Wayfinder's sentence "Administration is not authoring. Pack source is authored and versioned where it lives, in a pack's own repository"; recommended: the maintainer, before the first pull request lands] <!-- decision_id: 01MB1H3QVARVZ94HEXV9F6QW50 -->
- [NEEDS CLARIFICATION: **maintainer**: whether the published pack schemas may be copied into this repository. Recommended: the MIT release that fits rc.10 now; later ones after a word on the licence] <!-- decision_id: 01MB1H3T50PSDZS6293KW7KVA5 -->
