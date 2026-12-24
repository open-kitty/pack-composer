import { Component, computed, input } from '@angular/core';

import { labelOf } from '../../../ui';
import type { Preset, PresetMember } from '../data-access/charter.models';

/** A pack's presets and the members each would select, as Charter lists them. */
@Component({
  selector: 'app-preset-list',
  host: { class: 'block' },
  template: `
    <ul class="flex flex-col gap-3" role="list">
      @for (p of rows(); track p.id) {
        <li class="border-border rounded-md border p-3">
          <div class="flex flex-wrap items-baseline gap-2">
            <span class="font-mono text-sm font-medium">{{ p.id }}</span>
            @if (p.description) {
              <span class="text-sm">{{ p.description }}</span>
            }
          </div>
          @for (g of p.groups; track g.key) {
            <div class="mt-2">
              <span class="text-muted-foreground text-xs">{{ g.label }}</span>
              <ul class="mt-1 flex flex-wrap gap-1.5" role="list">
                @for (m of g.members; track m.id) {
                  <li class="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
                    {{ m.id }}@if (m.mustHave) {<span class="text-destructive"> · must have</span>}
                  </li>
                }
              </ul>
            </div>
          }
        </li>
      }
    </ul>
  `,
})
export class PresetList {
  readonly presets = input.required<Preset[]>();
  protected readonly rows = computed(() =>
    this.presets().map((p) => ({
      id: p.id,
      description: p.description,
      groups: Object.entries(p)
        .filter(([k, v]) => k.startsWith('activated') && Array.isArray(v))
        .map(([k, v]) => ({ key: k, label: labelOf(k.replace(/^activated/, '')), members: v as PresetMember[] })),
    })),
  );
}
