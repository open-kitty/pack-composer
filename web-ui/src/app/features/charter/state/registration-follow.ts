import { EMPTY, concat, defer, from, map, of, repeat, scan, switchMap, takeUntil, takeWhile, tap, timer, type Observable } from 'rxjs';

import type { CharterPort } from '../data-access/charter-port';
import type { PackRegistrationStatus, PackSource, Problem, RegistrationPrecondition } from '../data-access/charter.models';
import type { Result } from '../data-access/result';

/** What the person asks Charter to register. */
export type RegistrationRequest =
  | { via: 'source'; source: PackSource; dryRun: boolean }
  | { via: 'archive'; packId: string; archive: Blob; contentType: string; fileName: string; dryRun: boolean };

/** How following a registration ended. `noAnswer`: it is not known whether the pack was registered. */
export type RegistrationEnd = 'succeeded' | 'refused' | 'noAnswer';

/** The registration in hand: what was asked, and the latest answer about it. */
export interface RegistrationInHand {
  readonly label: string;
  readonly dryRun: boolean;
  readonly packId: string;
  /** The latest answer: Charter's status, its refusal of the request, or unavailability. */
  readonly result: Result<PackRegistrationStatus> | null;
  /** Whether the page is still following the status. */
  readonly following: boolean;
  /** How it ended, once it is no longer followed; absent when nothing was sent. */
  readonly end?: RegistrationEnd;
  /** Whether Charter accepted the request; any later answer is about its status. */
  readonly accepted?: boolean;
  /** Charter refused the registration because its copy changed since the page read it (412). */
  readonly stale?: boolean;
  /** A pack of the person's own, sent from its form. */
  readonly own?: boolean;
  /** Nothing was sent to Charter; the result's reason says why. */
  readonly unsent?: boolean;
  /** A word on how following stands, when it is not plain; at its end, why the page stopped. */
  readonly note?: string;
}

/** Charter's problem about a registration, wherever it gave it: its answer to a request, or in the status of the registration. */
export function problemIn(inHand: RegistrationInHand | null): Problem | null {
  const result = inHand?.result;
  if (result?.kind === 'refused') return result.problem;
  return (result?.kind === 'ok' && result.data.problem) || null;
}

const POLL_MS = 1000;
/** How long a registration is followed after Charter accepted it. The browser's timer stands still while the machine sleeps. */
const FOLLOW_MS = 600_000;
/** Status reads in a row that may go unanswered before the page stops following. */
const MAX_MISSES = 5;

/** How a registration in this state ended; undefined while it runs. */
function endOfState(state: string): RegistrationEnd | undefined {
  return state === 'succeeded' || state === 'refused' ? state : undefined;
}

/**
 * How the answer to the request ends the registration. Charter refuses with
 * 4xx or its own 503; any other 5xx does not say whether it accepted it.
 */
function endAtRequest(result: Result<PackRegistrationStatus>): RegistrationEnd | undefined {
  if (result.kind === 'ok') return endOfState(result.data.state);
  if (result.kind === 'refused' && (result.status < 500 || result.status === 503)) return 'refused';
  return 'noAnswer';
}

/** How a status read ends following. A refused read says nothing of the registration itself. */
function endAtStatusRead(result: Result<PackRegistrationStatus>, misses: number): RegistrationEnd | undefined {
  if (result.kind === 'ok') return endOfState(result.data.state);
  return result.kind === 'refused' || misses >= MAX_MISSES ? 'noAnswer' : undefined;
}

/** Whether Charter refused because its copy changed since the page read it (412): at the request, or in a refused status. */
function isStale(result: Result<PackRegistrationStatus>): boolean {
  if (result.kind === 'refused') return result.status === 412;
  return result.kind === 'ok' && result.data.state === 'refused' && result.data.problem?.status === 412;
}

export function registrationLabel(request: RegistrationRequest): string {
  const what = request.dryRun ? 'Preview' : 'Registration';
  if (request.via === 'archive') return `${what} of ${request.packId} from ${request.fileName}`;
  const s = request.source;
  const where = s.kind === 'filesystem' ? s.path : s.kind === 'git' ? `${s.url} ${s.ref ?? ''}`.trim() : s.url;
  return `${what} of ${s.packId} from ${s.kind} ${where ?? ''}`.trim();
}

export function packIdOf(request: RegistrationRequest): string {
  return request.via === 'source' ? request.source.packId : request.packId;
}

/**
 * Sends one registration and follows it: one request, then the status read one
 * at a time, a second after each answer, until it ends or ten minutes have
 * passed. Nothing is sent again.
 */
export function followRegistration(
  port: CharterPort,
  request: RegistrationRequest,
  precondition: RegistrationPrecondition,
): Observable<RegistrationInHand> {
  const base = { label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request) };
  return defer(() => send(port, request, precondition)).pipe(
    switchMap((answer) => {
      const end = endAtRequest(answer);
      const first: RegistrationInHand = { ...base, result: answer, following: !end, end, accepted: answer.kind === 'ok', stale: isStale(answer) };
      if (end || answer.kind !== 'ok') return of(first);
      const id = answer.data.registrationId;
      let last = first;
      const polls = defer(() => timer(POLL_MS).pipe(switchMap(() => from(port.registration(id))))).pipe(
        repeat(),
        scan((acc, result) => ({ result, misses: result.kind === 'unavailable' ? acc.misses + 1 : 0 }), {
          result: answer as Result<PackRegistrationStatus>,
          misses: 0,
        }),
        map(({ result, misses }): RegistrationInHand => {
          const end = endAtStatusRead(result, misses);
          // A status read that goes unanswered is not the end: the job runs on in Charter.
          const keep = result.kind === 'unavailable' && !end ? last.result : result;
          const note =
            result.kind === 'unavailable'
              ? end
                ? `Charter did not answer ${misses} status reads in a row; this page stopped following.`
                : 'Charter did not answer the last status read; still following.'
              : undefined;
          // A 412 to the status read itself is not about the pack.
          return { ...first, result: keep, following: !end, end, note, stale: result.kind === 'ok' && isStale(result) };
        }),
        takeWhile((inHand) => inHand.following, true),
        tap((inHand) => (last = inHand)),
        // Also ends while a read is still out: its answer is not waited for.
        takeUntil(timer(FOLLOW_MS)),
      );
      const giveUp = defer(() =>
        last.following
          ? of<RegistrationInHand>({
              ...last,
              following: false,
              end: 'noAnswer',
              note: 'This page stopped following after ten minutes.',
            })
          : EMPTY,
      );
      return concat(of(first), polls, giveUp);
    }),
  );
}

function send(port: CharterPort, request: RegistrationRequest, precondition: RegistrationPrecondition): Promise<Result<PackRegistrationStatus>> {
  return request.via === 'source'
    ? port.registerFromSource(request.source, request.dryRun, precondition)
    : port.registerFromArchive(request.packId, request.archive, request.contentType, request.dryRun, precondition);
}
