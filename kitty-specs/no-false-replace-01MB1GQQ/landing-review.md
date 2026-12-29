# Landing review

Each pass by fresh reviewers over the whole difference to `claude/18-registration-display`, as a maintainer would read it.

## First pass (code lens, words lens)

Findings and dispositions: `research.md`, "Landing pass". The words lens then took a **second look** at the folds and at the notice, which had been worded again after WP01 was approved. It approved both for WP01; its three small points about the record are folded.

## Second pass (one reviewer, after the operator's decision and the folded history)

Verdict: land after the folds; no wrong behaviour found. Confirmed: both branches have the same tree, the Spec Kitty setup files are unchanged, 171 web and 20 host tests pass, and the checks of the fork are green.

| Finding | Disposition |
|---|---|
| A test asserts that the notice lacks "it is another pack", words the page no longer uses, so it cannot fail | Folded: it looks for the real words, and fails when the sentence is moved out of its condition |
| The record is not exact about an index that lists one name twice | Folded: `research.md`, what is older and what is new |
| Step 3 for pull request 40 also withholds "Ask Charter for … alone" when only another entry is taken | Folded: that button stays |
| `review-cycle-1.md` says only "Approved"; the acceptance notes say "TODO" | Folded |

Not verified in this pass: no running Charter, no browser and no axe; the trial merge was not repeated. The earlier results for these are in `research.md`. The folds of this pass change one assertion and the record, nothing the page shows.
