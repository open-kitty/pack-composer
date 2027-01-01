---
title: Run Pack Composer locally
description: Start a Charter, build the web UI and start the host that serves it, then open Pack Composer in a browser.
doc_status: active
updated: 2027-01-01T00:00:00Z
kind: How-To
related:
  - what-it-does
  - architecture
---

# Run Pack Composer locally

Pack Composer runs on your own machine: a Charter service, the web UI, and the host that serves the web UI and
forwards its requests to Charter. This guide starts all three.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.22 or later, and npm.
- Read access to GitHub Packages for `@open-kitty/design`, the Open Kitty design tokens and typefaces: a GitHub token
  with `read:packages` in your user `~/.npmrc` as `//npm.pkg.github.com/:_authToken=<token>`, together with
  `@open-kitty:registry=https://npm.pkg.github.com`.
- A running Charter service: release `v0.3.0`, the version this interface names on its connection page, tried with the
  packs of Open Packs `v0.8.0`. It was also tried with `v0.2.0` and Open Packs `v0.6.0`, and with
  `service-v0.1.0-rc.10` and Open Packs `v0.4.0`; the connection page then says that this interface was written for
  `0.3.0`.
  Running Charter needs Java 25; Charter's guide
  [Run the service](https://github.com/open-kitty/spec-kitty-charter/blob/main/docs/guides/run-the-service.md)
  covers getting it, its token and its packs.

## 1. Start Charter

From a working directory of your choice, with the jar and its checksum checked as Charter's guide describes:

```bash
(umask 077 && openssl rand -hex 32 > charter.token)
CHARTER_TOKEN="$(cat charter.token)" java -jar spec-kitty-charter-service-0.3.0.jar \
  --configRootLocation="$PWD/charter" --server.port=18080
```

Charter listens on `127.0.0.1` only. That token holds every scope. To explore with less, give the host a scoped token
instead (`offering:read activation:read` for reading only; see Charter's `charter.scoped-tokens`).

## 2. Build the web UI

```bash
cd web-ui
npm ci
npm run build
```

## 3. Start the host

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
| `OPEN_PACKS_RELEASE` | the latest release | The Open Packs release whose registration index the Register page lists, such as `v0.8.1`. |
| `OPEN_PACKS_INDEX_URL` | — | An https URL of a registration index, instead of a release. |
| `OPEN_PACKS_INDEX_FILE` | — | A local registration index file, for example one built from an unreleased Open Packs commit. |
| `OPEN_PACKS_ASSET_BASE_URL` | the index's release | Where the archives the index names are published. |

Registration needs Charter started with `--charter.registration.enabled=true` and a token with `offering:publish`.
Registering from the index asks Charter to fetch the archive itself, which needs Charter's https source switched on for
the hosts the archive comes from; otherwise Charter refuses and says so, and an uploaded archive works instead. To
switch it on, stop the Charter from step 1 and start it like this instead, from the same directory and with the same
token:

```bash
CHARTER_TOKEN="$(cat charter.token)" java -jar spec-kitty-charter-service-0.3.0.jar \
  --configRootLocation="$PWD/charter" --server.port=18080 \
  --charter.registration.enabled=true \
  --charter.pack-sources.https.enabled=true \
  --charter.pack-sources.https.allowed-hosts=github.com,release-assets.githubusercontent.com
```

The second host is needed because GitHub redirects the download from `github.com` to
`release-assets.githubusercontent.com`, and Charter checks every redirect against the list. GitHub can change where it
redirects to; Charter then refuses with `host_not_allowed`.

Pack Composer's host lists the latest Open Packs release by default, and Charter may refuse packs of a release it was
not made for: `service-v0.1.0-rc.10` refuses `foundation` of `v0.6.0`. If yours refuses one, stop the host from step 3
too, start it again from the repository root with a release that fits your Charter ([Prerequisites](#prerequisites)
names the pairs that were tried), and reload the page:

```bash
OPEN_PACKS_RELEASE=v0.8.1 CHARTER_TOKEN_FILE=<path to charter.token> node host/src/main.mjs
```

## Working on the web UI

Start the host as above, then run `npm start` in `web-ui`. The development server on `http://localhost:4200/`
forwards `/api/charter` and `/host` to the host on port 4310.

Tests: `npm test` in `web-ui` (Vitest) and `npm test` in `host` (Node's test runner). `npm run test:a11y` in `web-ui`
checks every page and tab with axe in a browser, where the focus is while something is changed, and that the top bar,
the tabs and most pages fit a narrow window and enlarged text, in light and dark, without a Charter;
[Architecture](../architecture.md) says what it covers.
