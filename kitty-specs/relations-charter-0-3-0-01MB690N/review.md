# Review

A fresh reviewer read the change against the specification, the contract of Charter 0.3.0 and the review of the maintainer, and ran the web tests in a copy with probes. Verdict: approve, no blocking finding.

| Finding | Outcome |
|---|---|
| With a partial graph the list says that no id in the activation matches | Repaired, red first: it speaks of what it lists |
| The recorded fixture answers an address Charter 0.3.0 refuses | Said in the comment of the fixture, with what the real answer is |
| Until that branch is in, the card and the page of most artefacts show "Not Found" with 0.3.0 | Said in the text of the pull request |
| `effective-table.ts` links only artefacts with `effective-artifact` | Another page, out of scope: reported to the orchestrator |
| One test that went was the only one to see its branch | It stays away. The maintainer's review names it as a test for the test environment alone; NFR-003 now says so |
| A comment on `effective-artifact` is untrue for kinds without any link | Repaired |
| The architecture document does not say when "no title matches" is claimed | Added |
| The frame of the picture keeps a scroll margin of its own | Removed |
| The check of what the first page loads could pass without seeing a script | It now fails then, and when a script cannot be read |
