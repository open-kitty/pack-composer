import { BY_OTHER_PROGRAMS, fromBase64, gzipped, rawTar, TEAM_RULES, teamRules } from '../testing/archives';
import { MAX_BYTES, readArchive, writeArchive } from './archive';

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

async function reasonFor(packed: Uint8Array): Promise<string | undefined> {
  const opened = await readArchive(new Blob([packed as Uint8Array<ArrayBuffer>]));
  return opened.ok ? undefined : opened.problems[0].reason;
}

async function opened(packed: Uint8Array) {
  const answer = await readArchive(new Blob([packed as Uint8Array<ArrayBuffer>]));
  if (!answer.ok) throw new Error(JSON.stringify(answer.problems));
  return answer.archive;
}

describe('readArchive', () => {
  it('holds every file of the pack, by its path in the pack', async () => {
    const archive = await opened(await teamRules());
    expect(archive.topFolder).toBe('team-rules');
    expect(Object.fromEntries([...archive.files].map(([path, f]) => [path, text(f.bytes)]))).toEqual(TEAM_RULES);
  });

  it.each(Object.entries(BY_OTHER_PROGRAMS))('reads what %s writes', async (_, packed) => {
    const archive = await opened(fromBase64(packed));
    expect(archive.topFolder).toBe('team-rules');
    const long = [...archive.files.keys()].find((path) => path.length > 100);
    expect(long).toMatch(/^styleguides\/a-style-guide-.*-in-one\.styleguide\.yaml$/);
    expect([...archive.files.keys()].sort()).toEqual(['assets/scan.py', 'pack.yaml', long]);
    expect(archive.files.get('assets/scan.py')?.executable).toBe(true);
    expect(archive.files.get('pack.yaml')?.executable).toBe(false);
    expect(text(archive.files.get(long!)!.bytes)).toBe('title: Long\n');
  });

  it('takes a pack without a folder of its own as it is', async () => {
    const archive = await opened(await gzipped(rawTar({ name: 'pack.yaml' }, { name: 'tactics/a.yaml' })));
    expect(archive.topFolder).toBe('');
    expect([...archive.files.keys()]).toEqual(['pack.yaml', 'tactics/a.yaml']);
  });

  it('finds the pack beside the file macOS adds, and names that file', async () => {
    const archive = await opened(await gzipped(rawTar({ name: '._p', text: 'x' }, { name: 'p/pack.yaml' }, { name: 'p/._p', text: 'y' })));
    expect(archive.topFolder).toBe('p');
    expect([...archive.files.keys()]).toEqual(['pack.yaml', '._p']);
    expect(text(archive.files.get('._p')!.bytes)).toBe('y');
    expect(archive.beside).toEqual(['._p']);
  });

  it('names a folder without a file', async () => {
    const folder = (name: string) => ({ name, type: '5' });
    const archive = await opened(await gzipped(rawTar(folder('p/'), folder('p/empty/'), folder('p/empty/inner/'), folder('p/full/'), { name: 'p/full/a' })));
    expect(archive.emptyFolders).toEqual(['empty/inner']);
  });

  it('says what it is when it is no .tar.gz', async () => {
    expect(await reasonFor(new TextEncoder().encode('PK\u0003\u0004'))).toContain('zip');
    expect(await reasonFor(new TextEncoder().encode('hello'))).toBe('It is not a .tar.gz.');
    expect(await reasonFor(new Uint8Array())).toBe('It is not a .tar.gz.');
    expect(await reasonFor(await gzipped(rawTar()))).toBe('There is no file in it.');
  });

  it('refuses an archive that is cut off or damaged', async () => {
    const packed = await teamRules();
    expect(await reasonFor(packed.subarray(0, packed.length - 20))).toContain('cannot be unpacked');
    const damaged = packed.slice();
    damaged[packed.length - 6] ^= 0xff;
    // Browsers refuse a gzip in several parts just as they refuse a damaged one; Node, where this runs, reads it.
    expect(await reasonFor(damaged)).toBe('It cannot be unpacked. It may be damaged, cut off, or packed in several parts, which this page does not open.');
  });

  it('stops unpacking at the limit, whatever the packed size says', async () => {
    expect(await reasonFor(await gzipped(new Uint8Array(MAX_BYTES + 1)))).toBe('It holds more than 32 MiB when unpacked, the most this page opens.');
    // Of a larger one only the beginning is unpacked: all at once would fill the memory before anything can be counted.
    const bomb = await gzipped(new Uint8Array(6 * MAX_BYTES));
    const given = vi.spyOn(WritableStreamDefaultWriter.prototype, 'write');
    expect(await reasonFor(bomb)).toBe('It holds more than 32 MiB when unpacked, the most this page opens.');
    const taken = given.mock.calls.reduce((sum, [part]) => sum + (part as Uint8Array).length, 0);
    given.mockRestore();
    expect(taken).toBeGreaterThan(0);
    expect(taken).toBeLessThan(bomb.length / 2);
  }, 30_000);

  it('does not read a file that is too large', async () => {
    const arrayBuffer = vi.fn();
    const answer = await readArchive({ size: MAX_BYTES + 1, arrayBuffer });
    expect(answer).toEqual({ ok: false, problems: [{ entry: null, reason: 'It is larger than 32 MiB, the most this page opens.' }] });
    expect(arrayBuffer).not.toHaveBeenCalled();
  });
});

describe('writeArchive', () => {
  it('gives an archive with the same files in the same folder', async () => {
    const before = await opened(await teamRules());
    const written = await writeArchive(before.files, before.topFolder);
    if (!written.ok) throw new Error(written.reason);
    const after = await opened(written.bytes);
    expect(after.topFolder).toBe('team-rules');
    expect(new Map([...after.files].sort())).toEqual(new Map([...before.files].sort()));
  });

  it('writes up to the limit that opening has, and not a byte more', async () => {
    // One header before the file and two empty blocks after it.
    const most = MAX_BYTES - 3 * 512;
    const pack = (size: number) => new Map([['pack.yaml', { bytes: new Uint8Array(size), executable: false }]]);
    const full = await writeArchive(pack(most), '');
    expect(full.ok && (await reasonFor(full.bytes))).toBeUndefined();
    // What cannot be packed smaller becomes a little larger.
    const noise = new Uint8Array(most);
    for (let at = 0; at < most; at += 65_536) crypto.getRandomValues(noise.subarray(at, at + 65_536));
    const loose = await writeArchive(new Map([['noise', { bytes: noise, executable: false }]]), '');
    expect(loose.ok ? 'written' : loose.reason).toContain('larger than 32 MiB');
    expect(await writeArchive(pack(most + 1), '')).toEqual({ ok: false, reason: expect.stringContaining('more than 32 MiB when unpacked') });
  }, 30_000);
});
