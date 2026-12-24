import { Component, inject } from '@angular/core';

import { ActivationTable, CharterViewFrame } from '../organisms';
import { ActivationListState } from '../state';

/** The activations Charter stores. */
@Component({
  selector: 'app-activations-page',
  imports: [ActivationTable, CharterViewFrame],
  providers: [ActivationListState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <header>
      <h1 class="text-2xl font-semibold tracking-tight">Activations</h1>
      <p class="text-muted-foreground text-sm">
        An activation names the packs it is built on and what it selects and excludes. Charter decides what is in force under it.
      </p>
    </header>
    <app-charter-view-frame
      [view]="state.activations.view()"
      emptyMessage="Charter stores no activation yet."
      refusedContext="Charter refused to list the activations"
      (retry)="state.activations.reload()"
    >
      @if (state.activations.view().data; as list) {
        <app-activation-table [items]="list.items" />
        @if (list.unreadable?.length) {
          <p class="text-destructive mt-2 text-sm">Charter could not read {{ list.unreadable?.length }} stored activation(s).</p>
        }
      }
    </app-charter-view-frame>
  `,
})
export class ActivationsPage {
  protected readonly state = inject(ActivationListState);
}
