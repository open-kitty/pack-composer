import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { BrowserTab } from '../data-access/browser-tab';
import { readArchive, writeArchive } from '../draft/archive';
import {
  MANIFEST,
  changedFiles,
  changedSince,
  draftOf,
  fileInDoubt,
  filesToSave,
  groupsOf,
  isChanged,
  leavesOutManifest,
  savedName,
  textOf,
  unsavedFiles,
  withText,
  type Draft,
} from '../draft/draft-files';
import type { ArchiveProblem } from '../draft/tar';
import { clock } from '../draft/clock';
import { UnsavedDraft } from './unsaved-draft';

/** Goes with a navigation to the first page of the drafts, to discard the draft on arrival. */
export const DISCARD = 'discard the draft';

export interface RefusedArchive {
  readonly name: string;
  readonly problems: readonly ArchiveProblem[];
}

/** The person agreed to lose the draft as it was, not what they did since. */
const CHANGED_MEANWHILE: ArchiveProblem = {
  entry: null,
  reason: 'The draft here was changed or discarded while this archive was read, so nothing was replaced. Choose it again.',
};

export interface NotSaved {
  /** The time of day, so that a second failure reads differently. */
  readonly at: string;
  readonly reason: string;
}

/** A file handed to the browser that the person has not said they have. */
export interface Doubt {
  readonly at: string;
  /** How many files changed since. Those changes are not in it. */
  readonly later: number;
}

/** One file of the draft, as a page shows it. */
export interface OpenFile {
  readonly path: string;
  /** Null when the file is not text, or too large. */
  readonly text: string | null;
  readonly tooLarge: boolean;
  readonly size: number;
  readonly changed: boolean;
  readonly isManifest: boolean;
}

export interface ListedFile {
  readonly path: string;
  /** What happened to it; empty when nothing did. */
  readonly word: '' | 'changed' | 'left out';
}

export interface ListedGroup {
  readonly name: string;
  readonly files: readonly ListedFile[];
}

/** Above this a text field takes seconds to show a text. The largest text in Open Packs has an eighth of it. */
const MAX_TEXT = 1024 * 1024;

/**
 * The draft of this browser tab. The route of the drafts area provides it, so
 * it outlives a change of page. It is held in memory only: nothing here writes
 * to browser storage, the host or Charter.
 */
@Injectable()
export class DraftState {
  private readonly tab = inject(BrowserTab);
  private readonly mark = inject(UnsavedDraft);
  private readonly held = signal<Draft | null>(null);
  /** Counts drafts, so that nothing of one, be it work begun or an undo, lands in another. */
  readonly nth = signal(0);

  readonly draft = this.held.asReadonly();
  /** How many files differ from what was opened. */
  readonly changed = computed(() => this.of((draft) => changedFiles(draft).length, 0));
  /** How many files differ from what the person has as a file. */
  readonly unsaved = computed(() => this.of((draft) => unsavedFiles(draft).length, 0));
  /** Null while it does not matter whether the person has the last file. */
  readonly doubt = computed(() =>
    this.of<Doubt | null>((draft) => {
      const file = fileInDoubt(draft);
      return file && { at: file.at, later: changedSince(draft, file).length };
    }, null),
  );
  readonly withoutManifest = computed(() => this.of(leavesOutManifest, false));
  readonly hasPackFile = computed(() => this.of((draft) => draft.files.some((f) => f.path === 'pack.yaml'), false));
  readonly groups = computed<readonly ListedGroup[]>(() => {
    const withoutManifest = this.withoutManifest();
    return this.of(
      (draft) =>
        groupsOf(draft.files).map(({ name, files }) => ({
          name,
          files: files.map((f) => ({
            path: f.path,
            word: f.path === MANIFEST && withoutManifest ? 'left out' : isChanged(f) ? 'changed' : '',
          })),
        })),
      [],
    );
  });
  readonly busy = signal<'opening' | 'packing' | null>(null);
  readonly refused = signal<RefusedArchive | null>(null);
  /** When and why the last save gave no file; null when it did. */
  readonly notSaved = signal<NotSaved | null>(null);
  /** The last thing that happened, for the one announcer of each page. */
  readonly news = signal('');
  /** Whether the page still shows what was handed over. Until the person hides it, so that nothing moves while they type. */
  readonly telling = signal(false);

