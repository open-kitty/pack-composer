---
affected_files: []
cycle_number: 2
mission_slug: keep-draft-work-01MB6JKS
reproduction_command:
reviewed_at: '2026-12-31T18:16:55Z'
reviewer_agent: claude-reviewer
wp_id: WP01
---

# Second review of WP01: changes requested

Both points of the first review are settled: the page and both questions now say that a later change is not in the file, and each line that nothing noticed before has a test that fails without it. No order was found in which work goes without a question. The second round brought in two new points that go against rules this repository or this mission has written down. Both are small.

## Must change

**Issue 1: an organism now uses values from `draft/`, which the table of layers rules out.** (FR-010, PC-006)
`web-ui/src/app/features/charter/organisms/draft-bar.ts:6` imports `changedSince` and `fileInDoubt` as values. `docs/architecture.md:36` says of `draft/`: "`state/` may use it, organisms its types only". Before this round no organism imported a value from `draft/`, `state/` or `data-access/`; this is the only one that does. The document was not changed.

To fix: let `DraftState` work out the file in doubt and the number of later changes, next to `unsaved`, and hand both to the bar and to `lossOf`. If the rule is to change instead, that is a decision for the operator, and it belongs in `docs/architecture.md` in the same commit.

**Issue 2: a new test for slow archives measures time.** (FR-011: "the test for slow archives to count work, not time")
`web-ui/src/app/features/charter/draft/tar.spec.ts`, "reads folders in no time, however many slashes one path has inside it", tells the fault only by the limit of 30 seconds. The claim in the red proof is right: with the pattern put back it took 67 s here, and without it 0.45 s, so it will hardly fail by chance. But on a computer somewhat more than twice as fast the fault would pass, and the requirement says that no test depends on the clock.

To fix: count work, or have the exception to FR-011 agreed and written into the specification with its reason.

## Should be added in the same round

**Issue 3: what the page says after a first file is confirmed and a second is not has no test.** (NFR-001, story 1 scenario 9)

- `draft-bar.ts`, `standing`: with `${this.doubt()}` taken out of the line for a draft with a confirmed file, all 102 focused tests pass. In a browser the line is right.
- `draft-files.ts`, `fileInDoubt`: with the comparison made against what was opened only, not against the confirmed file, all 102 pass. Then a person who confirmed a changed file, typed the change back and saved again would never be offered "I have the file".

One test for confirm, change back, save, change again would hold both.

## On the notes that were not taken over

Agreed on all three. Of note 6: the button shows the newer file by the time the press counts, so passing the file along changes nothing. Note 4 follows the specification, and note 7 is a choice.

## Checklist

1. Dead code: PASS. 2. Synthetic fixture: PASS. 3. Silent empty return: PASS. 4. Coverage of requirements: FAIL for FR-010 (issue 1) and FR-011 (issue 2). 5. Frozen surface: N/A. 6. Locked decision: PASS. 7. Shared files: N/A. 8. Production fragility: PASS.

## What was run

Web UI unit tests: 756 passed. Build: no warning. axe on the drafts pages: 4 passed. In Chromium: closing the tab in five orders, focus after each button, the new sentences, a gzip in two parts (refused with the new sentence), and the bar at 20 widths from 320 to 1000 with six words for the status, "Charter 0.10.0-rc.10" among them: one row from 740 px on, sticky from 752 px on, nothing over anything. Not checked: the host tests, the other browser checks, a scrollbar that takes room, forced colours, other browsers, the real packs, and Charter.
