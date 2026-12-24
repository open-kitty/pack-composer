import { Component, effect, inject, input } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { AppBreadcrumb, StructuredValue } from '../../../ui';
import {
  CharterViewFrame,
  EffectiveTable,
  OfferingTable,
  SkippedReportView,
  TensionsReportView,
} from '../organisms';
import { ActivationState } from '../state';

/** One activation: what is in force under it and why, its packs, tensions, skips and stored document. */
@Component({
  selector: 'app-activation-page',
  imports: [
    AppBreadcrumb,
    CharterViewFrame,
    EffectiveTable,
    OfferingTable,
    SkippedReportView,
    StructuredValue,
    TensionsReportView,
    HlmButtonImports,
    HlmTabsImports,
  ],
  providers: [ActivationState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <app-breadcrumb [items]="[{ label: 'Activations', routerLink: ['/activations'] }, { label: activationId() }]" />

    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="font-mono text-2xl font-semibold tracking-tight">{{ activationId() }}</h1>
        @if (state.summary.view().data; as s) {
          <dl class="text-muted-foreground mt-1 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-0.5 text-xs">
            <dt>Revision</dt><dd class="font-mono break-all">{{ s.revision }}</dd>
            <dt>Governance fingerprint</dt><dd class="font-mono break-all">{{ s.governanceFingerprint }}</dd>
          </dl>
        }
      </div>
      <button hlmBtn variant="outline" size="sm" type="button" (click)="state.reloadAll()">Read again</button>
    </header>

    @if (state.summaryEntries().length) {
      <ul class="flex flex-wrap gap-2" role="list" aria-label="Charter's summary of the effective set">
        @for (e of state.summaryEntries(); track e[0]) {
          <li class="border-border inline-flex gap-1.5 rounded-md border px-2 py-1 text-xs">
            <span class="font-mono">{{ e[0] }}</span><span class="font-semibold">{{ e[1] }}</span>
          </li>
        }
      </ul>
    }

    <hlm-tabs tab="effective" class="w-full">
      <hlm-tabs-list aria-label="Activation sections" class="justify-start">
        <button type="button" hlmTabsTrigger="effective">Effective</button>
        <button type="button" hlmTabsTrigger="packs">Packs</button>
        <button type="button" hlmTabsTrigger="tensions">Tensions</button>
        <button type="button" hlmTabsTrigger="skipped">Skipped</button>
        <button type="button" hlmTabsTrigger="document">Document</button>
      </hlm-tabs-list>

      <div hlmTabsContent="effective" class="mt-4 flex flex-col gap-3">
        <div class="flex flex-wrap gap-4">
          <label class="flex items-center gap-2 text-sm">
            <span>Kind</span>
            <select class="border-input bg-background rounded-md border px-2 py-1 text-sm" [value]="state.kind()" (change)="state.kind.set($any($event.target).value)">
              <option value="">every kind</option>
              @for (k of state.activatableKinds(); track k) {
                <option [value]="k" [selected]="k === state.kind()">{{ k }}</option>
              }
            </select>
          </label>
          <label class="flex items-center gap-2 text-sm">
            <span>State</span>
            <select class="border-input bg-background rounded-md border px-2 py-1 text-sm" [value]="state.state()" (change)="state.state.set($any($event.target).value)">
              <option value="">every state</option>
              @for (e of state.summaryEntries(); track e[0]) {
                <option [value]="e[0]" [selected]="e[0] === state.state()">{{ e[0] }}</option>
              }
            </select>
          </label>
        </div>
        <app-charter-view-frame
          [view]="state.effective.view()"
          emptyMessage="Charter lists no artefact for this choice."
          refusedContext="Charter refused to read the effective set"
          (retry)="state.effective.reload()"
        >
          <app-effective-table [activationId]="activationId()" [items]="state.effective.view().data ?? []" />
          @if (state.effective.moreView(); as more) {
            <app-charter-view-frame class="mt-2" [view]="more" (retry)="state.effective.loadMore()" />
          }
          @if (state.effective.hasMore()) {
            <button hlmBtn variant="outline" size="sm" type="button" class="mt-2" (click)="state.effective.loadMore()">Load more</button>
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="packs" class="mt-4">
        <p class="text-muted-foreground mb-2 text-sm">The packs of this activation's closure, as Charter lists them.</p>
        <app-charter-view-frame [view]="state.packs.view()" emptyMessage="This activation's closure holds no pack." (retry)="state.packs.reload()">
          <app-offering-table [packs]="state.packs.view().data?.packs ?? []" />
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="tensions" class="mt-4">
        <app-charter-view-frame [view]="state.tensions.view()" refusedContext="Charter refused to report tensions" (retry)="state.tensions.reload()">
          @if (state.tensions.view().data; as t) {
            <app-tensions-report [report]="t" />
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="skipped" class="mt-4">
        <app-charter-view-frame [view]="state.skipped.view()" refusedContext="Charter refused to report what it skipped" (retry)="state.skipped.reload()">
          @if (state.skipped.view().data; as s) {
            <app-skipped-report [report]="s" />
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="document" class="mt-4">
        <p class="text-muted-foreground mb-2 text-sm">The activation's stored document, as Charter answers it.</p>
        <app-charter-view-frame [view]="state.activation.view()" refusedContext="Charter refused to read the activation" (retry)="state.activation.reload()">
          <app-structured-value [value]="state.activation.view().data?.config" />
        </app-charter-view-frame>
      </div>
    </hlm-tabs>
  `,
})
export class ActivationPage {
  readonly activationId = input.required<string>();
  protected readonly state = inject(ActivationState);

  constructor() {
    effect(() => this.state.select(this.activationId()));
  }
}
