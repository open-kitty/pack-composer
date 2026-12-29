# Implementation Plan: No offer to replace a pack that is another pack

**Branch**: `claude/mission-no-false-replace` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

On a row of the index whose match is `other`, the table leaves out the write button and says what the person can do. Preview stays. The notice of the own-pack form says that the held pack is replaced only if Charter accepts the person's pack, and how to compare the ids. No state, port or host code changes.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (web UI)
**Primary Dependencies**: none added
**Storage**: N/A
**Testing**: `ng test` (Vitest); each behaviour shown red first; the built page against a running Charter rc.10
**Target Platform**: Current browsers, served by the loopback host
**Project Type**: web
**Performance Goals**: No extra request
**Constraints**: `docs/architecture.md`; small enough to merge easily with pull request 40
**Scale/Scope**: One table, one notice

## Charter Check

Is it within the rules to withhold an action because the page compared two ids?

- **What the rules forbid** (`docs/architecture.md`, PC-001): predicting whether Charter will allow a write, and copying its rules. "The page offers select or unselect, exclude or reactivate, by what the stored document lists; it does not predict whether Charter will allow it."
- **What this does**: it chooses which intention a row offers from facts the page already shows, as that sentence describes. "Replace" on a row means "put this release in place of the one held". Where both ids are there and differ, the held pack is not an earlier release of this pack, so the word is untrue. The page already said so ("another pack holds this id") and offered the opposite next to it.
- **The strongest objection**: the button goes because Charter refuses, which is a pre-check in disguise. The test is a row Charter refuses too: a pack held under another id. It keeps "Register", because that word is true there. Only a word that the page itself shows to be untrue goes.
- **What would be against the rules**: withholding Preview, or a sentence such as "Charter refuses to replace another pack". Both would put the page's guess in the place of Charter's answer.
- **If a later Charter allows such a replacement**: nothing on the page becomes untrue, because the row does not say how Charter answers one. The row does rely on Charter's API offering removal, as rc.10 does. Preview asks Charter and shows the new answer. The own-pack form can still send the pack at the held revision.
- **Decided**: on 2026-12-28 the operator was offered "Say so, withhold register, keep preview", which is this plan, and chose to keep the button, because "the page does not predict whether Charter will allow a write" (`01MAYYCCXQ1JSYBWDTGEWYAPG7`). Then issue #42 reported the offer as a bug. PC-014 leaves that to the operator, who on 2026-12-29 decided to remove "Replace" and keep Preview (`01MB1GTT2PAB9V4B6XARZWG7B9`). `docs/architecture.md` says that the row "still leaves the decision to Charter"; that sentence changes with the code.

## Project Structure

```
README.md                                              # what the row offers; removal is Charter's
docs/architecture.md                                   # what the row offers, and why
web-ui/src/app/features/charter/
├── organisms/index-table.ts                           # no write button on `other`; what can be done
├── organisms/registration-form.ts                     # the notice promises nothing, and says how to compare
└── pages/registration.spec.ts
```

**Structure Decision**: Existing files only.

## Design

| Match | Row says | Row offers |
|---|---|---|
| `other` | as before, then the words below | Preview |
| every other | as before | as before |

Words of the row, after the two descriptor ids:

> No replacement is offered here. Preview asks Charter how it would answer a replacement. The other pack can be removed through Charter's API, not here, if Charter allows it.

The second sentence is left out where Preview would send nothing: the held revision could not be read, or the index names no address for archives. The Preview button of the row is described by these words (`aria-describedby`).

Notice of the form (changed parts):

> Registering replaces it whole, **if Charter accepts your pack,** and only if it is still at revision …. The held pack has descriptor id … **(pack_id in its pack.yaml). If your pack has a different one, it is not the same pack.**

The last two sentences appear only where the held descriptor id is known.

`writeLabel` loses its `other` case. `preconditionFor` is unchanged.

README: the bullet "Register packs" says what such a row offers and that a pack is removed through Charter (`DELETE /api/v1/packs/{packId}`), which decides.

## Implementation Concern Map

### IC-01 - The offer

- **Purpose**: Offer no replacement where the page itself shows another pack; say what can be done.
- **Relevant requirements**: FR-001, FR-002, FR-003, FR-004, FR-005
- **Affected surfaces**: the files above
- **Sequencing/depends-on**: none
- **Risks**: A sentence that states Charter's rule; a conflict with pull request 40 in the actions cell.
