import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import type { OfferingPack } from '../data-access/charter.models';
import { packColumns, packLines, type Place } from './pack-layout';
import { linkPacks, type PackLinks } from './pack-links';
import { PackPanel } from './pack-panel';

interface Line {
  path: string;
  /** Strong for the chosen pack's own, faint for the others beside it. */
  look: 'plain' | 'strong' | 'faint';
}

/**
 * The packs of the offering by what they depend on, joined by lines, and the
 * chosen one in words above. The lines repeat what those words say.
 */
@Component({
  selector: 'app-pack-picture',
  imports: [PackPanel, RouterLink],
  host: { class: 'flex flex-col gap-4' },
  styles: `
    /* Reaches into the page's margin: room for lines that turn, and for the mark of the focus. */
    .frame {
      margin-inline: -1rem;
      padding-inline: 1rem;
      overflow-x: auto;
    }
    /* As wide as there is room, but with few columns not stretched over it. */
    .canvas {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 2.5rem;
      width: max-content;
      min-width: min(100%, var(--columns) * 16rem - 6rem);
      padding-block: 1.25rem;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: visible;
      pointer-events: none;
    }
    ul {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .box {
      display: block;
      width: 10rem;
      padding: 0.5rem 0.75rem;
      border: 1px solid var(--input);
      border-radius: var(--radius-md);
      background: var(--card);
      overflow-wrap: anywhere;
      scroll-margin-inline: 1rem;
    }
    a.box:hover {
      background: var(--muted);
    }
    .box.near {
      border-color: var(--foreground);
    }
    .box[aria-current] {
      border-color: var(--primary);
      box-shadow: inset 0 0 0 1px var(--primary);
    }
    [data-line] {
      fill: none;
      stroke: var(--input);
    }
    [data-line='faint'] {
      stroke: var(--border);
    }
    [data-line='strong'] {
      stroke: var(--foreground);
      stroke-width: 2;
    }
    marker path {
      fill: var(--foreground);
    }
  `,
  template: `
    @if (chosen(); as id) {
      <app-pack-panel [packId]="id" [links]="chosenLinks()" [refused]="refused().includes(id)" />
    }
    @if (columns().length) {
      <div
        #frame
        class="frame"
        role="region"
        tabindex="0"
        aria-label="Packs by what they depend on"
      >
        <div #canvas class="canvas" [style.--columns]="columns().length">
          <svg aria-hidden="true">
            <defs>
              <marker
                id="pack-arrow"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="8"
                markerHeight="8"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M0 0L8 4L0 8z" />
              </marker>
            </defs>
            @for (line of lines(); track $index) {
              <path
                [attr.data-line]="line.look"
                [attr.d]="line.path"
                [attr.marker-end]="line.look === 'strong' ? 'url(#pack-arrow)' : null"
              />
            }
          </svg>
          @for (column of columns(); track $index) {
            <ul
              #list
              role="list"
              [attr.aria-label]="'Column ' + ($index + 1) + ' of ' + columns().length"
            >
              @for (links of column; track links.pack.packId) {
                @let id = links.pack.packId;
                <li>
                  @if (id === chosen()) {
                    <!-- No link: the router ignores one to where it is. -->
                    <span #box class="box" aria-current="true">
                      <span class="block font-mono text-xs font-medium">{{ id }}</span
                      >&ngsp;<span class="text-muted-foreground block text-xs">{{
                        below(links)
                      }}</span>
                    </span>
                  } @else {
                    <a
                      #box
                      class="box"
                      [class.near]="roles(id).length"
                      [routerLink]="[]"
                      [queryParams]="{ view: 'picture', pack: id }"
                      (focus)="bringIntoView(box)"
                    >
                      <span class="block font-mono text-xs font-medium">{{ id }}</span
                      >&ngsp;<span class="text-muted-foreground block text-xs">{{
                        below(links)
                      }}</span>
                    </a>
                  }
                </li>
              }
            </ul>
          }
        </div>
      </div>
    } @else {
      <p class="text-muted-foreground text-sm">No pack is on offer.</p>
    }
  `,
})
export class PackPicture {
  readonly packs = input.required<OfferingPack[]>();
  /** The pack the address names, whether the offering lists it or not. */
  readonly chosen = input<string>();
  /** The packs whose closure Charter refuses. */
  readonly refused = input<readonly (string | undefined)[]>([]);

