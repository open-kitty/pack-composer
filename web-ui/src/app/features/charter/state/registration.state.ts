import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, concat, defer, from, map, of, repeat, scan, switchMap, takeWhile, tap, timer } from 'rxjs';

import { CharterPort } from '../data-access/charter-port';
import type { OfferingPack, PackRegistrationStatus, PackSource, RegistrationPrecondition } from '../data-access/charter.models';
import { ok, unavailable, type Result } from '../data-access/result';
import { charterResource } from './charter-view';

/** What the person asks Charter to register. */
export type RegistrationRequest =
  | { via: 'source'; source: PackSource; dryRun: boolean }
  | { via: 'archive'; packId: string; archive: Blob; contentType: string; fileName: string; dryRun: boolean };

/** The registration in hand: what was asked, and the latest answer about it. */
export interface RegistrationInHand {
  readonly label: string;
  readonly dryRun: boolean;
  readonly packId: string;
  /** The latest answer: Charter's status, its refusal of the request, or unavailability. */
  readonly result: Result<PackRegistrationStatus> | null;
  /** Whether the page is still following the status. */
  readonly following: boolean;
  /** Charter refused the request because its copy changed since the page read it (412). */
  readonly stale?: boolean;
  /** A word on how following stands, when it is not plain. */
  readonly note?: string;
}

/** What Charter holds under one pack id, with the revision the page read for it. */
export interface HeldPack {
  readonly pack: OfferingPack;
  /** The stored revision, from GET /packs/{id}; null when it could not be read. */
  readonly revision: string | null;
}

const POLL_MS = 1000;
const MAX_POLLS = 600;
/** Status reads in a row that may go unanswered before the page stops following. */
const MAX_MISSES = 5;
const TERMINAL = new Set(['succeeded', 'refused']);

/** Whether an answer at acceptance ends the registration in hand. */
export function isTerminal(result: Result<PackRegistrationStatus>): boolean {
  return result.kind !== 'ok' || TERMINAL.has(result.data.state);
}

/** Whether a status read ends following: a final state, a refusal, or too many unanswered reads. */
function endsFollowing(result: Result<PackRegistrationStatus>, misses: number): boolean {
  if (result.kind === 'ok') return TERMINAL.has(result.data.state);
  if (result.kind === 'refused') return true;
  return misses >= MAX_MISSES;
}

/**
 * The precondition a registration of this pack id names, from what the page
 * shows Charter holds: replace only at the revision read, or create only if
 * none is held. Null when the pack is held but its revision could not be read:
 * then nothing is sent.
 */
export function preconditionFor(packId: string, held: ReadonlyMap<string, HeldPack>): RegistrationPrecondition | null {
  const h = held.get(packId);
  if (!h) return { ifNoneMatch: '*' };
  return h.revision ? { ifMatch: `"${h.revision}"` } : null;
}

export function registrationLabel(request: RegistrationRequest): string {
  const what = request.dryRun ? 'Preview' : 'Registration';
  if (request.via === 'archive') return `${what} of ${request.packId} from ${request.fileName}`;
  const s = request.source;
  const where = s.kind === 'filesystem' ? s.path : s.kind === 'git' ? `${s.url} ${s.ref ?? ''}`.trim() : s.url;
  return `${what} of ${s.packId} from ${s.kind} ${where ?? ''}`.trim();
}

/**
 * Registering packs through Charter: Open Packs' index for discovery, the
 * offering for what Charter already holds, and the one registration in hand,
 * followed from 202 to its end. Nothing is kept of earlier registrations:
 * that history is Charter's to offer.
 */
@Injectable()
export class RegistrationState {
  private readonly port = inject(CharterPort);
  private readonly requests = new Subject<{ request: RegistrationRequest; precondition: RegistrationPrecondition }>();

  readonly index = charterResource({
    params: () => true,
    load: () => this.port.openPacksIndex(),
    isEmpty: (a) => a.index.packs.length === 0,
  });
  readonly offering = charterResource({ params: () => true, load: () => this.port.offering() });

  private readonly heldIds = computed(
    () => {
      const v = this.offering.view();
      return v.status === 'ready' || v.status === 'empty' ? (v.data?.packs ?? []).map((p) => p.packId) : undefined;
    },
    { equal: (a, b) => a === b || (!!a && !!b && a.length === b.length && a.every((id, i) => id === b[i])) },
  );
  /** The stored revision of each held pack: what a replacement names in If-Match. */
  private readonly revisions = charterResource({
    params: () => this.heldIds(),
    load: async (ids) => {
      const packs = await Promise.all(ids.map((id) => this.port.pack(id)));
      return ok(new Map(ids.map((id, i) => [id, packs[i].kind === 'ok' ? packs[i].data.revision : null])));
    },
  });

