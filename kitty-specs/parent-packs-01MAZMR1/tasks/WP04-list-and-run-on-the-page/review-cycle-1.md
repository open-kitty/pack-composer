---
affected_files: []
cycle_number: 1
mission_slug: parent-packs-01MAZMR1
reproduction_command:
reviewed_at: '2026-12-29T02:56:25Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP04
---

# WP04, review 1: rejected

Two reviewers: B in the browser, F on requests, words and tests. All paths below `web-ui/src/app/features/charter/`.

## Blocking

- **F1. A double click can register or replace another pack.** The list pushes the index table down, and the second click lands on another row's button (seen at 1280 x 1400: `foundation` held, double click on "Register with 1 other…" of `rust`, `foundation` replaced). Once the page scrolls to the list (B1), the second click can also land on "Register these n packs" or "Ask Charter for … alone". Every button that sends or opens ignores the second click of a double click (`detail` above 1), in the table and in the panel, by one rule in one place if that is simple. Keyboard presses have `detail` 0. Tests in the page spec, and the double click tried in the browser at several heights, on several rows.
- **B1. With the mouse, opening a list shows nothing.** Opening, closing and "Show what is still missing" scroll to where the focus goes for everybody; agreeing stays as it is. `spec.md` NFR-001 and `plan.md` now say so.
- **B2. "Show what is still missing" never tells a screen reader what came out.** Say the list's heading once it is there, or why it could not be read. NFR-002 now says so.
- **B3. At 320 px the table of a run scrolls sideways and cannot be reached with the keyboard** (axe: `scrollable-region-focusable`). Make the container focusable, with a name.
- **B4. The sticky header can cover the focused heading.** `scroll-mt-*` on the headings that take the focus, `organisms/registration-status.ts` included.
- **F2.** "No pack was registered. foundation may or may not be registered." contradicts itself.
- **F3.** "Somebody else registered foundation" is said when it can have been this page's own earlier request without an answer.
- **F4.** "The next pack is sent when Charter says this one succeeded" stands beside "no other pack is sent" after a stop, and at the last pack, where no pack follows.
- **F5.** "Ask Charter for … alone" for a taken id: the refusal reads as if Charter's copy had changed. Say that another pack holds the id and that asking again gives the same.

## With it

- **F6.** After no answer to a replacement, the next list claims "still to be replaced". That is not known.
- **F7.** A pack refused with 412 reads "not held" at the end, although the text says that it was registered meanwhile. "not known".
- **F8.** `pack_dependency_unknown` with a pack that is in no index: asking again cannot help; a sentence of its own.
- **F9.** Headings and closing sentences for several wanted packs (WP05 uses them): name only packs that will be sent, or a neutral heading; "it" is wrong for several.
- **F10.** Following that breaks off after acceptance reads "stopped following after ten minutes". Move the repair (`withEnd`) from the state into `registrationRun`, where the pack states are built.
- **F11.** "Charter holds something else by now" is also said when only a revision could not be read. Say that the list changed, without a cause.
- **F12.** The note "Charter may still be finishing it" is lost after any other run. Drop a pack from it only when that pack succeeds or is refused.
- **B5.** Rows without a row header: `<th scope="row">` for the pack's cell in the list.
- **B6.** A long pointer in `organisms/problem-view.ts` makes the page scroll sideways: `break-all`.
- **Tests that are missing** (code broken on purpose, no test noticed): the index half of `unread` and `rereadUnread`; the `run.end` guard of `showMissing`; the "changed" flag that stays set; `openList` clearing the old single registration; in the words: "replaced" against "registered" and "a pack" against "packs" in the heading, "Replace X" alone on the button, "X is registered" for a run of one, "are"/"them" for several, `pack_dependency_out_of_range` as the problem's own code, the completed sentence with a pack in no index, the note while status reads go unanswered.
- One constant for the sentence on activations that is written out twice.

## Accepted

- B7: nothing on the page reads Charter again while a list is open, so the "list changed" sentence is only reached if a later change adds that.
- The header at 320 px, the inactive tab's contrast, the "Connection status" name and the focus ring in forced colours are older than this mission.
