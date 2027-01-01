import { Component, ElementRef, effect, inject, input, viewChild } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { AppBreadcrumb, StructuredValue, ToneBadge } from '../../../ui';
import { ArtifactTable, ChangedNote, CharterViewFrame, KindFilter, LaterPage, PresetList, toneOf } from '../organisms';
import { PackState } from '../state';

/** One pack: its record, artefacts by kind, presets and document. */
@Component({
  selector: 'app-pack-page',
  imports: [AppBreadcrumb, ArtifactTable, ChangedNote, CharterViewFrame, KindFilter, LaterPage, PresetList, StructuredValue, ToneBadge, HlmTabsImports],
  providers: [PackState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <app-breadcrumb [items]="[{ label: 'Offering', routerLink: ['/packs'] }, { label: packId() }]" />

    @if (state.pack.view().status !== 'ready') {
      <h1 class="sr-only">{{ packId() }}</h1>
    }
    <app-charter-view-frame [view]="state.pack.view()" refusedContext="Charter refused to read this pack" (retry)="state.pack.reload()">
      @if (state.pack.view().data; as pack) {
        <header class="flex flex-col gap-2 wrap-anywhere">
          <div class="flex flex-wrap items-baseline gap-3">
            <h1 class="font-mono text-2xl font-semibold tracking-tight">{{ pack.packId }}</h1>
            <span class="font-mono text-sm">{{ pack.version }}</span>
            <app-tone-badge [label]="pack.registrationState" [tone]="tone(pack.registrationState)" />
          </div>
          <dl class="text-muted-foreground fact-list gap-y-0.5 text-xs">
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
        <app-kind-filter [view]="state.kinds.view()" [names]="state.artifactKinds()" [(kind)]="state.kind" (retry)="state.kinds.reload()" />
        <app-changed-note
          [show]="state.revisions.mayDiffer()"
          [comparing]="state.revisions.comparing()"
          what="This pack"
          [list]="listFrame"
          listName="Artefacts"
          (again)="state.reloadAll()"
        />
        <app-charter-view-frame
          #list
          [view]="state.artifacts.view()"
          [emptyMessage]="state.kind() ? 'This pack holds no ' + state.kind() + '.' : 'This pack holds no artefacts.'"
          refusedContext="Charter refused to list the artefacts"
          (retry)="state.artifacts.reload()"
        >
          @if (state.artifacts.view().data?.length) {
            <app-artifact-table [packId]="packId()" [items]="state.artifacts.view().data ?? []" />
          } @else {
            <p class="text-muted-foreground text-sm">Charter has listed nothing so far, and has more.</p>
          }
          <app-later-page
            [view]="state.artifacts.moreView()"
            [hasMore]="state.artifacts.hasMore()"
            [startsOver]="state.artifacts.startsOver()"
            notAdded="The pack may have changed meanwhile, so no more rows were added."
            uncheckedContext="Reading the pack to check its revision"
            [firstNew]="firstNew"
            (more)="state.artifacts.loadMore()"
          />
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

  private readonly list = viewChild.required<string, ElementRef<HTMLElement>>('list', { read: ElementRef });
  protected readonly listFrame = () => this.list().nativeElement;
  private readonly table = viewChild(ArtifactTable);
  protected readonly firstNew = () => this.table()?.linkIn(this.state.artifacts.lastPageStart());

  constructor() {
    effect(() => this.state.select(this.packId()));
  }
}
