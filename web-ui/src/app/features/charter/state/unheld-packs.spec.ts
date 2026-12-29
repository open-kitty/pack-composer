import type { Problem } from '../data-access/charter.models';
import { ACME_ID, EVENT_DRIVEN_INDEX, LOST_ID, acmeMisses, held } from '../testing';
import { unheldPacks } from './unheld-packs';

const PACKS = EVENT_DRIVEN_INDEX.index.packs;
const pack = (name: string) => PACKS.find((p) => p.name === name)!;
const idOf = (name: string) => pack(name).descriptor_pack_id!;
const TESTING = idOf('testing');
const WRITING = idOf('writing');

/** The ids found, each with the name the index gives it. */
const found = (problem: Problem, holds: Parameters<typeof unheldPacks>[2] = new Map()) => unheldPacks(problem, PACKS, holds).map((u) => [u.id, u.pack?.name ?? null]);
/** A problem of several faults, each with a code of its own. */
const faults = (...violations: [string, string][]): Problem => ({ title: 'Several faults', status: 422, violations: violations.map(([code, detail]) => ({ pointer: '', code, detail })) });

describe('unheldPacks', () => {
  it('names the pack of a single fault, from the problem itself', () => {
    expect(found(acmeMisses(TESTING))).toEqual([[TESTING, 'testing']]);
  });

  it('reads the problem itself also when its violations are empty', () => {
    expect(found({ ...acmeMisses(TESTING), violations: [] })).toEqual([[TESTING, 'testing']]);
  });

  it('names each pack once, in the order Charter gives, and tells which are in no index', () => {
    expect(found(acmeMisses(WRITING, LOST_ID, TESTING, WRITING))).toEqual([
      [WRITING, 'writing'],
      [LOST_ID, null],
      [TESTING, 'testing'],
    ]);
  });

  it('gives the entry of the index, and none while the index is not read', () => {
    expect(unheldPacks(acmeMisses(TESTING), PACKS, new Map())).toEqual([{ id: TESTING, pack: pack('testing') }]);
    expect(unheldPacks(acmeMisses(TESTING), null, new Map())).toEqual([{ id: TESTING, pack: null }]);
  });

  it('counts only the faults that say a pack is not held', () => {
    const [unknown] = acmeMisses(TESTING, LOST_ID).violations!;
    const range = `pack \`acme\` (${ACME_ID}) requires pack \`writing\` (${WRITING}) in range \`>=5\`, but \`writing\` is at version 4.0.0`;
    expect(found(faults(['pack_dependency_out_of_range', range], [unknown.code, unknown.detail]))).toEqual([[TESTING, 'testing']]);
    expect(found({ ...acmeMisses(TESTING), code: 'pack_dependency_out_of_range' })).toEqual([]);
    expect(found({ ...acmeMisses(TESTING), code: undefined })).toEqual([]);
  });

  it('counts a parent that is not held', () => {
    // Charter's own sentence.
    const detail = 'In the closure rooted at orphan: pack `orphan` (01NZRPH0000000000000000000) names parent_pack `01MHZSSHZNG000000000000000`, which no configured pack declares';
    expect(found({ title: 'Pack parent unresolved', status: 422, code: 'pack_parent_unresolved', detail })).toEqual([['01MHZSSHZNG000000000000000', null]]);
  });

  it('leaves out the pack that depends, also where `packs` does not name it', () => {
    expect(found({ ...acmeMisses(TESTING), packs: undefined })).toEqual([[TESTING, 'testing']]);
  });

  it('leaves out the packs `packs` names, wherever they stand in the sentence', () => {
    const problem = { ...acmeMisses(TESTING), detail: `${ACME_ID} depends on ${TESTING}` };
    expect(found(problem)).toEqual([[TESTING, 'testing']]);
  });

  it('leaves out what Charter holds by now, under whatever id; not while that is not known', () => {
    const problem = acmeMisses(TESTING, WRITING);
    expect(found(problem, new Map([held('testing', { packId: 'other' })]))).toEqual([[WRITING, 'writing']]);
    expect(found(problem, null)).toHaveLength(2);
  });

  it('gives nothing for a sentence without such ids', () => {
    const reworded = ['acme needs testing, which is not held', undefined, `x${TESTING}`, `${TESTING}0`, TESTING.toLowerCase(), TESTING.replace('0', 'O')];
    for (const detail of reworded) expect(found({ ...acmeMisses(TESTING), detail })).toEqual([]);
  });
});
