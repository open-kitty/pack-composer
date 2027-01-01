# Research: what Charter really answers

Measured on 29 December 2026 with the released `service-v0.1.0-rc.10` jar (SHA-256 checked) on Java 25, an empty configuration root and registration switched on. The packs are the 19 of Open Packs `v0.4.0`, the release proven against rc.10. All registered.

## R1. A held pack cannot be read back completely

Every read the API links to was followed for four packs (`java` 17 reads, `foundation` 226, `testing` 46, `quality-assurance` 77) and compared with the source.

| Part of the pack | Read back through the API |
|---|---|
| Directive, tactic, procedure, styleguide, paradigm, agent profile, glossary | Every value the tactics below do not name is found, in the API's own shape (camelCase names, other nesting, defaults filled in), not as the file |
| Three tactics of `foundation` | `basis` of their considerations is missing |
| Toolguide | Complete but for `guide_path` |
| Mission type | Complete but for the companions' paths |
| `README.md` of the pack, asset payloads | Byte for byte |
| Templates | Complete (the only files missing are the ones Charter does not hold) |
| Anti-pattern (30 in `foundation`, 34 in `testing`, 5 in `java`) | **Never served** |
| Guard, lifecycle, `facets.yaml` | **Never served** |
| Relations (`drg/fragment.yaml`, `*.graph.yaml`) | Only per item, as relation and target. **`when`, `reason` and the nodes are missing** |
| `pack.yaml` | Name, version and id. The offering also has the dependencies with their ranges |
| Comments, key order | Gone everywhere |

