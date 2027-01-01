import { concat, readTar, writeTar, type ArchiveProblem, type PackFile, type PackFiles } from './tar';

/** This page's own limit, packed and unpacked: a small archive could otherwise fill the memory of the browser. */
export const MAX_BYTES = 32 * 1024 * 1024;

const AT_ONCE = 16 * 1024;

/** A pack's files as an archive holds them, with paths from the pack's own folder. */
export interface PackArchive {
  readonly files: PackFiles;
  /** The one folder all files were in, written again when the pack is saved; empty when there was none. */
  readonly topFolder: string;
  /** Folders without a file. A saved archive does not have them, so the page names them. */
  readonly emptyFolders: readonly string[];
  /** What macOS put beside the pack's folder. It is no part of the pack, so it is named and not saved. */
  readonly beside: readonly string[];
}

export type OpenedArchive =
  | { readonly ok: true; readonly archive: PackArchive }
  | { readonly ok: false; readonly problems: readonly ArchiveProblem[] };

export type WrittenArchive = { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> } | { readonly ok: false; readonly reason: string };

/** Opens a `.tar.gz` of a pack: whole, or not at all. */
export async function readArchive(file: Pick<Blob, 'size' | 'arrayBuffer'>): Promise<OpenedArchive> {
  const refuse = (reason: string): OpenedArchive => ({ ok: false, problems: [{ entry: null, reason }] });
  if (file.size > MAX_BYTES) return refuse('It is larger than 32 MiB, the most this page opens.');
  const content = await file.arrayBuffer().catch(() => null);
  if (!content) return refuse('The browser could not read it. It may have been moved or changed since you chose it.');
  const packed = new Uint8Array(content);
  if (packed[0] === 0x50 && packed[1] === 0x4b) return refuse('It is a zip. This page opens .tar.gz only.');
  if (packed[0] !== 0x1f || packed[1] !== 0x8b) return refuse('It is not a .tar.gz.');
  const tar = await gunzip(packed);
  if (tar === 'too large') return refuse('It holds more than 32 MiB when unpacked, the most this page opens.');
  if (tar === 'damaged') return refuse('It cannot be unpacked. It may be damaged, cut off, or packed in several parts, which this page does not open.');
  const read = readTar(tar);
  if (!read.ok) return read;
  if (!read.files.size) return refuse('There is no file in it.');
  return { ok: true, archive: fromTop(read.files, read.emptyFolders) };
}

/** The same files as a `.tar.gz`, in the folder they came in. One that `readArchive` would refuse for its size is not written. */
export async function writeArchive(files: PackFiles, topFolder: string): Promise<WrittenArchive> {
  const placed = topFolder ? new Map([...files].map(([path, file]) => [`${topFolder}/${path}`, file])) : files;
  const tar = writeTar(placed);
  if (tar.length > MAX_BYTES) return { ok: false, reason: 'It would hold more than 32 MiB when unpacked, and this page could not open it again.' };
  const packed = await through(new CompressionStream('gzip'), tar, Infinity);
  if (typeof packed === 'string') throw new Error(`Packing failed: ${packed}`);
  if (packed.length > MAX_BYTES) return { ok: false, reason: 'It would be larger than 32 MiB, and this page could not open it again.' };
  return { ok: true, bytes: packed };
}

function gunzip(packed: Uint8Array): Promise<Uint8Array | 'too large' | 'damaged'> {
  return through(new DecompressionStream('gzip'), packed, MAX_BYTES);
}

async function through(
  stream: CompressionStream | DecompressionStream,
  bytes: Uint8Array,
  limit: number,
): Promise<Uint8Array<ArrayBuffer> | 'too large' | 'damaged'> {
  const writer = stream.writable.getWriter();
  // Fails together with the reader below, which is where it is seen.
  feed(writer, bytes).catch(() => undefined);
  const reader = stream.readable.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return concat(parts);
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return 'too large';
      }
      parts.push(value);
    }
  } catch {
    return 'damaged';
  }
}

/** Bit by bit: a browser unpacks all it is given at once, and a small archive can unpack to many gigabytes. */
async function feed(writer: WritableStreamDefaultWriter<BufferSource>, bytes: Uint8Array): Promise<void> {
  for (let at = 0; at < bytes.length; at += AT_ONCE) {
    await writer.write(bytes.subarray(at, at + AT_ONCE) as Uint8Array<ArrayBuffer>);
  }
  await writer.close();
}

function fromTop(files: PackFiles, folders: readonly string[]): PackArchive {
  // macOS puts a "._" file beside the pack's folder. It does not speak for where the pack starts.
  const tops = new Set([...files.keys()].filter((path) => !path.startsWith('._')).map((path) => (path.includes('/') ? path.split('/')[0] : '')));
  const topFolder = tops.size === 1 ? [...tops][0] : '';
  if (!topFolder) return { files, topFolder, emptyFolders: folders, beside: [] };
  const inPack = (path: string) => path.startsWith(`${topFolder}/`);
  const inside = (path: string) => path.slice(topFolder.length + 1);
  return {
    files: new Map<string, PackFile>([...files].filter(([path]) => inPack(path)).map(([path, file]) => [inside(path), file])),
    topFolder,
    emptyFolders: folders.map((path) => (inPack(path) ? inside(path) : path)),
    beside: [...files.keys()].filter((path) => !inPack(path)),
  };
}
