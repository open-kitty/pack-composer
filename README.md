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
- **Register packs**: from Open Packs' published registration index (listed in its order, beside what Charter already
  holds), or a pack of your own from an uploaded archive, a git repository, an https archive or a directory under
  Charter's configured root. Preview with a dry run, then register; the page follows Charter's asynchronous status to
  its end and shows Charter's result (outcome, version, notices, diagnostics) or its refusal (violations by pointer).
  A row says when another pack holds the id, or when the pack is held under another id. Over another pack it offers a
  preview but no replacement; Charter's API can remove that pack (`DELETE /api/v1/packs/{packId}`), if Charter allows
  it. Where Charter holds the row's own id and refuses its closure, the row says why. A pack Charter already holds is
  replaced only at the revision the page shows (`If-Match`); any other registration is sent with `If-None-Match: *`,
  so it never replaces a pack unseen. Only the registration in hand is shown: Charter keeps any history. Registering a
  pack adopts it nowhere; an activation does. Removing packs and authoring pack files are not offered.
- **Understand refusals and unavailability**: every refusal is Charter's problem, rendered as it came (code, detail,
  violations by pointer, packs named), with how long Charter asks to wait when it says so on a refused write. A Charter
  that cannot be reached is shown as unavailable, never as empty.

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

### Registering packs

Registering needs a token with `offering:publish`, and Charter started with registration on. For packs from the index,
Charter fetches each archive itself: its https source has to be on, for both hosts that GitHub serves releases from.
Stop Charter and start it with all three:

```bash
CHARTER_TOKEN="$(cat charter.token)" java -jar spec-kitty-charter-service-0.1.0-rc.10.jar \
  --configRootLocation="$PWD/charter" --server.port=18080 \
  --charter.registration.enabled=true \
  --charter.pack-sources.https.enabled=true \
  --charter.pack-sources.https.allowed-hosts=github.com,release-assets.githubusercontent.com
```

Start the host with `OPEN_PACKS_RELEASE=v0.4.0` as well: Charter `rc.10` refuses the `foundation` pack of Open Packs
v0.5.0 and v0.6.0, and most other packs build on it. With the https source off, Charter refuses and says so; an archive
you download and upload works instead.

**A pack with the packs it builds on.** Where the index says that a pack builds on packs Charter does not hold, its
button reads "Register with n others…", or "Replace with n others…" if Charter holds the pack itself. It opens a list:
those packs in the index's order, beside what Charter holds. Nothing is sent until you agree to the list. Then Charter
is asked for one pack at a time, and the first that does not succeed ends the run. A row whose id another pack holds has
no such button, only "Preview".

- The list shows what the index names and what Charter holds. It does not judge whether a version fits a range, and it
  leaves every held pack as it is, except the one you asked for. Charter decides on each pack.
- If another pack holds the id of a pack to be sent, you cannot agree to the list, and it says which id that is. The
  other pack is not replaced from here. To go on, remove it as shown below, if Charter allows it, and load the page
  again.
- "Ask Charter for … alone" sends only the pack you asked for, if no other pack holds its id. Charter refuses it if a
  pack it builds on is missing.
- "Stop after…" ends the run once the pack in hand is done.
- A run that ends early is not undone: the packs registered by then stay. To go on, ask for the list again. Leaving the
  page also ends a run; Charter finishes the pack it has accepted.

**A pack of your own.** When Charter refuses it because packs it builds on are not held, the page names those the index
has and offers a list for them. Your pack is not on that list. The form stays filled in: send your pack again yourself
once the others are held.

**Packs that ask for each other's exact version**, as those of Open Packs' foundation family do. Once Charter holds two
of them, it refuses a new version of either, in any order, and the list does not offer one. What remains is outside Pack
Composer: remove the packs through Charter and register the new versions, or place the files of the new versions
yourself.

**Removing a pack** is done through Charter, with registration on and the same token:

```bash
curl -X DELETE -H "Authorization: Bearer $(cat charter.token)" -H 'If-Match: *' \
  http://127.0.0.1:18080/api/v1/packs/<packId>
```

`If-Match` is required: `*`, or the pack's revision in double quotes to remove only that. Charter refuses with `409`
while another pack, an activation or another pack's artefact still depends on the pack, and names them; remove those
first.

**Packs in an older descriptor format.** While Charter holds one, it does not say what it holds, and the Register page
can send nothing: it shows Charter's refusal, which names the pack. As that refusal says, register a release with a
newer version over each such pack. Do it one by one, a pack before those that build on it. That too is done through
Charter:

```bash
curl -X PUT -H "Authorization: Bearer $(cat charter.token)" -H 'Content-Type: application/gzip' \
  --data-binary @<archive>.tar.gz http://127.0.0.1:18080/api/v1/packs/<packId>
```

Charter answers with a `registrationId`; `/api/v1/pack-registrations/<registrationId>` says how it ended.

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
