<p align="center"><img src=".github/assets/readme-banner.png" alt="Two bespectacled cats inspect an illuminated assembly of modular knowledge tiles in a lamplit workshop, with the title Pack Composer and the Open Kitty shield." width="100%"></p>

# Pack Composer

> [!WARNING]
> This project is under active development. Expect breaking changes, missing features, and rough edges.

Pack Composer is a human interface to [Charter](https://github.com/open-kitty/spec-kitty-charter), the service that
holds Spec Kitty governance: the packs it offers, the activations that put their artefacts in force, and the reasons
for what is in force. Pack Composer presents what Charter answers and submits what the person intends. It keeps no
registry, composes no packs and decides nothing: Charter does.

It has two parts:

- **`web-ui/`** — an [Angular](https://angular.dev/) application: the explorer.
- **`host/`** — a small Node program that serves the web UI on loopback and forwards its requests to a local Charter.
  Charter refuses every request a browser makes, by design, so the page cannot call it directly. The host holds the
  token, adds it to each forwarded request, and stores nothing. See [docs/architecture.md](docs/architecture.md).

What it does today:

- **Connect**: which Charter answers, its service and contract versions, and whether the host holds a token.
- **Browse the offering**: the packs Charter holds, in its order, with their registration state and dependencies, and
  the pack closures Charter refuses.
- **Browse a pack**: its artefacts by kind (directives, tactics, agent profiles, skills, mission types and the rest),
  its presets and its document; an artefact's body and references; a mission type's steps and lifecycle, in the order
  Charter gives them.
- **Inspect activations**: the effective set, with each artefact's state, reason, pack, requirement, policy and
  enforcement; the activation's packs, tensions, skipped report and stored document.
- **Administer activations**: create one over packs from the offering; change the packs it builds on; select,
  unselect, exclude and reactivate artefacts; apply a pack's preset (with Charter's `force` and `replace` options);
  delete it. Every write names the revision the page read (`If-Match`). A stale revision is refused by Charter and
  the page asks you to read again; it never retries or overwrites. What each write changed is shown as Charter
  reports it, and the effective set is read again. Whether a write is allowed (the token's `activation:modify` or
  `activation:compose` scope, locks, requirements) is Charter's decision, and its refusal is shown.
- **Register packs**: from Open Packs' published registration index (listed in its order, beside what Charter
  already holds), or a pack of your own from an uploaded archive, a git repository, an https archive or a directory
  under Charter's configured root. Preview with a dry run, then register; the page follows Charter's asynchronous
  status to its end and shows Charter's result (outcome, version, notices, diagnostics) or its refusal (violations by
  pointer). A pack Charter already holds is replaced only at the revision the page shows (`If-Match`); any other
  registration is sent with `If-None-Match: *`, so it never replaces a pack unseen. Only the registration in hand is shown: Charter keeps any history. Registering a pack adopts it nowhere;
  an activation does. Removing packs and authoring pack files are not offered.
- **Understand refusals and unavailability**: every refusal is Charter's problem, rendered as it came (code, detail,
  violations by pointer, packs named). A Charter that cannot be reached is shown as unavailable, never as empty.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.22 or later, and npm.
- Read access to GitHub Packages for `@open-kitty/design`, the Open Kitty design tokens and typefaces: a GitHub token
  with `read:packages` in your user `~/.npmrc` as `//npm.pkg.github.com/:_authToken=<token>`, together with
  `@open-kitty:registry=https://npm.pkg.github.com`.
- A running Charter service, `service-v0.1.0-rc.10` or the release this interface names on its connection page.
  Running Charter needs Java 25; Charter's guide
  [Run the service](https://github.com/open-kitty/spec-kitty-charter/blob/main/docs/guides/run-the-service.md)
  covers getting it, its token and its packs.

## Running locally

### 1. Start Charter

From a working directory of your choice, with the jar and its checksum checked as Charter's guide describes:

```bash
(umask 077 && openssl rand -hex 32 > charter.token)
CHARTER_TOKEN="$(cat charter.token)" java -jar spec-kitty-charter-service-0.1.0-rc.10.jar \
  --configRootLocation="$PWD/charter" --server.port=18080
```

Charter listens on `127.0.0.1` only. That token holds every scope. To explore with less, give the host a scoped token
instead (`offering:read activation:read` for reading only; see Charter's `charter.scoped-tokens`).

### 2. Build the web UI

```bash
cd web-ui
npm ci
npm run build
```

### 3. Start the host

From the repository root:

```bash
CHARTER_TOKEN_FILE=<path to charter.token> node host/src/main.mjs
```

Open `http://127.0.0.1:4310/`.

The host reads:

| Variable | Default | Meaning |
|---|---|---|
| `CHARTER_URL` | `http://127.0.0.1:18080` | The Charter to forward to. Loopback only. |
| `CHARTER_TOKEN_FILE` | — | A file holding the token the host sends. Preferred over `CHARTER_TOKEN`. |
| `CHARTER_TOKEN` | — | The token itself, if no file is given. |
| `PACK_COMPOSER_PORT` | `4310` | The port the host listens on. |
| `PACK_COMPOSER_HOST` | `127.0.0.1` | The loopback address the host listens on (`127.0.0.1`, `::1` or `localhost`). |
| `PACK_COMPOSER_STATIC` | `web-ui/dist/web-ui/browser` | The built web UI to serve. |
| `OPEN_PACKS_RELEASE` | the latest release | The Open Packs release whose registration index the Register page lists, such as `v0.3.0`. |
| `OPEN_PACKS_INDEX_URL` | — | An https URL of a registration index, instead of a release. |
| `OPEN_PACKS_INDEX_FILE` | — | A local registration index file, for example one built from an unreleased Open Packs commit. |
| `OPEN_PACKS_ASSET_BASE_URL` | the index's release | Where the archives the index names are published. |

Registration needs Charter started with `--charter.registration.enabled=true` and a token with `offering:publish`.
Registering from the index asks Charter to fetch the archive itself, which needs Charter's https source switched on for
the archive's host (`charter.pack-sources.https.enabled`, `charter.pack-sources.https.allowed-hosts`); otherwise
Charter refuses and says so, and an uploaded archive works instead.

### Working on the web UI

Start the host as above, then run `npm start` in `web-ui`. The development server on `http://localhost:4200/`
forwards `/api/charter` and `/host` to the host on port 4310.

Tests: `npm test` in `web-ui` (Vitest) and `npm test` in `host` (Node's test runner).

## Notes

- Pack Composer is for local, single-operator use. The host listens on loopback only and refuses requests addressed to
  any other host name. Whoever can reach it acts with its token's authority; Charter decides what that authority is.
- Authoring pack source (the files of a pack) happens in the pack's own repository, not here.

## Licence

Everything in this repository is [MIT](LICENSE) except the README banner (`.github/assets/readme-banner.png`). Its
illustration is © the Open Kitty contributors, all rights reserved, for Open Kitty's own repositories and site, with no
reuse licence. The shield in it is the Open Kitty shield, by the Open Kitty contributors, CC BY 4.0.
