/** What a text field makes of a text: every line end becomes a line feed. */
export function asShown(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/**
 * The file's text after an edit in a text field. The field gives back all of
 * the text with its line ends turned into line feeds; only the stretch that
 * was edited is taken from it, so every other character stays as it is.
 */
export function withEdit(text: string, edited: string): string {
  const shown = asShown(text);
  if (shown === edited) return text;
  const most = Math.min(shown.length, edited.length);
  let start = 0;
  while (start < most && shown[start] === edited[start]) start++;
  let end = 0;
  while (end < most - start && shown[shown.length - 1 - end] === edited[edited.length - 1 - end]) end++;

  const [from, to] = placesIn(text, start, shown.length - end);
  const typed = edited.slice(start, edited.length - end).replaceAll('\n', usualLineEnd(text));
  return joined(joined(text.slice(0, from), typed), text.slice(to));
}

/** Two texts after each other, whose line ends at the seam stay two. */
function joined(before: string, after: string): string {
  return before.endsWith('\r') && after.startsWith('\n') ? `${before}\r${after}` : before + after;
}

/** Where two places of the shown text are in the text itself, whose line ends may take two characters. */
function placesIn(text: string, first: number, second: number): [number, number] {
  const place = (shown: number) => {
    let at = 0;
    for (let left = shown; left > 0; left--) at += text[at] === '\r' && text[at + 1] === '\n' ? 2 : 1;
    return at;
  };
  return [place(first), place(second)];
}

function usualLineEnd(text: string): string {
  const both = text.split('\r\n').length - 1;
  const returns = text.split('\r').length - 1 - both;
  const feeds = text.split('\n').length - 1 - both;
  if (both > feeds && both >= returns) return '\r\n';
  return returns > feeds ? '\r' : '\n';
}
