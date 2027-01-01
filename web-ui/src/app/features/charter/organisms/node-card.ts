import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import { AnnouncedNote, ToneBadge } from '../../../ui';
import type { EffectiveArtifactDetail } from '../data-access/charter.models';
import type { CharterView } from '../state/charter-view';
import type { NodeRelations } from '../state/relations';
import { CharterViewFrame } from './charter-view-frame';
import { KindIcon } from './kind-icon';
import { toneOf } from './tones';

/** The chosen node: what Charter answers about it, and the ways to its pages. */
@Component({
  selector: 'app-node-card',
  imports: [AnnouncedNote, CharterViewFrame, HlmButtonImports, KindIcon, RouterLink, ToneBadge],
  host: { class: 'border-primary bg-card block rounded-lg border-2 p-4' },
  template: `
    @let node = relations().node;
    <p
      class="text-muted-foreground flex items-center gap-1.5 font-mono text-xs [overflow-wrap:anywhere]"
    >
      <app-kind-icon [kind]="node.kind" />{{ node.kind }}
    </p>
    &ngsp;
    <h2 class="mt-1 text-base font-semibold [overflow-wrap:anywhere]">{{ title() ?? node.id }}</h2>
    @if (title()) {
      &ngsp;
      <p class="font-mono text-xs [overflow-wrap:anywhere]">{{ node.id }}</p>
    } @else if (loading()) {
      <!-- Keeps the line that the id moves to when a title arrives. -->
      <div class="h-4"></div>
    }

    @if (loading()) {
      <!-- As high as the three facts that will stand here. -->
      <app-charter-view-frame
        class="mt-3 min-h-15.5"
        loadingLabel="Reading the artefact"
        [view]="reading()!"
      />
    } @else if (reading()) {
      <!-- In every other state the frame below says it. -->
      @if (reading()!.status === 'ready' && reading()!.refreshing) {
        <app-announced-note class="mt-3" message="Reading Charter again…" />
      }
      @if (facts(); as fact) {
        <dl class="mt-3 fact-list items-center gap-x-3 gap-y-1 text-xs">
          @if (fact.state) {
            <dt class="text-muted-foreground">State</dt>
            <dd><app-tone-badge [label]="fact.state" [tone]="tone(fact.state)" /></dd>
          }
          @if (fact.reason) {
            <dt class="text-muted-foreground">Reason</dt>
            <dd class="font-mono [overflow-wrap:anywhere]">{{ fact.reason }}</dd>
          }
          @if (fact.packId) {
            <dt class="text-muted-foreground">From pack</dt>
            <dd class="font-mono [overflow-wrap:anywhere]">{{ fact.packId }}</dd>
          }
        </dl>
      }
      @if (reading()!.status !== 'ready') {
        <app-charter-view-frame
          class="mt-3"
          [refusedContext]="'Charter refused to read ' + (facts() ? 'its body' : 'this artefact')"
          [view]="reading()!"
          (retry)="retry.emit()"
        />
      }
    }

    @for (version of relations().replaced; track version.winner) {
      <p class="mt-3 text-xs [overflow-wrap:anywhere]">
        The version of <span class="font-mono">{{ version.winner }}</span> is in force. It replaced
        {{ version.losers.length > 1 ? 'those' : 'that' }} of&ngsp;
        @for (loser of version.losers; track $index) {
          {{ $first ? '' : $last ? ' and ' : ', ' }}<span class="font-mono">{{ loser }}</span>
        }
        <!-- no space before the stop -->.
      </p>
    }

    @if (relations().page; as page) {
      <a
        hlmBtn
        variant="outline"
        size="sm"
        class="mt-3 h-auto min-h-7 w-full py-0.5 text-center whitespace-normal"
        [routerLink]="['/activations', activationId(), page.kind, page.artifactId]"
        >{{ page.step ? 'Open its mission type' : 'Open artefact' }}</a
      >
    } @else {
      <p class="text-muted-foreground mt-3 text-xs">Charter offers no page for this kind.</p>
    }

    <p class="text-muted-foreground mt-3 text-xs">
      Only relations between things in force are here.&ngsp;
      @if (packPage(); as link) {
        <a
          class="text-foreground inline-flex min-h-6 items-center underline underline-offset-4"
          [routerLink]="link"
          >Everything it refers to, in its pack</a
        >
      } @else if (loading()) {
        <span class="inline-block min-h-6" aria-hidden="true"></span>
      }
    </p>
  `,
})
export class NodeCard {
  readonly activationId = input.required<string>();
  readonly relations = input.required<NodeRelations>();
  readonly title = input<string | null>(null);
  /** The artefact, once read. An older Charter answers a mission type without state and reason. */
  readonly artifact = input<Partial<EffectiveArtifactDetail>>();
  /** How far the reading of the artefact is; null when Charter links none to this node. */
  readonly reading = input<CharterView<unknown> | null>(null);
  readonly retry = output<void>();

  protected readonly tone = toneOf;
  protected readonly loading = computed(() => this.reading()?.status === 'loading');
  protected readonly facts = computed(() => {
    const { state, reason, packId } = this.artifact() ?? {};
    return state || reason || packId ? { state, reason, packId } : null;
  });
  /** The artefact as its pack holds it, where everything it refers to is listed. */
  protected readonly packPage = computed(() => {
    const page = this.relations().page;
    const packId = this.artifact()?.packId;
    return !this.loading() && page && packId
      ? ['/packs', packId, page.kind, page.artifactId]
      : null;
  });
}
