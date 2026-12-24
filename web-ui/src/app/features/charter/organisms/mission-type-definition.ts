import { Component, computed, input } from '@angular/core';

import { StructuredValue } from '../../../ui';

interface Transition {
  to?: string;
  from?: string;
  event?: string;
  guards?: unknown[];
  implicit?: boolean;
}

interface Step {
  id: string;
  title?: string;
  onDemand?: boolean;
  transitions?: Transition[];
}

/**
 * A mission type's steps and, when it references one, its lifecycle: states
 * and transitions in the order Charter answers them. The interface decides no
 * transition and assumes no vocabulary; it shows the definition.
 */
@Component({
  selector: 'app-mission-type-definition',
  imports: [StructuredValue],
  host: { class: 'flex flex-col gap-6' },
  template: `
    @if (steps().length) {
      <section aria-labelledby="mt-steps-heading">
        <h2 id="mt-steps-heading" class="mb-3 text-sm font-semibold">Steps, in the order Charter gives</h2>
        <ol class="flex flex-col gap-2" role="list">
          @for (step of steps(); track step.id; let i = $index) {
            <li class="border-border rounded-md border p-3">
              <div class="flex flex-wrap items-baseline gap-2">
                <span class="text-muted-foreground font-mono text-xs">{{ i + 1 }}</span>
                <span class="font-mono text-sm font-medium">{{ step.id }}</span>
                @if (step.title) {
                  <span class="text-sm">{{ step.title }}</span>
                }
                @if (step.onDemand) {
                  <span class="bg-muted rounded px-1.5 py-0.5 text-xs">on demand</span>
                }
              </div>
              @if (step.transitions?.length) {
                <ul class="mt-2 flex flex-col gap-1 text-xs" role="list">
                  @for (t of step.transitions; track $index) {
                    <li class="flex flex-wrap gap-1">
                      <span class="text-muted-foreground">{{ t.event ?? 'transition' }} →</span>
                      <span class="font-mono">{{ t.to }}</span>
                      @if (t.guards?.length) {
                        <span class="text-muted-foreground">· {{ t.guards?.length }} guard(s)</span>
                      }
                    </li>
                  }
                </ul>
              }
            </li>
          }
        </ol>
      </section>
    }
    @if (lifecycle(); as lc) {
      <section aria-labelledby="mt-lifecycle-heading">
        <h2 id="mt-lifecycle-heading" class="mb-3 text-sm font-semibold">Lifecycle</h2>
        <app-structured-value [value]="lc" />
      </section>
    } @else {
      <p class="text-muted-foreground text-xs">Charter's answer names no lifecycle for this mission type.</p>
    }
  `,
})
export class MissionTypeDefinition {
  readonly definition = input.required<Record<string, unknown>>();

  protected readonly steps = computed<Step[]>(() => {
    const s = this.definition()['steps'];
    return Array.isArray(s) ? (s as Step[]) : [];
  });
  protected readonly lifecycle = computed(() => this.definition()['lifecycle'] ?? null);
}
