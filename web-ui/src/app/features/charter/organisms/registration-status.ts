import { Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { RouterLink } from '@angular/router';

import { LoadingIndicator, StructuredValue, ToneBadge, isBlank } from '../../../ui';
import type { PackRegistrationResult } from '../data-access/charter.models';
import type { RegistrationInHand } from '../state/registration.state';
import { ProblemView } from './problem-view';
import { FORCE_NOTICES, NOTHING_IN_FORCE, forceSentence } from './registration-list-words';
import { toneOf } from './tones';

/**
 * The registration in hand, followed from Charter's 202 to its end: its state,
 * then Charter's result (outcome, version, notices, diagnostics) or its
 * refusal (code, violations by pointer). Without an answer it says why, and
 * that the pack may be registered. A dry run says it stored nothing. What
 * the page adds to Charter's answer stands below it.
 */
@Component({
  selector: 'app-registration-status',
  imports: [HlmButtonImports, LoadingIndicator, ProblemView, RouterLink, StructuredValue, ToneBadge],
  host: { class: 'block' },
  template: `
    @let h = inHand();
    <section class="border-border flex flex-col gap-3 rounded-md border p-4" aria-labelledby="reg-status-heading">
      <div class="flex flex-wrap items-center gap-2">
        <h2 #heading id="reg-status-heading" tabindex="-1" class="scroll-mt-20 text-sm font-semibold">{{ h.label }}</h2>
        @if (h.dryRun) {
          <app-tone-badge label="dry run: stores nothing" tone="neutral" />
        }
        @if (status(); as s) {
          <app-tone-badge [label]="s.state" [tone]="tone(s.state)" />
        }
        @if (h.following) {
          <app-loading-indicator label="Following the registration" [showLabel]="false" />
        }
      </div>

      @if (h.note && h.end !== 'noAnswer') {
        <p class="text-muted-foreground text-sm">{{ h.note }}</p>
      }
      @if (h.stale) {
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-caution-border bg-caution-surface p-3 text-sm" role="alert">
          <span>What Charter holds under this id changed since this page read it. Nothing was registered. Read what Charter holds, then decide.</span>
          <button hlmBtn size="sm" type="button" (click)="reread.emit()">Read it again</button>
        </div>
      }
      @if (status(); as s) {
        <dl class="text-muted-foreground grid grid-cols-[max-content_1fr] gap-x-4 gap-y-0.5 text-xs">
          <dt>Registration</dt><dd class="font-mono">{{ s.registrationId }}</dd>
          <dt>Accepted</dt><dd class="font-mono">{{ s.acceptedAt }}</dd>
          @if (s.finishedAt) {
            <dt>Finished</dt><dd class="font-mono">{{ s.finishedAt }}</dd>
          }
        </dl>

        @if (s.result; as r) {
          <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            @if (r.outcome) {
              <dt class="text-muted-foreground">Outcome</dt><dd class="font-mono">{{ r.outcome }}</dd>
            }
            <dt class="text-muted-foreground">Pack</dt><dd class="font-mono">{{ r.packId }} {{ r.version }}</dd>
            @if (r.previousVersion) {
              <dt class="text-muted-foreground">Replaces</dt><dd class="font-mono">{{ r.previousVersion }}</dd>
            }
            <dt class="text-muted-foreground">Registration state</dt>
            <dd><app-tone-badge [label]="r.registrationState" [tone]="tone(r.registrationState)" /></dd>
            <dt class="text-muted-foreground">Revision</dt><dd class="font-mono text-xs break-all">{{ r.revision }}</dd>
          </dl>
          @if (!blank(r.notices)) {
            <div>
              <h3 class="mb-1 text-xs font-medium uppercase tracking-wide">{{ noticesTitle }}</h3>
              <app-structured-value [value]="r.notices" />
            </div>
          }
          @if (r.diagnostics?.length) {
            <details>
              <summary class="cursor-pointer text-sm">Diagnostics ({{ r.diagnostics?.length }})</summary>
              <app-structured-value class="mt-2" [value]="r.diagnostics" />
            </details>
          }
          @if (s.state === 'succeeded' && !h.dryRun) {
            <nav aria-label="Next" class="flex flex-wrap gap-3 text-sm">
              <a class="underline-offset-4 hover:underline" [routerLink]="['/packs', r.packId]">Browse {{ r.packId }}</a>
              <a class="underline-offset-4 hover:underline" routerLink="/activations/new">Create an activation with it</a>
              <span class="text-muted-foreground">{{ force(r) }}</span>
            </nav>
          }
        }
        @if (s.problem; as p) {
          <app-problem-view [problem]="p" context="Charter refused the registration" />
        }
      }

      @if (h.end === 'noAnswer') {
        <div class="flex flex-wrap items-center gap-2">
          <p class="text-destructive text-sm" role="alert">
            {{ h.note ?? 'Charter has not said how this ended.' }}
            {{ h.dryRun ? 'The result of this preview is not known.' : 'The pack may be registered all the same: check what Charter holds before trying again.' }}
          </p>
          @if (!h.dryRun) {
            <button hlmBtn size="sm" variant="outline" type="button" (click)="reread.emit()">Read it again</button>
          }
        </div>
      }
      @if (refusal(); as r) {
        <app-problem-view [problem]="r.problem" [retryAfter]="r.retryAfter" [context]="refusalContext()" />
      }
      @if (h.unsent && h.result?.kind === 'unavailable') {
        <p class="text-destructive text-sm" role="alert">{{ h.result.reason }}</p>
      }
      <ng-content />
    </section>
  `,
})
export class RegistrationStatusView {
  readonly inHand = input.required<RegistrationInHand>();
  readonly reread = output<void>();
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected tone = toneOf;
  protected blank = isBlank;
  protected readonly noticesTitle = FORCE_NOTICES;
  protected readonly status = computed(() => {
    const r = this.inHand().result;
    return r?.kind === 'ok' ? r.data : null;
  });
  protected readonly refusal = computed(() => {
    const r = this.inHand().result;
    return r?.kind === 'refused' ? r : null;
  });
  /** What Charter's problem answers: only a request it refused is a refusal of the registration. */
  protected readonly refusalContext = computed(() => {
    const h = this.inHand();
    if (h.end !== 'noAnswer') return 'Charter refused the request';
    return h.accepted ? "Charter's answer to the status read" : "Charter's answer to the request";
  });

  /** What the registration did to what is in force. */
  protected force({ packId, outcome, notices }: PackRegistrationResult): string {
    return forceSentence([{ name: packId, replaced: outcome === 'replaced', notices }], NOTHING_IN_FORCE);
  }

  focusHeading(options: FocusOptions): void {
    this.heading().nativeElement.focus(options);
  }
}
