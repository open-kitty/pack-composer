import { Component, input } from '@angular/core';

import type { ArtifactReference } from '../data-access/charter.models';

/** What an artefact refers to, with the relation and the pack that holds the target. */
@Component({
  selector: 'app-reference-list',
  host: { class: 'block' },
  template: `
    <ul class="flex flex-col gap-1 text-sm" role="list">
      @for (r of references(); track $index) {
        <li class="flex flex-wrap items-baseline gap-2">
          <span class="text-muted-foreground font-mono text-xs">{{ r.relation }}</span>
          <span class="font-mono">{{ r.reference }}</span>
          @if (r.holdingPack?.packId) {
            <span class="text-muted-foreground text-xs">in {{ r.holdingPack?.packId }}</span>
          } @else {
            <span class="text-muted-foreground text-xs">not held</span>
          }
        </li>
      }
    </ul>
  `,
})
export class ReferenceList {
  readonly references = input.required<ArtifactReference[]>();
}
