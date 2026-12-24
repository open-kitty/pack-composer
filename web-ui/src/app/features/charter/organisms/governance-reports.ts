import { Component, computed, input } from '@angular/core';

import { EmptyState, StructuredValue, labelOf } from '../../../ui';
import type { SkippedReport, TensionsReport } from '../data-access/charter.models';

/** An activation's tensions and findings, as Charter reports them. */
@Component({
  selector: 'app-tensions-report',
  imports: [StructuredValue, EmptyState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    @if (report().tensions.length === 0 && report().findings.length === 0) {
      <app-empty-state message="Charter reports no tension and no finding for this activation." />
    }
    @if (report().tensions.length) {
      <section aria-labelledby="tensions-heading">
        <h3 id="tensions-heading" class="mb-2 text-sm font-semibold">Tensions ({{ report().tensions.length }})</h3>
        <app-structured-value [value]="report().tensions" />
      </section>
    }
    @if (report().findings.length) {
      <section aria-labelledby="findings-heading">
        <h3 id="findings-heading" class="mb-2 text-sm font-semibold">Findings ({{ report().findings.length }})</h3>
        <app-structured-value [value]="report().findings" />
      </section>
    }
  `,
})
export class TensionsReportView {
  readonly report = input.required<TensionsReport>();
}

/** What Charter skipped for an activation, bucket by bucket, with every bucket named. */
@Component({
  selector: 'app-skipped-report',
  imports: [StructuredValue],
  host: { class: 'block' },
  template: `
    <p class="text-muted-foreground mb-3 text-sm">
      {{ total() }} skipped across {{ buckets().length }} buckets Charter reports.
    </p>
    <ul class="flex flex-col gap-2" role="list">
      @for (b of buckets(); track b.key) {
        <li class="border-border rounded-md border p-3">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-sm font-medium">{{ b.label }}</span>
            <span class="text-muted-foreground font-mono text-xs">{{ b.key }} · {{ b.items.length }}</span>
          </div>
          @if (b.items.length) {
            <div class="mt-2"><app-structured-value [value]="b.items" /></div>
          }
        </li>
      }
    </ul>
  `,
})
export class SkippedReportView {
  readonly report = input.required<SkippedReport>();
  protected readonly buckets = computed(() =>
    Object.entries(this.report().report ?? {}).map(([key, items]) => ({
      key,
      label: labelOf(key),
      items: Array.isArray(items) ? items : [],
    })),
  );
  protected readonly total = computed(() => this.buckets().reduce((n, b) => n + b.items.length, 0));
}