  readonly inHand = signal<RegistrationInHand | null>(null);
  readonly busy = computed(() => this.inHand()?.following ?? false);
  /** A registration can be sent once what Charter holds is known, and none is being followed. */
  readonly canSubmit = computed(() => !this.busy() && this.held() !== null);

  /** What Charter holds, by pack id, with the revision read; null while that is not known. */
  readonly held = computed<ReadonlyMap<string, HeldPack> | null>(() => {
    const offering = this.offering.view();
    const revisions = this.revisions.view();
    if (!(offering.status === 'ready' || offering.status === 'empty') || revisions.status !== 'ready') return null;
    return new Map(
      (offering.data?.packs ?? []).map((pack) => [pack.packId, { pack, revision: revisions.data?.get(pack.packId) ?? null }]),
    );
  });

  constructor() {
    // A stream is warranted here: one request, then the status read one at a
    // time, a second after each answer, until it ends; a new request cancels
    // following the previous one.
    this.requests
      .pipe(
        switchMap(({ request, precondition }) => {
          const base = { label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request) };
          return from(this.send(request, precondition)).pipe(
            switchMap((accepted) => {
              const stale = accepted.kind === 'refused' && accepted.status === 412;
              const first = of<RegistrationInHand>({ ...base, result: accepted, following: !isTerminal(accepted), stale });
              if (isTerminal(accepted) || accepted.kind !== 'ok') return first;
              const id = accepted.data.registrationId;
              let last: RegistrationInHand | null = { ...base, result: accepted, following: true };
              const polls = defer(() => timer(POLL_MS).pipe(switchMap(() => from(this.port.registration(id))))).pipe(
                repeat(MAX_POLLS),
                scan((acc, result) => ({ result, misses: result.kind === 'unavailable' ? acc.misses + 1 : 0 }), {
                  result: accepted as Result<PackRegistrationStatus>,
                  misses: 0,
                }),
                takeWhile(({ result, misses }) => !endsFollowing(result, misses), true),
                map(({ result, misses }): RegistrationInHand => {
                  const done = endsFollowing(result, misses);
                  // A status read that goes unanswered is not the end: the job runs on in Charter.
                  const keep = result.kind === 'unavailable' && !done && last?.result ? last.result : result;
                  const note =
                    result.kind === 'unavailable'
                      ? done
                        ? `Charter did not answer ${misses} status reads in a row; this page stopped following. The registration may still finish: read the offering.`
                        : 'Charter did not answer the last status read; still following.'
                      : undefined;
                  return { ...base, result: keep, following: !done, note };
                }),
                tap((inHand) => (last = inHand)),
              );
              const giveUp = defer(() =>
                last?.following
                  ? of<RegistrationInHand>({
                      ...last,
                      following: false,
                      note: 'This page stopped following after ten minutes; the registration may still finish. Read the offering.',
                    })
                  : EMPTY,
              );
              return concat(first, polls, giveUp);
            }),
          );
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((inHand) => {
        this.inHand.set(inHand);
        const finished = !inHand.following && inHand.result?.kind === 'ok' && inHand.result.data.state === 'succeeded';
        if ((finished && !inHand.dryRun) || inHand.stale) this.offering.reload();
      });
  }

  /**
   * Sends a registration with the precondition what the page shows implies:
   * a held pack is replaced only at the revision read; any other is created
   * only if Charter still holds none under its id.
   */
  submit(request: RegistrationRequest): void {
    const base = { label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request) };
    const held = this.held();
    const precondition = held ? preconditionFor(base.packId, held) : null;
    if (precondition === null) {
      this.inHand.set({
        ...base,
        following: false,
        result: unavailable('charter', 'What Charter holds under this id could not be read, so a registration could replace it unseen. Nothing was sent.'),
      });
      this.offering.reload();
      return;
    }
    this.inHand.set({ ...base, result: null, following: true });
    this.requests.next({ request, precondition });
  }

  /** Reads what Charter holds again, after a stale refusal. */
  reread(): void {
    this.offering.reload();
  }

  private send(request: RegistrationRequest, precondition: RegistrationPrecondition): Promise<Result<PackRegistrationStatus>> {
    return request.via === 'source'
      ? this.port.registerFromSource(request.source, request.dryRun, precondition)
      : this.port.registerFromArchive(request.packId, request.archive, request.contentType, request.dryRun, precondition);
  }
}

function packIdOf(request: RegistrationRequest): string {
  return request.via === 'source' ? request.source.packId : request.packId;
}
