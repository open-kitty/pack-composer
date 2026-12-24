import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmTableImports } from '@spartan-ng/helm/table';

import type { ActivationSummary } from '../data-access/charter.models';

/** The activations Charter stores, with their revisions. */
@Component({
  selector: 'app-activation-table',
  imports: [HlmTableImports, RouterLink],
  host: { class: 'block' },
  template: `
    <div hlmTableContainer>
      <table hlmTable>
        <caption class="sr-only">Activations</caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col">Activation</th>
            <th hlmTh scope="col">Revision</th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (a of items(); track a.activationId) {
            <tr hlmTr>
              <td hlmTd>
                <a [routerLink]="['/activations', a.activationId]" class="font-mono text-sm font-medium underline-offset-4 hover:underline">{{ a.activationId }}</a>
              </td>
              <td hlmTd class="text-muted-foreground font-mono text-xs">{{ a.revision ?? '' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class ActivationTable {
  readonly items = input.required<ActivationSummary[]>();
}
