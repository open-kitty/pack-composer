import type { IndexPack, RegistrationPrecondition } from '../data-access/charter.models';
import type { HeldMatch, HeldPack } from './held-match';
import { actionFor, agreed, followed, packsReached, registrationList, type ListAction, type ListInput } from './registration-list';

const HELD: HeldPack = { pack: { packId: 'a', descriptorPackId: 'D-A', version: '1.0.0' }, revision: 'sha256:p' };
const UNREADABLE: HeldPack = { ...HELD, revision: null, unreadable: 'Pack unreadable' };

const LEAVE: ListAction = { kind: 'leave' };
const CREATE: ListAction = { kind: 'create', precondition: { ifNoneMatch: '*' } };
const REPLACE: ListAction = { kind: 'replace', precondition: { ifMatch: '"sha256:p"' }, revision: 'sha256:p' };
const TAKEN: ListAction = { kind: 'taken' };
const BLOCKED: ListAction = { kind: 'blocked', reason: 'The revision of the held pack could not be read: Pack unreadable' };

describe('actionFor', () => {
  const cases: [string, HeldMatch, ListAction, ListAction][] = [
    // what Charter holds, the match, the action for a pack that is not wanted, the action for the wanted one
    ['nothing', { kind: 'none' }, CREATE, CREATE],
    ['the same pack', { kind: 'same', held: HELD, compared: true, elsewhere: [] }, LEAVE, REPLACE],
    ['the same pack, here and under another id', { kind: 'same', held: HELD, compared: true, elsewhere: ['b'] }, LEAVE, REPLACE],
    ['the same pack, revision not readable', { kind: 'same', held: UNREADABLE, compared: true, elsewhere: [] }, LEAVE, BLOCKED],
    ['the same pack, matched by id only', { kind: 'same', held: HELD, compared: false, elsewhere: [] }, LEAVE, REPLACE],
    ['the same pack, matched by id only, revision not readable', { kind: 'same', held: UNREADABLE, compared: false, elsewhere: [] }, LEAVE, BLOCKED],
    ['the same pack under another id', { kind: 'elsewhere', elsewhere: ['b'] }, LEAVE, CREATE],
    ['the same pack under another id, another pack under this one', { kind: 'other', held: HELD, elsewhere: ['b'] }, LEAVE, TAKEN],
    ['another pack under this id', { kind: 'other', held: HELD, elsewhere: [] }, TAKEN, TAKEN],
    ['another pack under this id, revision not readable', { kind: 'other', held: UNREADABLE, elsewhere: [] }, TAKEN, TAKEN],
  ];
  for (const [holds, match, others, wanted] of cases) {
    it(`where Charter holds ${holds}`, () => {
      expect(actionFor(match, false, true)).toEqual(others);
      expect(actionFor(match, true, true)).toEqual(wanted);
    });
  }

  it('sends nothing for a pack in no index', () => {
    expect(actionFor({ kind: 'none' }, false, false)).toEqual({ kind: 'none' });
    expect(actionFor({ kind: 'elsewhere', elsewhere: ['b'] }, false, false)).toEqual(LEAVE);
    expect(actionFor({ kind: 'other', held: HELD, elsewhere: [] }, false, false)).toEqual({ kind: 'none' });
  });

  it('says that the revision could not be read when no reason is known', () => {
    const held = { ...HELD, revision: null };
    expect(actionFor({ kind: 'same', held, compared: true, elsewhere: [] }, true, true)).toEqual({
      kind: 'blocked',
      reason: 'The revision of the held pack could not be read',
    });
  });
});

/** An index entry `name` with the descriptor id `D-name`, which builds on the packs of these names, by descriptor id. */
function entry(name: string, ...dependsOn: string[]): IndexPack {
  return {
    name,
    asset: `${name}.tar.gz`,
    sha256: `sha-${name}`,
    descriptor_pack_id: `D-${name}`,
    version: '1.0.0',
    depends_on: dependsOn.map((d) => ({ name: d, range: `==1 for ${name}`, descriptor_pack_id: `D-${d}` })),
  };
}

