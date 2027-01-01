/**
 * Reads and writes tar archives of packs. Reading takes plain files and
 * folders only, and refuses whatever could write outside a pack's folder, hide
 * behind another file or be left out unseen. It names every entry it refuses.
 */

export interface PackFile {
  readonly bytes: Uint8Array;
  /** Kept, because a pack may bring scripts. No other part of the mode is. */
  readonly executable: boolean;
}

export type PackFiles = ReadonlyMap<string, PackFile>;

/** Why an archive is not opened. `entry` is null when the archive as a whole is meant. */
export interface ArchiveProblem {
  readonly entry: string | null;
  readonly reason: string;
}

export type TarContents =
  | { readonly ok: true; readonly files: PackFiles; readonly emptyFolders: readonly string[] }
  | { readonly ok: false; readonly problems: readonly ArchiveProblem[] };

/** This page's own limits. Without them, a small archive could take the browser minutes to check. */
export const MAX_ENTRIES = 10_000;
export const MAX_PATH = 4096;

const BLOCK = 512;
const USTAR = 'ustar\0';
const OTHER_TYPES: Readonly<Record<string, string>> = {
  '1': 'It is a link.',
  '2': 'It is a link.',
  '3': 'It is a device.',
  '4': 'It is a device.',
  '6': 'It is a pipe.',
};

/** Ends reading: past this entry nothing in the archive can be trusted. */
class Unreadable extends Error {
  constructor(
    readonly entry: string | null,
    readonly reason: string,
  ) {
    super(reason);
  }
}

export function readTar(tar: Uint8Array): TarContents {
  try {
    return readEntries(tar);
  } catch (e) {
    if (e instanceof Unreadable) return { ok: false, problems: [{ entry: e.entry, reason: e.reason }] };
    throw e;
  }
}

function readEntries(tar: Uint8Array): TarContents {
  const files = new Map<string, PackFile>();
  const folders = new Set<string>();
  const seen = new Map<string, string>();
  const problems: ArchiveProblem[] = [];
  let forAll: ExtraHeader = {};
  let forNext: ExtraHeader = {};
  let longName: string | null = null;
  let entries = 0;
  let at = 0;

  for (;;) {
    if (at + BLOCK > tar.length) throw new Unreadable(null, 'The archive ends too early. It may be cut off.');
    const header = tar.subarray(at, at + BLOCK);
    if (header.every((b) => b === 0)) break;
    at += BLOCK;
    if (!checksumFits(header)) throw new Unreadable(null, `Entry ${entries + 1} is damaged: its checksum is wrong.`);

    const type = String.fromCharCode(header[156]);
    const isExtra = type === 'L' || type === 'K' || type === 'x' || type === 'g';
    const pax: ExtraHeader = isExtra ? {} : { ...forAll, ...forNext };
    const name = isExtra ? textAt(header, 0, 100) : (pax.path ?? longName ?? nameOf(header));
    if (!isExtra && ++entries > MAX_ENTRIES) throw new Unreadable(null, `It holds more than ${MAX_ENTRIES.toLocaleString('en')} entries, the most this page opens.`);
    if (name.length > MAX_PATH) throw new Unreadable(`${name.slice(0, 60)}…`, `Its path is longer than ${MAX_PATH.toLocaleString('en')} characters, the most this page opens.`);
    const size = pax.size !== undefined ? wholeNumber(pax.size, 10) : wholeNumber(textAt(header, 124, 12).trim() || '0', 8);
    if (size === null) throw new Unreadable(name, 'Its size cannot be read.');
    if (at + size > tar.length) throw new Unreadable(name, 'The archive ends inside it. It may be cut off.');
    const bytes = tar.subarray(at, at + size);
    at += Math.ceil(size / BLOCK) * BLOCK;

    if (type === 'x') forNext = paxRecords(bytes);
    else if (type === 'g') forAll = { ...forAll, ...paxRecords(bytes) };
    else if (type === 'L') longName = decode(bytes).replace(/\0.*$/s, '');
    if (isExtra) continue;
    forNext = {};
    longName = null;

    const isFolder = type === '5' || ((type === '0' || type === '\0') && name.endsWith('/'));
    const isFile = !isFolder && (type === '0' || type === '\0');
    const path = trimmed(name, isFolder);
    if (isFolder && (path === '' || path === '.')) continue;

    const reason =
      !isFile && !isFolder
        ? (OTHER_TYPES[type] ?? 'It is neither a file nor a folder.')
        : pax.sparse
          ? 'It is stored with holes, which this page does not read.'
          : isFolder && size > 0
            ? 'It is a folder with contents of its own.'
            : problemWithPath(path);
    if (reason) {
      problems.push({ entry: name, reason });
      continue;
    }
    if (isFolder) {
      folders.add(path);
      continue;
    }
    const same = seen.get(path.toLowerCase());
    if (same !== undefined) {
      problems.push({ entry: name, reason: same === path ? 'It is in the archive twice.' : `It differs from ${same} only in upper and lower case.` });
      continue;
    }
    seen.set(path.toLowerCase(), path);
    files.set(path, { bytes, executable: ((wholeNumber(textAt(header, 100, 8).trim(), 8) ?? 0) & 0o100) !== 0 });
  }

  if (tar.subarray(at).some((b) => b !== 0)) throw new Unreadable(null, 'There is more in it after its end.');
  problems.push(...insideFiles(files, folders));
  return problems.length ? { ok: false, problems } : { ok: true, files, emptyFolders: emptyOnes(files, folders) };
}

