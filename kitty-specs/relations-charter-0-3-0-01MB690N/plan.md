# Implementation Plan: Relations with Charter 0.3.0

**Branch**: `claude/round-2-39` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/relations-charter-0-3-0-01MB690N/spec.md`

## Summary

The way from a node to its page reads `meta` as well. The page says when the graph is partial, and claims "no title matches" only when each title was placed. The browser checks get a sound way to look at what a page loads, and take in the top bar, which fits now. Tests that repeat another go.

## Technical Context

**Language/Version**: TypeScript 6.0 with Angular 22.1
**Primary Dependencies**: none added
**Storage**: N/A
**Testing**: Vitest 4 through `ng test`; Playwright with axe in Chromium (`npm run test:a11y`)
**Target Platform**: browser UI
**Project Type**: web
**Performance Goals**: no further request to Charter
**Constraints**: answers of older services keep working; the read of `meta` belongs to `claude/charter-0-3-0`
**Scale/Scope**: about 8 product files, 1 document, recorded answers and tests

## Charter Check

- PC-001, PC-002: `completeness` is shown as Charter says it. No relation is derived.
- PC-003: a partial answer is no longer shown as a whole one, and "none" is claimed only of what was looked through.
- PC-006: the rules are in `state/`; the page and its parts show them.
- PC-007: axe on the new state, in both themes, wide and narrow.
- PC-009, PC-010: red-first tests; `docs/architecture.md` in the same commit.

No violations.

## Design

| Point | Change | Not chosen |
|---|---|---|
| Page of a node | `pageOf` reads `meta` (its path must end in `/meta`), else `effective-artifact` | The id out of the URN: the graph names some kinds differently, and a URN is not said to lead anywhere |
| Titles without a node | A status of its own, `gaps`, with its own words. Also when a page of titles is partial | Placing them by URN: guesses |
| Partial graph | A notice beside the one on answers of two moments, so also with an empty list | Words inside the list only: a node looks as whole as the list |
| Offering | `completeness` in the model; nothing new on the page, which lists each refusal | A second notice that says what the list of refusals says |
| Scripts of a page | After the network is quiet the page itself fetches the scripts it has loaded, before the next page is opened | A listener for answers: their text is gone when the next page opens, which was the fault |
| Hidden focus | The free place begins at the top of the window when the bar has scrolled away | |

## Project Structure

### Documentation (this mission)

```
kitty-specs/relations-charter-0-3-0-01MB690N/
├── spec.md, plan.md, research.md, tasks.md, red-proof.md, review.md
└── traces/
```

What Charter answers is in `research.md`; there is no `contracts/` and no `data-model.md`.

### Source Code (repository root)

```
docs/architecture.md
web-ui/e2e/relations.spec.ts
web-ui/src/app/features/charter/
├── data-access/{graph,charter}.models.ts
├── state/{relations,relations.state}.ts
├── organisms/{node-list,pack-picture.spec}.ts
├── pages/{relations,offering}.page.ts and their specs
└── testing/fixture-graphs.ts, testing/recorded/
```

**Structure Decision**: every change sits in the files the pull request added, but for `completeness` in `charter.models.ts`.

## Implementation Concern Map

### IC-01 — The page says what Charter 0.3.0 says

- **Relevant requirements**: FR-001 to FR-005
- **Affected surfaces**: data-access, state, organisms, pages, recorded answers
- **Sequencing/depends-on**: none

### IC-02 — The checks fail only for a fault

- **Relevant requirements**: NFR-001, NFR-003, NFR-004
- **Affected surfaces**: `web-ui/e2e/relations.spec.ts`, specs of the pages
- **Sequencing/depends-on**: none
- **Risks**: a test that goes takes away the only look at something. Each is broken first.
