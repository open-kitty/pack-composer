# Implementation Plan: Registration display: held packs by identity, and Retry-After

**Branch**: `claude/mission-18-registration-display` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

## Summary

`RegistrationState` compares each index entry with the holdings by id and by descriptor id and exposes one match per entry; the index table renders it. The precondition stays keyed on the pack id. The offering and its revisions are read as one answer. The HTTP adapter keeps `Retry-After` on a refusal, and the problem view says it for the three kinds of write.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (web UI); Node.js 22 (host)
**Primary Dependencies**: Angular signals and resources, RxJS, Spartan helm; none added
**Storage**: N/A
**Testing**: `ng test` (Vitest) for the web UI, `node --test` for the host; each behaviour shown red first
**Target Platform**: Current browsers, served by the loopback host
**Project Type**: web
**Performance Goals**: No extra request per row; one revision read per held pack per offering answer, as at first load
**Constraints**: Architecture rules of `docs/architecture.md`; organisms import only types from `state/` and `data-access/`
**Scale/Scope**: One page, one shared problem view, one adapter

## Charter Check

`charter.md` adds no policy of its own; `AGENT.md`, `web-ui/AGENTS.md` and `docs/architecture.md` bind. No violation: Charter still decides, nothing is stored, words are Charter's.

## Project Structure

```
docs/architecture.md                                   # the registration and refusal rules
host/test/host.test.mjs                                # Retry-After passes through
web-ui/src/app/features/charter/
├── data-access/result.ts, charter-http.adapter.ts     # Refused carries retryAfter
├── state/registration.state.ts                        # matches; revisions follow the offering
├── state/activation-editor.ts                         # WriteOutcome carries retryAfter
├── organisms/index-table.ts                           # renders a match
├── organisms/registration-form.ts                     # warning shows the held descriptor id
├── organisms/problem-view.ts, registration-status.ts, write-outcome.ts
├── pages/registration.page.ts, new-activation.page.ts
└── testing/fixture-charter-port.ts                    # index entries gain descriptor ids
```

**Structure Decision**: Existing files only; no new module.

## Design

| Holdings against entry (name N, descriptor D) | Match | Row says | Row offers |
|---|---|---|---|
| N holds D | `same` | version, state, revision; other ids holding D, if any | Preview, Replace |
| N holds X, D not held | `other` | another pack holds this id; both descriptor ids | Preview, Replace (Charter refuses) |
| N holds X, M holds D | `other`, also elsewhere | the above, and "held as M" | Preview, Replace (Charter refuses) |
| N free, M (one or more) holds D | `elsewhere` | held as M | Preview, Register (`If-None-Match: *`) |
| neither | `none` | not held | Preview, Register |
| N held, entry without D | `same`, not compared | as `same`, plus "identity not compared" | Preview, Replace |

`preconditionFor(packId, held)` is unchanged: Charter judges both headers against what is stored under the target id.

One resource reads the holdings: the offering, then each pack's revision. Reading it again keeps the previous answer on screen, marked as refreshing, and `canSubmit` and `submit()` hold back until the new one is in. Two chained resources used to suppress the second read when the list of ids had not changed.

A registration whose status ends `refused` with a 412 problem is stale like a 412 at the request.

`Retry-After`: `^\d+$`, or an IMF-fixdate checked by pattern, shown as sent; anything else is left out. It is carried on `Refused`, beside the unchanged problem, and never for the host's own refusals. No timer, no retry.

## Implementation Concern Map

### IC-01 - Held match

- **Purpose**: Say which pack Charter holds, and leave the refusal of another pack to Charter.
- **Relevant requirements**: FR-001, FR-002, FR-002a, FR-003, FR-004, FR-005, FR-006, FR-006a
- **Affected surfaces**: `state/registration.state.ts`, `organisms/index-table.ts`, `pages/registration.page.ts`, `testing/fixture-charter-port.ts`
- **Sequencing/depends-on**: none
- **Risks**: Keying the precondition on the descriptor id would name a revision of another pack.

### IC-02 - Retry-After

- **Purpose**: Show how long Charter asks to wait.
- **Relevant requirements**: FR-007, FR-008, FR-009
- **Affected surfaces**: `data-access/`, `state/activation-editor.ts`, `organisms/problem-view.ts` and its three users, host test
- **Sequencing/depends-on**: none
- **Risks**: Date parsing in browsers accepts nonsense, so only the pattern decides.
