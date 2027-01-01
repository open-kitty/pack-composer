# Data model

All of it is in memory, in one tab.

| Thing | Holds |
|---|---|
| **DraftFile** | path, bytes now, bytes as opened (none if added), removed or not. Text is decoded strictly as UTF-8; if that fails the file is "not text" |
| **Draft** | files by path; start; state number; last saved contents and time; last answer |
| **Start** | `empty`, or file name and `pack_version` as opened; whether the pack was opened as a new version or as one's own; what Charter held for the descriptor id then (pack id, version, revision), or that it could not be read |
| **Known base** | the revision the draft is known to build on, or none. Set when Charter says `unchanged` to the files as opened, and when this tab registers the draft. Never set from a version |
| **Running** | none, a check, a question or a registration; one at a time, with a copy of the files and their state number |
| **Item** | kind (from the file name, the page's own grouping), id (from inside the file; the file name if it cannot be read), title, companion files |
| **Finding** | file, JSON pointer or none, words of the page |
| **Answer** | state number; `accepted` (Charter's result unchanged), `refused` (Charter's problem unchanged) or `no answer` with the reason |
| **Place** | what a pointer leads to: field, file, a file not in the draft, nowhere |

## Derived, never stored

- **Changed**: bytes now differ from bytes as opened. Typing a change back makes the file unchanged.
- **Unsaved**: contents differ from what was last handed to the browser; for a fresh draft, from what was opened.
- **Manifest**: in the archive only if nothing is changed.
- **Version not changed**: something is changed, and `pack_version` reads as it did when opened.
- **To delete in the repository**: paths as opened that are not in the saved archive.
- **Goes away**: items Charter lists for the held pack, over all pages, minus the draft's items, by kind and id. "Cannot compare" if a page of the list or a file of the draft cannot be read.

## Where it goes and what is asked, from one function

"Held" is looked up by descriptor id among all packs Charter holds: those of the offering, and each root of its `refusedClosures`, read one by one. The Register page does this today; the function is shared.

| What is known | Registration goes to | Precondition | Confirmation |
|---|---|---|---|
| Not held, and no pack has the pack id | the draft's `name`, can be changed | `If-None-Match: *` | none |
| Not held, but another pack has the pack id | nothing is sent; the page names that pack and asks for another pack id | | |
| Held, and its revision is the known base | the held pack id | `If-Match` with the revision on screen | none |
| Held, any other revision, or no known base | the held pack id | the same | "Replace 3.1.1 all the same" |
| Held and `modified` | the held pack id | the same | one of its own, and the one above if it applies |
| One of the reads was refused or not answered | nothing is sent; the page says why, and reads again when asked | | |
| No descriptor id can be read from `pack.yaml` | the pack id last known, or one the person types | as for that pack id: held or not | always, if held |

**A check** goes to the same pack id, with no precondition, and is possible in every row; where no pack id is known the person types one. The port needs a precondition "none" for this, allowed for a dry run only.
