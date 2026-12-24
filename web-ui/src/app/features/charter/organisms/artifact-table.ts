import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmTableImports } from '@spartan-ng/helm/table';

import type { ArtifactSummary } from '../data-access/charter.models';

/** A pack's artefacts, as Charter lists them: kind, id and title. */
@Component({
  selector: 'app-artifact-table',
  imports: [HlmTableImports, RouterLink],
  host: { class: 'block' },
  template: `
    <div hlmTableContainer>
      <table hlmTable>
        <caption class="sr-only">Artefacts of pack {{ packId() }}</caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col">Kind</th>
            <th hlmTh scope="col">Id</th>
            <th hlmTh scope="col">Title</th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (a of items(); track a.kind + '/' + a.id) {
            <tr hlmTr>
              <td hlmTd class="font-mono text-xs">{{ a.kind }}</td>
              <td hlmTd>
                <a [routerLink]="['/packs', packId(), a.kind, a.id]" class="font-mono text-sm underline-offset-4 hover:underline">{{ a.id }}</a>
              </td>
              <td hlmTd class="text-sm">{{ a.title ?? '' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class ArtifactTable {
  readonly packId = input.required<string>();
  readonly items = input.required<ArtifactSummary[]>();
}
