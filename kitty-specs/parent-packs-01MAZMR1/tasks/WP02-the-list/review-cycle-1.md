---
affected_files: []
cycle_number: 1
mission_slug: parent-packs-01MAZMR1
reproduction_command:
reviewed_at: '2026-12-29T01:50:34Z'
reviewer_agent: claude::reviewer-renata
wp_id: WP02
---

# WP02, review 1: rejected

**Blocking**

1. With duplicate names in an index, a list can replace another pack (FR-004). `registrationList` looks the match up by entry name, and the last entry of that name wins. Index `{a, D1}` and `{a, D2}`, Charter holds `a` with `D2`, `D1` wanted: `D1`'s archive goes out with `If-Match` of `D2`'s revision, which Charter cannot refuse. Fix: move the pure `matchHeld` into a small file of its own, used by the page state and the list; call it per entry with what is held; drop the `matches` input and `matchOutsideIndex`, the second copy of the rule. Test: the case above sends `If-None-Match: *`. This touches `registration.state.ts`, a file of WP01.
2. The font draws `==` and `>=` as one sign, so ranges are not shown as published (FR-014). Fix: `font-variant-ligatures: none` on the host of the index table, as in the approved pictures. WP04's list needs the same.

**With it**

3. No test notices when a pack in no index is matched by name although the descriptor ids differ. Test: dependency `gone`/`D-gone` in no index, Charter holds `gone` with `D-x`: action `none`.

**Accepted as it is**

4. Where an index entry lacks an id that a dependency gives, the pack is compared by name only and may be offered as new although Charter holds it under another id. Charter answers 409 and nothing is replaced. No published index has such an entry.
