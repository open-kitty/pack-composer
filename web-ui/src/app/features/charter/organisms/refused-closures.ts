import { Component, input } from '@angular/core';

import { StructuredValue } from '../../../ui';
import type { RefusedClosure } from '../data-access/charter.models';

/** The pack closures Charter refuses to compose, each as Charter reports it. */
@Component({
  selector: 'app-refused-closures',
  imports: [StructuredValue],
  host: { class: 'block' },
  template: `
    <section aria-labelledby="refused-closures-heading" class="border-destructive/40 bg-destructive/5 rounded-md border p-4">
      <h2 id="refused-closures-heading" class="text-destructive mb-2 text-sm font-semibold">
        Charter refuses {{ closures().length }} pack closure{{ closures().length === 1 ? '' : 's' }}
      </h2>
      <ul class="flex flex-col gap-3" role="list">
        @for (c of closures(); track $index) {
          <li><app-structured-value [value]="c" /></li>
        }
      </ul>
    </section>
  `,
})
export class RefusedClosures {
  readonly closures = input.required<RefusedClosure[]>();
}
