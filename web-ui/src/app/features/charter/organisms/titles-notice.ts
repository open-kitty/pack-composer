import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import { AnnouncedNote, HoldFocus } from '../../../ui';
import type { CharterView } from '../state/charter-view';

/** That titles of directives are missing, all or some, and why. Everything else of the page works by id. */
@Component({
  selector: 'app-titles-notice',
  imports: [AnnouncedNote, HlmButtonImports, HoldFocus],
  host: {
    class:
      'border-caution-border bg-caution-surface flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm',
  },
  template: `
    <div class="min-w-0 [overflow-wrap:anywhere]">
      <p>
        @if (partly()) {
          Some titles of directives could not be read. Those directives are found by id only.
        } @else {
          The titles of directives could not be read, so directives are found by id only.
        }
      </p>
      &ngsp;
      <p class="text-xs">{{ reason() }}</p>
    </div>
    &ngsp;<button
      hlmBtn
      variant="outline"
      size="sm"
      type="button"
      class="h-auto min-h-7 max-w-full py-0.5 text-center whitespace-normal"
      [appHoldFocus]="reading()"
      (pressed)="readAgain.emit()"
    >
      Read titles again
    </button>
    <!-- The same words again change nothing here, so nobody would hear how the reading ended. -->
    @if (failedAsBefore()) {
      <app-announced-note
        class="sr-only"
        aria-hidden="true"
        message="The titles of directives could again not be read."
      />
    }
  `,
})
export class TitlesNotice {
  readonly partly = input.required<boolean>();
  /** The refusal, or who could not answer. */
  readonly why = input.required<CharterView<unknown>>();
  /** Whether they are being read again. The button stays, and with it the focus. */
  readonly reading = input(false);
  readonly readAgain = output<void>();

  protected readonly reason = computed(() => {
    const { status, problem, source, reason } = this.why();
    if (status === 'refused' && problem) {
      const who = problem.code?.startsWith('host_') ? 'The local host' : 'Charter';
      const code = [problem.status, problem.code].filter(Boolean).join(' ');
      return `${who} refused: ${problem.title} (${code}). ${problem.detail ?? ''}`.trim();
    }
    const who = source === 'charter' ? 'Charter' : 'The local host';
    return reason ? `${who} could not answer: ${reason}` : `${who} could not answer.`;
  });

  /** Whether titles were just read again and the same are missing for the same reason. */
  protected readonly failedAsBefore = linkedSignal<{ reading: boolean; words: string }, boolean>({
    source: () => ({ reading: this.reading(), words: `${this.partly()} ${this.reason()}` }),
    computation: ({ reading, words }, before) =>
      !reading && !!before?.source.reading && before.source.words === words,
  });
}