  private readonly hasUnsaved = computed(() => this.unsaved() > 0);

  constructor() {
    effect(() => this.mark.any.set(this.hasUnsaved()));
    effect((onCleanup) => {
      if (this.hasUnsaved()) onCleanup(this.tab.askBeforeClosing());
    });
  }

  /** Opens an archive as the draft. The draft that is open stays if the archive is refused. */
  async open(file: File): Promise<boolean> {
    if (this.busy()) return false;
    const before = this.held();
    this.busy.set('opening');
    this.refused.set(null);
    this.news.set('Opening…');
    try {
      const opened = await readArchive(file);
      const problems = opened.ok ? (this.held()?.files === before?.files ? [] : [CHANGED_MEANWHILE]) : opened.problems;
      if (!opened.ok || problems.length) {
        this.refused.set({ name: file.name, problems });
        this.news.set(`${file.name} was not opened.`);
        return false;
      }
      this.discard();
      this.held.set(draftOf(file.name, opened.archive));
      this.news.set(`${file.name} is open.`);
      return true;
    } catch {
      this.refused.set({ name: file.name, problems: [{ entry: null, reason: 'The browser failed while opening it.' }] });
      this.news.set(`${file.name} was not opened.`);
      return false;
    } finally {
      this.busy.set(null);
    }
  }

  /** The file at a path, or without one the file to begin with; null when the draft has none. */
  file(path?: string): OpenFile | null {
    const files = this.held()?.files ?? [];
    const file = path ? files.find((f) => f.path === path) : (files.find((f) => f.path === 'pack.yaml') ?? files[0]);
    if (!file) return null;
    // By what was opened, so that no text goes away while it is typed.
    const tooLarge = file.opened.length > MAX_TEXT;
    return { path: file.path, text: tooLarge ? null : textOf(file), tooLarge, size: file.now.length, changed: isChanged(file), isManifest: file.path === MANIFEST };
  }

  edit(path: string, text: string): void {
    this.held.update((draft) => draft && withText(draft, path, text));
  }

  /**
   * Packs the draft and hands it to the browser as a file. What the browser does with it is not known here,
   * so the draft stays unsaved until the person says that they have the file.
   */
  async handOver(): Promise<void> {
    const draft = this.held();
    if (!draft || this.busy()) return;
    const nth = this.nth();
    this.busy.set('packing');
    this.notSaved.set(null);
    try {
      const packed = await writeArchive(filesToSave(draft), draft.topFolder);
      if (nth !== this.nth()) return;
      if (!packed.ok) return this.sayNotSaved(packed.reason);
      const name = savedName(draft);
      this.tab.handOver(name, 'application/gzip', packed.bytes);
      const contents = new Map(draft.files.map((f) => [f.path, f.now]));
      const at = clock(new Date());
      this.held.update((now) => now && { ...now, handedOver: { at, name, contents, withoutManifest: leavesOutManifest(draft) } });
      this.telling.set(true);
      this.news.set(`${name} was handed to the browser at ${at}.`);
    } catch {
      if (nth === this.nth()) this.sayNotSaved('The browser could not make the file.');
    } finally {
      this.busy.set(null);
    }
  }

  /** The person says that they have the file that was last handed over, as it was then. */
  confirmFile(): void {
    const file = this.held()?.handedOver;
    if (!file) return;
    this.held.update((draft) => draft && { ...draft, confirmed: file });
    this.telling.set(false);
    this.news.set(`Noted: you have ${file.name} of ${file.at}.`);
  }

  discard(): void {
    this.nth.update((n) => n + 1);
    this.held.set(null);
    this.telling.set(false);
    this.notSaved.set(null);
    this.forgetNews();
  }

  /** What is over: a page that is opened anew says nothing of it. */
  forgetNews(): void {
    this.refused.set(null);
    this.news.set('');
  }

  private sayNotSaved(reason: string): void {
    const at = clock(new Date());
    this.notSaved.set({ at, reason });
    // What it tells of an earlier file could be taken for this one.
    this.telling.set(false);
    this.news.set(`The draft was not saved at ${at}. ${reason}`);
  }

  private of<T>(look: (draft: Draft) => T, none: T): T {
    const draft = this.held();
    return draft ? look(draft) : none;
  }
}
