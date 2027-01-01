import { TestBed } from '@angular/core/testing';

import { MAX_BYTES, readArchive } from '../draft/archive';
import { textOf } from '../draft/draft-files';
import { teamRules, TEAM_RULES } from '../testing/archives';
import { DraftState } from './draft.state';

const NAMES = 'styleguides/names.styleguide.yaml';

async function archive(name = 'team-rules-v1.0.0.tar.gz', changes: Record<string, string> = {}): Promise<File> {
  return new File([await teamRules(changes)], name);
}

/** What the browser is handed, in place of a real download. */
function downloads() {
  const handed: { name: string; blob: Blob }[] = [];
  let last: Blob;
  URL.createObjectURL = vi.fn((blob: Blob) => ((last = blob), 'blob:test')) as typeof URL.createObjectURL;
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    handed.push({ name: this.download, blob: last });
  });
  return handed;
}

/** Whether the browser would ask before the tab is closed. */
function asks(): boolean {
  TestBed.tick();
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

async function filesIn(blob: Blob): Promise<Record<string, string>> {
  const opened = await readArchive(blob);
  if (!opened.ok) throw new Error(JSON.stringify(opened.problems));
  return Object.fromEntries([...opened.archive.files].map(([path, f]) => [path, new TextDecoder().decode(f.bytes)]));
}

describe('DraftState', () => {
  let state: DraftState;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [DraftState] });
    state = TestBed.inject(DraftState);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  const editNames = (from: string, to: string) => {
    const file = state.draft()!.files.find((f) => f.path === NAMES)!;
    state.edit(NAMES, textOf(file)!.replace(from, to));
  };

  it('hands over an archive in which only the edited value differs, without the manifest', async () => {
    const handed = downloads();
    await state.open(await archive());
    editNames('Names', 'Good names');
    await state.handOver();
    expect(handed.map((h) => h.name)).toEqual(['team-rules-v1.0.0-draft.tar.gz']);
    const { 'pack-manifest.yaml': _, ...rest } = TEAM_RULES;
    expect(await filesIn(handed[0].blob)).toEqual({ ...rest, [NAMES]: TEAM_RULES[NAMES].replace('Names', 'Good names') });
    expect(state.draft()!.handedOver?.withoutManifest).toBe(true);
  });

  it('hands over what was opened when nothing changed, manifest included', async () => {
    const handed = downloads();
    await state.open(await archive());
    await state.handOver();
    expect(await filesIn(handed[0].blob)).toEqual(TEAM_RULES);
    expect(state.draft()!.handedOver?.withoutManifest).toBe(false);
  });

  it('has the browser ask before closing until the person has what they changed as a file', async () => {
    downloads();
    expect(asks()).toBe(false);
    await state.open(await archive());
    expect(asks()).toBe(false);
    editNames('Names', 'Good names');
    expect(asks()).toBe(true);
    editNames('Good names', 'Names');
    expect(asks()).toBe(false);
    editNames('Names', 'Good names');
    await state.handOver();
    // The browser may have dropped it: a cancelled dialog looks the same from here.
    expect(asks()).toBe(true);
    state.confirmFile();
    expect(asks()).toBe(false);
    // The file the person has is not the one that was opened any more.
    editNames('Good names', 'Names');
    expect(asks()).toBe(true);
    state.discard();
    expect(asks()).toBe(false);
  });

  it('takes the word of the person only for what was handed over', async () => {
    downloads();
    await state.open(await archive());
    state.confirmFile();
    editNames('Names', 'Good names');
    expect(state.unsaved()).toBe(1);
    await state.handOver();
    state.edit('README.md', 'more');
    state.confirmFile();
    state.confirmFile();
    expect(state.unsaved()).toBe(1);
    await state.handOver();
    // Of the second file nothing is known; the first is still there.
    expect(state.unsaved()).toBe(1);
    state.edit('README.md', TEAM_RULES['README.md']);
    expect(state.unsaved()).toBe(0);
    state.edit('README.md', 'more');
    state.confirmFile();
    expect(state.unsaved()).toBe(0);
  });

  it('counts what is typed while the draft is packed as not saved', async () => {
    const handed = downloads();
    await state.open(await archive());
    editNames('Names', 'Good names');
    const packing = state.handOver();
    editNames('Good', 'Better');
    await packing;
    expect((await filesIn(handed[0].blob))[NAMES]).toContain('Good names');
    state.confirmFile();
    expect(state.unsaved()).toBe(1);
  });

  it('hands over nothing of a draft that was discarded while it was packed', async () => {
    const handed = downloads();
    await state.open(await archive());
    const packing = state.handOver();
    state.discard();
    await packing;
    expect(handed).toEqual([]);
    expect(state.draft()).toBeNull();
    expect(state.busy()).toBeNull();
  });

  it('keeps the open draft when another archive is refused', async () => {
    await state.open(await archive());
    editNames('Names', 'Good names');
    const before = state.draft();
    expect(await state.open(new File(['no archive'], 'notes.txt'))).toBe(false);
    expect(state.draft()).toBe(before);
    expect(state.refused()).toEqual({ name: 'notes.txt', problems: [{ entry: null, reason: 'It is not a .tar.gz.' }] });
    expect(await state.open(await archive('other.tar.gz'))).toBe(true);
    expect(state.draft()!.from).toBe('other.tar.gz');
    expect(state.refused()).toBeNull();
  });

  it('does not replace a draft that was changed or discarded while the archive was read', async () => {
    await state.open(await archive());
    let opening = state.open(await archive('other.tar.gz'));
    editNames('Names', 'Good names');
    expect(await opening).toBe(false);
    expect(state.draft()!.from).toBe('team-rules-v1.0.0.tar.gz');
    expect(state.unsaved()).toBe(1);
    expect(state.refused()!.problems[0].reason).toContain('nothing was replaced');
    opening = state.open(await archive('other.tar.gz'));
    state.discard();
    expect(await opening).toBe(false);
    expect(state.draft()).toBeNull();
  });

  it('replaces a draft of which the person only said, while the archive was read, that they have the file', async () => {
    downloads();
    await state.open(await archive());
    editNames('Names', 'Good names');
    await state.handOver();
    const opening = state.open(await archive('other.tar.gz'));
    state.confirmFile();
    expect(await opening).toBe(true);
    expect(state.draft()!.from).toBe('other.tar.gz');
  });

  it('does one thing at a time', async () => {
    const handed = downloads();
    const [first, second] = [await archive(), await archive('second.tar.gz')];
    const opening = state.open(first);
    expect(await state.open(second)).toBe(false);
    expect(await opening).toBe(true);
    expect(state.refused()).toBeNull();
    expect(state.draft()!.from).toBe('team-rules-v1.0.0.tar.gz');
    await Promise.all([state.handOver(), state.handOver()]);
    expect(handed).toHaveLength(1);
  });

  it('shows a very large text by its size only, and never takes away one that grows', async () => {
    await state.open(await archive('a.tar.gz', { 'README.md': 'x'.repeat(1024 * 1024 + 1) }));
    expect(state.file('README.md')).toMatchObject({ text: null, tooLarge: true });
    state.edit('pack.yaml', 'x'.repeat(1024 * 1024 + 1));
    expect(state.file('pack.yaml')!.text).toHaveLength(1024 * 1024 + 1);
  });

  /** A browser whose own packing or unpacking fails for a reason nobody foresaw. */
  const breaks = (name: 'CompressionStream' | 'DecompressionStream') =>
    vi.stubGlobal(
      name,
      class {
        constructor() {
          throw new Error('out of memory');
        }
      },
    );

  it('says so when a save fails, keeps the draft as unsaved, and forgets it with the next save', async () => {
    const handed = downloads();
    await state.open(await archive());
    editNames('Names', 'Good names');
    breaks('CompressionStream');
    await state.handOver();
    expect(handed).toEqual([]);
    expect(state.notSaved()!.reason).toBe('The browser could not make the file.');
    expect(state.news()).toMatch(/^The draft was not saved at \d\d:\d\d:\d\d\. The browser could not make the file\.$/);
    expect(state.unsaved()).toBe(1);
    expect(state.busy()).toBeNull();
    vi.unstubAllGlobals();
    await state.handOver();
    expect(handed).toHaveLength(1);
    expect(state.notSaved()).toBeNull();
  });

  it('says nothing of a failed save once the draft is discarded, be it before or after the failure', async () => {
    const pack = await archive();
    await state.open(pack);
    breaks('CompressionStream');
    const packing = state.handOver();
    state.discard();
    await packing;
    expect([state.notSaved(), state.news()]).toEqual([null, '']);
    await state.open(pack);
    await state.handOver();
    expect(state.notSaved()).not.toBeNull();
    state.discard();
    expect(state.notSaved()).toBeNull();
  });

  it('says so when opening fails for an unforeseen reason, and keeps the open draft', async () => {
    await state.open(await archive());
    breaks('DecompressionStream');
    expect(await state.open(await archive('other.tar.gz'))).toBe(false);
    expect(state.refused()).toEqual({ name: 'other.tar.gz', problems: [{ entry: null, reason: 'The browser failed while opening it.' }] });
    expect(state.news()).toBe('other.tar.gz was not opened.');
    expect(state.draft()!.from).toBe('team-rules-v1.0.0.tar.gz');
    expect(state.busy()).toBeNull();
  });

  it('does not save what no page could open again', async () => {
    const handed = downloads();
    await state.open(await archive());
    state.edit('README.md', 'x'.repeat(MAX_BYTES));
    await state.handOver();
    expect(handed).toEqual([]);
    expect(state.notSaved()!.reason).toBe('It would hold more than 32 MiB when unpacked, and this page could not open it again.');
    expect(state.unsaved()).toBe(1);
  }, 30_000);

  it('says so when the browser cannot read the file any more', async () => {
    const gone = new File(['x'], 'gone.tar.gz');
    gone.arrayBuffer = () => Promise.reject(new DOMException('gone', 'NotFoundError'));
    expect(await state.open(gone)).toBe(false);
    expect(state.refused()!.problems[0].reason).toContain('The browser could not read it.');
    expect(state.busy()).toBeNull();
  });

  it('writes nothing to browser storage and requests nothing', async () => {
    const store = vi.spyOn(Storage.prototype, 'setItem');
    const fetched = vi.spyOn(globalThis, 'fetch');
    const sent = vi.spyOn(XMLHttpRequest.prototype, 'send');
    downloads();
    await state.open(await archive());
    editNames('Names', 'Good names');
    await state.handOver();
    expect(store).not.toHaveBeenCalled();
    expect(fetched).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();
    // The watch works: a write is seen.
    localStorage.setItem('x', 'y');
    localStorage.removeItem('x');
    expect(store).toHaveBeenCalledTimes(1);
  });
});
