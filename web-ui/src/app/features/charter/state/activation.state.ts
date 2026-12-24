import { Injectable, computed, inject, signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifact, EffectiveArtifactPage } from '../data-access/charter.models';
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

  select(activationId: string): void {
    this.activationId.set(activationId);
  }

  reloadAll(): void {
    this.activation.reload();
    this.packs.reload();
    this.tensions.reload();
    this.skipped.reload();
    this.summary.reload();
    this.effective.reload();
  }
}

/** The kinds with a literal effective read that carries a body (charter API 0.2.0-rc.10). */
const EFFECTIVE_BODY_KINDS = new Set(['agent_profile', 'skill', 'mission_type']);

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
