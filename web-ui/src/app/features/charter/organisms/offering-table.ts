import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmTableImports } from '@spartan-ng/helm/table';

import { ToneBadge } from '../../../ui';
import type { OfferingPack } from '../data-access/charter.models';
import { toneOf } from './tones';

/**
 * The packs Charter offers, in the order Charter lists them (its merge
 * order). Dependencies are shown by the names the same offering gives them;
 * nothing is resolved here.
 */
@Component({
  selector: 'app-offering-table',
  imports: [HlmTableImports, RouterLink, ToneBadge],
  host: { class: 'block' },
  template: `
    <div hlmTableContainer>
      <table hlmTable>
        <caption class="sr-only">Packs in the offering, in Charter's order</caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col">#</th>
            <th hlmTh scope="col">Pack</th>
            <th hlmTh scope="col">Version</th>
            <th hlmTh scope="col">Level label</th>
            <th hlmTh scope="col">Registration</th>
            <th hlmTh scope="col">Depends on</th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (row of rows(); track row.pack.packId; let i = $index) {
            <tr hlmTr>
              <td hlmTd class="text-muted-foreground font-mono text-xs">{{ i + 1 }}</td>
              <td hlmTd>
                <a [routerLink]="['/packs', row.pack.packId]" class="font-medium underline-offset-4 hover:underline">
                  {{ row.pack.packId }}
                </a>
                @if (row.pack.name !== row.pack.packId) {
                  <span class="text-muted-foreground ml-1 text-xs">({{ row.pack.name }})</span>
                }
              </td>
              <td hlmTd class="font-mono text-xs">{{ row.pack.version }}</td>
              <td hlmTd class="text-xs">{{ row.pack.level ?? '—' }}</td>
              <td hlmTd>
                <app-tone-badge [label]="row.pack.registrationState" [tone]="tone(row.pack.registrationState)" />
              </td>
              <td hlmTd class="text-xs">
                @for (dep of row.deps; track dep.label) {
                  <span class="mr-2 inline-block font-mono">{{ dep.label }}<span class="text-muted-foreground">{{ dep.range ? ' ' + dep.range : '' }}</span></span>
                } @empty {
                  <span class="text-muted-foreground">—</span>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class OfferingTable {
  readonly packs = input.required<OfferingPack[]>();

  protected readonly rows = computed(() => {
    const byDescriptor = new Map(this.packs().map((p) => [p.descriptorPackId, p.packId]));
    return this.packs().map((pack) => ({
      pack,
      deps: pack.dependsOn.map((d) => ({
        label: byDescriptor.get(d.descriptorPackId) ?? d.descriptorPackId,
        range: d.range,
      })),
    }));
  });

  protected tone = toneOf;
}
