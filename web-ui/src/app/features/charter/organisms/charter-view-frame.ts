import { Component, input, output } from '@angular/core';

import { EmptyState, ErrorState, LoadingIndicator } from '../../../ui';
import type { CharterView } from '../state/charter-view';
import { ProblemView } from './problem-view';

/**
 * The four states of a Charter-backed section that are not its content:
 * loading, empty, refused (Charter's problem, rendered) and unavailable
 * (Charter or the host could not answer, which is not the same as empty).
 * Projects its content only when ready.
 */
@Component({
  selector: 'app-charter-view-frame',
  imports: [EmptyState, ErrorState, LoadingIndicator, ProblemView],
  host: { class: 'block' },
  template: `
    @let v = view();
    @switch (v.status) {
      @case ('loading') {
        <app-loading-indicator [label]="loadingLabel()" />
      }
      @case ('empty') {
        <app-empty-state [message]="emptyMessage()" />
      }
      @case ('refused') {
        <app-problem-view [problem]="v.problem!" [context]="refusedContext()" />
      }
      @case ('unavailable') {
        <app-error-state
          [message]="unavailableMessage(v)"
          [retryLabel]="retryLabel()"
          (retry)="retry.emit()"
        />
        @if (unavailableDetail(v); as detail) {
          <p class="text-muted-foreground mt-2 text-center text-xs">{{ detail }}</p>
        }
      }
      @default {
        @if (v.refreshing) {
          <p class="text-muted-foreground mb-1 text-xs" role="status">Reading Charter again…</p>
        }
        <ng-content />
      }
    }
  `,
})
export class CharterViewFrame {
  readonly view = input.required<CharterView<unknown>>();
  readonly loadingLabel = input('Loading');
  readonly emptyMessage = input('Charter answered, and there is nothing here.');
  readonly refusedContext = input<string | null>(null);
  readonly retryLabel = input('Try again');
  readonly retry = output<void>();

  /** The problem's detail, else Charter's reason; nothing that the message already says. */
  protected unavailableDetail(v: CharterView<unknown>): string | undefined {
    const detail = v.problem?.detail ?? (v.source === 'charter' ? v.reason : undefined);
    return detail === this.unavailableMessage(v) ? undefined : detail;
  }

  protected unavailableMessage(v: CharterView<unknown>): string {
    switch (v.source) {
      case 'charter':
        return 'Charter is unavailable. This is not an empty answer: nothing could be read.';
      case 'network':
        return 'The local host did not answer. Is it still running?';
      default:
        return v.reason ?? 'The local host could not answer.';
    }
  }
}
