import { asShown, withEdit } from './text-edit';

/** What a person does in the text field: the shown text, changed. */
const edit = (text: string, change: (shown: string) => string) => withEdit(text, change(asShown(text)));

describe('withEdit', () => {
  it.each([
    ['line feeds', 'one\ntwo\nthree\n'],
    ['returns and line feeds', 'one\r\ntwo\r\nthree\r\n'],
    ['returns', 'one\rtwo\rthree\r'],
    ['both kinds', '# one\r\ntwo\nthree\r\n\r\nfour\n'],
    ['a byte order mark', '\uFEFFone\r\ntwo\n'],
    ['no last line end', 'one\r\ntwo'],
  ])('changes one word and nothing else in a text with %s', (_, text) => {
    expect(edit(text, (shown) => shown.replace('two', '2'))).toBe(text.replace('two', '2'));
    expect(edit(text, (shown) => shown)).toBe(text);
  });

  it('gives a new line the end the file mostly uses', () => {
    expect(edit('a\r\nb\r\nc\n', (s) => s.replace('b', 'b\nnew'))).toBe('a\r\nb\r\nnew\r\nc\n');
    expect(edit('a\nb\nc\r\n', (s) => s.replace('b', 'b\nnew'))).toBe('a\nb\nnew\nc\r\n');
    expect(edit('', () => 'a\n')).toBe('a\n');
  });

  it('removes a line with its own end', () => {
    expect(edit('a\r\nb\r\nc\n', (s) => s.replace('b\n', ''))).toBe('a\r\nc\n');
  });

  it('gives back the text when an edit is typed back', () => {
    const text = 'a\r\nb\r\nc\r\n';
    const without = edit(text, (s) => s.replace('b\n', ''));
    expect(edit(without, (s) => s.replace('a\n', 'a\nb\n'))).toBe(text);
  });

  it('keeps two line ends two when what was between them goes', () => {
    expect(edit('a\rX\nb\n', (s) => s.replace('X', ''))).toBe('a\r\r\nb\n');
  });

  it('always gives a text that is shown as it was edited', () => {
    // Every text of up to four of these, edited to every other of up to three.
    const all = (length: number): string[] => (length ? all(length - 1).flatMap((t) => (t.length === length - 1 ? [t, ...['a', '\r', '\n'].map((c) => t + c)] : [t])) : ['']);
    const wrong = all(4).flatMap((text) => all(3).map((t) => [text, asShown(t)]).filter(([from, to]) => asShown(withEdit(from, to)) !== to));
    expect(all(4)).toHaveLength(121);
    expect(wrong).toEqual([]);
  });

  it('changes repeated text where it was changed', () => {
    expect(edit('aa\r\naa\r\n', (s) => s + 'aa\n')).toBe('aa\r\naa\r\naa\r\n');
    expect(edit('aaa', () => 'aa')).toBe('aa');
  });
});
