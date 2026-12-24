import { Injectable, inject } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import { charterResource } from './charter-view';

/** The offering: the packs Charter holds, in its order, and the closures it refuses. */
@Injectable()
export class OfferingState {
  private readonly port = inject(CharterPort);
  readonly offering = charterResource({
    params: () => true,
    load: () => this.port.offering(),
    isEmpty: (o) => o.packs.length === 0 && !(o.refusedClosures?.length),
  });
}
