# Architecture

Pack Composer is a presentation of Charter. Charter answers what is registered, what composes, what is in force and
why, and who may change it. Pack Composer shows those answers and submits the person's intentions. It keeps no
registry, merges no packs, judges no conflict and decides no authority.

## The pieces

```mermaid
flowchart TB
    subgraph Browser
        P["Pages<br/>connect organisms to feature state"]
        O["Organisms<br/>data in, intentions out; no I/O"]
        U["Atoms and molecules (ui/)<br/>domain-free"]
        S["Feature state<br/>signals, feature-local"]
        PORT["Charter port<br/>transport-free; Result, never throws"]
        A["HTTP adapter"]
    end
    H["Host (host/)<br/>loopback; holds the token; stores and decides nothing"]
    C["Charter API /api/v1"]

    P --> O --> U
    P --> S --> PORT
    A -. implements .-> PORT
    A -->|"same origin: /api/charter/*"| H
    H -->|"node:http + Bearer token"| C
```

### Web UI (`web-ui/src/app`)

| Folder | Holds | May depend on |
|---|---|---|
| `ui/` | Atoms and molecules that know no domain word: the Markdown renderer, the structured-value renderer, loading, empty and error states, badges, breadcrumbs | helm primitives (`libs/ui`) |
| `features/charter/data-access/` | The contract types, the `Result` type, the `CharterPort` abstraction and its HTTP adapter | — |
| `features/charter/state/` | Feature-local state on signals: one injectable per page, provided by that page, plus the connection context | the port |
| `features/charter/organisms/` | Domain organisms: the offering table, artefact body, effective table, problem view, reports. Inputs in, outputs out, no injected services | `ui/`; types only (never values) from `data-access/` and `state/` |
| `features/charter/pages/` | Pages: read route parameters, connect organisms to feature state | organisms, state |
| `features/charter/testing/` | A fixture adapter of the port, for tests and for work without a running Charter; lists and runs for the tests | the port; `state/`, whose functions make those lists and runs |
| `layout/` | The shell: navigation, theme, connection status | state (connection only) |

Rules the code keeps:

- **A port never throws.** Every call returns `ok` (with the entity tag, when Charter answered one), `refused`
  (Charter's problem, unchanged) or `unavailable` (the host, Charter or the network could not answer). Unavailable is
  never shown as empty.
- **Every view has five states**: loading, ready, empty, refused, unavailable. Reading the same thing again (after a
  write, or "Read again") keeps the previous answer on screen, marked as refreshing, until the new one is in; a read
  for something else starts from loading. An answer that cannot be read (cut off, not JSON) is unavailable, not empty.
- **Words are Charter's.** States, reasons, codes and details are shown as Charter answers them. Colour is a display
  choice; an unknown word is neutral. A write shows Charter's `Retry-After` when Charter refuses the request itself
  (a job refused after acceptance carries none) and the value is whole seconds or an HTTP date; the page never acts
  on it.
- **No composition in the frontend.** The offering is shown in Charter's order; what is in force is read per activation
  from Charter. Dependencies are labelled by the names the same offering gives them. One list goes further, and only
  this far: before a registration from the index, and after Charter refused a pack of one's own because packs it builds
  on are not held, the page follows the descriptor ids in the index's `depends_on` to the packs Charter does not hold,
  stops at each held one, and shows them in the order the index publishes. It compares no version with a range, sorts
  nothing and chooses no version. The person agrees to the list; Charter decides on each pack. For a pack of one's own,
  the descriptor ids are read out of Charter's sentence (`state/unheld-packs.ts`) and used for two things: each is
  labelled with the index's name, and, when the person asks for the list, those in the index are the packs it opens
  with. Nothing is sent from them without agreement to the list.
- **Writes are intentions.** `state/activation-editor.ts` holds the intent table: each intention (select, unselect,
  exclude, reactivate, apply a preset, set the packs, delete) maps to exactly one Charter operation. A write names the
  entity tag the page last read (`If-Match`; a create under a chosen id sends `If-None-Match: *`). After a write the
  page reads again; a `412` is reported as stale and never retried. The page offers select or unselect, exclude or
  reactivate, by what the stored document lists; it does not predict whether Charter will allow it.
- **Registration names a precondition too.** The page reads the offering, then each pack it lists and the pack each
  refused closure starts from (the offering names a held pack whose closure Charter refuses only there; an entry
  without a `root` is passed over). A held pack's descriptor id, version, state and revision come from that one read
  of the pack; if it fails, the offering's facts (for a refused closure's root, only the id) are shown without a
  revision, the row says why it could not be read, and nothing is sent under that id. A row whose id Charter holds,
  and the form's notice, also say why Charter refuses that pack's closure. A registration under a held id sends
  `If-Match` with the revision (so it replaces only what the page showed), and any other sends `If-None-Match: *` (so
  it never replaces a pack the page did not know of). A row of the index compares the index's descriptor id with the
  held one when both are there, and otherwise says it matched by id only. Where another pack holds the id, the row
  offers no write, because "Replace" would be untrue of a pack that the row itself shows to be another one. It does
  not say what Charter would answer; Preview still asks. A `412` is reported as stale, also when it ends an accepted
  registration; no registration is retried. The revisions are read again together with the offering, and nothing is
  sent meanwhile, nor until the holdings are known. The page says when the holdings are being read, and when they
  cannot be, why, with a button that reads them again; if the answer takes the button away, focus that would be lost
  with it goes to the page's heading. After a registration is sent, focus lost with the disabled button goes to the
  registration's heading, which is scrolled into view only for keyboard users.
