# Tracer: approach

One entry per finding: `YYYY-MM-DD · actor · <text>`.

---

2026-12-29 · claude · Grounded: the need of the issue is real on current main; its technical text is not. The addressing it waits for exists for packs in the index (descriptor id, archive, digest) and not for others.
2026-12-29 · claude · Ran the released Charter rc.10 instead of trusting its contract. Two things no document said: the latest Open Packs is refused by it, and a family with exact pins cannot be upgraded by registering.
2026-12-29 · claude · Spec squad (two fresh reviewers): 20 findings, 19 folded, 1 declined with a reason; the table is in research.md. The two that mattered most: the precondition has to be fixed at the press, and a refused status read is not a refused registration.
2026-12-29 · claude · Plan squad (two fresh reviewers): both said revise, all findings folded. Both found on their own that the list and the precondition came from two functions that disagree when another pack holds the id.
2026-12-29 · claude · The rulings of 24 December reached the design after its reviews and are cited in the spec, decided and candidate apart. One point is open and says so: whether following depends_on is resolution logic.
2026-12-29 · claude · Two more reviews before any code, of the changed plan and of the tasks: 18 findings, all folded, one earlier disposition taken back (names where the index gives no id).
