# Trying it, once built

Needs a Charter `service-v0.1.0-rc.10` with registration on and a token with `offering:read`, `offering:publish` and `activation:read`, with `foundation`, `testing` and `java` of Open Packs v0.4.0 registered, and the archive `java-v3.1.0.tar.gz`.

1. **Keep** (PR 1 and 2). Open the archive as a new version, 3.2.0. Change one sentence in `java-conventions`. Go to Offering and back: the draft is there. Reload: the browser asks. Save, unpack, and compare with the original: two files differ, and the manifest is gone, as the page said.
2. **Problems** (PR 3). Set `scope: nonsense` and check. Follow the problem: focus is on `scope`. Change it back: the old answer says that it is about an earlier state.
3. **Register** (PR 3). Check, then open Register. It asks for a confirmation, because the file does not say what it began from. Register, change the pack from elsewhere, and register again: the confirmation is back. A second tab with the old draft is refused, and keeps its draft.
4. **Form** (PR 4). Start an empty pack, add one item of each kind, let it depend on `foundation`, and register, without opening the text.
5. **Profile** (PR 7). In a draft of `java`, make "Spring Sam" as in `design/`. Register, and open the profile in the Offering.
6. Do 2 and 5 with the keyboard alone, and once with a screen reader.
