import { Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AppBreadcrumb, ToneBadge } from '../../../ui';
import { ArtifactBody, CharterViewFrame, toneOf } from '../organisms';
import { EffectiveArtifactState } from '../state';
import { titleOf } from './artifact.page';

/** One artefact under one activation: whether it is in force, why, from which pack, and its body. */
@Component({
  selector: 'app-effective-artifact-page',
  imports: [AppBreadcrumb, ArtifactBody, CharterViewFrame, ToneBadge, RouterLink],
  providers: [EffectiveArtifactState],
  host: { class: 'flex flex-col gap-6' },
  template: `
    <app-breadcrumb
      [items]="[
        { label: 'Activations', routerLink: ['/activations'] },
        { label: activationId(), routerLink: ['/activations', activationId()] },
        { label: kind() + ' ' + artifactId() },
      ]"
    />
    <app-charter-view-frame [view]="state.effective.view()" refusedContext="Charter refused to read this artefact under the activation" (retry)="state.effective.reload()">
      @if (state.effective.view().data; as e) {
        <header class="flex flex-col gap-2">
          <p class="text-muted-foreground font-mono text-xs">{{ e.kind }} under {{ e.activationId }}</p>
          <h1 class="text-2xl font-semibold tracking-tight">{{ title() ?? e.artifactId }}</h1>
          <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-muted-foreground">State</dt>
            <dd><app-tone-badge [label]="e.state" [tone]="tone(e.state)" /></dd>
            <dt class="text-muted-foreground">Reason</dt>
            <dd class="font-mono">{{ e.reason ?? '—' }}</dd>
            <dt class="text-muted-foreground">From pack</dt>
            <dd><a [routerLink]="['/packs', e.packId, e.kind, e.artifactId]" class="font-mono underline-offset-4 hover:underline">{{ e.packId }}</a></dd>
            <dt class="text-muted-foreground">Required</dt>
            <dd>{{ e.required ? 'yes' : 'no' }}</dd>
            <dt class="text-muted-foreground">Policy</dt>
            <dd class="font-mono">{{ e.policy ?? '—' }}</dd>
            @if (e.enforcement) {
              <dt class="text-muted-foreground">Enforcement</dt>
              <dd class="font-mono">{{ e.enforcement }}</dd>
            }
            <dt class="text-muted-foreground">Revision</dt>
            <dd class="font-mono text-xs break-all">{{ e.revision }}</dd>
            <dt class="text-muted-foreground">Governance fingerprint</dt>
            <dd class="font-mono text-xs break-all">{{ e.governanceFingerprint }}</dd>
          </dl>
        </header>
      }
    </app-charter-view-frame>

    @if (state.effective.view().status === 'ready') {
      <app-charter-view-frame [view]="state.body.view()" refusedContext="Charter refused to read the body" (retry)="state.body.reload()">
        @if (state.body.view().data; as body) {
          <app-artifact-body [envelope]="body" />
        }
      </app-charter-view-frame>
    }
  `,
})
export class EffectiveArtifactPage {
  readonly activationId = input.required<string>();
  readonly kind = input.required<string>();
  readonly artifactId = input.required<string>();
  protected readonly state = inject(EffectiveArtifactState);
  protected tone = toneOf;
  protected readonly title = computed(() => titleOf(this.state.body.view().data));

  constructor() {
    effect(() =>
      this.state.select({ activationId: this.activationId(), kind: this.kind(), artifactId: this.artifactId() }),
    );
  }
}
