import { Component, ElementRef, computed, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { PackLinks } from './pack-links';

/** The chosen pack in words: the dependencies it declares and the listed packs that declare it, with the ranges. */
@Component({
  selector: 'app-pack-panel',
  imports: [RouterLink],
  host: { class: 'border-border block rounded-md border p-4 text-sm' },
  styles: `
    section {
      display: grid;
      gap: 1rem;
    }
    @container (width >= 40rem) {
      section {
        grid-template-columns: 14rem 1fr 1fr;
      }
    }
    .unknown {
      display: block;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      column-gap: 1.25rem;
    }
    /* As wide as a finger needs, also for a name of two letters. */
    li a {
      min-width: 1.5rem;
    }
    /* A range such as >=4.0 is read sign by sign. */
    .range {
      font-variant-ligatures: none;
    }
  `,
  template: `
    <section aria-labelledby="chosen-pack" [class.unknown]="!links()">
      <!-- A new element for each pack, so that a screen reader says it again. -->
      @for (named of [{ id: packId() }]; track named.id) {
        <div class="min-w-0">
          <h2
            #heading
            id="chosen-pack"
            tabindex="-1"
            class="font-semibold outline-none [overflow-wrap:anywhere]"
          >
            @if (links()) {
              <span class="font-mono">{{ named.id }}</span>
            } @else if (refused()) {
              Charter refuses the closure of <span class="font-mono">{{ named.id }}</span
              >, so the pack is not in the picture.
            } @else {
              <span class="font-mono">{{ named.id }}</span> is not among the packs listed.
            }
          </h2>
          @if (links(); as chosen) {
            <p class="text-muted-foreground font-mono text-xs [overflow-wrap:anywhere]">
              {{ chosen.pack.version }}
            </p>
            <a
              class="inline-flex min-h-6 items-center underline underline-offset-4"
              [routerLink]="['/packs', named.id]"
              >Open pack</a
            >
          }
        </div>
      }
      @for (side of sides(); track side.words) {
        <div class="min-w-0">
          <h3 [id]="'pack-side-' + $index" class="text-xs font-semibold">
            {{ side.words }} ({{ side.ends.length }})
          </h3>
          @if (side.ends.length) {
            <ul role="list" [attr.aria-labelledby]="'pack-side-' + $index">
              @for (end of side.ends; track $index) {
                <li class="inline-flex min-h-6 items-center gap-2 font-mono text-xs">
                  @if (end.held && end.name !== packId()) {
                    <a
                      class="inline-flex min-h-6 items-center underline underline-offset-4 [overflow-wrap:anywhere]"
                      [routerLink]="[]"
                      [queryParams]="{ view: 'picture', pack: end.name }"
                      >{{ end.name }}</a
                    >
                  } @else {
                    <!-- No link: the offering has no such pack, or it is the one shown here. -->
                    <span class="[overflow-wrap:anywhere]">{{ end.name }}</span>
                  }
                  @if (end.range) {
                    &ngsp;<span
                      class="range text-muted-foreground min-w-0 [overflow-wrap:anywhere]"
                      >{{ end.range }}</span
                    >
                  }
                  @if (end.held && end.name === packId()) {
                    &ngsp;<span class="text-muted-foreground">itself</span>
                  }
                </li>
              }
            </ul>
          } @else {
            <p class="text-muted-foreground text-xs">{{ side.none }}</p>
          }
        </div>
      }
    </section>
  `,
})
export class PackPanel {
  /** The pack the address names. */
  readonly packId = input.required<string>();
  /** The same pack in the offering; none if the offering does not list it. */
  readonly links = input<PackLinks>();
  /** Whether Charter refuses the closure of the pack, and so does not list it. */
  readonly refused = input(false);

  readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly sides = computed(() => {
    const links = this.links();
    return links
      ? [
          { words: 'Depends on', ends: links.dependsOn, none: 'The pack declares no dependency.' },
          {
            words: 'Needed by',
            ends: links.neededBy,
            none: 'No listed pack declares a dependency on it.',
          },
        ]
      : [];
  });
}
