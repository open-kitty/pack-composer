import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import type { OfferingPack } from '../data-access/charter.models';

/**
 * Choose the packs an activation builds on, from the offering, in the order
 * Charter lists them. Choosing a pack brings what it depends on into the
 * closure; Charter, not this list, works that out.
 */
@Component({
  selector: 'app-pack-chooser',
  imports: [HlmButtonImports],
  host: { class: 'block' },
  template: `
    <fieldset class="flex flex-col gap-1" [disabled]="disabled()">
      <legend class="mb-2 text-sm font-medium">{{ legend() }}</legend>
      @for (p of packs(); track p.packId) {
        <label class="hover:bg-muted flex items-center gap-2 rounded px-1 py-0.5 text-sm">
          <input type="checkbox" [checked]="chosen().has(p.packId)" (change)="toggle(p.packId)" />
          <span class="font-mono">{{ p.packId }}</span>
          <span class="text-muted-foreground font-mono text-xs">{{ p.version }}</span>
          @if (p.level) {
            <span class="text-muted-foreground text-xs">{{ p.level }}</span>
          }
        </label>
      }
    </fieldset>
    <div class="mt-3 flex items-center gap-2">
      <button hlmBtn size="sm" type="button" [disabled]="disabled() || !changed()" (click)="choose.emit(ordered())">{{ submitLabel() }}</button>
      @if (changed()) {
        <span class="text-muted-foreground text-xs">{{ ordered().length }} pack(s) chosen</span>
      }
    </div>
  `,
})
export class PackChooser {
  readonly packs = input.required<OfferingPack[]>();
  readonly initial = input<string[]>([]);
  readonly legend = input('Packs');
  readonly submitLabel = input('Save');
  readonly disabled = input(false);
  /** Whether an unchanged choice may be submitted (for a create). */
  readonly allowUnchanged = input(false);
  /** The packs chosen, in order. Not named `submit`: a native submit event would reach that binding too. */
  readonly choose = output<string[]>();

  protected readonly chosen = linkedSignal(() => new Set(this.initial()));
  /** The chosen packs: those already in the document first, in its order, then the others in Charter's order. */
  protected readonly ordered = computed(() => {
    const chosen = this.chosen();
    const kept = this.initial().filter((id) => chosen.has(id));
    const added = this.packs().map((p) => p.packId).filter((id) => chosen.has(id) && !kept.includes(id));
    return [...kept, ...added];
  });
  protected readonly changed = computed(() => {
    if (this.allowUnchanged()) return this.ordered().length > 0;
    const a = this.ordered();
    const b = this.initial();
    return a.length !== b.length || a.some((id, i) => id !== b[i]);
  });

  protected toggle(packId: string): void {
    this.chosen.update((set) => {
      const next = new Set(set);
      if (next.has(packId)) next.delete(packId);
      else next.add(packId);
      return next;
    });
  }
}
