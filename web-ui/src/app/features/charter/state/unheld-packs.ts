import type { IndexPack, Problem } from '../data-access/charter.models';
import type { HeldPack } from './held-match';

/** A pack that Charter says it does not hold; `pack` is its entry in the index, null when there is none or the index is not read. */
export interface UnheldPack {
  readonly id: string;
  readonly pack: IndexPack | null;
}

/** The faults that say that a pack is not held. */
const NOT_HELD = ['pack_dependency_unknown', 'pack_parent_unresolved'];
/** 26 characters of Crockford's alphabet, which has no I, L, O or U. */
const DESCRIPTOR_ID = /\b[0-9A-HJKMNP-TV-Z]{26}\b/g;
/** The pack that depends: "pack `acme` (01M4…)". */
const DEPENDENT = /` \([0-9A-HJKMNP-TV-Z]{26}\)/g;

/**
 * The packs a refusal says are not held, each once, in Charter's order. Charter
 * names them by descriptor id, and only inside a sentence that its contract
 * says is for a person to read. They are used for two things: a label beside
 * that sentence, and, when the person asks for it, the packs the list opens
 * with; nothing is sent from them unless the person agrees to that list. Worded
 * otherwise, the sentence gives nothing and only the refusal is shown.
 */
export function unheldPacks(problem: Problem, index: readonly IndexPack[] | null, held: ReadonlyMap<string, HeldPack> | null): readonly UnheldPack[] {
  const faults = problem.violations?.length ? problem.violations : [problem];
  const known = new Set([
    ...(problem.packs ?? []).map((p) => p.descriptorPackId),
    ...[...(held?.values() ?? [])].map((h) => h.pack.descriptorPackId),
  ]);
  const ids = faults
    .filter((f) => NOT_HELD.includes(f.code ?? ''))
    .flatMap((f) => f.detail?.replace(DEPENDENT, '`').match(DESCRIPTOR_ID) ?? []);
  return [...new Set(ids)].filter((id) => !known.has(id)).map((id) => ({ id, pack: index?.find((p) => p.descriptor_pack_id === id) ?? null }));
}