/** Without "./" before it, and a folder without slashes behind it. By hand, because a pattern for the end can start anew from every slash. */
function trimmed(name: string, isFolder: boolean): string {
  let [from, to] = [0, name.length];
  while (name.startsWith('./', from)) for (from += 2; name[from] === '/'; ) from++;
  if (isFolder) while (to > from && name[to - 1] === '/') to--;
  return name.slice(from, to);
}

/** Folders, and files in folders, where the archive has a file. Case does not tell two paths apart: on many disks it cannot. */
function insideFiles(files: PackFiles, folders: ReadonlySet<string>): ArchiveProblem[] {
  const problems: ArchiveProblem[] = [];
  const all = [...[...files.keys()].map((path) => ({ path, isFile: true })), ...[...folders].map((path) => ({ path, isFile: false }))]
    .map((entry) => ({ ...entry, key: placeOf(entry.path.toLowerCase()) }))
    .sort((a, b) => byCodePoint(a.key, b.key) || Number(b.isFile) - Number(a.isFile));
  let file: (typeof all)[number] | null = null;
  for (const entry of all) {
    if (file && entry.key === file.key) problems.push({ entry: entry.path, reason: 'It is a file and a folder.' });
    else if (file && entry.key.startsWith(`${file.key}\0`)) problems.push({ entry: entry.path, reason: `${file.path} is a file, so nothing can be inside it.` });
    else file = entry.isFile ? entry : null;
  }
  return problems;
}

/** Folders with nothing in them, not even another folder. */
function emptyOnes(files: PackFiles, folders: ReadonlySet<string>): string[] {
  if (!folders.size) return [];
  const all = [...files.keys(), ...folders].map((path) => ({ path, key: placeOf(path) })).sort((a, b) => byCodePoint(a.key, b.key));
  return all.filter(({ path, key }, i) => folders.has(path) && !all[i + 1]?.key.startsWith(`${key}\0`)).map(({ path }) => path);
}

/** Sorted by this, all that is in a folder comes right after it, so that one look ahead is enough. */
function placeOf(path: string): string {
  return path.replaceAll('/', '\0');
}

/** The archive's bytes: the same files always give the same bytes. */
export function writeTar(files: PackFiles): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const path of [...files.keys()].sort(byCodePoint)) {
    const { bytes, executable } = files.get(path)!;
    const split = splitPath(path);
    if (!split) {
      const record = encode(paxRecord('path', path));
      parts.push(headerFor({ name: 'pax', prefix: '' }, record.length, 'x', false), record, padding(record.length));
    }
    parts.push(headerFor(split ?? { name: path.slice(-100), prefix: '' }, bytes.length, '0', executable), bytes, padding(bytes.length));
  }
  parts.push(new Uint8Array(2 * BLOCK));
  return concat(parts);
}

export function concat(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
}

