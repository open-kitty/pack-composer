import { Injectable, computed, inject, signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifact, EffectiveArtifactPage } from '../data-access/charter.models';
import type { PresetList } from '../data-access/charter.models';
import { ok, type Result } from '../data-access/result';
import { performIntent, type ActivationIntent, type WriteOutcome } from './activation-editor';
import { charterResource } from './charter-view';
import { pagedList } from './paged-list';

/** The activations Charter stores. */
@Injectable()
export class ActivationListState {
  private readonly port = inject(CharterPort);
  readonly activations = charterResource({
    params: () => true,
    load: () => this.port.activations(),
    isEmpty: (l) => l.items.length === 0,
  });
}

/**
 * One activation and the governance in force under it. Every read is
 * Charter's; the filters only choose which of Charter's answers to ask for.
 */
@Injectable()
export class ActivationState {
  private readonly port = inject(CharterPort);
  private readonly activationId = signal<string | undefined>(undefined);
  readonly kind = signal('');
  readonly state = signal('');

  readonly activation = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.activation(id),
  });
  readonly packs = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.activationPacks(id),
    isEmpty: (p) => p.packs.length === 0,
  });
  readonly tensions = charterResource({ params: () => this.activationId(), load: (id) => this.port.tensions(id) });
  readonly skipped = charterResource({ params: () => this.activationId(), load: (id) => this.port.skipped(id) });
  /** The unfiltered read, for its summary and the fingerprint it answers. */
  readonly summary = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.effectiveArtifacts(id),
  });
  readonly kinds = charterResource({ params: () => true, load: () => this.port.kinds() });
  /** The offering, to choose the activation's packs from. */
  readonly offering = charterResource({ params: () => true, load: () => this.port.offering() });

  readonly effective = pagedList<{ id: string; kind: string; state: string }, EffectiveArtifact, EffectiveArtifactPage>({
    params: () => {
      const id = this.activationId();
      return id === undefined ? undefined : { id, kind: this.kind(), state: this.state() };
    },
    load: (p, cursor) =>
      this.port.effectiveArtifacts(p.id, {
        kind: p.kind || undefined,
        state: p.state || undefined,
        pageCursor: cursor,
      }),
  });

  readonly activatableKinds = computed(() =>
    (this.kinds.view().data?.kinds ?? []).filter((k) => k.activatable).map((k) => k.kind),
  );
  /** The states Charter's summary counts, in its order. */
  readonly summaryEntries = computed(() => Object.entries(this.summary.view().data?.summary ?? {}));

  /** The presets of each pack of the activation's closure, as Charter lists them. */
  readonly presets = charterResource({
    params: () => {
      const packs = this.packs.view().data?.packs;
      return packs ? packs.map((p) => p.packId) : undefined;
    },
    load: (packIds) => this.loadPresets(packIds),
    isEmpty: (groups) => groups.every((g) => g.result.kind === 'ok' && g.result.data.items.length === 0),
  });

  /** The intention in flight, if any; the page offers no other write meanwhile. */
  readonly busy = signal<string | null>(null);
  /** How the last write ended. */
  readonly outcome = signal<WriteOutcome | null>(null);

  /** The tag the next write names: the one the activation was last read with. */
  readonly etag = computed(() => this.activation.view().etag ?? null);
  readonly canWrite = computed(() => this.etag() !== null && this.busy() === null);

  /** The packs the stored document builds on, in its order. */
  readonly rootPackIds = computed(
    () => this.activation.view().data?.config.packs.map((p) => p.packId) ?? [],
    { equal: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]) },
  );

  /** What the stored document selects and excludes, by `kind/id`. */
  readonly selectedKeys = computed(() => keysOf(this.activation.view().data?.config.selected));
  readonly excludedKeys = computed(() => keysOf(this.activation.view().data?.config.deactivated));

  select(activationId: string): void {
    if (activationId !== this.activationId()) this.outcome.set(null);
    this.activationId.set(activationId);
  }

  /**
   * Submits one intention to Charter with the revision last read, then
   * re-reads. A stale revision (412) is reported, not retried.
   */
  async perform(intent: ActivationIntent): Promise<WriteOutcome | null> {
    const id = this.activationId();
    const etag = this.etag();
    const config = this.activation.view().data?.config;
    if (!id || !etag || !config || this.busy() !== null) return null;
    const label = intent.type;
    this.busy.set(label);
    try {
      const outcome = await performIntent(this.port, id, etag, config, intent);
      this.outcome.set(outcome);
      if (mayHaveChanged(outcome)) this.reloadAll();
      return outcome;
    } finally {
      this.busy.set(null);
    }
  }

  private async loadPresets(packIds: string[]): Promise<Result<{ packId: string; result: Result<PresetList> }[]>> {
    const groups = await Promise.all(packIds.map(async (packId) => ({ packId, result: await this.port.packPresets(packId) })));
    return ok(groups);
  }

  reloadAll(): void {
    this.activation.reload();
    this.packs.reload();
    this.tensions.reload();
    this.skipped.reload();
    this.summary.reload();
    this.effective.reload();
    this.presets.reload();
  }
}

/** The kinds with a literal effective read that carries a body (charter API 0.2.0-rc.10). */
const EFFECTIVE_BODY_KINDS = new Set(['agent_profile', 'skill', 'mission_type']);

/**
 * Whether a write may have changed the activation, so the page reads it again:
 * a change, an answer that never came (Charter may have committed it), or a
 * server-side failure (a storage 500 may follow a committed change). A stale
 * revision or another refusal wrote nothing; there the person decides.
 */
export function mayHaveChanged(outcome: WriteOutcome): boolean {
  if (outcome.kind === 'changed') return !outcome.deleted;
  if (outcome.kind === 'unavailable') return true;
  return outcome.problem.status >= 500;
}

function keysOf(map: Record<string, string[]> | undefined): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const [kind, ids] of Object.entries(map ?? {})) for (const id of ids ?? []) keys.add(`${kind}/${id}`);
  return keys;
}

export interface EffectiveKey {
  activationId: string;
  kind: string;
  artifactId: string;
}

/** One artefact under an activation: Charter's effective answer, and the pack's body of it. */
@Injectable()
export class EffectiveArtifactState {
  private readonly port = inject(CharterPort);
  private readonly key = signal<EffectiveKey | undefined>(undefined);

  readonly effective = charterResource({
    params: () => this.key(),
    load: (k) => this.port.effectiveArtifact(k.activationId, k.kind, k.artifactId),
  });
  /**
   * The body: as in force under the activation for the kinds Charter answers
   * one for, otherwise from the pack Charter names as holding the winner.
   */
  readonly body = charterResource({
    params: () => {
      const k = this.key();
      const packId = this.effective.view().data?.packId;
      return k && packId ? { ...k, packId } : undefined;
    },
    load: (p) =>
      EFFECTIVE_BODY_KINDS.has(p.kind)
        ? this.port.effectiveBody(p.activationId, p.kind, p.artifactId)
        : this.port.packArtifact(p.packId, p.kind, p.artifactId),
  });

  select(key: EffectiveKey): void {
    this.key.set(key);
  }
}
