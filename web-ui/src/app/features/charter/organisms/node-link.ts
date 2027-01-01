import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { NodeRef } from '../state/relations';

/** A node named within a sentence, as a link to its relations: id, a directive's title, and kind. */
@Component({
  selector: 'app-node-link',
  imports: [RouterLink],
  template: `
    <!-- A flex line: what does not fit wraps as a box, and no box lies over another. -->
    <a
      [routerLink]="[]"
      [queryParams]="{ node: node().urn }"
      class="inline-flex min-h-6 flex-wrap items-center gap-x-1.5 align-middle font-normal underline underline-offset-4 [overflow-wrap:anywhere]"
      ><span class="font-mono">{{ node().id }}</span
      >&ngsp;<span>{{ words() }}</span></a
    >
  `,
})
export class NodeLink {
  readonly node = input.required<NodeRef>();
  protected readonly words = computed(() =>
    [this.node().title, this.node().kind].filter(Boolean).join(' '),
  );
}
