# Pictures of the three directions

The example is `event-driven` from Open Packs v0.4.0, which builds on five packs. Charter already holds `foundation`; five packs are sent.

They were drawn with a throwaway prototype on top of the registration display work, in Pack Composer's own look, 1280 px wide at double resolution. The prototype is not in the repository. Its answers from Charter are stand-ins: the sentences of refusals are ones Charter rc.10 really gave, but the refusal halfway did not happen to `refactoring` for real. Colours are reduced to 256 to keep the files small.

## Side by side

| | A: one agreed list | B: one at a time | C: ask Charter first |
|---|---|---|---|
| Presses for `event-driven` | 2 | 1 to open, then 5 | 2 |
| Where the list comes from | the index | the index | Charter's refusals, named with the index |
| Known before the first pack is stored | what is missing, held versions beside asked ranges | the same | also whether Charter accepts the content of each pack, and some misfits |
| What one press can do | up to all missing packs, not undone when a later one is refused | one pack | as A |
| Leaving the page halfway | ends the run; one pack may still finish | nothing is running between presses | as A |
| Rule that has to change | `docs/architecture.md`: follow the index's dependencies | the same | reading pack ids out of a sentence Charter's contract says is for people only |
| Archives fetched | once | once | twice |
| Size | about 900 lines and tests | about a third less | about a quarter more |
| Main risk | an account of a half-finished run that is wrong | a person gives up or loses the thread halfway | breaks when Charter rewords a sentence |

None of the three matches a version with a range or works out an order. A and B follow the index's `depends_on` from pack to pack; whether ruling Q-6 ("Do not reproduce composition or resolution logic in the frontend") allows that is a question for the Architect, worded in [the spec](../spec.md#rulings-this-design-is-bound-by). If not, A stays as drawn except that the person adds the missing packs to the list one by one. C follows only what Charter answers, but has to read it out of a sentence.

**Recommended: A.** The order is the tedious part, and it is settled in one look; everything that will be sent is on screen before the person agrees. **B** is the choice if no press should ever store more than one pack. **C** is the choice if Charter gets a field for the missing ids, or if knowing about bad content first is worth fetching twice: it would have shown before storing anything that Charter rc.10 refuses the latest Open Packs.

## A: one agreed list

| Moment | Light | Dark |
|---|---|---|
| Before anything is sent | [light](a-plan-light.png) | [dark](a-plan-dark.png) |
| The middle | [light](a-middle-light.png) | [dark](a-middle-dark.png) |
| Refused halfway | [light](a-refused-light.png) | [dark](a-refused-dark.png) |
| No answer halfway | [light](a-noanswer-light.png) | [dark](a-noanswer-dark.png) |
| The end | [light](a-end-light.png) | [dark](a-end-dark.png) |
| A held pack is at another version (Open Packs v0.6.0) | [light](a-misfit-light.png) | [dark](a-misfit-dark.png) |
| The wanted pack is held and would be replaced (v0.6.0) | [light](a-replaces-light.png) | [dark](a-replaces-dark.png) |

## B: one at a time

The page shows the way and which pack is next. Every pack has its own press, and nothing follows by itself.

[Before](b-plan-light.png) · [middle](b-middle-light.png) · [refused](b-refused-light.png) · [end](b-end-light.png)

## C: ask Charter first

Charter is asked to try each pack without storing it, and its refusals say what is missing.

[Before](c-plan-light.png) · [middle](c-middle-light.png) · [refused](c-refused-light.png) · [end](c-end-light.png)

## A pack of your own (with every direction)

`acme` is not in the index. Charter refuses it and names two descriptor ids; the page says which pack each one is, or that the index does not list it: [light](own-pack-light.png) · [dark](own-pack-dark.png).

## Beside the graph view (issue #5)

The graph shows how the packs Charter **holds** build on each other. This list shows packs the index names and Charter does **not** hold yet. They meet only at the end of a run, where the new packs appear in the graph as in every other view.
