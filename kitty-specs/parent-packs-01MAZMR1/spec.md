# Mission Specification: Register a pack together with the packs it builds on

**Mission Branch**: `claude/mission-8-parent-packs`
**Created**: 2026-12-29
**Status**: Direction A approved by the user; one question awaits the Architect
**Input**: Upstream issue #8, "Automatic parent pack resolution and download". Its need is kept: register a pack without finding and registering every pack it builds on by hand, and understand what is missing and why. Its technical text describes an earlier version and is not followed.

This specification describes direction A, which the user approved from the pictures. One question awaits the Architect and is marked. The pictures are in `design/`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register a pack and what it builds on, after agreeing once (Priority: P1)

A person wants `event-driven`. Charter holds nothing yet. They press "Register with 5 others…", see the six packs that would be registered, in order, with versions, archives and digests, agree once, and watch them go in one after the other.

**Why this priority**: This is the need of the issue. Today the person reads the "Depends on" column, works out the order and presses "Register" six times.

**Independent Test**: With nothing held, ask for a pack four levels up, agree, and compare what was sent, in which order and with which precondition, with what was shown.

**Acceptance Scenarios**:

1. **Given** the index lists packs that `event-driven` builds on and Charter holds none of them, **When** the person presses its button, **Then** nothing is sent; a list shows each pack once, in the index's order, `event-driven` last, with version, archive, digest and what the index says it needs.
2. **Given** that list, **When** the person agrees, **Then** Charter is asked for one pack at a time, the next only after Charter said the one before succeeded, and each answer appears beside its pack.
3. **Given** two packs in the list build on `foundation`, **When** the list is shown, **Then** `foundation` appears once.
4. **Given** Charter holds some of the packs, **When** the list is shown, **Then** those are shown as held, with version and registration state beside the range the index asks, and are not sent.
5. **Given** every pack it builds on is held, or it builds on none, **When** the person presses "Register", **Then** it is registered as today, without a list. The two buttons read differently, so that one never looks like the other.
6. **Given** the list, **When** the person closes it, **Then** nothing is sent. **When** they ask Charter for the wanted pack alone, **Then** only that one is sent, and the button says that Charter refuses it if a pack is missing.
7. **Given** the list is open, **When** what Charter holds is read again and the list comes out different, **Then** the page says once that it changed, and what was agreed to is only what stood there at the press.

---

### User Story 2 - Know exactly how things stand when it stops halfway (Priority: P1)

The third of six is refused, or Charter stops answering, or somebody else registered one of the packs meanwhile. The person reads what was registered, what was refused and why, and what was never sent.

**Why this priority**: Registering changes Charter and is not undone. A wrong or missing account of a half-finished run is the costliest failure the project charter names.

**Independent Test**: End a run at each step in each way (refused at the request, refused after acceptance, unavailable, following lost, changed meanwhile, stopped by the person) and read the page.

**Acceptance Scenarios**:

