import { EMPTY, catchError, concat, concatMap, defer, of, startWith, tap, type Observable } from 'rxjs';

import type { RegistrationPrecondition } from '../data-access/charter.models';
import type { RegistrationInHand, RegistrationRequest } from './registration-follow';
import type { AgreedPack } from './registration-list';

/** How a run ended. `completed`: every pack succeeded, also when a stop was asked for during the last one. */
export type RunEnd = 'completed' | 'refused' | 'noAnswer' | 'stopped';

/** How one pack of a run stands. `notSent`: the run ended before its turn. */
export type RunPackState = 'notSentYet' | 'inHand' | 'succeeded' | 'refused' | 'noAnswer' | 'notSent';

export interface RunPack {
  readonly agreed: AgreedPack;
  readonly state: RunPackState;
  /** The latest word on its registration; null until the request is answered. Without an `end` in a pack that reads `noAnswer`, following it broke off. */
  readonly inHand: RegistrationInHand | null;
}

export interface RegistrationRun {
  readonly packs: readonly RunPack[];
  /** The position of the pack sent last, from 0. */
  readonly at: number;
  /** How the run ended; null while it goes on. */
  readonly end: RunEnd | null;
}

/**
 * Sends what was agreed, one pack after the other, the next only once the one
 * before succeeded. Nothing is sent after a refusal, a missing answer or a stop,
 * which is looked at before each later pack. The agreed packs are all it knows:
 * what Charter holds by now changes nothing of what is sent.
 *
 * It says where the run stands before each pack is sent, at each answer, and at
 * the end; with nothing agreed to there is no run. `follow` must send nothing
 * before it is subscribed to. Where following breaks off, with an error or
 * without an `end`, there is no answer about that pack: a run always ends.
 */
export function registrationRun(
  packs: readonly AgreedPack[],
  follow: (request: RegistrationRequest, precondition: RegistrationPrecondition) => Observable<RegistrationInHand>,
  stopAsked: () => boolean,
): Observable<RegistrationRun> {
  const toSend = [...packs];
  /** Sends the pack at this position; every pack before it succeeded, as `before` tells. */
  const send = (at: number, before: readonly RunPack[]): Observable<RegistrationRun> => {
    const agreed = toSend[at];
    const later = toSend.slice(at + 1);
    const standing = (inHand: RegistrationInHand | null, end: RunEnd | null): RegistrationRun => ({
      packs: [
        ...before,
        { agreed, state: inHand?.end ?? (end ? 'noAnswer' : 'inHand'), inHand },
        ...later.map((p): RunPack => ({ agreed: p, state: end ? 'notSent' : 'notSentYet', inHand: null })),
      ],
      at,
      end,
    });
    let latest: RegistrationInHand | null = null;
    const followed = defer(() => follow(agreed.request, agreed.precondition)).pipe(
      tap((inHand) => (latest = inHand)),
      catchError(() => EMPTY),
      concatMap((inHand) => {
        if (inHand.end !== 'succeeded') return of(standing(inHand, inHand.end ?? null));
        if (!later.length) return of(standing(inHand, 'completed'));
        if (stopAsked()) return of(standing(inHand, 'stopped'));
        return send(at + 1, [...before, { agreed, state: 'succeeded', inHand }]);
      }),
    );
    const brokenOff = defer(() => (latest?.end ? EMPTY : of(standing(latest && { ...latest, following: false }, 'noAnswer'))));
    return concat(followed, brokenOff).pipe(startWith(standing(null, null)));
  };
  return toSend.length ? defer(() => send(0, [])) : EMPTY;
}
