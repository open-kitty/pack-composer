import { Injectable, inject, signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import { charterResource } from './charter-view';

export interface ArtifactKey {
  packId: string;
  kind: string;
  artifactId: string;
}

/** One artefact of one pack, and what it refers to. */
@Injectable()
export class ArtifactState {
  private readonly port = inject(CharterPort);
  private readonly key = signal<ArtifactKey | undefined>(undefined);

  readonly artifact = charterResource({
    params: () => this.key(),
    load: (k) => this.port.packArtifact(k.packId, k.kind, k.artifactId),
  });
  readonly references = charterResource({
    params: () => this.key(),
    load: (k) => this.port.artifactReferences(k.packId, k.kind, k.artifactId),
    isEmpty: (r) => r.items.length === 0,
  });

  select(key: ArtifactKey): void {
    this.key.set(key);
  }
}
