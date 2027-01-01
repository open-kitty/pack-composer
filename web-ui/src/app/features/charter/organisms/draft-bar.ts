import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import { ConfirmDialog, HoldFocus } from '../../../ui';
import type { Draft } from '../draft/draft-files';
import type { Doubt, NotSaved } from '../state/draft.state';

/**
 * Which draft this is, that it is only in this tab, how much of it is in no
 * file yet, and the ways to save or discard it.
 */
@Component({
  selector: 'app-draft-bar',
  imports: [ConfirmDialog, HlmButtonImports, HoldFocus, RouterLink],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <header class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div class="min-w-0">
        <h1 #heading tabindex="-1" class="scroll-mt-20 text-2xl font-semibold tracking-tight outline-none">
          Draft of <span class="font-mono text-xl break-all">{{ draft().from }}</span>
        </h1>
        <p class="text-muted-foreground text-sm">
          Only in this browser tab. {{ standing() }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button hlmBtn size="sm" variant="outline" type="button" [appHoldFocus]="busy()" (pressed)="save.emit()">Save as a file</button>
        <button hlmBtn size="sm" variant="ghost" type="button" (click)="asking.set(true)">Discard…</button>
      </div>
    </header>

    <p class="sr-only" role="status">{{ news() }}</p>

    @if (notSaved(); as n) {
      <section class="border-destructive/40 bg-destructive/5 rounded-md border p-4 text-sm" aria-labelledby="draft-not-saved">
        <h2 id="draft-not-saved" class="text-destructive font-semibold">The draft was not saved at {{ n.at }}</h2>
        <p class="mt-1">{{ n.reason }} The draft is still here, in this browser tab only.</p>
      </section>
    }

    @if (told(); as h) {
      <section class="border-border bg-muted/40 rounded-md border p-4 text-sm wrap-anywhere" aria-labelledby="draft-handed-over">
        <h2 id="draft-handed-over" class="font-semibold">
          <span class="font-mono break-all">{{ h.name }}</span> was handed to the browser at {{ h.at }}
        </h2>
        <p class="mt-1">
          This page cannot see whether the browser kept it, so look for it among your downloads.
          @if (unconfirmed()) {
            Until you say that you have it, the changes in it count as not saved. What you change from now on is not in it.
          }
        </p>
        <p class="mt-2">Dates, owners and permissions of the files are not in it, only whether a file can be executed.</p>
        @if (h.withoutManifest) {
          <p class="mt-2">
            <span class="font-mono">pack-manifest.yaml</span> is not in it. It lists checksums of the pack's files, and they no
            longer fit. If you unpack the file over the pack's repository, delete it there too.
          </p>
        }
        <p class="mt-2">
          Next, put the files in the pack's repository, or upload the file on the
          <a class="underline underline-offset-4" routerLink="/register">Register page</a> under "A pack of your own". This page does
          not have Charter check the draft; "Preview" there does, without registering anything. If Charter holds this pack, registering
          replaces all of it, also what was changed in Charter since.
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          @if (unconfirmed()) {
            <button hlmBtn size="xs" type="button" (click)="have()">I have the file</button>
          }
          <button hlmBtn size="xs" variant="outline" type="button" (click)="hide()">Hide this</button>
        </div>
      </section>
    }

    <app-confirm-dialog
      [(open)]="asking"
      title="Discard this draft?"
      [description]="loss()"
      confirmLabel="Discard"
      cancelLabel="Keep it"
      confirmVariant="destructive"
      (confirmed)="discard.emit()"
    />
  `,
})
export class DraftBar {
  readonly draft = input.required<Draft>();
  /** How many files changed since the draft was opened. */
  readonly changed = input.required<number>();
  /** How many files differ from what the person has as a file. */
  readonly unsaved = input.required<number>();
  /** The last file handed over, while it matters whether the person has it. */
  readonly doubt = input<Doubt | null>(null);
  readonly busy = input(false);
  /** What to announce. The page has no other announcer. */
  readonly news = input('');
  /** When and why the last save gave no file. */
  readonly notSaved = input<NotSaved | null>(null);
  /** Whether to show what was handed over. */
  readonly telling = input(false);
  readonly save = output<void>();
  readonly discard = output<void>();
  readonly hidden = output<void>();
  /** The person has the file that was handed over. */
  readonly confirmed = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly asking = signal(false);
  protected readonly told = computed(() => (this.telling() ? this.draft().handedOver : null));
  /** Whether the person can still say something that counts. */
  protected readonly unconfirmed = computed(() => this.unsaved() > 0 && this.doubt() !== null);

  protected readonly standing = computed(() => {
    const [changed, unsaved] = [this.changed(), this.unsaved()];
    const { confirmed } = this.draft();
    if (confirmed) {
      const its = `the file of ${confirmed.at}`;
      return unsaved ? `${files(unsaved)} changed since ${its} that you have, ${changed} since you opened it. ${this.doubtful()}` : `You have all of it in ${its}.`;
    }
    return changed ? `${files(changed)} changed since you opened it. ${this.doubtful()}` : 'Nothing is changed yet.';
  });
  private readonly doubtful = computed(() => {
    const doubt = this.doubt();
    return doubt ? `You have not said that you have the file of ${doubt.at}. ${laterThan(doubt)}` : '';
  });
  protected readonly loss = computed(() => lossOf(this.draft(), this.unsaved(), this.doubt()));

  focusHeading(): void {
    this.heading().nativeElement.focus();
  }

  protected hide(): void {
    this.hidden.emit();
    this.focusHeading();
  }

  protected have(): void {
    this.confirmed.emit();
    this.focusHeading();
  }
}

/** What is lost if a draft is discarded now. */
export function lossOf(draft: Draft, unsaved: number, doubt: Doubt | null): string {
  if (unsaved) {
    const handed = doubt ? `The browser was handed a file at ${doubt.at}, but you have not said that you have it. ${laterThan(doubt)}` : '';
    return `${files(unsaved)} changed and not saved. ${handed}${unsaved === 1 ? 'That change' : 'These changes'} will be gone.`;
  }
  return draft.confirmed ? `You said that you have all of it in the file of ${draft.confirmed.at}.` : 'You have changed nothing in it.';
}

/** Of this the page is sure, whatever became of the file. */
function laterThan({ later }: Doubt): string {
  return later ? `Later changes in ${files(later)} are not in it. ` : '';
}

function files(count: number): string {
  return count === 1 ? '1 file' : `${count} files`;
}
