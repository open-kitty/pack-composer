import { Component, inject } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import {
  CharterViewFrame,
  IndexTable,
  RegistrationForm,
  RegistrationStatusView,
  type IndexPackIntent,
} from '../organisms';
import { RegistrationState } from '../state';

/**
 * Register packs with Charter: from Open Packs' published index, or a pack of
 * your own. Registering makes a pack available; an activation puts it in
 * force; its files are written in its own repository.
 */
@Component({
  selector: 'app-registration-page',
  imports: [CharterViewFrame, IndexTable, RegistrationForm, RegistrationStatusView, HlmTabsImports],
  providers: [RegistrationState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <header>
      <h1 class="text-2xl font-semibold tracking-tight">Register packs</h1>
      <p class="text-muted-foreground text-sm">
        Registering hands Charter a whole pack, which it validates and then holds. It adopts the pack nowhere: an
        activation puts it in force. A pack's files are written and versioned in its own repository, not here.
        Registration needs a token with offering:publish, and Charter started with registration on.
      </p>
    </header>

    <div aria-live="polite">
      @if (state.inHand(); as h) {
        <app-registration-status [inHand]="h" (reread)="state.reread()" />
      }
    </div>

    <hlm-tabs tab="index" class="w-full">
      <hlm-tabs-list aria-label="Where the pack comes from" class="justify-start">
        <button type="button" hlmTabsTrigger="index">From Open Packs</button>
        <button type="button" hlmTabsTrigger="own">A pack of your own</button>
      </hlm-tabs-list>

      <div hlmTabsContent="index" class="mt-4 flex flex-col gap-3">
        <app-charter-view-frame
          [view]="state.index.view()"
          emptyMessage="The registration index lists no pack."
          (retry)="state.index.reload()"
        >
          @if (state.index.view().data; as answer) {
            <p class="text-muted-foreground text-sm">
              Open Packs <span class="font-mono">{{ answer.index.tag }}</span>, from
              <span class="font-mono break-all">{{ answer.source.location }}</span>. The index lists each pack after the
              packs it depends on; Charter refuses a pack whose dependencies it does not hold yet. Registering from here
              asks Charter to fetch the archive and check its digest, which needs Charter's https source switched on for
              the archive's host. A pack Charter already holds is replaced only if it is still at the revision shown.
            </p>
            <app-index-table
              [packs]="answer.index.packs"
              [tag]="answer.index.tag"
              [assetBaseUrl]="answer.assetBaseUrl"
              [held]="state.held()"
              [disabled]="!state.canSubmit()"
              (intent)="registerFromIndex($event, answer.assetBaseUrl)"
            />
            <p class="text-muted-foreground text-xs">
              If Charter cannot fetch from the archive's host, download the archive, check its digest, and upload it under
              "A pack of your own".
            </p>
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="own" class="mt-4">
        @if (state.held() === null) {
          <p class="text-muted-foreground mb-2 text-sm" role="status">Reading what Charter holds first, so a registration never replaces a pack unseen…</p>
        }
        <app-registration-form [disabled]="!state.canSubmit()" [held]="state.held()" (register)="state.submit($event)" />
      </div>
    </hlm-tabs>
  `,
})
export class RegistrationPage {
  protected readonly state = inject(RegistrationState);

  protected registerFromIndex(intent: IndexPackIntent, assetBaseUrl: string | null): void {
    if (!assetBaseUrl) return;
    this.state.submit({
      via: 'source',
      dryRun: intent.dryRun,
      source: {
        kind: 'https_archive',
        packId: intent.pack.name,
        url: `${assetBaseUrl}/${intent.pack.asset}`,
        sha256: intent.pack.sha256,
      },
    });
  }
}
