---
title: Pack Composer documentation
description: Documentation home for Pack Composer, a human interface to Charter, the service that holds Spec Kitty governance.
doc_status: active
updated: 2027-01-01T00:00:00Z
kind: Hub
okf_version: "0.2"
related:
  - what-it-does
  - architecture
  - guides/run-locally
---

# Pack Composer documentation

Pack Composer is a human interface to [Charter](https://github.com/open-kitty/spec-kitty-charter), the service that
holds Spec Kitty governance: the packs it offers, the activations that put their artefacts in force, and the reasons
for what is in force. Pack Composer presents what Charter answers and submits what the person intends. It keeps no
registry, composes no packs and decides nothing: Charter does.

It has two parts: `web-ui/`, an Angular application, and `host/`, a small Node program that serves the web UI on
loopback and forwards its requests to a local Charter.

This tree follows the [doc-kitty](https://github.com/open-kitty/doc-kitty) convention: each section's `README.md` is
its index and carries frontmatter, and the sections are registered in
[`_meta/sections.yaml`](https://github.com/open-kitty/pack-composer/blob/main/docs/_meta/sections.yaml).

## Pages

| Page | What it holds |
|---|---|
| [What Pack Composer does](what-it-does.md) | What it shows of Charter and what it lets you ask Charter to change. |
| [Architecture](architecture.md) | The layers of the web UI and the host, and the rules each keeps. |
| [Guides](guides/README.md) | How to run Pack Composer locally and work on it. |
