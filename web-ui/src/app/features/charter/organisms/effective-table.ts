import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmTableImports } from '@spartan-ng/helm/table';

import { ToneBadge } from '../../../ui';
import type { EffectiveArtifact } from '../data-access/charter.models';
import { toneOf } from './tones';

/**
 * The artefacts of an activation and what Charter says of each: whether it is
 * in force (state), why (reason), the pack it comes from, whether it is
 * required, its policy and its enforcement. Provenance is Charter's.
 */
@Component({
  selector: 'app-effective-table',
  imports: [HlmTableImports, RouterLink, ToneBadge],
  host: { class: 'block' },
  template: `
    <div hlmTableContainer>
      <table hlmTable>
        <caption class="sr-only">Effective artefacts of activation {{ activationId() }}</caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col">Kind</th>
            <th hlmTh scope="col">Artefact</th>
            <th hlmTh scope="col">Pack</th>
            <th hlmTh scope="col">State</th>
            <th hlmTh scope="col">Reason</th>
            <th hlmTh scope="col">Required</th>
            <th hlmTh scope="col">Policy</th>
            <th hlmTh scope="col">Enforcement</th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (a of items(); track a.kind + '/' + a.artifactId) {
            <tr hlmTr>
              <td hlmTd class="font-mono text-xs">{{ a.kind }}</td>
              <td hlmTd>
                <a
                  [routerLink]="['/activations', activationId(), a.kind, a.artifactId]"
                  class="font-mono text-sm underline-offset-4 hover:underline"
                >{{ a.artifactId }}</a>
              </td>
              <td hlmTd>
                <a [routerLink]="['/packs', a.packId]" class="font-mono text-xs underline-offset-4 hover:underline">{{ a.packId }}</a>
              </td>
              <td hlmTd><app-tone-badge [label]="a.state" [tone]="tone(a.state)" /></td>
              <td hlmTd class="font-mono text-xs">{{ a.reason ?? '' }}</td>
              <td hlmTd class="text-xs">{{ a.required ? 'required' : '' }}</td>
              <td hlmTd class="font-mono text-xs">{{ a.policy ?? '' }}</td>
              <td hlmTd class="font-mono text-xs">{{ a.enforcement ?? '' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class EffectiveTable {
  readonly activationId = input.required<string>();
  readonly items = input.required<EffectiveArtifact[]>();
  protected tone = toneOf;
}
