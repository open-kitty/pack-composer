import { DOCUMENT, Component, ElementRef, Injector, afterNextRender, effect, inject, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { LoadingIndicator } from '../../../ui';

import {
  CharterViewFrame,
  IndexTable,
  ProblemView,
  RegistrationForm,
  RegistrationStatusView,
  type IndexPackIntent,
} from '../organisms';
import { RegistrationState, type RegistrationRequest } from '../state';

/**
 * Register packs with Charter: from Open Packs' published index, or a pack of
 * your own. Registering makes a pack available; an activation puts it in
 * force; its files are written in its own repository.
 */
@Component({
  selector: 'app-registration-page',
  imports: [CharterViewFrame, IndexTable, LoadingIndicator, ProblemView, RegistrationForm, RegistrationStatusView, HlmButtonImports, HlmTabsImports, RouterLink],
  providers: [RegistrationState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <header>
      <h1 #heading tabindex="-1" class="text-2xl font-semibold tracking-tight focus:outline-none">Register packs</h1>
      <p class="text-muted-foreground text-sm">
        Registering hands Charter a whole pack, which it validates and then holds. It adopts the pack nowhere: an
        activation puts it in force. A pack's files are versioned in its own repository; a <a class="underline underline-offset-4" routerLink="/drafts">draft</a> changes a copy of them.
        Registration needs a token with offering:publish, and Charter started with registration on.
      </p>
    </header>

    <div aria-live="polite">
      @if (state.inHand(); as h) {
        <app-registration-status [inHand]="h" [afterStale]="state.afterStale()" (reread)="readAgain(toStatus)" />
      }
    </div>

    @let holdings = state.holdingsView();
    @if (holdings.refreshing) {
      <p class="text-muted-foreground text-sm" role="status">Reading what Charter holds again…</p>
    }
    @switch (holdings.status) {
      @case ('loading') {
        <app-loading-indicator label="Reading what Charter holds…" />
      }
      @case ('refused') {
        <div class="flex flex-col items-start gap-2">
          <h2 class="sr-only">What Charter holds</h2>
          <app-problem-view class="self-stretch" [problem]="holdings.problem!" context="Charter refused to say what it holds" />
          <button hlmBtn size="sm" variant="outline" type="button" (click)="readAgain()">Read it again</button>
        </div>
      }
      @case ('unavailable') {
        <app-charter-view-frame [view]="holdings" retryLabel="Read it again" (retry)="readAgain()" />
      }
    }

    <hlm-tabs tab="index" class="w-full">
      <hlm-tabs-list aria-label="Where the pack comes from" class="justify-start">
        <button type="button" hlmTabsTrigger="index">From Open Packs</button>
        <button type="button" hlmTabsTrigger="own">A pack of your own</button>
      </hlm-tabs-list>

      <div hlmTabsContent="index" class="mt-4 flex flex-col gap-3">
        <app-charter-view-frame
          [view]="state.index.view()"
          emptyMessage="The registration index lists no pack."
          (retry)="state.index.reload()"
        >
          @if (state.index.view().data; as answer) {
            <p class="text-muted-foreground text-sm">
              Open Packs <span class="font-mono">{{ answer.index.tag }}</span>, from
              <span class="font-mono break-all">{{ answer.source.location }}</span>. The index lists each pack after the
              packs it depends on; Charter refuses a pack whose dependencies it does not hold yet. Registering from here
              asks Charter to fetch the archive and check its digest, which needs Charter's https source switched on for
              the archive's host. A pack Charter already holds is replaced only if it is still at the revision shown.
            </p>
            <app-index-table
              [packs]="answer.index.packs"
              [tag]="answer.index.tag"
              [assetBaseUrl]="answer.assetBaseUrl"
              [matches]="state.matches()"
              [reading]="holdings.status === 'loading' || !!holdings.refreshing"
              [disabled]="!state.canSubmit()"
              (intent)="registerFromIndex($event, answer.assetBaseUrl)"
            />
            <p class="text-muted-foreground text-xs">
              If Charter cannot fetch from the archive's host, download the archive, check its digest, and upload it under
              "A pack of your own".
            </p>
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="own" class="mt-4">
        <app-registration-form [disabled]="!state.canSubmit()" [held]="state.held()" (register)="register($event)" />
      </div>
    </hlm-tabs>
  `,
})
export class RegistrationPage {
  protected readonly state = inject(RegistrationState);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly status = viewChild(RegistrationStatusView);
  /** Where focus goes if the answer to a "Read it again" the person pressed takes it away; null when they pressed none. */
  private asked: ((options: FocusOptions) => void) | null = null;

  constructor() {
    // The answer may take that button away: focus that fell to the body with it moves to a heading.
    effect(() => {
      const { refreshing } = this.state.holdingsView();
      const move = this.asked;
      if (!move || refreshing) return;
      this.asked = null;
      untracked(() =>
        afterNextRender(
          () => {
            if (this.document.activeElement === this.document.body) move({ preventScroll: true });
          },
          { injector: this.injector },
        ),
      );
    });
  }

  private readonly toHeading = (options: FocusOptions) => this.heading().nativeElement.focus(options);
  protected readonly toStatus = (options: FocusOptions) => this.status()?.focusHeading(options);

  protected readAgain(move = this.toHeading): void {
    this.asked = move;
    this.state.reread();
  }

  /**
   * Sends a registration. That disables the button pressed, and the browser
   * drops its focus: it moves to the registration's heading, unless the person
   * is elsewhere. Only a keyboard user is scrolled there.
   */
  protected register(request: RegistrationRequest): void {
    const keyboard = !!this.document.activeElement?.matches(':focus-visible');
    this.state.submit(request);
    afterNextRender(
      () => {
        const active = this.document.activeElement;
        // Some browsers clear a disabled button's focus only at the next frame.
        if (active === this.document.body || active?.matches(':disabled')) this.status()?.focusHeading({ preventScroll: !keyboard });
      },
      { injector: this.injector },
    );
  }

  protected registerFromIndex(intent: IndexPackIntent, assetBaseUrl: string | null): void {
    if (!assetBaseUrl) return;
    this.register({
      via: 'source',
      dryRun: intent.dryRun,
      source: {
        kind: 'https_archive',
        packId: intent.pack.name,
        url: `${assetBaseUrl}/${intent.pack.asset}`,
        sha256: intent.pack.sha256,
      },
    });
  }
}