export function byCodePoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function problemWithPath(path: string): string | null {
  if (path.startsWith('/')) return 'Its path does not start in the pack.';
  if (/(^|\/)\.\.(\/|$)/.test(path)) return 'Its path leads out of the pack.';
  // So that two names can be compared without regard to case, and each is written back as it was read.
  if (/[^A-Za-z0-9._/-]/.test(path)) return 'Its name has a character this page does not open: it takes letters without accents, digits, ".", "_" and "-".';
  if (/(^|\/)\.?(\/|$)/.test(path)) return 'Its path cannot be read.';
  return null;
}

function nameOf(header: Uint8Array): string {
  const name = textAt(header, 0, 100);
  // GNU tar's own format has other things where ustar has the prefix.
  const prefix = decode(header.subarray(257, 263)) === USTAR ? textAt(header, 345, 155) : '';
  return prefix ? `${prefix}/${name}` : name;
}

/** What is used of an extra header. The rest is dropped, so that a large one costs nothing for each entry. */
interface ExtraHeader {
  path?: string;
  size?: string;
  sparse?: true;
}

export function paxRecords(bytes: Uint8Array): ExtraHeader {
  const records: ExtraHeader = {};
  let at = 0;
  while (at < bytes.length) {
    const space = bytes.indexOf(0x20, at);
    const length = space < 0 ? null : wholeNumber(decode(bytes.subarray(at, space)), 10);
    const record = length ? decode(bytes.subarray(space + 1, at + length)) : '';
    const equals = record.indexOf('=');
    if (!length || at + length > bytes.length || !record.endsWith('\n') || equals < 1) {
      throw new Unreadable(null, 'An extra header in it cannot be read.');
    }
    const key = record.slice(0, equals);
    if (key === 'path' || key === 'size') records[key] = record.slice(equals + 1, -1);
    else if (key.startsWith('GNU.sparse')) records.sparse = true;
    at += length;
  }
  return records;
}

function paxRecord(key: string, value: string): string {
  const rest = ` ${key}=${value}\n`;
  let length = rest.length;
  while (length !== String(length).length + rest.length) length = String(length).length + rest.length;
  return length + rest;
}

/** Where ustar can split a path in two; null when it cannot hold it. */
function splitPath(path: string): { name: string; prefix: string } | null {
  if (path.length <= 100) return { name: path, prefix: '' };
  const slash = path.indexOf('/', path.length - 101);
  return slash > 0 && slash <= 155 && slash < path.length - 1 ? { name: path.slice(slash + 1), prefix: path.slice(0, slash) } : null;
}

function headerFor(path: { name: string; prefix: string }, size: number, type: string, executable: boolean): Uint8Array {
  const header = new Uint8Array(BLOCK);
  const put = (text: string, at: number) => header.set(encode(text), at);
  const octal = (value: number, width: number) => `${value.toString(8).padStart(width - 1, '0')}\0`;
  put(path.name, 0);
  put(octal(executable ? 0o755 : 0o644, 8), 100);
  put(octal(0, 8), 108);
  put(octal(0, 8), 116);
  put(octal(size, 12), 124);
  put(octal(0, 12), 136);
  put(' '.repeat(8), 148);
  put(type, 156);
  put(`${USTAR}00`, 257);
  put(path.prefix, 345);
  put(`${checksum(header).toString(8).padStart(6, '0')}\0 `, 148);
  return header;
}

function checksumFits(header: Uint8Array): boolean {
  const blank = header.slice();
  blank.fill(0x20, 148, 156);
  return wholeNumber(textAt(header, 148, 8).trim(), 8) === checksum(blank);
}

function checksum(header: Uint8Array): number {
  return header.reduce((sum, b) => sum + b, 0);
}

function wholeNumber(text: string, base: 8 | 10): number | null {
  return (base === 8 ? /^[0-7]{1,20}$/ : /^[0-9]{1,20}$/).test(text) ? parseInt(text, base) : null;
}

function padding(size: number): Uint8Array {
  return new Uint8Array((BLOCK - (size % BLOCK)) % BLOCK);
}

function textAt(bytes: Uint8Array, at: number, length: number): string {
  return decode(bytes.subarray(at, at + length)).replace(/\0.*$/s, '');
}

function decode(bytes: Uint8Array): string {
  // A byte order mark in a name stays, and is refused with it.
  return new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
}

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}
