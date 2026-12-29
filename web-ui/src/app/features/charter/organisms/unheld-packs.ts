import { Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import type { UnreadSource } from '../state/registration.state';
import type { UnheldPack } from '../state/unheld-packs';
import { showNeedsLabel, showNeedsNote } from './registration-list-words';

/**
 * Below Charter's refusal of a pack of the person's own: which packs the
 * descriptor ids in it are, as far as the index says, and a way to the list of
 * those it has. The refusal above it stays as it came.
 */
@Component({
  selector: 'app-unheld-packs',
  imports: [HlmButtonImports],
  host: { class: 'flex flex-col gap-3' },
  template: `
    <div>
      <h3 id="unheld-heading" class="mb-2 text-sm font-medium">{{ packs().length === 1 ? 'Which pack this is' : 'Which packs these are' }}</h3>
      <table class="w-full text-left text-sm" aria-labelledby="unheld-heading">
        <thead>
          <tr class="text-muted-foreground text-xs">
            <th scope="col" class="py-1 pr-4 font-medium">Descriptor id</th>
            <th scope="col" class="py-1 font-medium">In Open Packs{{ tag() ? ' ' + tag() : '' }}</th>
          </tr>
        </thead>
        <tbody>
          @for (p of packs(); track p.id) {
            <tr class="border-border border-t align-baseline">
              <th scope="row" class="w-2/5 py-2 pr-4 font-mono text-xs font-normal break-all sm:w-64">{{ p.id }}</th>
              <td class="py-2">
                @if (p.pack; as listed) {
                  <span class="font-mono font-medium wrap-anywhere">{{ listed.name }}</span>&ngsp;<span class="ml-1 font-mono text-xs">{{ listed.version }}</span>
                } @else if (tag()) {
                  Not in Open Packs {{ tag() }}. Only the pack whose <span class="font-mono">pack.yaml</span> has this
                  <span class="font-mono">pack_id</span> will do. Ask whoever wrote the pack that builds on it for this one, and
                  register it under “A pack of your own”; <span class="font-mono wrap-anywhere">{{ own() }}</span> comes after it.
                } @else {
                  <span class="text-muted-foreground">not known</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    @if (!tag()) {
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p class="text-sm">This page cannot tell whether Open Packs lists {{ packs().length === 1 ? 'this pack' : 'these packs' }}. {{ unread()?.reason }}</p>
        @if (unread()?.failed) {
          <button hlmBtn size="sm" variant="outline" type="button" (click)="reread.emit()">Read it again</button>
        }
      </div>
    } @else if (listedNames().length) {
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button #needs hlmBtn size="sm" type="button" (click)="showNeeds.emit()">{{ label() }}</button>
        <p class="text-muted-foreground text-sm">{{ note() }}</p>
      </div>
    }
  `,
})
export class UnheldPacksView {
  /** The refused pack, by the name it was sent under. */
  readonly own = input.required<string>();
  readonly packs = input.required<readonly UnheldPack[]>();
  /** The release the index is of; null while it is not read. */
  readonly tag = input<string | null>(null);
  /** Why the index is not read; looked at only while it is not. */
  readonly unread = input<UnreadSource | null>(null);
  /** The person asks for the list of the packs that are in the index. */
  readonly showNeeds = output<void>();
  /** The person asks to read the index again. */
  readonly reread = output<void>();

  private readonly needs = viewChild<string, ElementRef<HTMLElement>>('needs', { read: ElementRef });
  protected readonly listedNames = computed(() => this.packs().flatMap((p) => (p.pack ? [p.pack.name] : [])));
  protected readonly label = computed(() => showNeedsLabel(this.listedNames()));
  protected readonly note = computed(() => showNeedsNote(this.own(), this.listedNames().length));

  /** Puts focus on the button that opens the list, if it is there. */
  focusButton(options: FocusOptions): void {
    this.needs()?.nativeElement.focus(options);
  }
}
