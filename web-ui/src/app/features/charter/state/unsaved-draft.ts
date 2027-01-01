import { Service, signal } from '@angular/core';

/** Whether a draft has unsaved changes, for the mark in the top bar. Apart from the draft, whose code is loaded on demand. */
@Service()
export class UnsavedDraft {
  readonly any = signal(false);
}
