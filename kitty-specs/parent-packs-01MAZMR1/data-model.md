# Data model

Nothing here is stored. All of it lives in the page's own state.

## List entry

| Field | From |
|---|---|
| pack: name, version, archive, digest, descriptor id | the index, as published; absent for an id in no index |
| asks for: descriptor id, name, range | the index's `depends_on`, shown only |
| held: pack id, version, registration state, revision, closure refusal | what Charter holds, matched as in the index table |
| wanted | whether it is the pack the person pressed; for one's own pack, the ids its refusal names |
| action | `leave` · `create` · `replace` · `none` (in no index); see below |
| precondition | made together with the action, from the same value, never on its own |
| earlier | "Charter may still be finishing it", if the pack read `no answer` in the run before |

Rules:

- Each descriptor id occurs once. The order is the index's.
- The action depends on what is held, never on a version or range.

### Action and precondition

One function gives both, from the match the index table already makes (`HeldMatch`), and the walk and the count ask the same function whether a pack is held, so they cannot disagree. It looks in this order: the same pack under this id, the same pack under another id, another pack under this id, nothing. `preconditionFor` is not used for a list: it looks at the pack id only and would replace another pack that holds it.

| What Charter holds | Not the wanted pack | The wanted pack | What the row says |
|---|---|---|---|
| nothing | create, `If-None-Match: *` | create, `If-None-Match: *` | would be registered new |
| the same pack | leave | replace, `If-Match` the revision shown | left as it is / would replace the held one |
| the same pack, revision not readable | leave | nothing can be sent | why |
| the same pack, matched by id only (a descriptor id is missing, or a closure's root could not be read) | leave | replace, or nothing if the revision is not readable | matched by id only |
| the same pack under another id, whatever holds this one | leave | create while this id is free, as the row does; Charter answers `409`. Nothing is sent if another pack holds this id | held as … |
| another pack under this id, and the same pack nowhere | nothing is sent, and the list cannot be agreed to | the same | another pack holds this id; it is not replaced from here |

A dependency that is held but not in the index has its own row, `leave`. One that is neither is `none`. Where the index gives no descriptor id, its name is looked up in the index, as the table does.

In a list made after a run, and in one for a pack of one's own, "the same pack" is always `leave`, unless the agreement before was to replace it. With nothing left to send there is nothing to agree to.

## In hand

One value for the page: `none` · `single` · `list` · `run`. While it is `run` and not ended, nothing else can be sent; the state checks this itself, the disabled buttons only show it. A `single` that is followed keeps today's rule: the page disables its buttons, and a new request that reaches the state replaces it. Pressing another row while a list is open replaces the list. During a list or run for one's own pack it also keeps that pack's name and refusal.

## Run

| Field | Meaning |
|---|---|
| entries | the list's entries, copied at the press |
| to send | for each `create` or `replace`: source, digest, precondition; never changed afterwards |
| at | the position of the pack in hand, counted over the packs to send; a held pack has no number |
| in hand, per pack | the latest `RegistrationInHand` |
| stop asked for | set once |
| end | none while running · completed · refused · no answer (with the reason) · stopped |

## State of one pack in a run

```mermaid
stateDiagram-v2
    [*] --> held: action leave
    [*] --> notSentYet: action create or replace
    notSentYet --> sent: its turn
    sent --> registered: status says succeeded
    sent --> refused: request refused, or status says refused
    sent --> noAnswer: unanswered, 5xx to the request, status not readable, or followed for ten minutes
    notSentYet --> notSent: the run ended before its turn
```

Invariants:

1. At most one pack is `sent`.
2. A pack is `sent` only if every pack before it that was to be sent is `registered`.
3. After `refused`, `noAnswer` or a stop, no other pack becomes `sent`.
4. What is sent for a pack equals what was copied at the press, and that equals what its row said.
