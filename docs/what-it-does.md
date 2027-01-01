---
title: What Pack Composer does
description: What Pack Composer shows of Charter and what it lets you ask Charter to change, page by page.
doc_status: active
updated: 2027-01-01T00:00:00Z
kind: Explanation
related:
  - architecture
  - guides/run-locally
---

# What Pack Composer does

Pack Composer shows what Charter answers and submits what you intend. Charter decides; Pack Composer keeps no
registry, composes no packs and decides nothing. This is what it does today:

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
  the page asks you to read again; it never retries or overwrites. An activation that Charter can no longer read, for
  example because a pack it builds on is gone, can still be deleted if Charter's list of activations gives a revision
  for it, at that revision. What each write changed is shown as Charter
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
  pack adopts it nowhere; an activation does. Removing packs is not offered.
- **Change a pack as a draft**: open a pack's archive (`.tar.gz`) from a file, read and change its files as text, and
  save the result as an archive again. Only what was changed differs; `pack-manifest.yaml` is left out once anything
  did, because its checksums no longer fit. Dates, owners and permissions are not kept, only whether a file can be
  executed; folders without a file, and what macOS puts beside the pack's folder, are left out too. A draft lives in one
  browser tab and nowhere else. The page cannot see whether the browser kept a file, so a draft counts as saved only
  once you say that you have it; until then the browser asks before the tab closes. Nothing of a draft is sent to
  Charter, so Charter does not check it before you upload the file on the Register page.
- **Understand refusals and unavailability**: every refusal is Charter's problem, rendered as it came (code, detail,
  violations by pointer, packs named), with how long Charter asks to wait when it says so on a refused write. A Charter
  that cannot be reached is shown as unavailable, never as empty.

## Limits

- Pack Composer is for local, single-operator use. The host listens on loopback only and refuses requests addressed to
  any other host name. Whoever can reach it acts with its token's authority; Charter decides what that authority is.
- The source of a pack is its own repository. A draft is a way to change a copy of it: put the saved files into the
  repository, and delete `pack-manifest.yaml` there if the page says that it was left out.
