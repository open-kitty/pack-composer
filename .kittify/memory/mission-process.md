# How missions run

For missions worked on in a fork of `open-kitty/pack-composer`. The project charter holds the rules; this page holds the steps.

One session drives one mission, from its upstream issue to a branch that is ready for a pull request to
`open-kitty/pack-composer`. An orchestrator session coordinates the missions and relays questions to the operator.

## Branches
- Mission branch: Spec Kitty state, artefacts and work. Starts from upstream `main` with
  the Spec Kitty project files in place. Pushed to the fork often,
  because the container is temporary.
- PR branch: starts from upstream `main` and holds the whole mission: the product change (code, tests, docs) and every
  Spec Kitty file (`kitty-specs/`, `.kittify/`, `.claude/`, `.gitattributes`, the `.gitignore` lines).

A mission session never pushes to `main`, to another mission's branch or to an open-kitty repository. Everything pushed is public.

## Steps
1. **Ground.** Read the issue and what it links to. A profile-loaded squad checks that it is still real on current
   upstream `main` (reproduce briefly), that nothing superseded it, and where its boundary lies. If it is moot or
   superseded, stop and report.
2. **Specify, plan, tasks, finalize**, with the installed Spec Kitty skills and CLI only. Read the project
   charter and, where a Charter service is available, the guidance of the activation `pack-composer` for each action. Keep
   an issue-matrix row for the issue and three tracer files. Run an adversarial squad after the spec and after the tasks,
   and fold its findings.
3. **Scout** the seams each work package touches: file and line map, sibling call sites, competing authorities.
4. **Implement and review** each work package through the Spec Kitty loop. Test first: show the test red for the right
   reason, then green. Implementation and review run on separate agents, each with its profile loaded. Tests land in the
   same commit as the code they cover.
5. **Accept and consolidate** on the mission branch (`consolidate` is what 3.x called `merge`).
6. **Fold the history** into the PR branch on the latest upstream `main`: the code as few, coherent, conventional commits,
   each green by itself, then one commit with the Spec Kitty project files and one `chore(mission)` commit with
   everything under `kitty-specs/`. The tree must be identical to the mission branch's (prove it with `git diff`).
7. **Second opinion.** A fresh squad reviews the integrated diff for correctness, fail-closed behaviour and boundaries.
   Fold each finding in its own commit with a focused test.
8. **Landing check**, as the maintainer would do it, without posting anything:
   - still needed, still compatible with `docs/architecture.md`, and not superseded;
   - rebased; every red check explained as a defect in the change, a crossed contract, breakage already on `main`, or a flake;
   - web UI build and tests and host tests pass from a clean `npm ci`;
   - docs updated where behaviour changed; no personal details, company names or machine-local paths in any commit;
   - PR text written: impact first, then the fix, tests with red-first proof, and landing notes, in plain language.
9. **Hand off.** Push the PR branch and report to the orchestrator. The pull request is opened once the operator says so;
   the maintainer merges, or an agent on the operator's word for that pull request once the required checks are green.

Scale squads to the work: a small fix gets a couple of lenses.

## Limits
- A mission session writes nothing in open-kitty: no comments, assignments, labels or pull requests. Those need the
  operator's word.
- Never skip, disable or weaken a test or an accessibility rule to get green.
- Ask the orchestrator when a decision belongs to the operator: scope, visible behaviour with no clear answer in the
  docs, a new runtime dependency, or conflicting rules. Decide the rest and note it.
