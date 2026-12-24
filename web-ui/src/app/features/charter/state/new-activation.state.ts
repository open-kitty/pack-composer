import { Injectable, inject, signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import type { Activation } from '../data-access/charter.models';
import type { Result } from '../data-access/result';
import { charterResource } from './charter-view';

/** Creating an activation: the offering to choose packs from, and the create itself. */
@Injectable()
export class NewActivationState {
  private readonly port = inject(CharterPort);
  readonly offering = charterResource({
    params: () => true,
    load: () => this.port.offering(),
    isEmpty: (o) => o.packs.length === 0,
  });
  readonly busy = signal(false);
  readonly result = signal<Result<Activation> | null>(null);

  /** Creates the activation over the chosen packs; Charter mints the id when none is given. */
  async create(activationId: string, packIds: string[]): Promise<Result<Activation>> {
    this.busy.set(true);
    try {
      const id = activationId.trim();
      const result = await this.port.createActivation(
        { schemaVersion: 2, packs: packIds.map((packId) => ({ packId })) },
        id === '' ? undefined : id,
      );
      this.result.set(result);
      return result;
    } finally {
      this.busy.set(false);
    }
  }
}
