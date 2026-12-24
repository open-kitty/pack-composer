import { Component, effect, inject, input } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { AppBreadcrumb, StructuredValue, ToneBadge } from '../../../ui';
import { ArtifactTable, CharterViewFrame, PresetList, toneOf } from '../organisms';
import { PackState } from '../state';

/** One pack: its record, artefacts by kind, presets and document. */
@Component({
  selector: 'app-pack-page',
  imports: [AppBreadcrumb, ArtifactTable, CharterViewFrame, PresetList, StructuredValue, ToneBadge, HlmButtonImports, HlmTabsImports],
  providers: [PackState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <app-breadcrumb [items]="[{ label: 'Offering', routerLink: ['/packs'] }, { label: packId() }]" />

    <app-charter-view-frame [view]="state.pack.view()" refusedContext="Charter refused to read this pack" (retry)="state.pack.reload()">
      @if (state.pack.view().data; as pack) {
        <header class="flex flex-col gap-2">
          <div class="flex flex-wrap items-baseline gap-3">
            <h1 class="font-mono text-2xl font-semibold tracking-tight">{{ pack.packId }}</h1>
            <span class="font-mono text-sm">{{ pack.version }}</span>
            <app-tone-badge [label]="pack.registrationState" [tone]="tone(pack.registrationState)" />
          </div>
          <dl class="text-muted-foreground grid grid-cols-[max-content_1fr] gap-x-4 gap-y-0.5 text-xs">
            <dt>Name</dt><dd class="font-mono">{{ pack.name }}</dd>
            <dt>Descriptor pack id</dt><dd class="font-mono">{{ pack.descriptorPackId }}</dd>
            <dt>Revision</dt><dd class="font-mono break-all">{{ pack.revision }}</dd>
            @if (pack.registeredRevision && pack.registeredRevision !== pack.revision) {
              <dt>Recorded revision</dt><dd class="font-mono break-all">{{ pack.registeredRevision }}</dd>
            }
          </dl>
        </header>
      }
    </app-charter-view-frame>

    <hlm-tabs tab="artifacts" class="w-full">
      <hlm-tabs-list aria-label="Pack sections" class="justify-start">
        <button type="button" hlmTabsTrigger="artifacts">Artefacts</button>
        <button type="button" hlmTabsTrigger="presets">Presets</button>
        <button type="button" hlmTabsTrigger="document">Document</button>
      </hlm-tabs-list>

      <div hlmTabsContent="artifacts" class="mt-4 flex flex-col gap-3">
        <label class="flex items-center gap-2 text-sm">
          <span>Kind</span>
          <select
            class="border-input bg-background rounded-md border px-2 py-1 text-sm"
            [value]="state.kind()"
            (change)="state.kind.set($any($event.target).value)"
          >
            <option value="">every kind</option>
            @for (k of state.artifactKinds(); track k) {
              <option [value]="k" [selected]="k === state.kind()">{{ k }}</option>
            }
          </select>
        </label>
        <app-charter-view-frame
          [view]="state.artifacts.view()"
          [emptyMessage]="state.kind() ? 'This pack holds no ' + state.kind() + '.' : 'This pack holds no artefacts.'"
          refusedContext="Charter refused to list the artefacts"
          (retry)="state.artifacts.reload()"
        >
          <app-artifact-table [packId]="packId()" [items]="state.artifacts.view().data ?? []" />
          @if (state.artifacts.moreView(); as more) {
            <app-charter-view-frame class="mt-2" [view]="more" (retry)="state.artifacts.loadMore()" />
          }
          @if (state.artifacts.hasMore()) {
            <button hlmBtn variant="outline" size="sm" type="button" class="mt-2 self-start" (click)="state.artifacts.loadMore()">
              Load more
            </button>
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="presets" class="mt-4">
        <app-charter-view-frame
          [view]="state.presets.view()"
          emptyMessage="This pack declares no presets."
          refusedContext="Charter refused to list the presets"
          (retry)="state.presets.reload()"
        >
          <app-preset-list [presets]="state.presets.view().data?.items ?? []" />
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="document" class="mt-4">
        <app-charter-view-frame
          [view]="state.document.view()"
          refusedContext="Charter refused to read the pack's document"
          (retry)="state.document.reload()"
        >
          <app-structured-value [value]="state.document.view().data" />
        </app-charter-view-frame>
      </div>
    </hlm-tabs>
  `,
})
export class PackPage {
  readonly packId = input.required<string>();
  protected readonly state = inject(PackState);
  protected tone = toneOf;

  constructor() {
    effect(() => this.state.select(this.packId()));
  }
}