  private readonly panel = viewChild(PackPanel);
  /** The heading that names the chosen pack, once it is there. */
  readonly heading = computed(() => this.panel()?.heading());

  private readonly links = computed(() => linkPacks(this.packs()));
  protected readonly columns = computed(() => packColumns(this.links()));
  protected readonly chosenLinks = computed(() =>
    this.links().find(({ pack }) => pack.packId === this.chosen()),
  );

  /** One for each dependency on a pack of the offering, from the pack that is needed. */
  private readonly dependencies = computed(() =>
    this.links().flatMap(({ pack, dependsOn }) =>
      dependsOn.filter((end) => end.held).map((end) => ({ from: end.name, to: pack.packId })),
    ),
  );
  private readonly paths = signal<string[]>([]);
  protected readonly lines = computed<Line[]>(() => {
    const chosen = this.chosenLinks()?.pack.packId;
    const dependencies = this.dependencies();
    const lines = this.paths().map<Line>((path, i) => {
      const own = dependencies[i]?.from === chosen || dependencies[i]?.to === chosen;
      return { path, look: chosen === undefined ? 'plain' : own ? 'strong' : 'faint' };
    });
    // Drawn last, the strong ones lie on top.
    return [
      ...lines.filter((line) => line.look !== 'strong'),
      ...lines.filter((line) => line.look === 'strong'),
    ];
  });

  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');
  private readonly canvas = viewChild<ElementRef<HTMLElement>>('canvas');
  private readonly lists = viewChildren<ElementRef<HTMLElement>>('list');
  private readonly boxes = viewChildren<string, ElementRef<HTMLElement>>('box', {
    read: ElementRef,
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      this.draw();
      if (typeof ResizeObserver === 'undefined') return;
      // The window, the size of letters and longer words change the size of one of these.
      const observer = new ResizeObserver(() => this.draw());
      for (const { nativeElement } of [this.canvas(), ...this.lists()].filter((e) => !!e)) {
        observer.observe(nativeElement);
      }
      onCleanup(() => observer.disconnect());
    });
    afterRenderEffect(() => {
      if (this.chosenLinks()) this.showChosen();
    });
  }

  /** What a pack is to the chosen one; both in a circle. */
  protected roles(packId: string): string[] {
    const { dependsOn = [], neededBy = [] } = this.chosenLinks() ?? {};
    const among = (ends: PackLinks['dependsOn']) =>
      packId !== this.chosen() && ends.some((end) => end.held && end.name === packId);
    return [...(among(dependsOn) ? ['needed'] : []), ...(among(neededBy) ? ['needs it'] : [])];
  }

  protected below({ pack }: PackLinks): string {
    return [pack.version, ...this.roles(pack.packId)].join(', ');
  }

  /**
   * A browser is content with a box of which a part is in view. Not for a
   * pointer: a box that moves below it is not clicked.
   */
  protected bringIntoView(box: HTMLElement): void {
    if (box.matches(':focus-visible')) {
      box.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }

  /** Scrolls the frame alone, sideways: the page stays with the words about the chosen pack. */
  private showChosen(): void {
    const frame = this.frame()?.nativeElement;
    const box = frame?.querySelector('[aria-current]')?.getBoundingClientRect();
    if (!frame || !box) return;
    const { left, right } = frame.getBoundingClientRect();
    const margin = 16;
    const before = box.left - left - margin;
    const behind = box.right - right + margin;
    if (before < 0) frame.scrollLeft += before;
    // With large letters a box can be wider than the frame: its beginning is shown.
    else if (behind > 0) frame.scrollLeft += Math.min(behind, before);
  }

  private draw(): void {
    const canvas = this.canvas()?.nativeElement;
    if (!canvas) return;
    // The boxes stand in the document column by column.
    const boxes = this.boxes().map((box) => box.nativeElement.getBoundingClientRect());
    const places = new Map<string, Place>();
    const columns = this.columns().map((links, column) => {
      links.forEach(({ pack }, row) => places.set(pack.packId, { column, row }));
      return boxes.splice(0, links.length);
    });
    this.paths.set(
      packLines(
        canvas.getBoundingClientRect(),
        columns,
        this.dependencies().map(({ from, to }) => ({
          from: places.get(from)!,
          to: places.get(to)!,
        })),
      ),
    );
  }
}
