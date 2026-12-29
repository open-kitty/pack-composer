# Tracer: approach

One entry per finding: `YYYY-MM-DD · actor · <text>`.

---

2026-12-28 · claude · Grounded on Charter's contract and source: preconditions are judged against the pack id; a replace keeps the descriptor id (validation_failed), and a new pack may not take a stored descriptor id (registration_conflict).
2026-12-28 · claude · Checked end to end with a locally built Charter, the host and the built page in a browser: all row kinds, a real 412 followed by the new revision, a real 422 and 409, and a real 503 with Retry-After. axe reports the same two findings before and after, both outside this change.
2026-12-28 · claude · Landing pass after consolidation: review findings folded on top (the `(landing)` commits), then regrouped into four commits on the pull request branch with an identical tree. Added to the scope: the page says why held packs cannot be read and offers to read again. Deferred: packs listed only in refusedClosures. Declined: guarding against a second request while one is followed (documented behaviour), duplicate names in one index.
2026-12-28 · claude · Second landing pass, on the open pull request. Packs named only in `refusedClosures` are now in scope, against the earlier deferral: tried on a real Charter, `GET /packs/{root}` still answers with the revision, so such a pack is shown as held, with the reason, and can be replaced at that revision. Focus moves to the registration's status when the pressed button is disabled. Still declined: a guard against a second request in the moment before the page renders.
