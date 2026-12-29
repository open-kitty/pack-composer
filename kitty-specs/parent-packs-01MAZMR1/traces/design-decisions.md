# Tracer: design-decisions

One entry per finding: `YYYY-MM-DD · actor · <text>`.

---

2026-12-29 · claude · Three decisions deferred to the operator: direction, following the index's dependency names, recognising ids in Charter's sentence.
2026-12-29 · claude · The page says "builds on" and not "parent": Charter's `parent_pack` is another field.
2026-12-29 · claude · A run only creates, except for the wanted pack itself, so a held pack somebody relies on is never replaced as a side effect.
2026-12-29 · claude · What a row says and what is sent come from one function; a list never replaces another pack that holds the id.
