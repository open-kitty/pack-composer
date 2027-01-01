---
affected_files: []
cycle_number: 1
mission_slug: keep-draft-work-01MB6JKS
reproduction_command:
reviewed_at: '2026-12-31T17:59:37Z'
reviewer_agent: claude-reviewer
wp_id: WP01
---

# Review of WP01: changes requested

The rule itself holds. In no order that was tried does the tab close, or the draft go, without a question while a change is in no file the person said they have. Two things must change.

## Must change

**Issue 1: the page no longer says that something changed after the file was handed over, and the question before discarding misleads because of that.** (FR-003, story 1 scenario 8, story 3)
`web-ui/src/app/features/charter/organisms/draft-bar.ts`: `standing`, `lossOf`, and the notice.

Change a text, save, and look at the page. Then change the same text again and look again. The line under the heading, the notice and both questions (discard, open another) are word for word the same:

> 1 file changed and not saved. The browser was handed a file at 17:48:21, but you have not said that you have it. That change will be gone.

A person who sees that file among their downloads takes this for the only doubt, discards, and loses the later change. Here the page does know: the later change is not in the file that was handed over. Before this work package it said so ("1 file changed since the browser was handed the file at …, 1 since you opened it"). The test that held this in `drafts.spec.ts` was removed and nothing took its place, which NFR-002 does not allow.

The same gap in a second order: save without a change, then change a text. The notice says "Until you say that you have it, your changes count as not saved", and offers "I have the file", although no change is in that file and saying so changes nothing.

To fix: compare the draft with `handedOver.contents` as well, and say in the line under the heading and in both questions when something changed since the file was handed over. Do not let the notice promise that the word of the person covers it. Add a test for save, change again, and the question.

**Issue 2: two behaviours of T001 have no test that fails without them.** (NFR-001, PC-009)

- *Focus after "I have the file" and "Hide this".* With `this.focusHeading()` taken out of `have()` or of `hide()` in `draft-bar.ts`, all 99 focused tests pass. The heading still has the focus from opening the draft, because `click()` in the test does not move it. With `button(…).focus()` before the click, the test fails without the product line in `have()`, as it should.
- *"I have the file" on the first page of the drafts.* With `(confirmed)="state.confirmFile()"` taken out of `drafts.page.ts`, all tests pass, and the button there would close nothing and save nothing.

## Notes, not required

1. `draft-files.spec.ts`, "those in none first": passes without the sorting in `groupsOf`, because `README.md` sorts before every folder of the sample. A draft whose only top file is `pack.yaml` would show it.
2. No test holds the sentence "Until you say that you have it …", the dot of the mark, or 50rem. The last two were looked at in a browser only.
3. T006 asks for axe on a draft that the person has. `accessibility.spec.ts` does not press "I have the file". Checked by hand in both themes: no violations.
4. "They no longer fit" is said of the manifest without reading it. If the changed file is not listed in it, the checksums still fit. The earlier "may no longer fit" was safer, but the specification asks for this wording.
5. `plan.md` and T001 call the field `Draft.has`; the code has `Draft.confirmed`.
6. "I have the file" does not say which file it means. If a second save ends just as the person presses it for the first, the word counts for the second. Passing the file along with the word would close this.
7. After "Hide this" or a failed save the page still says that the person has not said that they have the file, but offers no way to say it short of saving again.
8. `app.spec.ts` imports from the same testing folder twice.

## Checklist

1. Dead code: PASS. 2. Synthetic fixture: PASS. 3. Silent empty return: PASS (`confirmFile` without a file does nothing, which is right). 4. Coverage of requirements: FAIL for FR-003 (issue 1). FR-005 and FR-010 have no unit test; checked in a browser and by reading. 5. Frozen surface: N/A. 6. Locked decision: PASS. 7. Shared files: N/A, one work package. 8. Production fragility: PASS.

## What was run

Web UI unit tests: 753 passed. Build: no warning. axe on the drafts pages: 4 passed. In Chromium: closing the tab in five orders, focus after each button, and the bar at every 20th pixel from 300 to 1000 with one status. Not checked: the host tests, the other browser checks, forced colours, other browsers, the real packs, and Charter.
