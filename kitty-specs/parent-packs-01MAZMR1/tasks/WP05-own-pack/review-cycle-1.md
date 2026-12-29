---
affected_files: []
cycle_number: 1
mission_slug: parent-packs-01MAZMR1
reproduction_command:
reviewed_at: '2026-12-29T04:34:03Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP05
---

# WP05, review 1: rejected

All paths below `web-ui/src/app/features/charter/`.

## Blocking

1. **False when another pack is the one that misses something.** Charter judges the whole closure, so a refusal of `acme` can say that `house-rules` depends on `writing` (`research.md` R3). The page then says that `acme` asks for it and that its author is the one to ask. Do not name who asks: "Charter has not said which version is asked for", "Ask whoever wrote the pack that builds on it". Do not read the dependent's name out of the sentence. Test with another pack as the dependent.
2. **No test guards that a list for one's own pack never replaces a held one** (`keepHeld: !!own`).
3. **Focus after closing when the opening button is gone.** The refusal's heading is the better target; `spec.md` NFR-001 says so now.
4. **The end of a real run hides its next steps.** Against a real Charter every pack brings a notice ("Locks added"), and six such blocks stand between the table and "Browse … / Create an activation / Close". The approved picture has them right below the table. Put the buttons and links, after a refusal also the refusal, before the notices, for every end. The fixtures need a notice for every pack, as Charter gives it.

## With it

5. The sentence for `pack_parent_unresolved` in the test is invented. Charter's own: "In the closure rooted at orphan: pack `orphan` (01NZRPH0000000000000000000) names parent_pack `01MHZSSHZNG000000000000000`, which no configured pack declares".
6. `indexUnread` is not needed beside `unread`.
7. Two conditions no test guards: `inHand.end === 'refused'` in the state, `this.state.own() &&` in the page.
8. `state/registration-follow.spec.ts` looks for the refusal's title by `h3`. `claude/15-axe-checks` makes it an `h2`, and four tests fail once both are merged. Look for the title whatever its level.

## Accepted

- An own pack with the name of a listed one; a held pack without a descriptor id: both rare, nothing wrong is sent.
- Closing the list draws the refusal again, after the run; the old refusal then stands alone, and the run's closing sentence has said what to do.
- "Ask Charter for … alone" replaces the refusal on the screen; the form keeps everything.
- Older than this mission: after switching the source and back, the file field looks empty while the form still holds the file.