Because a registration replaces the whole pack, a draft made from these answers would delete what it could not read. On `java` that is 5 of its 9 items. **A draft cannot start from what Charter holds until [#919](https://github.com/open-kitty/spec-kitty-charter/issues/919) is built.** `main` (69fb6a8d1) adds one read, for event registries, and does not change this.

What Charter stores is good news for #919: the stored files are the uploaded bytes, comments included. Only files it does not hold are gone (`agent_profiles/README.md`, `missions/**/README.md`, `.gitkeep`). The pack's own `README.md` **is** held; the maintainer's example of a file left out does not hold for the one at the root.

## R2. Archives

- A tar writer of about 20 lines and the browser's `CompressionStream` give an archive Charter accepts. Sent under a held id with unchanged files, all three packs tried (`java` 15 kB, `foundation` 404 kB, `spec-kitty-internal` 441 kB) were judged `unchanged` in 0.3 to 0.6 s. Two builds gave the same bytes. The tar is the same everywhere by construction; the gzip layer may differ between browsers.
- The top folder may have any name, or be missing. A zip is accepted too.
- Charter's limits: 32 MiB packed, 32 MiB unpacked, 10,000 entries, paths of 4,096 bytes, path characters `A-Z a-z 0-9 . _ -`. It refuses links, `..`, absolute paths, two paths that differ only in case, and duplicates, each by name.
- Open Packs publishes each pack as such an archive.

## R3. How problems are worded and located

`pointer` below is what Charter gave. Each was provoked on a copy of `java`.

| Broken | Code | Pointer | Detail |
|---|---|---|---|
| Required field missing | `artifact_schema_error` | the file only | `missing 'title'` |
| Unknown field | `artifact_schema_error` | the file only | `unknown key 'not_a_field'` |
| Value not allowed | `artifact_schema_error` | file `#/scope` | `'scope' has an unsupported value 'nonsense'` |
| Nested field missing | `artifact_schema_error` | file `#/mode-defaults/0` | `missing 'use-case'` |
| YAML that cannot be read | `unreadable` | the file only | `while parsing a block mapping`, without a line |
| Guide missing | `companion` | the missing file | `missing` |
| Relation between the wrong kinds | `relationship_endpoint_not_allowed` | `drg/fragment.yaml#/edges/0` | names both kinds |
| `pack-manifest.yaml` not matching | `manifest_stale` | the manifest | names the file that changed |
| Reference to an item that is not there | `pack_reference_artifact_missing` | none, no violations | names the reference, not the file that writes it |
| Reference to a pack not depended on | `pack_reference_pack_missing` | none | the same |
| Dependency not held | `pack_dependency_unknown` | none | names the descriptor id |
| File renamed, id kept | none: accepted | | |
| Same or older version with other content | `pack_version_conflict` (409) | none | names both versions |
| Changed descriptor id | `validation_failed` | none | names both ids |
| Descriptor id held under another pack id | `registration_conflict` (409) | none | names the holder |
| Two items with one id: styleguide, tactic, toolguide | `duplicate_artifact_id` | the second file | names both files |
| Two profiles with one id | `pack_unreadable` (**500**) | none | names both files |

- **Problems come in stages.** Broken files are reported together, but version, dependencies and references are judged only once every file is good. A person may need several rounds.
- **Accepted without a word:** an `id` that differs from its file name; a graph node or edge left behind by a removed item; an item without a graph node.
- A file Charter does not hold is named in `diagnostics` as `file_not_held`.
- **Three ids.** `name` changed, sent to the old pack id: `replaced`, the pack is renamed without a word. The same archive sent to the new name: 409 `registration_conflict`, "held by the stored pack java". A new pack may be registered under an id that is not its name. An unreadable `pack.yaml` gets a normal answer, if a pack id is given.
- By contract, replacing a pack in state `modified` drops the changes made in Charter since, and they cannot be recovered (read in the contract, not tried).
- A dry run with an old revision gets a bare 412 instead of the full answer.
- With a reading token, the dry run answers `403 scope_missing`, naming `offering:publish`. After a restart a registration's status is gone (`registration_not_found`).
- `pack-manifest.yaml` is optional. With it left out, Charter derives the same revision. It lists checksums of the rules, not of `pack.yaml` or `drg/fragment.yaml`: with it kept, Charter refuses the pack once a listed file changed (`manifest_stale`), and accepts a change of `pack.yaml` alone (dry runs of `java` with rc.10). Leaving it out after any change is the simpler rule and is never refused.

## R4. What a replacement does to activations

One activation selected a profile of a small pack; another did the same and pinned version 0.2.0. The pack was then replaced by 0.3.0 with only the profile's `purpose` changed.

- **Both answered the new text at once.** The pinned one too, since only one version is held (Charter ADR-0085).
- **Charter's `activationsAffected` was empty**, in the dry run and in the registration. By contract it lists only activations whose *set* of items in force changes. Removing the profile listed both.

A page that repeats "no activation affected" would mislead. It has to say what the list means.

## R5. Editing YAML without disturbing it

On the 858 YAML files of Open Packs, with the `yaml` package (2.9.0, ISC, no dependencies, 30 kB compressed):

- Writing a file anew from its parsed form leaves 328 files as they were and changes 29,207 lines in the rest. Not acceptable.
- Replacing only the bytes of the value that changed: 819 of 819 correct. Adding a list item 510 of 510, removing one 510 of 510, adding a field 853 of 853, changing a nested value 390 of 390. After the review of the spec also: removing a field at the top 1,630 of 1,630 and inside a list entry 379 of 379, swapping two list entries 512 of 512, removing an entry while the comments around it stay 512 of 512. The 39 files not in the first number have no text value at the top. Text in double quotes, plain (815 of 815) and as a block of several lines (815 of 815) reads back the same. Files with anchors were left out of all but the first. "Correct" means: read again, the file holds exactly the intended values. Every other byte is untouched by construction.
- 69 files hold comments, 3 use anchors.
- `js-yaml` gives neither positions nor comments.

## R6. Checking shape in the browser

- All 747 items of Open Packs with a schema pass Charter's published schemas, so the schemas raise no false alarm there.
- A pack Charter holds but whose closure it refuses is missing from the offering's `packs` (contract). The Register page of today reads such packs one by one; drafts need the same.
- The generated validators ask for two small helper files of Ajv at run time, in an older module format. The script has to bundle them in.
- The host's page policy (`script-src 'self'`) blocks code made at run time, which is how Ajv works by default (tried in Chromium). Validators generated at build time work: ten schemas give 512 kB, 44 kB compressed. The schemas themselves, which a form needs, are 11 kB compressed. All of it can load with the draft pages only.
- **The schemas explain little.** Of the 58 properties of a profile 8 have a description, of the 11 of the relation file none, of a paradigm 3 of 7. Of the fields a person must fill, most have none. Forms need a help text of their own.
- What Charter holds of an archive is decided by a table of rules (`file-kinds.yaml`), not by a schema. The page does not copy it.
- The schemas are not served by Charter. They are published with each packs contract; `/info` names the version a Charter reads (`packsContractVersion`, here `0.1.0-rc.5`).
- **Licence:** up to `service-v0.1.0-rc.13` they are MIT, as this repository is. Charter's `main` is EUPL-1.2 since 27 December 2026. Copying a later version in needs the maintainer's word.

## R7. Agent profiles

- Required: `profile-id`, `name`, `role`, `purpose`, `specialization.primary-focus`. The rest is optional. The schema is closed.
- A profile names directives, tactics, toolguides and styleguides in `*-references`, each with a `rationale` (a directive also with `name`). An item of another pack is written `<pack>::<id>`; its pack has to be in `depends_on`.
- Such a reference is **not** a relation. With only the reference, Charter's references read of the profile is empty; with an edge in the graph document it lists it. ADR-0064 says the two answer different questions: what the profile is handed, and how two artefacts relate.
- Open Packs, 33 profiles, 194 references: 160 also have an edge (155 `requires`, 5 `suggests`), 34 have none. Seven profiles build on another (`specializes_from`, an edge only).
- Fields in the 33 profiles: `canonical-verbs` and `routing-priority` 33, `avoidance-boundary`, `output-artifacts` and `mode-defaults` 28, `success-definition` 26, `operating-procedures` 12, `alt-roles` 10, `applicability` and `self-review-protocol` 7. The schema says of the domain keywords that nothing selects on them.
- **The relation decides what comes into force.** On rc.10, selecting `java-jenny` alone put 1 item in force. Selecting it with a cascade over six kinds put 103 in force: what it requires, what those require, and what `implementer-ivan` requires, but not `implementer-ivan`. Charter walks relations only; a reference in the file brings nothing. So a relation the guide writes has consequences the person must be told.
- Building on a profile copies nothing.
- The profile "Spring Sam" of the pictures was sent to rc.10 as drawn, as part of `java` 3.2.0: a dry run accepts it. The two refusals in the pictures are rc.10's words for that draft with two faults put in.
- 24 different roles are used; the schema accepts any slug. `generic` and `operator` are reserved.

## R8. What the maintainer said

Read on 29 December 2026: pack-composer #6 and #7, charter #918 and #919. The answers are as handed over. #918 leaves open: the scope, job or answer at once, whether a draft is judged alone or with held packs, and what it changes in ADR-0075 decision 9. #919 asks that the downloaded archive registers again as `unchanged`.

Wayfinder has one more line that matters here (keystone dispositions, Q2): "A locally modified pack should not misrepresent itself as an unchanged upstream release."

## R9. What the reviews of the spec changed

Two fresh reviewers, 24 findings, all folded.

| Finding | What was done |
|---|---|
| The guard missed a file older than Charter's copy; a reopened draft could not be told apart | Story 3, scenario 3: a confirmation unless Charter said `unchanged` |
| "The id" was three ids | Tried (R3); found by descriptor id; story 3, scenario 1 |
| Replacing a `modified` pack loses changes for good | FR-029 |
| A check before Charter's breaks PC-001 | Exception written down, in the spec, the plan and the decision |
| "Files Charter will not hold" copied its rules | Taken out; Charter says it after a check |
| Wayfinder's sentence on authoring was not put to the maintainer | In the decision |
| The schemas have few descriptions | Help texts of the page's own (R6) |
| Drafts break the rule on state | In the proposed architecture text |
| Items compared by file name; lists have pages | By kind and id, over all pages |
| Edits tried were too few | Tried (R5) |
| A pointer to a file that is not there | Story 2, scenario 2 |
| The version was never raised; the refusal came late | Story 1, scenario 9, FR-028 |
| A saved archive over a repository leaves the old manifest | Story 1, scenario 8 |
| The guide missed fields most profiles have, and procedures | Story 5 |
| The guide could not finish in packs with split relations | Story 5, scenario 10 |
| A toolguide needs a second file | Story 4, scenario 7 |
| Hard shapes were hidden | Story 4, scenario 8 |
| No requirement to add, remove or rename files | FR-027 |
| "Builds on" promised too much | Story 5, scenario 8 |
| Name and range stop beginners | Story 4, scenarios 1 and 5 |
| Accessibility could not be measured | NFR-001 to NFR-004 |
| Loose ends in both | Spec |

The plan and the pictures had two more fresh reviewers: 24 findings, all folded. Those that changed the design:

| Finding | What was done |
|---|---|
| After a registration from this tab, a colleague's later change was replaced without a question | One rule: the held revision must be the known one |
| A pack with a refused closure counted as "not held" | All held packs are read |
| No rule when another pack holds the pack id | data-model.md |
| "Is this the pack Charter holds?" could not be asked, since the version changes first | The files as opened are sent |
| A picture said that relations put nothing in force | Tried: 1 against 103; said in the guide and in the decision |
| Two pull requests were too large, and one needed what a later one brought | Seven instead of five |
| The architecture text did not say who may use `draft/`, and was tied to one pull request | Divided |
| The pictures named the descriptor id "Pack id", hid what was changed, and drew the hard case for A only | Drawn again |
| No picture of making something new | Drawn |

## Not verified

- A refused closure, a `modified` pack and a 412 after acceptance, live. These come from the contract and the code.
- Firefox and Safari: compression, download and the question before leaving.
- Archives made by other tools (macOS `tar` with its extra headers, `git archive`).
- Draft sizes above 0.5 MB in the browser.
- Whether #918 and #919 will look as assumed.