1. **Given** a run, **When** Charter refuses a pack, **Then** nothing more is sent, Charter's refusal is shown as it came beside that pack, those before it read as registered, and those after it as not sent.
2. **Given** a run, **When** a request goes unanswered, or the status of a registration cannot be read (no answer, or an answer such as 401, 403, 404 or 500 to the status read), **Then** nothing more is sent and that pack reads "no answer: may or may not be registered", with Charter's answer beside it. The same holds when the page stops following after ten minutes, and when the request itself is answered with 500, 502 or 504, which does not say whether Charter accepted it. Only a request refused with 4xx or with Charter's own 503, or a status that says `refused`, reads "refused".
3. **Given** a pack of the list was registered by somebody else after the list was agreed, **When** its turn comes, **Then** it is not replaced, also when the page has read what Charter holds in the meantime: what is sent was fixed at the press. Charter's precondition refusal is shown and the run stops.
4. **Given** a run is going, **When** the person presses "Stop after this pack", **Then** the pack Charter has accepted is followed to its end and no other is sent.
5. **Given** a run is going, also between two packs, **When** anything else on the page would register or preview a pack, **Then** it cannot. **Given** a run is going, **When** the person leaves the page, **Then** nothing more is sent. The page says so before the press and all through the run, and also that Charter finishes the pack it has accepted. On return the page shows what Charter holds, and no trace of the run.
6. **Given** a run ended early, **When** the person wants to go on, **Then** they ask for the list again. It is made from what Charter holds now and needs a new agreement. Nothing is sent again by itself. A pack that was to be created and is held by now is left as it is, never offered as a replacement. If nothing is left to send, the page says so and there is nothing to agree to.
7. **Given** a run ended early, **When** the person reads the page, **Then** it says that the registered packs stay, that they are not removed here, and that registering puts a new pack in force nowhere. When a pack was replaced, or Charter names an affected activation, it says instead that activations may have changed.
8. **Given** the wanted pack is held and would be replaced, **When** the list is shown, **Then** it says that activations that use it may change, shows its registration state, and says that changes made in Charter to a pack that reads `modified` are lost. After the run, Charter's own notices are shown for every pack.
9. **Given** a pack reads "no answer", **When** the list is made again, **Then** that pack carries the note that Charter may still be finishing it.

---

### User Story 3 - Know what is missing for a pack of one's own (Priority: P2)

A person uploads `acme`, or names a git repository or directory. Charter refuses it because packs it builds on are not held, and names them only by descriptor id. The page says which of those the index lists, and offers them as a list to register first.

**Why this priority**: A 26-character id tells a person nothing. It comes second because it needs the list of story 1.

**Independent Test**: Refuse an upload for one pack the index lists and one it does not, and read what the page adds.

**Acceptance Scenarios**:

1. **Given** Charter refuses `acme` because packs are not held, **When** the refusal is shown, **Then** it stays unchanged, and below it each id it names is shown with the index's name and version, or as "not in Open Packs v0.4.0". `acme`'s own id and packs that are held are not among them.
2. **Given** at least one of them is in the index, **When** the person asks for the list, **Then** it holds those packs and what they build on, and not `acme`.
3. **Given** that list was registered, **When** the person looks at the form, **Then** the file and fields are still there and `acme` is sent only when they press the button again.
4. **Given** that list ended, **When** the person reads its last sentence, **Then** it says that `acme` was not sent and that its form is still filled in.
5. **Given** the list for `acme`, **When** it is shown, **Then** it says that Charter has not said which version `acme` asks for, and which one the index offers.
6. **Given** the index could not be read, **When** the refusal is shown, **Then** the page says it cannot tell whether the index lists these packs, and offers to read it again. It never says "not in".
7. **Given** a preview of `acme` is refused for the same reason, **Then** the same help is shown.
8. **Given** an id that is in no index, **When** the person reads it, **Then** the page says that only the pack whose `pack.yaml` declares this id will do, that it is registered under "A pack of your own", and that `acme` comes after it.

---

### User Story 4 - Understand a pack that is held but does not fit (Priority: P2)

Charter holds a pack the wanted one builds on, but at another version, under another id, or with a closure Charter refuses. Or another pack sits under its id.

**Why this priority**: Without it a person meets the refusal in the middle of a run, and may think that registering again will help.

**Independent Test**: Show the list against each kind of held pack and compare the row with what Charter holds; then agree and read the refusal.

**Acceptance Scenarios**:

