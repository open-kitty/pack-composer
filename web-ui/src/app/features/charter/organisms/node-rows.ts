import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import type { NodeRef } from '../state/relations';
import { KindIcon } from './kind-icon';

/** More rows than this are cut to `FIRST`; cutting for one or two hidden rows would not be worth a click. */
const LIMIT = 15;
const FIRST = 12;

/**
 * A list of nodes, each a link to its own relations. A long list is cut until
 * it is opened; whoever shows it remembers that.
 */
@Component({
  selector: 'app-node-rows',
  imports: [KindIcon, NgTemplateOutlet, RouterLink],
  host: { class: 'block' },
  template: `
    <ul role="list" class="p-1" [attr.aria-labelledby]="labelledBy()">
      @for (node of shown(); track node.urn) {
        <li>
          @if (node.urn === chosen()) {
            <span #row tabindex="-1" class="flex min-h-6 items-start gap-2 px-2 py-1 text-xs">
              <ng-container [ngTemplateOutlet]="words" [ngTemplateOutletContext]="{ node }" />
            </span>
          } @else {
            <a
              #row
              [routerLink]="[]"
              [queryParams]="{ node: node.urn }"
              class="group hover:bg-muted flex min-h-6 items-start gap-2 rounded px-2 py-1 text-xs"
            >
              <ng-container [ngTemplateOutlet]="words" [ngTemplateOutletContext]="{ node }" />
            </a>
          }
        </li>
      }
    </ul>
    <ng-template #words let-node="node">
      @let below = node.urn === chosen() ? 'itself' : node.title;
      @if (withKind()) {
        <app-kind-icon class="text-muted-foreground" [kind]="node.kind" />
      }
      <!-- Where both do not fit side by side, the kind stands below the id. -->
      <span class="flex min-w-0 flex-1 flex-wrap gap-x-2">
        <span class="min-w-0 flex-1 basis-24 [overflow-wrap:anywhere]">
          <span class="font-mono underline-offset-4 group-hover:underline">{{ node.id }}</span>
          @if (below) {
            &ngsp;<span class="text-muted-foreground block">{{ below }}</span>
          }
        </span>
        @if (withKind()) {
          &ngsp;<span class="text-muted-foreground min-w-0 [overflow-wrap:anywhere]">{{
            node.kind
          }}</span>
        }
      </span>
    </ng-template>
    @if (cut()) {
      <button
        type="button"
        class="hover:bg-muted border-border w-full rounded-b-md border-t px-3 py-1.5 text-left text-xs font-medium"
        (click)="openAll()"
      >
        Show all {{ nodes().length }}&ngsp;<span class="sr-only">{{ what() }}</span>
      </button>
    }
  `,
})
export class NodeRows {
  readonly nodes = input.required<NodeRef[]>();
  /** The id of the heading that names the list. */
  readonly labelledBy = input.required<string>();
  /** What "Show all" shows, for those who hear the button without its surroundings. */
  readonly what = input.required<string>();
  readonly opened = input(false);
  /** Whether icon and kind stand in each row; not where the heading says the kind. */
  readonly withKind = input(false, { transform: booleanAttribute });
  /** The node of this page. The router ignores a link to where it is, so there is none. */
  readonly chosen = input<string>();
  readonly open = output<void>();

  private readonly injector = inject(Injector);
  private readonly rows = viewChildren<string, ElementRef<HTMLElement>>('row', {
    read: ElementRef,
  });

  protected readonly cut = computed(() => !this.opened() && this.nodes().length > LIMIT);
  protected readonly shown = computed(() =>
    this.cut() ? this.nodes().slice(0, FIRST) : this.nodes(),
  );

  protected openAll(): void {
    this.open.emit();
    // The button is gone then, and with it the focus.
    afterNextRender(() => this.rows()[FIRST]?.nativeElement.focus(), { injector: this.injector });
  }
}
