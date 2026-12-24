import { Component, computed, effect, inject, input } from '@angular/core';

import { AppBreadcrumb } from '../../../ui';
import { ArtifactBody, CharterViewFrame, ReferenceList } from '../organisms';
import { ArtifactState } from '../state';

/** One artefact of one pack, as the pack holds it. */
@Component({
  selector: 'app-artifact-page',
  imports: [AppBreadcrumb, ArtifactBody, CharterViewFrame, ReferenceList],
  providers: [ArtifactState],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Offering', routerLink: ['/packs'] },
        { label: packId(), routerLink: ['/packs', packId()] },
        { label: kind() + ' ' + artifactId() },
      ]"
    />
    <app-charter-view-frame [view]="state.artifact.view()" refusedContext="Charter refused to read this artefact" (retry)="state.artifact.reload()">
      @if (state.artifact.view().data; as envelope) {
        <header class="flex flex-col gap-1">
          <p class="text-muted-foreground font-mono text-xs">{{ envelope.kind }} · pack {{ envelope.packId }}</p>
          <h1 class="text-2xl font-semibold tracking-tight">{{ title() ?? envelope.id }}</h1>
          @if (title()) {
            <p class="font-mono text-sm">{{ envelope.id }}</p>
          }
        </header>
        <app-artifact-body class="mt-4" [envelope]="envelope" />
      }
    </app-charter-view-frame>

    <section aria-labelledby="refs-heading">
      <h2 id="refs-heading" class="mb-2 text-sm font-semibold">References</h2>
      <app-charter-view-frame
        [view]="state.references.view()"
        emptyMessage="This artefact refers to nothing."
        refusedContext="Charter refused to list the references"
        (retry)="state.references.reload()"
      >
        <app-reference-list [references]="state.references.view().data?.items ?? []" />
      </app-charter-view-frame>
    </section>
  `,
})
export class ArtifactPage {
  readonly packId = input.required<string>();
  readonly kind = input.required<string>();
  readonly artifactId = input.required<string>();
  protected readonly state = inject(ArtifactState);

  protected readonly title = computed(() => titleOf(this.state.artifact.view().data));

  constructor() {
    effect(() => this.state.select({ packId: this.packId(), kind: this.kind(), artifactId: this.artifactId() }));
  }
}

/** The title or name the body gives, if any. */
export function titleOf(envelope: Record<string, unknown> | undefined): string | null {
  if (!envelope) return null;
  for (const [key, value] of Object.entries(envelope)) {
    if (key === '_links' || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const body = value as Record<string, unknown>;
    const t = body['title'] ?? body['name'];
    if (typeof t === 'string' && t.trim()) return t;
  }
  return null;
}
