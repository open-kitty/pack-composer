import { Component, computed, input, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import { StructuredValue, labelOf } from '../../../ui';
import type { ActivationOutcome } from '../state/activation-editor';
import { ProblemView } from './problem-view';

/**
 * How the last write ended, in Charter's terms: what it applied and cleared,
 * what it skipped and warned of; or its refusal. A stale revision asks the
 * person to read the activation again, unless the page has read it since;
 * nothing is retried.
 */
@Component({
  selector: 'app-write-outcome',
  imports: [HlmButtonImports, ProblemView, StructuredValue],
  host: { class: 'block' },
  template: `
    @let o = outcome();
    @switch (o.kind) {
      @case ('changed') {
        <div class="flex flex-col gap-2 rounded-md border border-positive-border bg-positive-surface p-4 wrap-anywhere [&_button]:wrap-normal @max-[20rem]:*:first:flex-wrap">
          <div class="flex items-baseline justify-between gap-2">
            <h2 class="text-sm font-semibold">{{ o.label }}: done</h2>
            <button type="button" class="text-muted-foreground text-xs underline" (click)="dismiss.emit()">Dismiss</button>
          </div>
          @if (o.kind === 'changed' && o.change; as c) {
            @if (c.applied.length) {
              <ul class="flex flex-col gap-0.5 font-mono text-xs" role="list" aria-label="Applied">
                @for (a of c.applied; track $index) {
                  <li>{{ a.change }} {{ a.kind }} {{ a.artifactId }}</li>
                }
              </ul>
            } @else {
              <p class="text-sm">Charter applied no change: the activation already said so.</p>
            }
            @if (c.cleared?.length) {
              <p class="text-xs font-medium">Cleared</p>
              <ul class="flex flex-col gap-0.5 font-mono text-xs" role="list" aria-label="Cleared">
                @for (a of c.cleared; track $index) {
                  <li>{{ a.change }} {{ a.kind }} {{ a.artifactId }}</li>
                }
              </ul>
            }
            @for (b of skippedBuckets(); track b.key) {
              <div>
                <p class="text-xs font-medium">Skipped: {{ b.label }}</p>
                <app-structured-value [value]="b.items" />
              </div>
            }
            @if (c.warnings?.length) {
              <p class="text-xs font-medium">Warnings</p>
              <app-structured-value [value]="c.warnings" />
            }
            @if (c.droppedPins?.length) {
              <p class="text-xs font-medium">Dropped pins</p>
              <app-structured-value [value]="c.droppedPins" />
            }
          }
        </div>
      }
      @case ('refused') {
        @if (o.kind === 'refused') {
          <div class="flex flex-col gap-2">
            @if (o.stale) {
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-caution-border bg-caution-surface p-3 text-sm" role="alert">
                <span>
                  @if (o.fromList) {
                    The activation is no longer at the revision Charter's list gave. Nothing was deleted.
                  } @else {
                    The activation changed since this page read it. Nothing was written.
                  }
                  @switch (o.readSince) {
                    @case ('activation') { The page has read it again since; decide on what it shows now. }
                    @case ('list') { The page has read Charter's list again since; decide on what it shows now. }
                    @default { Read it again, then decide. }
                  }
                </span>
                @if (!o.readSince) {
                  <button hlmBtn size="sm" type="button" (click)="reread.emit()">Read it again</button>
                }
              </div>
            }
            <app-problem-view [problem]="o.problem" [retryAfter]="o.retryAfter" [context]="o.label + ' was refused'" />
            <button type="button" class="text-muted-foreground self-start text-xs underline" (click)="dismiss.emit()">Dismiss</button>
          </div>
        }
      }
      @case ('unavailable') {
        @if (o.kind === 'unavailable') {
          <div class="flex flex-col gap-2">
            <div class="border-destructive/40 bg-destructive/5 rounded-md border p-3 text-sm" role="alert">
              {{ o.label }}: Charter could not be reached, so it is not known whether the write happened. Read the activation again before deciding. ({{ o.reason }})
            </div>
            <button type="button" class="text-muted-foreground self-start text-xs underline" (click)="dismiss.emit()">Dismiss</button>
          </div>
        }
      }
    }
  `,
})
export class WriteOutcomeView {
  readonly outcome = input.required<ActivationOutcome>();
  readonly reread = output<void>();
  readonly dismiss = output<void>();

  protected readonly skippedBuckets = computed(() => {
    const o = this.outcome();
    if (o.kind !== 'changed' || !o.change?.skipped) return [];
    return Object.entries(o.change.skipped)
      .filter(([, items]) => Array.isArray(items) && items.length > 0)
      .map(([key, items]) => ({ key, label: labelOf(key), items }));
  });
}