describe('followed', () => {
  const index = [entry('top', 'middle', 'gone'), entry('other'), entry('middle', 'base'), entry('base', 'top')];
  const [top, , middle, base] = index;

  it('gives the packs of the index that the wanted ones build on, from pack to pack, and nothing else', () => {
    expect(followed([top], index, () => false)).toEqual(new Set([top, middle, base]));
  });

  it('does not look behind a pack that is left alone', () => {
    expect(followed([top], index, (p) => p === middle)).toEqual(new Set([top, middle]));
  });
});

describe('packsReached', () => {
  const reach = (wanted: readonly IndexPack[], index: readonly IndexPack[], leftAlone: (pack: IndexPack) => boolean) =>
    packsReached(followed(wanted, index, leftAlone), index, leftAlone);
  /** The keys reached from these packs of the index, when these are left alone because they are held. */
  const keys = (index: IndexPack[], wanted: string[], leftAlone: string[] = []) =>
    reach(index.filter((p) => wanted.includes(p.name)), index, (p) => leftAlone.includes(p.name)).map((r) => r.key);

  it('reaches what a pack builds on, each once and in the order of the index', () => {
    const index = [entry('base'), entry('other'), entry('left', 'base'), entry('right', 'base'), entry('top', 'right', 'left')];
    expect(keys(index, ['top'])).toEqual(['D-base', 'D-left', 'D-right', 'D-top']);
  });

  it('keeps the order of the index when a pack stands before one it builds on', () => {
    expect(keys([entry('top', 'base'), entry('base')], ['top'])).toEqual(['D-top', 'D-base']);
  });

  it('stops at a pack that is left alone, and lists it', () => {
    const index = [entry('base'), entry('middle', 'base'), entry('top', 'middle')];
    expect(keys(index, ['top'], ['middle'])).toEqual(['D-middle', 'D-top']);
    expect(keys(index, ['top'], ['top'])).toEqual(['D-top']);
  });

  it('ends on a circle, and on a pack that builds on itself', () => {
    expect(keys([entry('a', 'b'), entry('b', 'a')], ['a'])).toEqual(['D-a', 'D-b']);
    expect(keys([entry('a', 'a')], ['a'])).toEqual(['D-a']);
  });

  it('goes by descriptor id, whatever name stands beside it', () => {
    const index = [entry('base'), { ...entry('top'), depends_on: [{ name: 'old-name', descriptor_pack_id: 'D-base' }] }];
    expect(keys(index, ['top'])).toEqual(['D-base', 'D-top']);
    const renamed = [entry('base'), { ...entry('top'), depends_on: [{ name: 'base', descriptor_pack_id: 'D-other' }] }];
    expect(keys(renamed, ['top'])).toEqual(['D-other', 'D-top']);
  });

  it('goes by name where the index gives no descriptor id, on either side', () => {
    const noId = { ...entry('base'), descriptor_pack_id: undefined };
    expect(keys([noId, entry('top', 'base')], ['top'])).toEqual(['base', 'D-top']);
    expect(keys([entry('base'), { ...entry('top'), depends_on: [{ name: 'base' }] }], ['top'])).toEqual(['D-base', 'D-top']);
  });

  it('ends on names and descriptor ids that occur twice, and lists a descriptor id once', () => {
    const twiceNamed = [entry('a', 'b'), { ...entry('a', 'b'), descriptor_pack_id: 'D-a2' }, entry('b', 'a')];
    expect(keys(twiceNamed, ['b'])).toEqual(['D-a', 'D-b']);
    const sameId = [entry('a'), { ...entry('a-again'), descriptor_pack_id: 'D-a' }, { ...entry('top', 'a'), depends_on: [{ name: 'a-again' }, { descriptor_pack_id: 'D-a' }] }];
    expect(keys(sameId, ['top'])).toEqual(['D-a', 'D-top']);
  });

  it('puts a pack that is in no index before the first that asks for it, once', () => {
    const index = [entry('base'), entry('left', 'gone'), entry('top', 'left', 'gone', 'base')];
    expect(keys(index, ['top'])).toEqual(['D-base', 'D-gone', 'D-left', 'D-top']);
    expect(reach([index[2]], index, () => false)[1]).toEqual({
      key: 'D-gone',
      descriptorId: 'D-gone',
      name: 'gone',
      pack: null,
      askedBy: [
        { name: 'left', range: '==1 for left' },
        { name: 'top', range: '==1 for top' },
      ],
    });
  });

  it('says for every pack who asks for it, also a pack that is left alone', () => {
    const index = [entry('base', 'gone'), entry('middle', 'base', 'unlisted'), entry('unlisted'), entry('top', 'middle', 'base')];
    const reached = reach([index[3]], index, (p) => p.name === 'middle' || p.name === 'base');
    expect(reached.map((r) => [r.key, r.askedBy.map((a) => a.name)])).toEqual([
      ['D-base', ['middle', 'top']],
      ['D-middle', ['top']],
      ['D-top', []],
    ]);
  });

  it('passes over a dependency without id and name', () => {
    expect(keys([{ ...entry('top'), depends_on: [{ range: '>=1' }] }], ['top'])).toEqual(['D-top']);
    expect(keys([{ ...entry('top'), depends_on: undefined }], ['top'])).toEqual(['D-top']);
  });
});