- **Registration is followed, not stored.** A registration answers `202` with a status; `state/registration-follow.ts`
  follows it with an RxJS stream (one request, then one status read at a time, a second after each answer; a few
  unanswered reads in a row are tolerated; a new request cancels the old). It ends as succeeded, as refused, or without
  an answer: the request got none or a `5xx` other than Charter's `503`, the status could not be read, or ten minutes
  passed. (The browser's timer stands still while the machine sleeps, so by the clock it can be longer.) Then the page
  says why, and that the pack may be registered (for a dry run, only that the preview's result is not known), does not
  call it a refusal, and reads again what Charter holds, unless it was a dry run. It also reads that again when Charter
  refuses a pack of one's own because packs are missing: which of them are still missing is said only from a reading
  made after the refusal. Only the registration or the run in hand is shown. The Open Packs index is read through the
  host (`/host/open-packs-index`), which reads it from the configured release, URL or file on every request and keeps no
  copy. The index is discovery only; Charter says what is registered.
- **A run sends what was agreed to, and stops at the first pack that does not succeed.** Packs, order, archive, digest
  and precondition are copied when the person agrees. A pack that is not held is only ever created (`If-None-Match: *`);
  only the wanted pack, when Charter holds it, is replaced, at the revision shown (`If-Match`). A list cannot be agreed
  to while another pack holds the id of a pack it would send: that one could only fail, after the ones before it were
  registered for good. The wanted pack can still be asked for alone while its own id is free.
  `state/registration-run.ts` sends the next pack once Charter says that the one before succeeded. A refusal, a missing
  answer or the person's stop ends it, and so does leaving the page. What Charter holds is then read again, and the
  run's table shows it as read. Nothing is taken back or sent again by itself: going on is a new list, made from what
  Charter holds then. While a list or a run is shown the page speaks through one polite announcer, and everything else
  in it is silent.
- **Feature boundaries.** The Charter feature owns its port and state. Pages communicate through the URL. There is no
  global store and no event bus.

### Host (`host/`)

The host exists because Charter refuses every request a browser makes (an `Origin` or `Sec-Fetch-*` header), which is
a deliberate security property of Charter. It is a transport adapter:

- It **serves** the built web UI and **forwards** `/api/charter/*` to Charter's `/api/v1/*`.
- It **listens on loopback only**, and refuses a request whose `Host` header names anything but itself on loopback
  (DNS rebinding).
- It **holds the token** and adds it to each forwarded request. The page never sees it.
- It forwards **only listed operations**: any read, and the writes the interface offers, each named in
  `host/src/operations.mjs`. Anything else is refused before Charter sees it.
- A **write** must come from the host's own page: same-origin by `Origin` or `Sec-Fetch-Site`, and carrying the
  `X-Pack-Composer-Intent: write` header, which a cross-site page cannot add without a CORS preflight the host never
  grants.
- It forwards with `node:http`, passing on only `Accept`, `Content-Type`, `Content-Length`, `If-Match` and
  `If-None-Match`. (The platform `fetch` adds `Sec-Fetch-Mode`, which Charter refuses.)
- It **stores nothing and decides nothing.** What the interface may do is what the token's scopes allow; Charter
  decides, and its refusal is shown.

It also reads Open Packs' registration index for the page (`/host/open-packs-index`), from the configured source,
on every request. It fetches no pack archive: Charter fetches a registered source itself, and an uploaded archive is
streamed through to Charter.

Its own problems carry a `host_` code and an `X-Pack-Composer-Host` header, so the page tells them apart from
Charter's.

## What is deliberately not here

- No registry, activation store or conflict resolution of its own.
- No multi-user authorisation: the host is for one local operator. Per-user authority is Charter's to decide.
- No pack-source authoring.
- No shared component package, federation or composition host yet: one Angular application, with feature folders.
