# Landing review

## On `main` `ab9e26a0`

A new agent, which wrote none of it, read the whole branch against `main` in its own copy.

**Result: land**, for the product files, tests and docs as of `1f33a6d3`. The look before, at `51e68281`, said "do not land yet", for the first finding. It found no defect in the product code.

| Finding | Now |
|---|---|
| The test "leads from the link of the shown file to its text" could no longer fail after a rewording: the link and the heading read the same | it also asks that the focus has left the link, and fails without the code it guards |
| The docs listed a file that is no archive both as checked and as not checked | they say which page is meant |
| An unclear sentence on the focus of "Save as a file" | said plainly |
| No test held that the links of the bar get their full padding back only from `50rem` | on a wide window nothing in the bar may become higher with a longer status |
| A class without effect on one note | removed |
| The docs did not name all that a saved draft leaves out | they do |

**Left as they are, known:**

- After "Hide this", a person can say that they have that file only by saving again. Until then the draft counts as not saved, so nothing is lost.
- No test holds the exact limit of `47rem` from which the bar is one row. They start at 768 px.

It broke the code in some twenty places, and looked at undo, at the question before a reload, and at a download under the host's security policy. Not checked by it: other browsers, a screen reader, a live Charter, the real packs, Windows and macOS, and the build of the documentation site.

**After it:** #118 and #119 landed on `main` (`b59316f9`) and were merged in. Of the product, only the mark of the open page on the link "Drafts" is new, with two rows in the test of #119. The same reviewer read that merge and the text of the pull request, at `2f213686`: **land**. Nothing was lost in the merge, and both new rows fail without the mark. It found that the text still called the dot in the top bar a commit that can be taken out alone, which later commits have ended; the text no longer says so. All checks ran again on it: 1,071 web UI, 39 host and 290 browser checks pass.

## Before round 2 landed

The whole branch against `main` (`a530d1b7`), read by an agent that wrote none of it and did not review the work package. It ran its own copy, its own scripts and its own checks.

**Result: land**, for the product files as of `ec7032f1`. The two looks before said "land after changes".

## What it found, and what became of it

| Look | Finding | Now |
|---|---|---|
| 1 | A path of many slashes made a small archive take seconds to minutes in Node, not in Chromium | the ends of a path are found by hand |
| 1 | After saving without a change, the notice spoke of "your changes" and offered "I have the file" | it speaks of what is in the file, and offers nothing when no change is in it |
| 1 | A heavy test had the usual limit of 5 s and failed once on a busy machine | limit of 30 s, as the other heavy tests |
| 1 | Confirming while another archive opened was called a change of the draft | the files are compared |
| 1 | A gzip in several parts was called damaged | the page names the form it does not open |
| 1 | No axe check of a draft that the person has | added |
| 2 | The bar took functions from `draft/`, of which it may use the types only | the state works it out and hands it over |
| 2 | The new test for slashes saw the fault by its time only | it looks at what is given to a pattern |
| 2 | The commit of the mark could no longer be taken back alone | it can; the rest builds and passes its tests |

**One limit stays, known:** who presses "I have the file" for one file just as the next one is ready says it of the next one. The button belongs to that one by then.

## What it checked

- Build, 757 web UI, 39 host and 114 browser checks.
- axe of its own at 320 and 1280 px in both themes; keyboard, forced colours, text at 200%.
- The sentences on the page in 13 orders of saving, confirming, typing and typing back.
- The bar in every window from 730 to 830 px beside a scrollbar, with six words for the status.
- Seven faults put in on purpose. A test failed for each.
- No Spec Kitty or repository settings of `main` changed. No machine paths in what is new.

Not checked by it: other browsers, screen readers, real Windows high contrast, a cancelled download, the real packs, and a live Charter. The implementer checked those three, the downloads cancelled by a script; see `red-proof.md`.
