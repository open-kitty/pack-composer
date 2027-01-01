# Pack Composer project charter

How work on Pack Composer is done with Spec Kitty. The same rules are listed in `charter.yaml`. Spec Kitty itself reads
neither file since 4.0.0rc10, so agents have to read this page. "Charter" is the service Pack Composer shows. This document
is always called the project charter.

## Policy Summary

- Charter decides. Show its answers in its words; do not predict, compose or judge.
- Never write what the person did not see: every write to an id names a precondition, and nothing is sent again by itself.
- Unavailable is never shown as empty, and no view waits for ever without saying why.
- The token stays in the host. Pack content is untrusted.
- Test first, and prove that the test fails without the fix. Never skip or weaken a test or an accessibility rule.
- Keep the layers and rules of `docs/architecture.md`; update it and the documentation in `docs/` in the commit that changes behaviour.
- The pull request carries the whole mission: folded history, every Spec Kitty file, landing pass done and reported.
- The operator decides scope, unsettled visible behaviour, new runtime dependencies and opening a pull request. An agent merges only on
  the operator's word for that pull request, once the required checks are green.

## What we are building

Pack Composer lets one person see what Charter holds and tell Charter what they intend. It keeps no registry, composes no
packs, predicts nothing and decides nothing. A change is good when that person understands better what Charter says, or
can state an intention more safely.

The costliest failures, in order:

1. Changing something in Charter that the person did not see.
2. Showing a state Charter did not give.
3. Letting the token out of the host.

When an answer or a needed precondition is missing, send nothing and say so.

## Product rules

| Rule | In short |
|---|---|
| PC-001 Charter decides | No predicting, pre-checking, composing or judging. Charter's refusal is shown as it came. |
| PC-002 Words are Charter's | Its states, reasons and codes appear as given. |
| PC-003 Unavailable is never empty | Loading, ready, empty, refused, unavailable: every view shows which, and why. |
| PC-004 Never write unseen, never retry | Every write to an id names what the person was shown. A create whose id Charter mints has nothing to name. |
| PC-005 The host only carries | Loopback, listed operations, nothing stored, token never leaves. |
| PC-006 Keep the layers | `docs/architecture.md` holds the table. |
| PC-007 Accessible for everyone | WCAG 2 AA and axe. No rule is switched off to pass. |
| PC-008 Pack content is untrusted | It never runs, loads remote content or changes the page around it. |

## Working rules

| Rule | In short |
|---|---|
| PC-009 Prove the test | A fix has a test that fails without it. Nothing is skipped or weakened. |
| PC-010 Documentation moves with behaviour | Same commit. The activation's `DIRECTIVE_037` says how. |
| PC-011 This repository is public | No local paths, personal details, company names or secrets. |
| PC-012 The pull request carries the whole mission | Folded history, every Spec Kitty file, tree identical to the mission branch. |
| PC-013 Land it before you open it | The full landing pass comes first, and its results are in the pull request. |
| PC-014 The operator decides | Scope, unsettled visible behaviour, new runtime dependencies, opening a pull request, each merge. |
| PC-015 Small, boring and clear | Fix the cause with the smallest change. |

## From issue to pull request

1. Check that the issue is still real on the current `main`, and where it ends.
2. Specify, plan and cut the tasks. Independent reviewers try to break the plan first.
3. Implement test first. Someone other than the implementer reviews each work package.
4. Accept and consolidate.
5. Fold the history: code commits, then the Spec Kitty project files, then the mission record.
6. Run the landing pass with fresh reviewers on correctness and design. Fold what they find.
7. Ask the operator, then open the pull request. It leads with what changes for the person using Pack Composer.
8. The maintainer merges. An agent merges, or turns on auto-merge, only when the operator says so for that pull request; the
   required checks must be green, and the merge is a rebase or a squash.

## What must pass

- `npm ci`, `npm run build` and `npm test -- --watch=false` in `web-ui`, without a budget warning.
- `npm test` in `host`.
- axe on every page the change touches: nothing new.

No coverage figure is set, because nothing measures coverage here. What was not checked is listed as not verified.

## Guidance from Charter

Spec Kitty has no built-in guidance since 4.0.0rc10. The guidance this repository adopts is the activation `pack-composer`
in a Charter service; `AGENTS.md` says how to use it. `activation.yaml` is the list from before, kept as a record.

## Where rules live, and how they change

`AGENTS.md`, `web-ui/AGENTS.md` and `docs/architecture.md` stay the authority on what they cover. If this charter disagrees
with one of them, stop and ask, then correct whichever is wrong. Change the charter in a pull request that gives the
reason. Only the operator grants an exception, and it is written down in the mission and the pull request.