/** A held pack `name` with the descriptor id `D-name`, at the revision `sha256:name`. */
function holds(name: string, more: Partial<HeldPack> = {}): HeldPack {
  return { pack: { packId: name, descriptorPackId: `D-${name}`, version: '0.9.0', registrationState: 'registered' }, revision: `sha256:${name}`, ...more };
}

const same = (held: HeldPack): HeldMatch => ({ kind: 'same', held, compared: true, elsewhere: [] });

/** The list for `top`, where Charter holds these packs. */
function listFor(index: IndexPack[], held: HeldPack[] = [], more: Partial<ListInput> = {}) {
  return registrationList({
    wanted: ['D-top'],
    index,
    held: new Map(held.map((h) => [h.pack.packId, h])),
    assetBaseUrl: 'https://example.test/v1',
    ...more,
  });
}

describe('registrationList', () => {
  const INDEX = [entry('base'), entry('other'), entry('middle', 'base'), entry('top', 'middle', 'base')];
  const actions = (list: ReturnType<typeof listFor>) => list.entries.map((e) => [e.key, e.action.kind]);

  it('creates everything when nothing is held, the wanted pack where the index has it', () => {
    const list = listFor(INDEX);
    expect(actions(list)).toEqual([['D-base', 'create'], ['D-middle', 'create'], ['D-top', 'create']]);
    expect(list).toMatchObject({ toSend: 3, othersMissing: 2, blocked: null });
    expect(list.entries[0]).toEqual({
      key: 'D-base',
      descriptorId: 'D-base',
      pack: INDEX[0],
      name: 'base',
      askedBy: [{ name: 'middle', range: '==1 for middle' }, { name: 'top', range: '==1 for top' }],
      match: { kind: 'none' },
      heldAs: [],
      wanted: false,
      action: CREATE,
      url: 'https://example.test/v1/base.tar.gz',
      unanswered: false,
    });
    expect(list.entries.map((e) => e.wanted)).toEqual([false, false, true]);
  });

  it('finds the wanted pack by name too', () => {
    expect(listFor(INDEX, [], { wanted: ['top'] }).entries.map((e) => [e.key, e.wanted])).toEqual([['D-base', false], ['D-middle', false], ['D-top', true]]);
  });

  describe('for an entry of an index that lists its descriptor id twice', () => {
    const first = { ...entry('top', 'base'), sha256: 'first' };
    const second = { ...entry('top', 'other'), sha256: 'second' };
    const index = [entry('base'), entry('other'), first, second];
    const listed = (list: ReturnType<typeof listFor>) => list.entries.map((e) => [e.name, e.pack?.sha256, e.wanted]);

    it('is the list of that entry', () => {
      expect(listed(listFor(index, [], { wanted: [first] }))).toEqual([['base', entry('base').sha256, false], ['top', 'first', true]]);
      expect(listed(listFor(index, [], { wanted: [second] }))).toEqual([['other', entry('other').sha256, false], ['top', 'second', true]]);
    });

    it('stays so when the index was read again', () => {
      expect(listed(listFor(structuredClone(index), [], { wanted: [second] })).at(-1)).toEqual(['top', 'second', true]);
      // It says something else about the pack by now.
      expect(listed(listFor([entry('base'), first], [], { wanted: [second] })).at(-1)).toEqual(['top', 'first', true]);
    });

    it('has the pack once, also where one it builds on asks for it', () => {
      const circle = [entry('base'), first, entry('other', 'top'), second];
      expect(listed(listFor(circle, [], { wanted: [second] }))).toEqual([['other', entry('other').sha256, false], ['top', 'second', true]]);
    });
  });

  it('leaves a held pack alone, with what is held beside it, and does not look behind it', () => {
    const middle = holds('middle', { refusedClosure: 'A pack it builds on is missing' });
    const list = listFor([entry('gone'), entry('base'), entry('middle', 'gone'), entry('top', 'middle', 'base')], [middle]);
    expect(actions(list)).toEqual([['D-base', 'create'], ['D-middle', 'leave'], ['D-top', 'create']]);
    expect(list.entries[1]).toMatchObject({ match: same(middle), heldAs: [{ packId: 'middle', held: middle }], askedBy: [{ name: 'top', range: '==1 for top' }] });
    expect(list).toMatchObject({ toSend: 2, othersMissing: 1 });
  });

  it('misses no other pack when all are held', () => {
    expect(listFor(INDEX, [holds('base'), holds('middle')])).toMatchObject({ toSend: 1, othersMissing: 0, blocked: null });
  });

  it('creates what the held wanted pack builds on now, then replaces it', () => {
    const list = listFor([entry('base'), entry('top', 'base')], [holds('top')]);
    expect(list.entries.map((e) => e.action)).toEqual([CREATE, { kind: 'replace', precondition: { ifMatch: '"sha256:top"' }, revision: 'sha256:top' }]);
    expect(list).toMatchObject({ toSend: 2, othersMissing: 1, blocked: null });
  });

  it('leaves the held wanted pack alone when asked to, and does not look behind it', () => {
    const list = listFor(INDEX, [holds('top')], { keepHeld: true });
    expect(actions(list)).toEqual([['D-top', 'leave']]);
    expect(list).toMatchObject({ toSend: 0, othersMissing: 0, blocked: null });
    expect(listFor(INDEX, [], { keepHeld: true })).toEqual(listFor(INDEX));
  });

  it('takes several wanted packs, none of them another', () => {
    expect(listFor(INDEX, [], { wanted: ['D-other', 'D-middle'] })).toMatchObject({
      entries: [{ key: 'D-base' }, { key: 'D-other' }, { key: 'D-middle' }],
      toSend: 3,
      othersMissing: 1,
    });
  });

  it('counts a pack held under another id as held, and names each id', () => {
    const mine = holds('base', { pack: { packId: 'mine', descriptorPackId: 'D-base', version: '0.9.0' } });
    const squatter = holds('base', { pack: { packId: 'base', descriptorPackId: 'D-x' } });
    for (const held of [[mine], [mine, squatter]]) {
      const list = listFor([entry('base'), entry('top', 'base')], held);
      expect(list.entries[0]).toMatchObject({ action: LEAVE, heldAs: [{ packId: 'mine', held: mine }] });
      expect(list).toMatchObject({ othersMissing: 0, blocked: null });
    }
  });

  it('counts a pack as missing when only another pack is held under its id, and cannot be agreed to', () => {
    const squatter = holds('base', { pack: { packId: 'base', descriptorPackId: 'D-x' } });
    const list = listFor([entry('base'), entry('top', 'base')], [squatter]);
    expect(list.entries[0]).toMatchObject({ action: TAKEN, heldAs: [] });
    expect(list).toMatchObject({ toSend: 1, othersMissing: 1, blocked: 'This list cannot be agreed to while another pack holds the id base.' });
  });

  it('shows a pack that is held nowhere and in no index, and does not block on it', () => {
    const list = listFor([entry('top', 'gone')]);
    expect(list.entries[0]).toMatchObject({ key: 'D-gone', pack: null, name: 'gone', match: { kind: 'none' }, action: { kind: 'none' }, url: null });
    expect(list).toMatchObject({ toSend: 1, othersMissing: 1, blocked: null });
  });

  it('shows a held pack that is not in the index, under each id that holds it', () => {
    const own = holds('gone');
    const copy = holds('gone', { pack: { packId: 'copy', descriptorPackId: 'D-gone' } });
    const both = listFor([entry('top', 'gone')], [own, copy]);
    expect(both.entries[0]).toMatchObject({
      pack: null,
      match: { kind: 'same', held: own, compared: true, elsewhere: ['copy'] },
      heldAs: [{ packId: 'gone', held: own }, { packId: 'copy', held: copy }],
      action: LEAVE,
    });
    expect(both.othersMissing).toBe(0);
    expect(listFor([entry('top', 'gone')], [copy]).entries[0]).toMatchObject({ match: { kind: 'elsewhere', elsewhere: ['copy'] }, action: LEAVE });
  });

  it('matches a held pack that is not in the index by name when a descriptor id is missing', () => {
    const idOnly: HeldPack = { pack: { packId: 'gone' }, revision: null };
    expect(listFor([entry('top', 'gone')], [idOnly]).entries[0]).toMatchObject({ match: { kind: 'same', compared: false }, action: LEAVE });
    const noId = { ...entry('top'), depends_on: [{ name: 'gone', range: '>=1' }] };
    expect(listFor([noId], [holds('gone')]).entries[0]).toMatchObject({ key: 'gone', match: { kind: 'same', compared: false }, action: LEAVE });
  });

  it('does not take another pack under the name for one that is in no index', () => {
    const squatter = holds('gone', { pack: { packId: 'gone', descriptorPackId: 'D-x' } });
    const list = listFor([entry('top', 'gone')], [squatter]);
    expect(list.entries[0]).toMatchObject({ match: { kind: 'other', held: squatter, elsewhere: [] }, heldAs: [], action: { kind: 'none' } });
    expect(list.othersMissing).toBe(1);
  });

  it('matches each entry on its own when the index gives one name to two packs', () => {
    const index = [{ ...entry('a'), descriptor_pack_id: 'D-1' }, { ...entry('a'), descriptor_pack_id: 'D-2' }];
    const second = holds('a', { pack: { packId: 'a', descriptorPackId: 'D-2' } });
    for (const inOrder of [index, [...index].reverse()]) {
      expect(agreed(listFor(inOrder, [second], { wanted: ['D-1'] })).map((a) => a.precondition)).toEqual([]);
      expect(agreed(listFor(inOrder, [second], { wanted: ['D-2'] })).map((a) => a.precondition)).toEqual([{ ifMatch: '"sha256:a"' }]);
    }
  });

  it('comes out the same whatever versions and ranges say', () => {
    const changed = INDEX.map((p) => ({ ...p, version: '9.9.9', depends_on: p.depends_on!.map((d) => ({ ...d, range: '<0' })) }));
    for (const index of [INDEX, changed]) {
      const list = listFor(index, [holds('base')]);
      expect(actions(list)).toEqual([['D-base', 'leave'], ['D-middle', 'create'], ['D-top', 'create']]);
      expect(list.blocked).toBeNull();
    }
  });

  it('cannot be agreed to when the revision of the held wanted pack was not read', () => {
    const list = listFor(INDEX, [holds('top', { revision: null, unreadable: 'Pack unreadable' })]);
    expect(list.entries[2].action).toEqual(BLOCKED);
    expect(list.blocked).toBe('The revision of the held pack could not be read: Pack unreadable');
    expect(listFor(INDEX, [holds('base', { revision: null })]).blocked).toBeNull();
  });

  it('names an id that another pack holds once, also when the index gives it to two packs', () => {
    const index = [{ ...entry('twin'), descriptor_pack_id: 'D-1' }, { ...entry('twin'), descriptor_pack_id: 'D-2' }, entry('top', 'one', 'two')];
    index[2] = { ...index[2], depends_on: ['D-1', 'D-2'].map((id) => ({ name: 'twin', descriptor_pack_id: id })) };
    const list = listFor(index, [holds('twin', { pack: { packId: 'twin', descriptorPackId: 'D-x' } })]);
    expect(actions(list)).toEqual([['D-1', 'taken'], ['D-2', 'taken'], ['D-top', 'create']]);
    expect(list.blocked).toBe('This list cannot be agreed to while another pack holds the id twin.');
    expect(list.takenIds).toEqual(['twin']);
  });

  it('names every pack whose id another pack holds, before every other reason', () => {
    const squatter = (name: string) => holds(name, { pack: { packId: name, descriptorPackId: 'D-x' } });
    const both = 'This list cannot be agreed to while other packs hold these ids: base, middle.';
    expect(listFor(INDEX, [squatter('base'), squatter('middle')])).toMatchObject({ toSend: 1, othersMissing: 2, blocked: both });
    expect(listFor(INDEX, [squatter('base'), squatter('middle'), holds('top', { revision: null })]).blocked).toBe(`${both} The revision of the held pack could not be read`);
    expect(listFor(INDEX, [squatter('base'), squatter('middle')], { assetBaseUrl: null }).blocked).toBe(`${both} The index names no address for its archives`);
    expect(listFor([entry('top')], [squatter('top')])).toMatchObject({ toSend: 0, othersMissing: 0, blocked: 'This list cannot be agreed to while another pack holds the id top.' });
  });

  it('cannot be agreed to when an archive to be sent has no address', () => {
    const list = listFor(INDEX, [], { assetBaseUrl: null });
    expect(list.entries.map((e) => e.url)).toEqual([null, null, null]);
    expect(list.blocked).toBe('The index names no address for its archives');
    expect(listFor(INDEX, [holds('top')], { assetBaseUrl: null, keepHeld: true }).blocked).toBeNull();
  });

  it('marks the packs that had no answer in the run before', () => {
    expect(listFor(INDEX, [], { unanswered: new Set(['D-middle']) }).entries.map((e) => e.unanswered)).toEqual([false, true, false]);
  });
});

