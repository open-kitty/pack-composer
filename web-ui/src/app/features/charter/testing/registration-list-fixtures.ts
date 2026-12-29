import type { PackRegistrationStatus } from '../data-access/charter.models';
import { ok, type Result } from '../data-access/result';
import type { HeldPack } from '../state/held-match';
import type { RegistrationEnd } from '../state/registration-follow';
import { agreed, registrationList, type ListInput, type RegistrationList } from '../state/registration-list';
import type { RegistrationRun, RunEnd, RunPackState } from '../state/registration-run';
import { EVENT_DRIVEN_INDEX, NOTICES } from './registration-fixtures';

/** The packs of the index. */
const PACKS = EVENT_DRIVEN_INDEX.index.packs;
export const DIGEST = { title: 'Pack source refused', status: 422, code: 'pack_source_refused', detail: 'digest_mismatch' };

/** What Charter holds: this pack of the index, but for what is given. */
export function held(name: string, pack: Partial<HeldPack['pack']> = {}, but: Partial<HeldPack> = {}): [string, HeldPack] {
  const { descriptor_pack_id: descriptorPackId, version } = PACKS.find((p) => p.name === name)!;
  return [pack.packId ?? name, { pack: { packId: name, descriptorPackId, version, registrationState: 'registered', ...pack }, revision: `sha256:held-${name}`, ...but }];
}

export function listOf(holds: [string, HeldPack][] = [], but: Partial<ListInput> = {}): RegistrationList {
  return registrationList({ wanted: ['event-driven'], index: PACKS, held: new Map(holds), assetBaseUrl: EVENT_DRIVEN_INDEX.assetBaseUrl, ...but });
}

/** Charter's answer about one registration, in this state. */
export function answered(state: string, more: Partial<PackRegistrationStatus> = {}): Result<PackRegistrationStatus> {
  const result = { packId: 'p', descriptorPackId: 'D', name: 'p', version: '9.9.9', revision: 'sha256:r', registrationState: 'registered', outcome: 'created' };
  return ok({ registrationId: 'R', state, packId: 'p', acceptedAt: 't', ...(state === 'succeeded' ? { result } : {}), ...more });
}

/**
 * A run of this list whose pack at this position has this state and this latest
 * answer; those before it succeeded. A pack that ended without any word is one
 * whose following broke off.
 */
export function runOf(list: RegistrationList, at: number, state: RunPackState, result: Result<PackRegistrationStatus> | null, end: RunEnd | null, accepted = true): RegistrationRun {
  return {
    at,
    end,
    packs: agreed(list).map((a, i) => {
      const inHand = (r: typeof result, ended?: RegistrationEnd) => ({ label: a.name, dryRun: false, packId: a.name, result: r, following: !ended, end: ended, accepted });
      if (i < at) return { agreed: a, state: 'succeeded', inHand: inHand(answered('succeeded'), 'succeeded') };
      if (i === at) return { agreed: a, state, inHand: inHand(result, result && end ? (state as RegistrationEnd) : undefined) };
      return { agreed: a, state: end ? 'notSent' : 'notSentYet', inHand: null };
    }),
  };
}

/** The same run, with the notice Charter gives for each registered pack. */
export function noticed(run: RegistrationRun): RegistrationRun {
  return {
    ...run,
    packs: run.packs.map((p) => {
      const result = p.inHand?.result;
      if (result?.kind !== 'ok' || !result.data.result) return p;
      return { ...p, inHand: { ...p.inHand!, result: { ...result, data: { ...result.data, result: { ...result.data.result, notices: NOTICES } } } } };
    }),
  };
}
