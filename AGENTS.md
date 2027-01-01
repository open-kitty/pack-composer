# Agent guidelines

## Where the rules are

- This file, [`web-ui/AGENTS.md`](web-ui/AGENTS.md) for the web UI, [`docs/architecture.md`](docs/architecture.md) and the
  [project charter](.kittify/charter/charter.md) come first. If they disagree, stop and ask.
- Where a Charter service is available, the activation of this repository is `pack-composer`. Ask it for the step you are
  doing (for example `software-dev`, `implement`) and the agent profile that fits, then read the items that bear on the
  task: `frontend-freddy` and `designer-dagmar` for the web UI, `node-norris` for the host, `reviewer-renata` for reviews.
  Without a service, carry on with the rules in this repository. If the service answers but has no activation
  `pack-composer`, do not fall back to another activation: carry on with the rules in this repository and tell the
  Operator.
- Before a decision that reaches other repositories, read the intended architecture in
  [open-kitty/wayfinder](https://github.com/open-kitty/wayfinder/blob/main/docs/README.md). Accepted decisions there are
  ratified; drafts are candidates.

## Spec Kitty

- The project is on Spec Kitty 4.0.0. Use that release or a later one: rc9 and earlier cannot work on Missions that
  rc10 and later create. The Missions in `kitty-specs/` from before the rc10 upgrade are an archive; do not continue them.
- The Mission Type `software-dev` is kept in `.kittify/mission-types/`, taken from Open Packs v0.8.0.
- `spec-kitty` itself is not connected to Charter here: there is no `.kittify/charter/charter-service.json`, because with
  it nobody could create a Mission without a Charter service. `spec-kitty charter context` therefore answers
  `CHARTER_PROVIDER_NOT_ESTABLISHED`.

## Rules

- Do not commit personal or machine-local paths (home directories, absolute host paths, user-specific locations). Chat replies may mention them; commits and public documentation must not.
- Do not introduce company-specific names, branding, or internal rules anywhere in this repository.
- Stay inside the project directory unless the user explicitly gives another path. Do not embed outside-project paths in commits or public documentation.
- Treat paths outside the project as read-only. Ask before writing or changing anything there.
- Keep guidance and examples platform-neutral (macOS, Linux, Windows). Prefer portable path forms (forward slashes or path helpers), not OS-specific examples.
- Exceptions to these rules must be documented here with a rationale. None at present.