1. **Given** Charter holds `foundation` 4.0.0 and the index asks for `==5.1.0`, **When** the list is shown, **Then** both are side by side without a verdict, and the list says that held packs other than the wanted one are left as they are, and that asking again gives the same list while it is held. It says so with every held pack, whatever its version, so that it is no verdict.
2. **Given** a pack is held under another id with the same descriptor id, **When** the list is shown, **Then** it counts as held and the row names that id.
3. **Given** Charter refuses the closure of a held pack, **When** the list is shown, **Then** the row says so in Charter's words.
4. **Given** another pack holds the id one of the packs would be registered under, **When** the list is shown, **Then** that row says so and that the pack is not sent, the list cannot be agreed to and says why, and the page says what the person can do: the other pack can be removed through Charter's API, not here, if Charter allows it. Nothing of the list is sent, because this pack could only fail after the ones before it were registered for good. The wanted pack can still be asked for alone, unless it is the one whose id is taken. The index table offers no write for a wanted pack in this case, with or without others; Preview stays (issue #42). If a pack that is only built on is held under another id at the same time, scenario 2 applies: it is held. If the wanted pack itself is held under another id while its own id is free, it is still offered as new, and its row says before agreeing under which id Charter holds it, and that Charter refuses it under a second id.
5. **Given** the other pack came to hold that id after the person agreed, **When** the run reaches it, **Then** Charter's `412` ends the run as for any changed pack, and the list asked for afterwards is as in scenario 4.

### Edge Cases

