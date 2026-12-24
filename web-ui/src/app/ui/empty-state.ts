import { Component, input } from '@angular/core';

/** A quiet note that a section holds nothing, as opposed to failing to load. */
@Component({
  selector: 'app-empty-state',
  host: { class: 'block', role: 'status' },
  template: `
    <div class="text-muted-foreground border-border rounded-md border border-dashed px-6 py-8 text-center text-sm">
      {{ message() }}
    </div>
  `,
})
export class EmptyState {
  readonly message = input.required<string>();
}
