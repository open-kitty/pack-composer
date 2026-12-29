# Research

- **Decision**: Keep the precondition on the pack id. **Rationale**: Charter's contract applies `If-Match` and `If-None-Match: *` "to the target packId"; its service compares them with the revision stored under that id. **Alternatives**: keying on the descriptor id names the revision of a pack stored elsewhere, and is refused 412.
- **Decision** (operator): warn and leave the replace enabled. **Rationale**: Charter refuses it (`validation_failed`: "a replace keeps the pack_id"), and the page does not predict whether Charter will allow a write. **Alternatives**: withhold the button (first built, then rejected).
- **Decision**: Read `Retry-After` in the adapter and carry it beside the problem. **Rationale**: the problem is Charter's body, unchanged. The host already forwards the header. **Alternatives**: adding a member to the problem would alter Charter's words.
- **Finding**: Charter sends `Retry-After` in whole seconds on refused writes: registrations, per-artifact writes and activation writes. The status of an accepted registration has no such member.
- **Finding**: The index writer always sets `name` to the pack's declared name and `descriptor_pack_id` to its `pack_id`, and fails on duplicates of either.
- **Finding**: Asset URL and digest: no defect. The digest is checked by Charter, and the host allowlist applies.

## Squad after the spec (contract lens, UI lens): dispositions

| Finding | Disposition |
|---|---|
| A 412 inside the accepted job is not treated as stale | Folded: FR-006a |
| Revisions reload could blank the rows or send old revisions | Folded: one resource, sending held back while refreshing |
| Disabled button hides its reason from keyboard users | Settled otherwise: the operator keeps the button enabled |
| Own-pack form matches by id only | Folded: FR-002a shows the held descriptor id |
| Date and number grammar, wording, clock | Folded: strict patterns, value as sent, past tense |
| Offer when held under another id | Decided: Register stays, create-only; it can replace nothing and Charter answers |
| Declared name as a third key | Named limit; Charter's refusal says which pack |
| Identity and revision come from two reads | Accepted: Charter compares the identity again before any replacement |
| No "read again" for a withheld row; stale notice not cleared or announced after the read | Existing behaviour, left; noted for the maintainer |
| A delay on a 503 without a problem body | Left: such an answer is not Charter's and is shown as unavailable |
