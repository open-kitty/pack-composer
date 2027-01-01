# Landing pass for step 1 (open, change text, save)

Waiting for the maintainer: the text in `docs/architecture.md` is the proposal from `plan.md` ("With 1"), and the four open points (which format of schemas, where a draft may live, the text itself, what Charter hands out) are not settled. Step 1 needs none of the other three. If the maintainer says no to the text, step 1 does not land as it is.

## What was checked

| Check | Result |
|---|---|
| Web suite, host suite, production build | 182 and 20 tests pass; no budget warning; first load 676.3 kB (it warns at 700), and no other page loads the drafts' code |
| All 19 archives of Open Packs, opened, `pack_version` changed, saved, read with another tar program | in each, `pack.yaml` differs in that value only, the manifest is left out, all else is the same, the executable bit too |
| Time to open and save | about 0.2 seconds each for the largest pack |
| A saved `java` with a new version, dry run on Charter 0.2.0-rc.10 | accepted as a replacement |
| An archive of 28 MB that unpacks to 6 GB; a path 100,000 folders deep | refused in half a second; the page's process stays under 260 MB, where it took 6.4 GB before |
| axe, both themes, 320 and 1280 px: start, refusal, draft, saved, dialog | nothing on these pages; the badge in the top bar is known and mended on another branch |
| 320 px | the pages do not scroll sideways; the top bar of `main` does, which another branch mends |
| Reload with unsaved changes | the browser asks |
| Packing or unpacking made to fail in the browser | said on the page and in the status line, each time anew; the draft stays |

## What the reviews found

Two fresh reviewers looked at correctness and at accessibility, three times each, and both approve. The first approved WP01 before the last commit of code ("say when another draft takes the place of the open one"); the second read that commit for correctness too. All of this is mended:

- A small archive could fill the memory or freeze the tab, and an open draft with it. It is unpacked bit by bit now, and paths have Charter's own limit.
- An archive that opened slowly could replace a draft changed meanwhile, or pull the person off another page.
- A file the browser cannot read was refused without a word. A second save in the same minute was silent. A refusal was announced as an old save.
- The top bar covered what had the focus. Files beside the pack's folder could be lost. A byte order mark in a name was dropped.
- A draft that took the place of the open one was not announced, took the focus away, and undo could have brought the old text into it.
- Smaller ones: history filled by the arrow keys, news that stayed, long lists of empty folders, a sentence on the Register page.

Own finding: Charter minds the manifest only when a file it lists changed, not for `pack.yaml`. The page said more than that; page, spec and research are corrected.

A fresh landing reviewer then read the whole step and found what the two had not. This is folded, too:

- A save that failed in the browser was silent, and so was an unforeseen failure while opening. Both are said now, with the time for a save, so that a second failure is announced as well.
- A draft that had grown past 32 MiB was saved, though neither this page nor Charter would open the result. It is refused before saving, by the limits that opening has.
- The record said "twice each" in one place and "three times each" in another, and the acceptance matrix held only placeholders.

The first of the two reviewers read the code of these folds, asked for the time in the message and for tests of four lines that had none, and approves the result.

The trial merges below were made before these folds. They touch only files that step 1 adds.

Accepted, both rare and small: in a file with two kinds of line ends, a deleted line with the unusual one gets the usual one when it is undone after another change; a text of nothing but line ends just under 1 MiB takes long to show.

`app.spec.ts` lists the links of the top bar, so it names the new one. `testing/index.ts` exports the archives for tests. The draft's parts are imported from their own files and not through the shared `index.ts`, because each page would load them otherwise.

## Together with the other open branches

Step 1 starts from `main`. In trial merges with every open branch the tests pass: with each of the branches on explorer fixes, mission types, no false replace, delete unreadable, registration display, unlisted roots, focus after retry, reread after change and Markdown alone, and with thirteen branches at once (1197 tests).

| Where it conflicts | What to do |
|---|---|
| `README.md`, bullet "Register packs" (registration display, parent packs, no false replace) | take theirs, end it with "Removing packs is not offered.", keep the bullet on drafts |
| `README.md`, notes at the end (https allowlist) | keep both |
| `registration.page.ts`, imports (the same three) | take theirs and add `RouterLink` to both lists |
| `docs/architecture.md` (several) | keep both sides; "Pages communicate through the URL. The pages of the drafts area also share the draft." stays one sentence after the other |
| `testing/index.ts` (graph view) | keep both exports |

Whoever lands second with the axe checks adds `research/axe-check.patch`: that run demands an entry for every route. With it all checks pass in both themes.

With the narrower top bar: "Drafts" is a fifth link, and one row now needs 49.2rem with the longest status (measured in Chromium), not 45.2. Its limit of 46rem should become 50rem, everywhere it stands. A window of 768 px then has two rows.
