import { Component, inject } from '@angular/core';

import { CharterViewFrame, OfferingTable, RefusedClosures } from '../organisms';
import { OfferingState } from '../state';

/** The offering: every pack Charter holds, in its order. */
@Component({
  selector: 'app-offering-page',
  imports: [CharterViewFrame, OfferingTable, RefusedClosures],
  providers: [OfferingState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <header>
      <h1 class="text-2xl font-semibold tracking-tight">Offering</h1>
      <p class="text-muted-foreground text-sm">
        The packs Charter holds, in the order it lists them. Being on offer adopts nothing: an activation puts a pack in force only when it names it.
      </p>
    </header>
    <app-charter-view-frame
      [view]="state.offering.view()"
      emptyMessage="Charter holds no packs yet. Register one, or place packs in Charter's configuration root."
      refusedContext="Charter refused to read the offering"
      (retry)="state.offering.reload()"
    >
      @if (state.offering.view().data; as offering) {
        @if (offering.refusedClosures?.length) {
          <app-refused-closures class="mb-4" [closures]="offering.refusedClosures!" />
        }
        <app-offering-table [packs]="offering.packs" />
        <p class="text-muted-foreground mt-2 text-xs">
          Charter does not merge the offering yet; what is in force is read per activation.
        </p>
      }
    </app-charter-view-frame>
  `,
})
export class OfferingPage {
  protected readonly state = inject(OfferingState);
}
