import type { PackArchive } from './archive';
import { byCodePoint, type PackFiles } from './tar';
import { asShown, withEdit } from './text-edit';

/** Lists the checksums of a pack's files. It is wrong as soon as one of the files it lists changes. */
export const MANIFEST = 'pack-manifest.yaml';

export interface DraftFile {
  readonly path: string;
  readonly opened: Uint8Array;
  readonly now: Uint8Array;
  readonly executable: boolean;
}

/** A file that was handed to the browser. What became of it is not known here. */
export interface HandedOver {
  /** The time of day, as the page says it. */
  readonly at: string;
  readonly name: string;
  readonly contents: ReadonlyMap<string, Uint8Array>;
  readonly withoutManifest: boolean;
}

/** A pack being changed. It is a value: a change makes a new one. */
export interface Draft {
  /** The file it was opened from, by which the page calls it. */
  readonly from: string;
  readonly topFolder: string;
  readonly emptyFolders: readonly string[];
  readonly beside: readonly string[];
  readonly files: readonly DraftFile[];
  /** The last file handed to the browser. */
  readonly handedOver: HandedOver | null;
  /** The last of them that the person said they have. */
  readonly confirmed: HandedOver | null;
}

export interface FileGroup {
  readonly name: string;
  readonly files: readonly DraftFile[];
}

export function draftOf(from: string, archive: PackArchive): Draft {
  return {
    from,
    topFolder: archive.topFolder,
    emptyFolders: archive.emptyFolders,
    beside: archive.beside,
    files: [...archive.files]
      .map(([path, { bytes, executable }]) => ({ path, opened: bytes, now: bytes, executable }))
      .sort((a, b) => byCodePoint(a.path, b.path)),
    handedOver: null,
    confirmed: null,
  };
}

/** By contents, so a change that is typed back is none. */
export function isChanged(file: DraftFile): boolean {
  return !sameBytes(file.now, file.opened);
}

export function changedFiles(draft: Draft): readonly DraftFile[] {
  return draft.files.filter(isChanged);
}

/** The files that differ from what the person has as a file: what they last said they have, or else what was opened. */
export function unsavedFiles(draft: Draft): readonly DraftFile[] {
  return changedSince(draft, draft.confirmed);
}

/** The files that differ from what a file handed over holds; without one, from what was opened. */
export function changedSince(draft: Draft, file: HandedOver | null): readonly DraftFile[] {
  return draft.files.filter(({ path, now, opened }) => !sameBytes(now, file?.contents.get(path) ?? opened));
}

/**
 * The last file handed to the browser, while it matters whether the person has it: it holds
 * changes that they have in no other file, and they have not said that they have this one.
 */
export function fileInDoubt({ files, handedOver, confirmed }: Draft): HandedOver | null {
  if (!handedOver || handedOver === confirmed) return null;
  const news = files.some(({ path, opened }) => !sameBytes(handedOver.contents.get(path) ?? opened, confirmed?.contents.get(path) ?? opened));
  return news ? handedOver : null;
}

/** The manifest goes once anything has changed, because its checksums no longer fit. */
export function leavesOutManifest(draft: Draft): boolean {
  return draft.files.some((file) => file.path === MANIFEST) && changedFiles(draft).length > 0;
}

export function filesToSave(draft: Draft): PackFiles {
  const withoutManifest = leavesOutManifest(draft);
  return new Map(
    draft.files
      .filter((file) => !(withoutManifest && file.path === MANIFEST))
      .map((file) => [file.path, { bytes: file.now, executable: file.executable }]),
  );
}

/** `java-v3.1.0.tar.gz` is saved as `java-v3.1.0-draft.tar.gz`, and so is that one. */
export function savedName(draft: Draft): string {
  return `${draft.from.replace(/\.(tar\.gz|tgz)$/i, '').replace(/-draft$/, '')}-draft.tar.gz`;
}

/** The text in a file as a text field shows it; null when the file is not text. */
export function textOf(file: DraftFile): string | null {
  const text = decodeText(file.now);
  return text === null ? null : asShown(text);
}

/** The draft with the text of one file as edited in a text field. The manifest and files that are not text stay. */
export function withText(draft: Draft, path: string, typed: string): Draft {
  // With this character in it a file is no text any more, and could not be mended here.
  const edited = typed.replaceAll('\0', '');
  return {
    ...draft,
    files: draft.files.map((file) => {
      const text = file.path === path && path !== MANIFEST ? decodeText(file.now) : null;
      if (text === null) return file;
      // Typed back, it is the file that was opened, whatever became of its line ends in between.
      if (edited === asShown(decodeText(file.opened)!)) return { ...file, now: file.opened };
      return { ...file, now: new TextEncoder().encode(withEdit(text, edited)) };
    }),
  };
}

const TOP = 'Top of the pack';

/** The files by the folder of the pack they are in, those in no folder first. */
export function groupsOf(files: readonly DraftFile[]): readonly FileGroup[] {
  const groups = new Map<string, DraftFile[]>();
  for (const file of files) {
    const folder = file.path.includes('/') ? file.path.split('/')[0] : '';
    const group = groups.get(folder);
    if (group) group.push(file);
    else groups.set(folder, [file]);
  }
  return [...groups].sort(([a], [b]) => byCodePoint(a, b)).map(([folder, inIt]) => ({ name: folder || TOP, files: inIt }));
}

function decodeText(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    return text.includes('\0') ? null : text;
  } catch {
    return null;
  }
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a === b || (a.length === b.length && a.every((byte, i) => byte === b[i]));
}
