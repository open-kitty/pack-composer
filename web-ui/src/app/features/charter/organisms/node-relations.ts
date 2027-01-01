import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import type { EffectiveArtifactDetail } from '../data-access/charter.models';
import type { CharterView } from '../state/charter-view';
import type { NodeGroup, NodeRelations } from '../state/relations';
import { NodeCard } from './node-card';
import { NodeRows } from './node-rows';
import { relationLines, type GroupLines } from './relation-lines';
import { TensionNote } from './tension-note';

interface Side {
  direction: NodeGroup['direction'];
  groups: NodeGroup[];
  count: number;
}

/**
 * One node and every relation Charter's graph holds for it. On a wide window
 * the node stands between what points at it and what it points at, joined by
 * lines; the lines repeat what the headings say.
 */
@Component({
  selector: 'app-node-relations',
  imports: [NodeCard, NodeRows, TensionNote],
  host: { class: 'grid' },
  // Here and not as classes: those are in the styles that every page loads first.
  // By the container, which is the shell: its rem follows enlarged text, that of the window does not.
  styles: `
    :host {
      row-gap: 1.5rem;
    }
    @container (width >= 64rem) {
      :host {
        grid-template-columns: minmax(0, 1fr) 4.5rem 19rem 4.5rem minmax(0, 1fr);
      }
    }
  `,
  template: `
    @let id = relations().node.id;
    <div
      class="flex min-w-0 flex-col gap-3 @min-[64rem]:col-start-3 @min-[64rem]:row-start-1 @min-[64rem]:mt-8 @min-[64rem]:self-start"
    >
      <app-node-card
        data-card
        [activationId]="activationId()"
        [relations]="relations()"
        [title]="title()"
        [artifact]="artifact()"
        [reading]="reading()"
        (retry)="retry.emit()"
      />
      @for (tension of relations().tensions; track $index) {
        <app-tension-note [tension]="tension" />
      }
    </div>

    @for (side of sides(); track side.direction) {
      @let incoming = side.direction === 'in';
      <section
        class="flex min-w-0 flex-col gap-3 @min-[64rem]:row-start-1 @min-[64rem]:self-start"
        [class]="incoming ? '@min-[64rem]:col-start-1' : '@min-[64rem]:col-start-5'"
        [attr.data-side]="side.direction"
        [attr.aria-labelledby]="'side-' + side.direction"
      >
        <h2 [id]="'side-' + side.direction" class="text-sm font-semibold [overflow-wrap:anywhere]">
          @if (incoming) {
            What points at <span class="font-mono">{{ id }}</span
            >&ngsp;
          } @else {
            What <span class="font-mono">{{ id }}</span> points at&ngsp;
          }
          <span class="text-muted-foreground font-normal">({{ side.count }})</span>
        </h2>
        @for (group of side.groups; track group.relation) {
          @let headingId = 'group-' + side.direction + '-' + $index;
          <div class="border-border bg-card rounded-md border" data-group>
            <header class="bg-muted flex items-center gap-3 rounded-t-md px-3 py-1 text-xs">
              <h3 [id]="headingId" class="min-w-0 font-mono font-semibold [overflow-wrap:anywhere]">
                @if (incoming) {
                  {{ group.relation }}
                  <span class="text-muted-foreground font-normal">{{ id }}</span>
                } @else {
                  <span class="text-muted-foreground font-normal">{{ id }}</span>
                  {{ group.relation }}
                }
              </h3>
              &ngsp;<span class="text-muted-foreground ml-auto">{{ group.nodes.length }}</span>
            </header>
            <app-node-rows
              withKind
              [nodes]="group.nodes"
              [labelledBy]="headingId"
              [what]="'of ' + sentence(group)"
              [chosen]="relations().node.urn"
              [opened]="opened().has(sentence(group))"
              (open)="open(group)"
            />
          </div>
        } @empty {
          <p
            class="text-muted-foreground border-border rounded-md border border-dashed p-3 text-xs"
          >
            Charter lists nothing in force that
            {{ incoming ? 'points at it' : 'it points at' }}.
          </p>
        }
      </section>
      <svg
        class="hidden h-full w-full overflow-hidden @min-[64rem]:row-start-1 @min-[64rem]:block"
        [class]="incoming ? '@min-[64rem]:col-start-2' : '@min-[64rem]:col-start-4'"
        [attr.data-gap]="side.direction"
        aria-hidden="true"
      >
        <defs>
          <marker
            [id]="'arrow-' + side.direction"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="8"
            markerHeight="8"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M0 0L8 4L0 8z" class="fill-muted-foreground" />
          </marker>
        </defs>
        @for (line of lines()[side.direction]; track $index) {
          <path [attr.d]="line.comb" fill="none" class="stroke-muted-foreground" />
          <path
            data-curve
            fill="none"
            class="stroke-muted-foreground"
            stroke-width="2"
            [attr.d]="line.curve"
            [attr.stroke-dasharray]="line.dashed ? '5 4' : null"
            [attr.marker-end]="'url(#arrow-' + side.direction + ')'"
          />
        }
      </svg>
    } @empty {
      <p
        class="text-muted-foreground border-border self-start rounded-md border border-dashed p-3 text-sm [overflow-wrap:anywhere] @min-[64rem]:col-start-3"
      >
        Charter lists no relation between <span class="font-mono">{{ id }}</span> and anything else
        in force.
      </p>
    }
  `,
})
export class NodeRelationsView {
  readonly activationId = input.required<string>();
  readonly relations = input.required<NodeRelations>();
  readonly title = input<string | null>(null);
  readonly artifact = input<EffectiveArtifactDetail>();
  /** How far the reading of the artefact is; null when Charter links none to this node. */
  readonly reading = input<CharterView<unknown> | null>(null);
  readonly retry = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Both sides, also an empty one; none at all when nothing relates to the node. */
  protected readonly sides = computed<Side[]>(() => {
    const { groups, tensions } = this.relations();
    if (groups.length === 0 && tensions.length === 0) return [];
    return (['in', 'out'] as const).map((direction) => {
      const own = groups.filter((group) => group.direction === direction);
      return {
        direction,
        groups: own,
        count: own.reduce((sum, group) => sum + group.nodes.length, 0),
      };
    });
  });

