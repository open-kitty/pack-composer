import { Component, input } from '@angular/core';

import type { NodeTension } from '../state/relations';
import { NodeLink } from './node-link';

/** A tension at the chosen node: the other side, when and why, and what reconciles the two. */
@Component({
  selector: 'app-tension-note',
  imports: [NodeLink],
  host: { class: 'border-caution-border bg-caution-surface block rounded-lg border p-3 text-xs' },
  template: `
    @let t = tension();
    <h2 class="font-semibold">
      <span class="font-mono">tension</span> with <app-node-link [node]="t.other" />
    </h2>
    @if (t.when) {
      <p class="mt-1 [overflow-wrap:anywhere]">{{ t.when }}</p>
    }
    @if (t.reason) {
      <p class="mt-1 [overflow-wrap:anywhere]">{{ t.reason }}</p>
    }
    @if (t.reconciledBy.length) {
      <p class="mt-1">
        Reconciled by
        @for (node of t.reconciledBy; track node.urn) {
          {{ $first ? '' : $last ? ' and ' : ', ' }}<app-node-link [node]="node" />
        }
      </p>
    } @else {
      <p class="mt-1">Charter names nothing in force that reconciles them.</p>
    }
  `,
})
export class TensionNote {
  readonly tension = input.required<NodeTension>();
}
