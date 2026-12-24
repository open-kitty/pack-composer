import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, concat, from, of, switchMap, takeWhile, timer, map, take } from 'rxjs';

import { CharterPort } from '../data-access/charter-port';
import type { PackRegistrationStatus, PackSource } from '../data-access/charter.models';
import type { Result } from '../data-access/result';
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
}

const POLL_MS = 1000;
const MAX_POLLS = 600;
const TERMINAL = new Set(['succeeded', 'refused']);

export function isTerminal(result: Result<PackRegistrationStatus>): boolean {
  return result.kind !== 'ok' || TERMINAL.has(result.data.state);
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
  private readonly requests = new Subject<RegistrationRequest>();

  readonly index = charterResource({
    params: () => true,
    load: () => this.port.openPacksIndex(),
    isEmpty: (a) => a.index.packs.length === 0,
  });
  readonly offering = charterResource({ params: () => true, load: () => this.port.offering() });

  readonly inHand = signal<RegistrationInHand | null>(null);
  readonly busy = computed(() => this.inHand()?.following ?? false);

  /** What Charter holds, by pack id; null while the offering is being read or cannot be. */
  readonly held = computed(() => {
    const v = this.offering.view();
    return v.status === 'ready' || v.status === 'empty' ? new Map((v.data?.packs ?? []).map((p) => [p.packId, p])) : null;
  });

  constructor() {
    // A stream is warranted here: one request, then a status polled until it
    // ends; a new request cancels following the previous one.
    this.requests
      .pipe(
        switchMap((request) => {
          const base = { label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request) };
          const accepted$ = from(this.send(request));
          return accepted$.pipe(
            switchMap((accepted) => {
              const first = of({ ...base, result: accepted, following: !isTerminal(accepted) });
              if (isTerminal(accepted) || accepted.kind !== 'ok') return first;
              const id = accepted.data.registrationId;
              const polls = timer(POLL_MS, POLL_MS).pipe(
                take(MAX_POLLS),
                switchMap(() => from(this.port.registration(id))),
                takeWhile((r) => !isTerminal(r), true),
                map((r) => ({ ...base, result: r, following: !isTerminal(r) })),
              );
              return concat(first, polls);
            }),
          );
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((inHand) => {
        this.inHand.set(inHand);
        if (!inHand.following && inHand.result?.kind === 'ok' && inHand.result.data.state === 'succeeded' && !inHand.dryRun) {
          this.offering.reload();
        }
      });
  }

  submit(request: RegistrationRequest): void {
    this.inHand.set({ label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request), result: null, following: true });
    this.requests.next(request);
  }

  private send(request: RegistrationRequest): Promise<Result<PackRegistrationStatus>> {
    return request.via === 'source'
      ? this.port.registerFromSource(request.source, request.dryRun)
      : this.port.registerFromArchive(request.packId, request.archive, request.contentType, request.dryRun);
  }
}

function packIdOf(request: RegistrationRequest): string {
  return request.via === 'source' ? request.source.packId : request.packId;
}
