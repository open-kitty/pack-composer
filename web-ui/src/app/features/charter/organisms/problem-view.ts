import { Component, computed, input } from '@angular/core';

import type { Problem } from '../data-access/charter.models';

/**
 * A refusal, rendered from Charter's problem as it came: title, status, code,
 * detail, and the violations, packs and requiring packs it names. The problem's
 * words are Charter's. The page's own are the context label, the headings, the
 * sentence on how long Charter asked to wait, and the note that the host
 * answered.
 */
@Component({
  selector: 'app-problem-view',
  host: { class: 'block', '[attr.role]': "quiet() ? null : 'alert'" },
  template: `
    @let p = problem();
    <div class="border-destructive/40 bg-destructive/5 flex flex-col gap-3 rounded-md border p-4">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 class="text-destructive text-sm font-semibold">{{ heading() }}</h3>
        <span class="text-muted-foreground font-mono text-xs">{{ p.status }}{{ p.code ? ' ' + p.code : '' }}</span>
        @if (p.retryable !== undefined) {
          <span class="text-muted-foreground text-xs">{{ p.retryable ? 'may be retried' : 'not retryable' }}</span>
        }
      </div>
      @if (p.detail) {
        <p class="text-sm">{{ p.detail }}</p>
      }
      @if (wait(); as w) {
        <p class="text-sm">{{ w }}</p>
      }
      @if (p.violations?.length) {
        <div>
          <h4 class="mb-1 text-xs font-medium uppercase tracking-wide">Violations</h4>
          <table class="w-full text-left text-xs">
            <thead>
              <tr class="text-muted-foreground">
                <th scope="col" class="py-1 pr-3 font-medium">Pointer</th>
                <th scope="col" class="py-1 pr-3 font-medium">Code</th>
                <th scope="col" class="py-1 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody>
              @for (v of p.violations; track $index) {
                <tr class="border-border border-t align-top">
                  <td class="py-1 pr-3 font-mono break-all">{{ v.pointer || '(whole body)' }}</td>
                  <td class="py-1 pr-3 font-mono break-all">{{ v.code }}</td>
                  <td class="py-1 wrap-anywhere">{{ v.detail }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
      @if (p.packs?.length) {
        <div>
          <h4 class="mb-1 text-xs font-medium uppercase tracking-wide">Packs named</h4>
          <ul class="flex flex-wrap gap-1.5" role="list">
            @for (pack of p.packs; track pack.descriptorPackId) {
              <li class="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{{ pack.packId }}</li>
            }
          </ul>
        </div>
      }
      @if (p.requiredBy?.length) {
        <div>
          <h4 class="mb-1 text-xs font-medium uppercase tracking-wide">Required or locked by</h4>
          <ul class="flex flex-wrap gap-1.5" role="list">
            @for (pack of p.requiredBy; track $index) {
              <li class="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{{ pack.packId }}</li>
            }
          </ul>
        </div>
      }
      @if (fromHost()) {
        <p class="text-muted-foreground text-xs">Answered by the local host, not by Charter.</p>
      }
    </div>
  `,
})
export class ProblemView {
  readonly problem = input.required<Problem>();
  /** A label for what was refused, for example "Charter refused this read". */
  readonly context = input<string | null>(null);
  /** How long Charter asked to wait: whole seconds or an HTTP date, as sent. */
  readonly retryAfter = input<string>();
  /** Set where the page tells of the refusal in a sentence of its own: then it is no alert. */
  readonly quiet = input(false);

  protected readonly heading = computed(() => {
    const ctx = this.context();
    return ctx ? `${ctx}: ${this.problem().title}` : this.problem().title;
  });
  protected readonly wait = computed(() => {
    const after = this.retryAfter();
    if (!after) return null;
    if (!/^\d+$/.test(after)) return `Charter asked to wait until ${after}.`;
    return `Charter asked to wait ${after} ${after === '1' ? 'second' : 'seconds'} before trying again.`;
  });
  protected readonly fromHost = computed(() => (this.problem().code ?? '').startsWith('host_'));
}
