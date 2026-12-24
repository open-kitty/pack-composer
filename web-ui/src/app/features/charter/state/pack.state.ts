import { Injectable, computed, inject, signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import type { ArtifactPage, ArtifactSummary } from '../data-access/charter.models';
import { charterResource } from './charter-view';
import { pagedList } from './paged-list';

/** One pack: its record, presets, document, and its artefacts by kind. */
@Injectable()
export class PackState {
  private readonly port = inject(CharterPort);
  private readonly packId = signal<string | undefined>(undefined);
  /** The kind the artefact list shows; empty for every kind. */
  readonly kind = signal('');

  readonly pack = charterResource({ params: () => this.packId(), load: (id) => this.port.pack(id) });
  readonly presets = charterResource({
    params: () => this.packId(),
    load: (id) => this.port.packPresets(id),
    isEmpty: (p) => p.items.length === 0,
  });
  readonly document = charterResource({ params: () => this.packId(), load: (id) => this.port.packDocument(id) });
  readonly kinds = charterResource({ params: () => true, load: () => this.port.kinds() });

  readonly artifacts = pagedList<{ packId: string; kind: string }, ArtifactSummary, ArtifactPage>({
    params: () => {
      const id = this.packId();
      return id === undefined ? undefined : { packId: id, kind: this.kind() };
    },
    load: (p, cursor) => this.port.packArtifacts(p.packId, p.kind || undefined, cursor),
  });

  /** The kinds Charter lists as artefacts, for the filter. */
  readonly artifactKinds = computed(() =>
    (this.kinds.view().data?.kinds ?? []).filter((k) => k.artifact).map((k) => k.kind),
  );

  select(packId: string): void {
    this.packId.set(packId);
  }
}