  /** The groups shown in full; another node begins with none. */
  protected readonly opened = linkedSignal<string, ReadonlySet<string>>({
    source: () => this.relations().node.urn,
    computation: () => new Set(),
  });
  protected readonly lines = signal<Record<NodeGroup['direction'], GroupLines[]>>({
    in: [],
    out: [],
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      // Runs again for another node: its boxes may have the same size, which no observer notices.
      this.draw();
      if (typeof ResizeObserver === 'undefined') return;
      // Titles, opened groups and the window all change the size of one of these.
      const observer = new ResizeObserver(() => this.draw());
      for (const box of this.host.querySelectorAll('[data-card], [data-side], [data-gap]')) {
        observer.observe(box);
      }
      onCleanup(() => observer.disconnect());
    });
  }

  protected sentence({ direction, relation }: NodeGroup): string {
    const id = this.relations().node.id;
    return direction === 'in' ? `${relation} ${id}` : `${id} ${relation}`;
  }

  protected open(group: NodeGroup): void {
    this.opened.update((opened) => new Set([...opened, this.sentence(group)]));
  }

  private draw(): void {
    const box = (selector: string) =>
      this.host.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
    const card = box('[data-card]');
    const linesOf = (direction: NodeGroup['direction']) => {
      const groups = this.host.querySelectorAll(`[data-side=${direction}] [data-group]`);
      const relations = this.sides().find((side) => side.direction === direction)?.groups ?? [];
      return relationLines(
        direction,
        box(`[data-gap=${direction}]`),
        card,
        relations.map(({ relation }, index) => ({
          dashed: relation === 'suggests',
          rows: [...(groups[index]?.querySelectorAll('li') ?? [])].map((row) =>
            row.getBoundingClientRect(),
          ),
        })),
      );
    };
    this.lines.set({ in: linesOf('in'), out: linesOf('out') });
  }
}
