# Red proof for step 1

Each line of behaviour was broken in a copy of the code, one at a time, and the whole suite was run. A test had to fail for that reason. All did; three had no test at first (marked *), and one test passed for the wrong reason until it was corrected (marked **).

| Broken | Test that failed |
|---|---|
| The browser asks before closing; it stops asking once saved | has the browser ask before closing only while something is not saved |
| A draft discarded while it is packed is not handed over | hands over nothing of a draft that was discarded while it was packed |
| Text typed while the draft is packed stays unsaved | counts what is typed while the draft is packed as not saved |
| The browser cannot read the file any more | says so when the browser cannot read the file any more |
| The open draft stays when another archive is refused | keeps the open draft when another archive is refused |
| The draft outlives a change of page | keeps the draft while the person is on another page |
| Focus on the refusal, on the draft's heading, on the file's heading | names what is wrong ...; opens an archive ...; shows the file the address names ... |
| The person is asked before a draft is replaced | asks before another archive takes the place of the draft |
| The same file can be chosen again * | every test that opens an archive |
| The selection field keeps the focus | leaves the focus in the selection field ... |
| The manifest cannot be typed in | shows the manifest without letting it be changed ... |
| News that is over is gone; a hidden message stays hidden * | announces each save anew, and nothing that is over |
| Undo keeps to one file * | gives each file a field of its own ... |
| The link of the shown file leads to its text | leads from the link of the shown file to its text ... |
| Unpacking bit by bit | stops unpacking at the limit, whatever the packed size says |
| The limit on a path; large headers dropped | refuses a path that is too long at once ...; does not take longer for each entry ... |
| No replacement of a draft changed meanwhile | does not replace a draft that was changed or discarded while the archive was read |
| The person stays where they went; the refusal is said later | leaves the person where they went ... |
| The refusal is on the draft's page too, and not forgotten there | says on the page of the draft, too, that another archive was not opened ... |
| Another draft in place of the open one: said, focused, with a field of its own | says when another draft takes the place of the one the person looks at |
| A change typed back, with another line end than usual | is as it was opened when a line is typed back ... |
| A byte order mark in a text; in a name | keeps a byte order mark ...; refuses a byte order mark and names it |
| Files beside the pack's folder are named | finds the pack beside the file macOS adds, and names that file |
| A folder with contents; two line ends at a seam; a character that makes a text no text | refuses a folder with contents ...; keeps two line ends two ...; takes no character ... |
| Extra headers do not count as entries; paths that differ in case; pax size; prefix of GNU's format; checksum; end of the archive | the specs of `readTar` and `writeTar` |
| One thing at a time, for opening ** and saving | does one thing at a time |
| A failed save is said, each time anew, on both pages; the draft stays unsaved | says so when a save fails ...; shows and announces on ... each time a save failed ... |
| Nothing is said of a failed save once the draft is discarded | says nothing of a failed save once the draft is discarded ... |
| An unforeseen failure while opening is said; the open draft stays | says so when opening fails for an unforeseen reason ... |
| Nothing is saved beyond the limits of opening, unpacked or packed | does not save what no page could open again; writes up to the limit that opening has ... |
| Very large texts by size only | shows a very large text by its size only ... |

Against the first version of `tar.ts`, the test of deep paths takes 10 seconds and that of a large header 3.5; now 0.3 and 0.02. The limits in the test are 4 and 1.5 seconds.