describe('agreed', () => {
  const squatter: HeldPack = { pack: { packId: 'top', descriptorPackId: 'D-x' }, revision: 'sha256:x' };
  const mine = holds('top', { pack: { packId: 'mine', descriptorPackId: 'D-top' } });
  const held = holds('top', { revision: 'sha256:p' });
  const unread = holds('top', { revision: null });
  const NEW: RegistrationPrecondition = { ifNoneMatch: '*' };
  const AT_P: RegistrationPrecondition = { ifMatch: '"sha256:p"' };

  /** What is sent for `top` when it is wanted, and when `next`, which builds on it, is; null: nothing. 'none': nothing of the whole list. */
  const cases: [string, HeldPack[], RegistrationPrecondition | null, RegistrationPrecondition | null | 'none'][] = [
    ['nothing', [], NEW, NEW],
    ['the same pack', [held], AT_P, null],
    ['the same pack, revision not readable', [unread], null, null],
    ['the same pack, matched by id only', [{ ...held, pack: { packId: 'top' } }], AT_P, null],
    ['the same pack, matched by id only, revision not readable', [{ ...unread, pack: { packId: 'top' } }], null, null],
    ['the same pack under another id', [mine], NEW, null],
    ['the same pack under another id, another pack under this one', [mine, squatter], null, null],
    ['another pack under this id', [squatter], null, 'none'],
  ];
  for (const [holding, packs, asWanted, asOther] of cases) {
    it(`where Charter holds ${holding}`, () => {
      const sent = (wanted: string) => agreed(listFor([entry('top'), entry('next', 'top')], packs, { wanted: [wanted] })).map((a) => [a.key, a.precondition]);
      expect(sent('D-top')).toEqual(asWanted ? [['D-top', asWanted]] : []);
      expect(sent('D-next')).toEqual(asOther === 'none' ? [] : [...(asOther ? [['D-top', asOther]] : []), ['D-next', NEW]]);
    });
  }

  it('asks Charter to store the archives the index names, with their digests, in order', () => {
    const index = [entry('base'), entry('middle', 'gone'), entry('top', 'middle', 'base')];
    const source = (name: string) => ({ kind: 'https_archive', packId: name, url: `https://example.test/v1/${name}.tar.gz`, sha256: `sha-${name}` });
    expect(agreed(listFor(index, [holds('base')]))).toEqual([
      { key: 'D-middle', name: 'middle', request: { via: 'source', source: source('middle'), dryRun: false }, precondition: NEW },
      { key: 'D-top', name: 'top', request: { via: 'source', source: source('top'), dryRun: false }, precondition: NEW },
    ]);
  });

  it('is nothing when the list cannot be agreed to, even if other packs could be sent', () => {
    const index = [entry('base'), entry('top', 'base')];
    expect(agreed(listFor(index, [unread]))).toEqual([]);
    expect(agreed(listFor(index, [], { assetBaseUrl: null }))).toEqual([]);
  });
});

