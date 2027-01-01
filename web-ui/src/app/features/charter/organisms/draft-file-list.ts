import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import type { ListedGroup } from '../state/draft.state';

/** Every file of a draft, in groups by folder; on a narrow window one selection field. */
@Component({
  selector: 'app-draft-file-list',
  imports: [HlmButtonImports, RouterLink],
  host: { class: 'block min-w-0' },
  template: `
    <div class="flex items-end gap-2 text-sm md:hidden">
      <label class="flex min-w-0 flex-1 flex-col gap-1">
        <span class="font-medium">File</span>
        <select #field class="border-input bg-background w-full min-w-0 rounded-md border px-2 py-1.5 font-mono text-sm">
          @for (g of shown(); track g.name) {
            <optgroup [label]="g.name">
              @for (f of g.files; track f.path) {
                <option [value]="f.path" [selected]="f.path === current()">{{ f.path }}{{ f.word ? ' (' + f.word + ')' : '' }}</option>
              }
            </optgroup>
          }
        </select>
      </label>
      <button hlmBtn size="sm" variant="outline" type="button" (click)="choose.emit(field.value)">Show</button>
    </div>

    <nav aria-label="Files of the draft" class="hidden flex-col gap-3 md:flex">
      @for (g of shown(); track g.name) {
        <div>
          <h2 class="text-muted-foreground mb-1 font-mono text-xs">{{ g.name }}</h2>
          <ul>
            @for (f of g.files; track f.path) {
              <li>
                <a
                  routerLink="/drafts/content"
                  [queryParams]="{ file: f.path }"
                  [attr.aria-current]="f.path === current() ? 'true' : null"
                  (click)="f.path === current() && again.emit()"
                  class="hover:bg-muted focus-visible:ring-ring aria-[current]:bg-accent aria-[current]:text-accent-foreground flex items-baseline justify-between gap-2 rounded-md px-2 py-1 font-mono text-[0.8rem] outline-none focus-visible:ring-2"
                >
                  <span class="min-w-0 wrap-anywhere">{{ g.shorten ? nameOf(f.path) : f.path }}</span>
                  @if (f.word) {
                    &ngsp;<span class="shrink-0 font-sans text-xs">{{ f.word }}</span>
                  }
                </a>
              </li>
            }
          </ul>
        </div>
      }
    </nav>
  `,
})
export class DraftFileList {
  readonly groups = input.required<readonly ListedGroup[]>();
  readonly current = input<string | null>(null);
  /** The file to show, chosen in the selection field; the list has links. */
  readonly choose = output<string>();
  /** The link of the current file, which leads nowhere new: a way to it past the rest of the list. */
  readonly again = output<void>();

  protected readonly shown = computed(() =>
    // Two files of one name are told apart by their paths.
    this.groups().map((g) => ({ ...g, shorten: new Set(g.files.map((f) => nameOf(f.path))).size === g.files.length })),
  );
  protected readonly nameOf = nameOf;
}

function nameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}