- **A pack in no index, wanted by a pack in the index**: the row shows its descriptor id and "not in this index". The run may still be started; Charter decides, and it stops there.
- **A family of packs that pin each other's exact version** (Open Packs' foundation family): once two are held, a new version of one is refused, in either order. The list never offers it. The guide says so and names what remains: removing the packs through Charter, or placing the files. (Packs stored in an older descriptor format are different: Charter's own remedy is to register the new release over them, one by one.)
- **The latest Open Packs is newer than Charter accepts**: the first pack is refused as invalid, the run stops at the first row and nothing was registered.
- **The https source is switched off, or the host is not allowed**: the run stops at the first pack with Charter's refusal; every row keeps its archive link and digest, in order, for uploading by hand.
- **Registration is switched off, or the token lacks the scope**: the same, at the first pack.
- **`parent_pack`**: the index does not carry it. A pack that names one that is not held is refused by Charter, and its id is treated as in story 3.
- **The index names a circle, or a pack before one it builds on**: each pack is listed once, in the index's order; the page does not reorder. Charter refuses.
- **What Charter holds, or the index, is being read, refused or unavailable**: the list says which, why, and offers to read it again; it cannot be agreed to. "Empty" does not occur: a list has at least the wanted pack.
- **A revision could not be read**: a pack that would be replaced at that revision cannot be sent; the row says why.
- **The wanted pack itself is held** (its new version builds on more packs): the missing ones are created, then it is replaced at the revision shown when the person agreed. The button says that it replaces ("Register 1 pack and replace planning-analysis").
- **A held pack whose own closure is refused**: the list stops at held packs, so what that pack misses is not in it. The row shows Charter's refusal.
- **Charter restarts during a run**: it forgets the registration. The row reads "no answer" and the run stops.
- **The run is on the other tab**: it stays on top of the page, above both.

## Requirements *(mandatory)*

**Decided** (the user, 29 December 2026): one agreed list, direction A, as drawn. <!-- decision 01MAZMSNGZGQPDT8R050EW6SX3 -->

[NEEDS CLARIFICATION: whether following the index's `depends_on` from pack to pack agrees with Q-6. The user approved the screen that needs it; the wording of Q-6 is the Architect's, whose answer is awaited. It is built as drawn, with the gathering in one small pure function, so that the "no" variant stays a small change] <!-- decision_id: 01MAZMSSTQYSNMGCZJ0S8BBXVF -->

**Decided** (the user, 29 December 2026): the page may show names for the descriptor ids in Charter's sentence, as a label beside the unchanged refusal. The approved picture (`design/own-pack-light.png`) also has the button "Show what testing needs": it opens the list with the named packs that are in the index. Nothing is sent from the ids without agreement to that list. <!-- decision 01MAZMSYCYQ2JND7PHS6RHKP28 -->

### Functional Requirements

| ID | Title | User Story | Priority | Status | Delivery | No-op passable? |
|----|-------|------------|----------|--------|----------|-----------------|
| FR-001 | Show before sending | As an operator, I want to see every pack that would be registered before anything is sent, so that I agree to exactly that. | High | Open | [build] | no |
| FR-002 | List from the index | As an operator, I want the list to hold what the index names, followed by descriptor id from pack to pack until a held one, each once and in the index's order, so that I need not work it out. | High | Open | [build] | no |
| FR-003 | One at a time | As an operator, I want a pack sent only after Charter said the one before succeeded, so that no later pack is asked for in vain. | High | Open | [build] | no |
| FR-004 | Create only | As an operator, I want every pack of the list that is not held sent so that it can only be created, and the wanted pack, when held, only replaced at the revision I was shown, so that nothing is replaced unseen. | High | Open | [build] | no |
| FR-004a | Fixed at the press | As an operator, I want packs, order, archive, digest and precondition fixed when I agree, whatever the page reads later, so that I get what I agreed to. | High | Open | [build] | no |
| FR-005 | Stop at the first that does not succeed | As an operator, I want nothing sent after a refusal, a lost answer or a changed pack, so that I decide what comes next. | High | Open | [build] | no |
| FR-006 | Say how each pack stands | As an operator, I want each pack to read held, not sent yet, sent to Charter, registered, refused, no answer or not sent, with Charter's own state, outcome, notices and refusal, so that a run that ended halfway is plain. | High | Open | [build] | no |
| FR-007 | Stop on request | As an operator, I want to stop after the pack in hand, so that I am not committed to the whole list. | Medium | Open | [build] | no |
| FR-008 | Nothing is undone, and it says so | As an operator, I want to be told before I agree and after an early end that registered packs stay, so that I am not misled. | High | Open | [build] | no |
| FR-008a | Leaving | As an operator, I want to be told before and during a run that leaving ends it, and to find no link away in the run until it ended, so that I do not end it unawares. | Medium | Open | [build] | no |
| FR-009 | Go on from what is held now | As an operator, I want to ask for the list again after an early end, made from what Charter holds now, so that going on is a new decision; and to be told when asking again helps only once something else has changed. | High | Open | [build] | no |
| FR-010 | Only this pack | As an operator, I want to ask Charter for the wanted pack alone in spite of the list, so that Charter, not the index, has the last word. A list for a pack of one's own does not offer it: there the own pack is sent from its form. | Medium | Open | [build] | no |
| FR-011 | Nothing missing, nothing new | As an operator, I want a pack that has all it builds on registered as today, so that the common case stays short. | High | Open | [ratchet] | yes; paired with FR-001 on the same fixture |
| FR-012 | Name what Charter misses | As an operator, I want the ids that Charter's refusal says are not held shown with the index's name, as not in the index, or as not to be told because the index was not read, so that I know what to look for. Only faults coded `pack_dependency_unknown` or `pack_parent_unresolved` count, without the ids in `packs`; if none is found, only the refusal is shown. When Charter holds every pack named by now, the page says so, and that the pack can be sent again. | Medium | Open | [build] | no |
| FR-013 | Own pack sent by hand | As an operator, I want my own pack sent again only when I press the button, with the form as I left it, so that nothing refused is sent again by itself. | High | Open | [build] | no |
| FR-014 | Held but different | As an operator, I want a held pack's version, id, registration state and closure refusal beside what the index asks, without a verdict, in the list, so that I can judge before I agree. In the index table the range is shown with each pack it depends on. | High | Open | [build] | no |
| FR-015 | When the page cannot send | As an operator, I want agreeing to be impossible only when what Charter holds or the index is not read, the wanted pack's held revision could not be read, another pack holds the id a pack would be registered under, or an archive has no address, each with its reason, so that everything else is left to Charter. | Medium | Open | [build] | no |
| FR-016 | Documentation | As an operator, I want the guide and the architecture page to say what the list does and where its line is, so that the rule is not lost; and what to do about packs that pin each other's exact version. | High | Open | [build] | no |
| FR-017 | Reach the button | As an operator, I want each row's buttons on screen without scrolling sideways, so that I find them. Today a person has to scroll the table to reach them. | Medium | Open | [build] | no |

### Non-Functional Requirements

| ID | Title | Requirement | Category | Priority | Status |
|----|-------|-------------|----------|----------|--------|
| NFR-001 | Keyboard and focus | The whole flow works with the keyboard alone, and focus goes exactly here: list opened → its heading; list closed → the button that opened it, or, if that button is gone or disabled, the heading of the refusal shown again for one's own pack, else the page's heading; agreed → the run's heading; focused control gone → the heading of its region; a pack finished → no move. The first three always move focus, the fourth only if focus was lost. Opening a list, agreeing to it and closing it scroll everybody to where the focus goes, because the list stands above the table whose button opened it, and the button that agrees stands below its heading; otherwise only keyboard users are scrolled. | Accessibility | High | Open |
| NFR-002 | Announcements | A run speaks through one polite announcer: once at the start, once per finished pack with its position among the packs being sent ("3 of 5"), once when a stop is asked for, and once at the end with the last pack, the counts, the reason and the next step. Rows, spinners, refusals and rereading are silent meanwhile. The same announcer says what came out of "Show what is still missing": the list's heading, or why it could not be read. | Accessibility | High | Open |
| NFR-003 | Not by colour alone | Every state is a word. 0 new axe violations on the page in both themes. | Accessibility | High | Open |
| NFR-004 | Bounded requests | A run of n packs sends at most n registrations, and one status read at a time. Showing the list sends nothing. | Reliability | High | Open |
| NFR-005 | No regressions | 100% of the existing web UI and host tests pass, none skipped or weakened; no budget warning. | Quality | High | Open |

### Constraints

| ID | Title | Constraint | Category | Priority | Status |
|----|-------|------------|----------|----------|--------|
| C-001 | Charter decides | The page gives no verdict on a version, a range or a closure, and shows Charter's words unchanged. | Architecture | High | Open |
| C-002 | Where the line is | Which packs are listed, and in which order, comes only from the index's `depends_on`, by descriptor id, or by the name the index gives where it gives no id, from its published order, and from what Charter holds. Version, range, archive and digest are shown or sent as published and never change the list, the order or whether a run may start. The page compares no versions and sorts nothing. | Architecture | High | Open |
| C-003 | Nothing kept | The run is not stored. After a reload the page shows what Charter holds. | Architecture | High | Open |
| C-004 | The host does not change | No new host operation, and the host still fetches no archive. | Architecture | High | Open |
| C-005 | No new dependency | No runtime dependency is added. | Technical | High | Open |
| C-006 | On the registration display | The build uses the registration display work (issue #18, pull request 21) and its matching of held packs. It is built on that branch at `9b37023`, and on the branch of issue #42; it lands only after both are merged. | Scope | High | Open |

### Rulings this design is bound by

From Wayfinder, [Administering Charter through an interface](https://github.com/open-kitty/wayfinder/blob/main/docs/architecture/logical-architecture.md#administering-charter-through-an-interface) and [Questions left by Operation Front Door II](https://github.com/open-kitty/wayfinder/blob/main/docs/plans/open-decisions.md#questions-left-by-operation-front-door-ii), dispositions of 24 December 2026.

| | Text | What it means here |
|---|---|---|
| Q-6, **decided** | "Present the information Charter actually provides. Do not reproduce composition or resolution logic in the frontend." | No version is matched with a range, no order worked out, no verdict given (C-001, C-002). See the open point below |
| Q-5, **decided** | "Consume Open Packs' published registration index. Charter remains authoritative for registered packs." | The list is made from the index; what is held comes from Charter only |
| Q-4, **decided** | "Ordinary unsaved frontend state suffices. No dedicated draft persistence mechanism." | A half-done run is not stored (C-003) |
| *Candidate*, not decided | "Where Charter does not yet answer something […] the interface says so rather than computing it." | The page says that Charter has not said which version one's own pack asks for |

Q-6 answered a narrower question: "Until Charter merges the offering, does an interface show only the effective reads of each activation?" The dispositions were given by the Operator acting as Architect, relayed and then confirmed first-hand. The nearest text on registration is a *candidate*: "registration, composition, conflicts, what is in force and who may change it are Charter's answers."

**The open point.** The list follows `depends_on` from one index entry to the next until it meets held packs. It repeats what the index lists, but putting it together is a step the index does not take. Q-6 does not say whether that is "resolution logic", and this design does not claim that it settles it. Ruling [B3-4](https://github.com/open-kitty/wayfinder/blob/main/docs/context/architect-rulings-2026-12-12-b2-b3.md) of 12 December lets declared transitive dependencies be resolved "without manual enumeration", but it speaks of activations and not of a frontend, so it is not relied on.

The question for the Architect: *Q-6 says "Do not reproduce composition or resolution logic in the frontend." May Pack Composer follow the `depends_on` entries of Open Packs' published index from pack to pack, without comparing versions and in the published order, to show a person which packs are not held before they agree to register them?*

If the answer is no, the list starts with the wanted pack alone. Each row shows what its own index entry asks for, with "not held" where that is so, and the person adds those packs one by one. The page then follows nothing. What that would change: the count in "Register with n others…" and when that button appears, FR-001, FR-002, story 1 scenario 1, story 3 scenario 2, SC-001, one picture, and a new control for adding a pack with its focus and announcements. The walk, the count and the button's rule therefore come from one function. The run, its end and one's own pack's labels stay.

### What it deliberately does not do

- It removes nothing and takes nothing back.
- It does not upgrade held packs that others build on.
- It does not search other registries, and does not guess where a pack in no index comes from.
- It does not read the uploaded archive to learn what the pack needs; Charter's preview answers that.
- It draws no graph. The graph view (issue #5) shows what is held; this list shows what is not held yet. They share the wording and nothing else.

Left for later: a dry run of the whole list before agreeing, uploading several archives at once, and removing packs.

## Domain Language

- **Builds on**: what a pack's `depends_on` says. The page says "packs it builds on". It avoids "parent", because Charter has a separate field `parent_pack` with another meaning.
- **List**: the packs that would be registered and those already held, shown before anything is sent.
- **Run**: the registrations sent after the person agreed to the list.
- **No answer**: the request or the status could not be read, so the pack may or may not be registered. ("Not known" already means, in the index table, that what Charter holds was not read.)
- **Descriptor id**: the identity a pack declares (`pack_id`), as against the **pack id** it is registered under.

### Key Entities

- **List entry**: a pack of the index or an id not in it; what the index says it needs; what Charter holds of it; whether it would be created, replaced or left alone.
- **Run entry**: a list entry with what was asked and Charter's latest answer about it.

## Success Criteria *(mandatory)*

- **SC-001**: With nothing held, `event-driven` and the five packs it builds on are registered with two presses instead of six, and without the person choosing an order. - [build] · no-op passable: no
- **SC-002**: In every way a run can end early, the page's account of each pack equals what Charter holds, or says that there was no answer. - [build] · no-op passable: no
- **SC-003**: What is sent for each pack equals what its row said: "new" only ever as create-only, "replaces" only ever at the revision shown. - [ratchet] · no-op passable: yes, paired with SC-001 on the same fixture
- **SC-004**: For a refused pack of one's own, every missing pack that the index lists is shown by name. - [build] · no-op passable: no

## Assumptions

- The index lists each pack after the packs it builds on, as Open Packs publishes it. If it does not, Charter refuses and the run stops.
- A registration whose parents are held takes about a second (measured: six packs in 5.5 seconds). No progress estimate is needed.
- Charter's answers were recorded from `service-v0.1.0-rc.10`; see `research.md`.