describe('the wanted pack alone', () => {
  const index = [entry('base'), entry('top', 'base')];
  const squatter = (name: string) => holds(name, { pack: { packId: name, descriptorPackId: 'D-x' } });
  const all = [...index, entry('other')];

  it('is what the list would send for the wanted pack', () => {
    for (const held of [[], [holds('top')], [holds('base')]]) {
      const list = listFor(index, held);
      expect(list.alone).toEqual(agreed(list).at(-1));
    }
  });

  it('goes by the wanted pack only, where another pack holds the id of one it builds on', () => {
    expect(agreed(listFor(index, [squatter('base')]))).toEqual([]);
    expect(listFor(index, [squatter('base')]).alone).toEqual(listFor(index).alone);
    expect(listFor(index, [squatter('base'), holds('top')]).alone).toMatchObject({ key: 'D-top', precondition: { ifMatch: '"sha256:top"' } });
  });

  const nothing: [string, ReturnType<typeof listFor>][] = [
    ['another pack holds its own id', listFor(index, [squatter('top')])],
    ['its held revision was not read', listFor(index, [holds('top', { revision: null })])],
    ['the index names no address for archives', listFor(index, [], { assetBaseUrl: null })],
    ['it is held and left alone', listFor(index, [holds('top')], { keepHeld: true })],
    ['several are wanted', listFor(all, [], { wanted: ['D-top', 'D-other'] })],
  ];
  for (const [when, list] of nothing) it(`is nothing when ${when}`, () => expect(list.alone).toBeNull());
});
