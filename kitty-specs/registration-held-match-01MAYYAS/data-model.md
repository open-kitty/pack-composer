# Data model

- **HeldPack**: a pack of the offering and the revision read for it (null when unreadable). Unchanged.
- **HeldMatch**: how one index entry compares with the holdings: `same` (with whether the identity was compared, and other ids holding the same pack), `other` (with the pack found elsewhere, if any), `elsewhere`, `none`.
- **Refused**: gains `retryAfter`, the header as Charter sent it. Invariant: the problem stays unchanged.
