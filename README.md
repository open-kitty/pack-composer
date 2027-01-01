<div align="center">
  <img src=".github/assets/readme-banner.png" alt="Two bespectacled cats inspect an illuminated assembly of modular knowledge tiles in a lamplit workshop, with the title Pack Composer and the Open Kitty shield." width="100%">
  <h1>Pack Composer</h1>
  <p><strong>See what Charter holds, and tell it what you intend.</strong></p>
</div>

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Documentation site](https://img.shields.io/badge/docs-site-blue?style=flat-square)](https://open-kitty.github.io/pack-composer/)

> [!WARNING]
> This project is under active development. Expect breaking changes, missing features, and rough edges.

Pack Composer is a human interface to [Charter](https://github.com/open-kitty/spec-kitty-charter), the service that
holds Spec Kitty governance: the packs it offers, the activations that put their artefacts in force, and the reasons
for what is in force. You can browse the packs and activations, register packs and change activations. Pack Composer
shows what Charter answers and sends what you intend. It keeps no registry, composes no packs and decides nothing:
Charter does.

It has two parts:

- **`web-ui/`**: an [Angular](https://angular.dev/) application, the explorer.
- **`host/`**: a small Node program that serves the web UI on loopback and forwards its requests to a local Charter.
  Charter refuses every request a browser makes, by design, so the page cannot call it directly. The host holds the
  token, adds it to each forwarded request, and stores nothing.

Pack Composer is for local use by one person. The host listens on loopback only.

## Try it

You need Node.js 22.22 or later, read access to GitHub Packages for `@open-kitty/design`, and a running Charter
service. Then, from the repository root:

```bash
(cd web-ui && npm ci && npm run build)
CHARTER_TOKEN_FILE=<path to charter.token> node host/src/main.mjs
```

Open `http://127.0.0.1:4310/`. [Run Pack Composer locally](https://open-kitty.github.io/pack-composer/guides/run-locally/)
covers every step: starting Charter, its token, the variables the host reads, and registering packs.

## Where to go next

- [What Pack Composer does](https://open-kitty.github.io/pack-composer/what-it-does/): each page, and what it asks
  Charter.
- [Architecture](docs/architecture.md): the layers of the web UI and the host, and the rules each keeps.
- [The documentation site](https://open-kitty.github.io/pack-composer/), built from [`docs/`](docs/README.md).

## Contribute

Read [`AGENTS.md`](AGENTS.md) and the [project charter](.kittify/charter/charter.md) first. Before you open a pull
request, run:

```bash
(cd web-ui && npm ci && npm run build && npm test -- --watch=false)
(cd host && npm test)
```

`npm run test:a11y` in `web-ui` checks every page and tab with axe in a browser, in light and dark. To work on the
documentation, run `npm ci` and `npm run dev` in `site/` (Node.js 22.23.4 or later, and the same GitHub Packages
access); `npm run validate` there checks the pages' frontmatter and links.

## Licence

Everything in this repository is [MIT](LICENSE) except two things. The icons of the kinds are from Lucide and Feather;
[web-ui/THIRD-PARTY-NOTICES.md](web-ui/THIRD-PARTY-NOTICES.md) holds their licences. The other is the README banner
(`.github/assets/readme-banner.png`). Its illustration is © the Open Kitty contributors, all rights reserved, for Open
Kitty's own repositories and site, with no reuse licence. The shield in it is the Open Kitty shield, by the Open Kitty
contributors, CC BY 4.0.
