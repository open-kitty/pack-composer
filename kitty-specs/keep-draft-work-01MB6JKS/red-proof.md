# Red proof

The tests ran against the code as it was after the merge of `main`. Two names that the tests use were added first without doing anything (`confirmFile()` as an empty method, `paxRecords` exported), so that the run compiles. 14 of the 97 tests of that time failed, each on the assertion it is about.

| Test | Failed with |
|---|---|
| has the browser ask before closing until the person has what they changed as a file | after "Save as a file": `expected false to be true` (the browser does not ask) |
| takes the word of the person only for what was handed over | after the second file was handed over: `expected +0 to be 1` (counts as saved) |
| takes the word of the person that they have the file, and says from when it is | no button "I have the file" |
| says before a draft is discarded that nobody knows whether the browser kept the file | no button "I have the file" |
| offers no word on an earlier file once a save has failed | no button "I have the file" |
| says what it handed over, what is missing in it, and what comes next | `to contain 'It lists checksums of the pack's files, and they no longer fit.'` |
| goes to a file chosen in the selection field only when asked, and to its name | `expected '/drafts/content?file=README.md' to be '/drafts/content'` |
| groups files by the folder of the pack they are in, those in none first | groups by Charter's kinds |
| opens an archive, lists every file, and shows pack.yaml | order of the groups |
| five tests on limits | the old sentences |
| marks the link to the drafts on every page while a draft has unsaved changes | `expected 'Drafts' to be 'Drafts (unsaved changes)'` |

## In place of the test that measured time

Both faults it guarded were put back into `tar.ts`, one run for both:

| Fault | Test | Failed with |
|---|---|---|
| every folder of every path is kept | keeps one place for each file, however deep its path is | `expected 40080 to be less than 200` |
| every record of an extra header is kept | keeps of an extra header only what it uses, because it is copied for each entry | `{ k1000: 'a', … }` in place of `{ path: 'p/b' }` |

## In a browser

- Chromium, each download really cancelled, then the tab closed. The browser asks after: save; save and "Hide this"; save and going to another page; save, "I have the file" and typing; the same and saving again. It does not ask after save and "I have the file".
- The bar at every fifth pixel from 300 to 1000 and at 752, 753, 766 to 769, 799 and 801, beside a scrollbar that takes room, with the mark shown and six words for the status, "Charter 0.3.0" and "Charter 0.2.0-rc.10" among them: nothing runs over anything, no sideways scrolling, one row from 752 px of room (47rem) on. A link is never smaller than 32 px, and the status is at least 29 px away from the links.
- The mark, in both themes, in two rows at 390 px and in forced colours: seen, and the link does not move.

## Real packs

- The 20 packs of Open Packs v0.8.0, 1,065 files, checksums of the archives compared with the index. Each was opened in the browser, `pack_version` changed, saved, and compared with Python's `tarfile`: that value differs and `pack-manifest.yaml` is left out, nothing else, and whether a file can be executed is the same.
- Charter 0.3.0, through the host, with `foundation` and `testing` registered: the saved `java` is accepted in a dry run (`succeeded`, version 99.0.0), and Charter holds no `java` afterwards.

## Second round, after the reviews

Written against the first round of this work; each failed on the assertion it is about.

| Test | Failed with |
|---|---|
| says of what changed after a save that it is not in the file, before anything is lost | no sentence "Later changes in 1 file are not in it." |
| says what it handed over, what is missing in it, and what comes next | the old sentence in the notice |
| does not say that the manifest is missing when it is not | "I have the file" offered for a file without a change |
| replaces a draft of which the person only said, while the archive was read, that they have the file | `expected false to be true` |
| gives no path to a pattern that would look for its end from every slash | the path of 4,002 characters is among the texts given to a pattern |

The last one took the place of a test that saw the fault by its time only: 69 s in Node with the pattern, half a second without. In Chromium the engine does not search anew, so there the fault costs nothing. The sentence on a gzip in several parts was changed together with its test and not seen red.

Four lines were taken out again to see that something notices. In the first round nothing did.

| Taken out | Test that fails |
|---|---|
| the focus after "Hide this" | takes the word of the person that they have the file, and says from when it is |
| the focus after "I have the file" | the same |
| "I have the file" on the first page of the drafts | says of what changed after a save that it is not in the file, before anything is lost |
| the order of the groups | groups files by the folder of the pack they are in, those in none first |

## Third round

`doubts a second file beside one the person has, also when it is as the pack was opened` was written for code that was right already, so it was seen to fail with each of two lines changed: the doubt taken out of the line under the heading, and the second file compared with what was opened in place of the confirmed file. Before, no test noticed either.

The real packs were opened, changed, saved and compared once more after the last round, with the same result.

## On the new `main` (`ab9e26a0`)

| Check | Seen to fail |
|---|---|
| "nothing widens a draft", text at 200% | 371 px needed at 320 px; "Discard…" and "Go on with this draft" ended past the margin |
| the same with wider letter spacing | 438 px; once the buttons wrapped, 327 px, from the name of `pack-manifest.yaml` |
| "Save as a file" keeps the focus | the focus was gone once the button was disabled |
| who left while an archive was read stays where they went (now without a fixed wait) | with the check of leaving taken out |
| the link of the shown file leads to its text | with the link leading nowhere |
| on a wide window nothing in the bar breaks inside | with the full padding of the links from `47rem`: "Pack Composer" 48 px high in place of 24 |
