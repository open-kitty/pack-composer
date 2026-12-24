import { Injectable, computed, inject } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import { PINNED_CONTRACT_VERSION } from '../data-access/charter.models';
import { charterResource } from './charter-view';

/**
 * The connection context: which host this page talks to, whether the host
 * holds a token, and which Charter answers behind it. Read once per page load
 * and on demand; it holds nothing Charter decides.
 */
@Injectable({ providedIn: 'root' })
export class ConnectionState {
  private readonly port = inject(CharterPort);

  readonly host = charterResource({ params: () => true, load: () => this.port.hostInfo() });
  readonly info = charterResource({ params: () => true, load: () => this.port.info() });
  readonly root = charterResource({ params: () => true, load: () => this.port.root() });

  /** One word for the header: connected, refused, unavailable or connecting. */
  readonly summary = computed(() => {
    const info = this.info.view();
    if (info.status === 'loading') return 'connecting' as const;
    if (info.status === 'ready' || info.status === 'empty') return 'connected' as const;
    return info.status;
  });

  readonly contractVersion = computed(() => this.info.view().data?.contractVersion ?? null);
  readonly pinnedContractVersion = PINNED_CONTRACT_VERSION;
  readonly contractMatches = computed(() => {
    const v = this.contractVersion();
    return v === null ? null : v === PINNED_CONTRACT_VERSION;
  });

  reload(): void {
    this.host.reload();
    this.info.reload();
    this.root.reload();
  }
}
