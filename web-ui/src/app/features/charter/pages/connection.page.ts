import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import { ToneBadge } from '../../../ui';
import { CharterViewFrame } from '../organisms';
import { ConnectionState } from '../state';

/** Where the person starts: which Charter this page talks to, through which host, and with what. */
@Component({
  selector: 'app-connection-page',
  imports: [CharterViewFrame, ToneBadge, RouterLink, HlmButtonImports],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Connection</h1>
        <p class="text-muted-foreground text-sm">
          This page talks to a local Charter through the host that serves it. The host holds the token; the page never sees it.
        </p>
      </div>
      <button hlmBtn variant="outline" size="sm" type="button" (click)="connection.reload()">Read again</button>
    </header>

    <section aria-labelledby="host-heading" class="border-border rounded-md border p-4">
      <h2 id="host-heading" class="mb-3 text-sm font-semibold">Local host</h2>
      <app-charter-view-frame [view]="connection.host.view()" (retry)="connection.reload()">
        @if (connection.host.view().data; as host) {
          <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-muted-foreground">Charter</dt>
            <dd class="font-mono">{{ host.charterUrl }}</dd>
            <dt class="text-muted-foreground">Token</dt>
            <dd>
              @if (host.tokenConfigured) {
                configured, from <span class="font-mono">{{ host.tokenSource }}</span>
              } @else {
                <span class="text-destructive">none configured</span>
              }
            </dd>
          </dl>
          <p class="text-muted-foreground mt-2 text-xs">
            What this interface may do is what the token's scopes allow. Charter decides that, and says so when it refuses.
          </p>
        }
      </app-charter-view-frame>
    </section>

    <section aria-labelledby="charter-heading" class="border-border rounded-md border p-4">
      <h2 id="charter-heading" class="mb-3 text-sm font-semibold">Charter</h2>
      <app-charter-view-frame [view]="connection.info.view()" refusedContext="Charter refused to describe itself" (retry)="connection.reload()">
        @if (connection.info.view().data; as info) {
          <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-muted-foreground">Service</dt>
            <dd class="font-mono">{{ info.serviceVersion }}</dd>
            <dt class="text-muted-foreground">Contract</dt>
            <dd class="flex flex-wrap items-center gap-2">
              <span class="font-mono">{{ info.contractVersion }}</span>
              @if (connection.contractMatches()) {
                <app-tone-badge label="as this interface expects" tone="positive" />
              } @else {
                <app-tone-badge [label]="'this interface was written for ' + connection.pinnedContractVersion" tone="caution" />
              }
            </dd>
            <dt class="text-muted-foreground">Packs contract</dt>
            <dd class="font-mono">{{ info.packsContractVersion }}</dd>
            @if (info.worktree) {
              <dt class="text-muted-foreground">Worktree</dt>
              <dd class="font-mono">{{ info.worktree }}</dd>
            }
          </dl>
          <details class="mt-3">
            <summary class="cursor-pointer text-sm">Pack schema versions Charter reads ({{ info.packSchemaVersions.length }})</summary>
            <ul class="mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5 font-mono text-xs sm:grid-cols-3" role="list">
              @for (s of info.packSchemaVersions; track s.schema) {
                <li>{{ s.schema }} {{ s.schemaVersion }}</li>
              }
            </ul>
          </details>
          <nav aria-label="Explore" class="mt-4 flex flex-wrap gap-2">
            <a hlmBtn size="sm" routerLink="/packs">Browse the offering</a>
            <a hlmBtn size="sm" variant="outline" routerLink="/activations">Inspect activations</a>
          </nav>
        }
      </app-charter-view-frame>
    </section>
  `,
})
export class ConnectionPage {
  protected readonly connection = inject(ConnectionState);
}
