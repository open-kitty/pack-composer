import { Component, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { AppBreadcrumb, ConfirmDialog, StructuredValue } from '../../../ui';
import {
  CharterViewFrame,
  EffectiveTable,
  OfferingTable,
  PackChooser,
  PresetApply,
  SkippedReportView,
  TensionsReportView,
  WriteOutcomeView,
} from '../organisms';
import { ActivationState, type ActivationIntent } from '../state';

/** One activation: what is in force under it and why, its packs, tensions, skips and stored document. */
@Component({
  selector: 'app-activation-page',
  imports: [
    AppBreadcrumb,
    CharterViewFrame,
    ConfirmDialog,
    PackChooser,
    PresetApply,
    WriteOutcomeView,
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
      <div class="flex gap-2">
        <button hlmBtn variant="outline" size="sm" type="button" (click)="state.reloadAll()">Read again</button>
        <button hlmBtn variant="destructive" size="sm" type="button" [disabled]="!state.canWrite()" (click)="confirmDelete.set(true)">Delete</button>
      </div>
    </header>

    <app-confirm-dialog
      [(open)]="confirmDelete"
      [title]="'Delete activation ' + activationId() + '?'"
      description="Charter removes the stored activation at the revision this page read. Nothing else changes."
      confirmLabel="Delete"
      confirmVariant="destructive"
      (confirmed)="act({ type: 'delete' })"
    />

    <div aria-live="polite" aria-atomic="false">
      @if (state.busy()) {
        <p class="text-muted-foreground text-sm">Asking Charter…</p>
      }
      @if (state.outcome(); as outcome) {
        <app-write-outcome [outcome]="outcome" (reread)="rereadAfterStale()" (dismiss)="state.outcome.set(null)" />
      }
    </div>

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
        <button type="button" hlmTabsTrigger="presets">Presets</button>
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
          <app-effective-table
            [activationId]="activationId()"
            [items]="state.effective.view().data ?? []"
            [editable]="state.etag() !== null"
            [disabled]="!state.canWrite()"
            [selected]="state.selectedKeys()"
            [excluded]="state.excludedKeys()"
            (intent)="act($event)"
          />
          @if (state.effective.moreView(); as more) {
            <app-charter-view-frame class="mt-2" [view]="more" (retry)="state.effective.loadMore()" />
          }
          @if (state.effective.hasMore()) {
            <button hlmBtn variant="outline" size="sm" type="button" class="mt-2" (click)="state.effective.loadMore()">Load more</button>
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="packs" class="mt-4 flex flex-col gap-6">
        <section aria-labelledby="closure-heading">
          <h2 id="closure-heading" class="mb-2 text-sm font-semibold">The closure, as Charter lists it</h2>
          <app-charter-view-frame [view]="state.packs.view()" emptyMessage="This activation's closure holds no pack." (retry)="state.packs.reload()">
            <app-offering-table [packs]="state.packs.view().data?.packs ?? []" />
          </app-charter-view-frame>
        </section>
        @if (state.activation.view().data) {
          <section aria-labelledby="roots-heading">
            <h2 id="roots-heading" class="mb-2 text-sm font-semibold">The packs it builds on</h2>
            <p class="text-muted-foreground mb-2 text-xs">
              Changing these replaces the activation's document with the same document over other packs. It needs a token with activation:compose.
            </p>
            <app-charter-view-frame [view]="state.offering.view()" (retry)="state.offering.reload()">
              <app-pack-chooser
                [packs]="state.offering.view().data?.packs ?? []"
                [initial]="state.rootPackIds()"
                legend="Build on"
                submitLabel="Save packs"
                [disabled]="!state.canWrite()"
                (choose)="act({ type: 'setPacks', packIds: $event })"
              />
            </app-charter-view-frame>
          </section>
        }
      </div>

      <div hlmTabsContent="presets" class="mt-4">
        <p class="text-muted-foreground mb-3 text-sm">
          A preset adds its members to what the activation selects. Which preset suits is the pack authors' call; Charter applies what you choose.
        </p>
        <app-charter-view-frame [view]="state.presets.view()" emptyMessage="No pack of this activation declares a preset." (retry)="state.presets.reload()">
          <app-preset-apply
            [groups]="state.presets.view().data ?? []"
            [disabled]="!state.canWrite()"
            (apply)="act({ type: 'applyPreset', presetId: $event.presetId, force: $event.force, replace: $event.replace })"
          />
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
  private readonly router = inject(Router);
  protected readonly confirmDelete = signal(false);

  constructor() {
    effect(() => this.state.select(this.activationId()));
  }

  protected async act(intent: ActivationIntent): Promise<void> {
    const outcome = await this.state.perform(intent);
    if (outcome?.kind === 'changed' && outcome.deleted) {
      await this.router.navigate(['/activations']);
    }
  }

  protected rereadAfterStale(): void {
    this.state.outcome.set(null);
    this.state.reloadAll();
  }
}
