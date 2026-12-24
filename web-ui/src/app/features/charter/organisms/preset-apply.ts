import { Component, input, output, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import type { PresetList as PresetListModel } from '../data-access/charter.models';
import type { Result } from '../data-access/result';
import { PresetList } from './preset-list';
import { ProblemView } from './problem-view';

export interface PresetApplication {
  presetId: string;
  force: boolean;
  replace: boolean;
}

/**
 * The presets of an activation's packs, each with the means to apply it. The
 * options are Charter's: force clears the exclusions of the ids the preset
 * lists; replace makes each kind the preset lists exactly its members.
 */
@Component({
  selector: 'app-preset-apply',
  imports: [HlmButtonImports, PresetList, ProblemView],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <div class="border-border flex flex-wrap gap-4 rounded-md border p-3 text-sm">
      <label class="flex items-center gap-2">
        <input type="checkbox" [checked]="force()" (change)="force.set(!force())" />
        <span><span class="font-mono">force</span>: also clear the exclusions of the ids the preset lists</span>
      </label>
      <label class="flex items-center gap-2">
        <input type="checkbox" [checked]="replace()" (change)="replace.set(!replace())" />
        <span><span class="font-mono">replace</span>: each kind the preset lists becomes exactly its members</span>
      </label>
    </div>
    @for (g of groups(); track g.packId) {
      <section [attr.aria-label]="'Presets of ' + g.packId">
        <h3 class="mb-2 font-mono text-sm font-semibold">{{ g.packId }}</h3>
        @switch (g.result.kind) {
          @case ('ok') {
            @if (g.result.kind === 'ok' && g.result.data.items.length) {
              <app-preset-list [presets]="g.result.data.items" />
              <div class="mt-2 flex flex-wrap gap-2">
                @for (p of g.result.data.items; track p.id) {
                  <button hlmBtn size="sm" variant="outline" type="button" [disabled]="disabled()" (click)="apply.emit({ presetId: p.id, force: force(), replace: replace() })">
                    Apply {{ p.id }}
                  </button>
                }
              </div>
            } @else {
              <p class="text-muted-foreground text-xs">This pack declares no presets.</p>
            }
          }
          @case ('refused') {
            @if (g.result.kind === 'refused') {
              <app-problem-view [problem]="g.result.problem" />
            }
          }
          @default {
            <p class="text-destructive text-xs">Its presets could not be read.</p>
          }
        }
      </section>
    }
  `,
})
export class PresetApply {
  readonly groups = input.required<{ packId: string; result: Result<PresetListModel> }[]>();
  readonly disabled = input(false);
  readonly apply = output<PresetApplication>();
  protected readonly force = signal(false);
  protected readonly replace = signal(false);
}
