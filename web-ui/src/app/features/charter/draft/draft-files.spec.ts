import { teamRules } from '../testing/archives';
import { readArchive } from './archive';
import {
  changedFiles,
  draftOf,
  filesToSave,
  groupsOf,
  leavesOutManifest,
  MANIFEST,
  savedName,
  textOf,
  unsavedFiles,
  withText,
  type Draft,
} from './draft-files';

const NAMES = 'styleguides/names.styleguide.yaml';

async function draft(changes: Record<string, string> = {}): Promise<Draft> {
  const opened = await readArchive(new Blob([await teamRules(changes)]));
  if (!opened.ok) throw new Error('refused');
  return draftOf('team-rules-v1.0.0.tar.gz', opened.archive);
}

const fileOf = (d: Draft, path: string) => d.files.find((f) => f.path === path)!;
const paths = (files: readonly { path: string }[]) => files.map((f) => f.path);
const change = (d: Draft, path: string, from: string, to: string) => withText(d, path, textOf(fileOf(d, path))!.replace(from, to));

describe('a draft', () => {
  it('has nothing changed when it is opened, and would be saved as it came', async () => {
    const d = await draft();
    expect(changedFiles(d)).toEqual([]);
    expect(unsavedFiles(d)).toEqual([]);
    expect([...filesToSave(d).keys()]).toEqual(paths(d.files));
  });

  it('changes only the bytes that were edited', async () => {
    const d = change(await draft(), NAMES, 'Names', 'Good names');
    expect(paths(changedFiles(d))).toEqual([NAMES]);
    expect(new TextDecoder().decode(fileOf(d, NAMES).now)).toBe('# Kept as it is\ntitle:   Good names\r\nscope: code\nunknown_field: 1\n');
  });

  it('counts a change that is typed back as none', async () => {
    const changed = change(await draft(), NAMES, 'Names', 'Good names');
    expect(changedFiles(change(changed, NAMES, 'Good names', 'Names'))).toEqual([]);
  });

  it('is as it was opened when a line is typed back whose end was another than usual', async () => {
    const d = await draft();
    const without = change(d, NAMES, 'title:   Names\n', '');
    expect(changedFiles(change(without, NAMES, 'scope', 'title:   Names\nscope'))).toEqual([]);
  });

  it('keeps a byte order mark, which no text field shows apart', async () => {
    const d = await draft({ 'README.md': '\uFEFF# Rules\n' });
    expect(fileOf(change(d, 'README.md', 'Rules', 'Other'), 'README.md').now).toEqual(new TextEncoder().encode('\uFEFF# Other\n'));
  });

  it('takes no character that would make a text no text', async () => {
    const d = withText(await draft(), 'README.md', 'a\0b');
    expect(textOf(fileOf(d, 'README.md'))).toBe('ab');
  });

  it('leaves out the manifest once something changed, and only then', async () => {
    const d = await draft();
    expect(leavesOutManifest(d)).toBe(false);
    const changed = change(d, NAMES, 'Names', 'Good names');
    expect(leavesOutManifest(changed)).toBe(true);
    expect(filesToSave(changed).has(MANIFEST)).toBe(false);
    expect(filesToSave(changed).size).toBe(d.files.length - 1);
  });

  it('keeps whether a file can be executed', async () => {
    const saved = filesToSave(change(await draft(), 'assets/scan.py', 'hi', 'ho'));
    expect(saved.get('assets/scan.py')?.executable).toBe(true);
    expect(saved.get('pack.yaml')?.executable).toBe(false);
  });

  it('does not edit the manifest or a file that is not text', async () => {
    const d = await draft({ 'latin.txt': 'plain' });
    const latin = { ...fileOf(d, 'latin.txt'), now: new Uint8Array([0xe9]), opened: new Uint8Array([0xe9]) };
    const withLatin = { ...d, files: [...d.files.filter((f) => f.path !== 'latin.txt'), latin] };
    expect(textOf(latin)).toBeNull();
    expect(textOf(fileOf(d, 'assets/logo.bin'))).toBeNull();
    expect(changedFiles(withText(withLatin, 'latin.txt', 'x'))).toEqual([]);
    expect(changedFiles(withText(d, 'assets/logo.bin', 'x'))).toEqual([]);
    expect(changedFiles(withText(d, MANIFEST, 'x'))).toEqual([]);
    expect(paths(changedFiles(withText(d, 'README.md', 'x')))).toEqual(['README.md']);
  });

  it('is saved under the name it came with, marked as a draft once', async () => {
    const d = await draft();
    expect(savedName(d)).toBe('team-rules-v1.0.0-draft.tar.gz');
    expect(savedName({ ...d, from: 'team-rules-v1.0.0-draft.tar.gz' })).toBe('team-rules-v1.0.0-draft.tar.gz');
    expect(savedName({ ...d, from: 'rules.TGZ' })).toBe('rules-draft.tar.gz');
  });

  it('groups files by the folder of the pack they are in, those in none first', async () => {
    const d = await draft({ 'a.constructor.yaml': '', '.github/ci.yml': '', 'missions/one/steps/plan.md': '' });
    expect(groupsOf(d.files).map((g) => [g.name, paths(g.files)])).toEqual([
      ['Top of the pack', ['README.md', 'a.constructor.yaml', MANIFEST, 'pack.yaml']],
      ['.github', ['.github/ci.yml']],
      ['assets', ['assets/logo.bin', 'assets/scan.py']],
      ['drg', ['drg/fragment.yaml']],
      ['missions', ['missions/one/steps/plan.md']],
      ['styleguides', [NAMES]],
    ]);
  });
});
