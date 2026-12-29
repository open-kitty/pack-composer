import { DOCUMENT, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { LoadingIndicator } from '../../../ui';

import {
  CharterViewFrame,
  IndexTable,
  ProblemView,
  RegistrationForm,
  RegistrationListView,
  RegistrationStatusView,
  UnheldPacksView,
  listHeading,
  runAnnouncement,
  sendAgain,
  type IndexPackIntent,
  type OpenListIntent,
} from '../organisms';
import { RegistrationState, keyOf, type RegistrationRequest } from '../state';

/** Puts focus on one element, if it is there. */
type MoveFocus = (options: FocusOptions) => void;

/** With one full stop at its end. */
function ended(sentence: string): string {
  return sentence.replace(/\.?$/, '.');
}

/** A key counts as no click, so it always passes. */
function ignoreSecondClick(event: MouseEvent): void {
  if (event.detail < 2 || !(event.target as Element).closest('button')) return;
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Register packs with Charter: from Open Packs' published index, or a pack of
 * your own. Registering makes a pack available; an activation puts it in
 * force; its files are written in its own repository. A pack that builds on
 * packs Charter does not hold is registered with them, from a list the person
 * agrees to.
 */
@Component({
  selector: 'app-registration-page',
  imports: [CharterViewFrame, IndexTable, LoadingIndicator, ProblemView, RegistrationForm, RegistrationListView, RegistrationStatusView, UnheldPacksView, HlmButtonImports, HlmTabsImports],
  providers: [RegistrationState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <header>
      <h1 #heading tabindex="-1" class="scroll-mt-20 text-2xl font-semibold tracking-tight focus:outline-none">Register packs</h1>
      <p class="text-muted-foreground text-sm">
        Registering hands Charter a whole pack, which it validates and then holds. It adopts the pack nowhere: an
        activation puts it in force. A pack's files are written and versioned in its own repository, not here.
        Registration needs a token with offering:publish, and Charter started with registration on.
      </p>
    </header>

    <p class="sr-only" role="status">{{ announcement() }}</p>
    @if (listOrRun()) {
      <app-registration-list
        [list]="state.list()"
        [run]="state.run()"
        [stopAsked]="state.stopAsked()"
        [unread]="state.unread()"
        [changed]="state.listChanged()"
        [again]="state.again()"
        [own]="state.own()"
        [toSend]="toSend()"
        [holdsNow]="state.holdsNow()"
        (agree)="agree()"
        (askAlone)="askAlone()"
        (closed)="closeList()"
        (stop)="stop()"
        (showMissing)="showMissing()"
        (reread)="readListAgain()"
      />
    }
    <div aria-live="polite">
      @if (state.stage() === 'single') {
        <app-registration-status [inHand]="state.inHand()!" (reread)="state.reread()">
          @if (state.unheld().length) {
            <app-unheld-packs
              [own]="state.inHand()!.packId"
              [packs]="state.unheld()"
              [tag]="state.index.view().data?.index?.tag ?? null"
              [unread]="state.unread()"
              (showNeeds)="openUnheld()"
              (reread)="readIndexAgain()"
            />
          } @else if (toSend()) {
            <p class="text-sm">Charter now holds the packs named here. {{ toSend() }}</p>
          }
        </app-registration-status>
      }
    </div>

    @let holdings = state.holdingsView();
    <!-- A list or a run says itself how reading what Charter holds stands. -->
    @if (!listOrRun()) {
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
              [lists]="state.lists()"
              [reading]="holdings.status === 'loading' || !!holdings.refreshing"
              [disabled]="!state.canSubmit()"
              (intent)="registerFromIndex($event, answer.assetBaseUrl)"
              (openList)="openList($event)"
            />
            <p class="text-muted-foreground text-xs">
              If Charter cannot fetch from the archive's host, download the archive, check its digest, and upload it under
              "A pack of your own".
            </p>
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="own" class="mt-4">
        <app-registration-form [disabled]="!state.canSubmit()" [held]="state.held()" (register)="register($event, { own: true })" />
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
  private readonly help = viewChild(UnheldPacksView);
  private readonly panel = viewChild(RegistrationListView);

  protected readonly listOrRun = computed(() => this.state.stage() === 'list' || this.state.stage() === 'run');
  /** How to send the refused pack of the person's own again, once Charter holds what the refusal named. */
  protected readonly toSend = computed(() => {
    const own = this.state.ownToSend();
    return own && sendAgain(own);
  });
  /** All that is said aloud of a list or a run. Everything else about them is silent. */
  protected readonly announcement = computed(() => {
    const [list, run] = [this.state.list(), this.state.run()];
    if (list && run) return runAnnouncement(list, run, this.state.stopAsked(), this.state.own());
    if (this.state.listChanged()) return 'The list changed.';
    // Opening a list moves focus to its heading, which is read out; after a run the list comes only once Charter was read.
    if (!this.state.again()) return '';
    const unread = this.state.unread();
    if (unread?.failed) return ended(unread.reason);
    return list ? ended(listHeading(list)) : '';
  });

  /** Moves focus once the answer to a "Read it again" the person pressed is in; null when they pressed none. */
  private asked: MoveFocus | null = null;
  /** Puts focus back on the button that opened the list. */
  private toOpener: MoveFocus = () => {};

  constructor() {
    // Before any button hears of it: what is pressed moves the page, and the second click of a double click would press whatever came under the pointer.
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.addEventListener('click', ignoreSecondClick, true);
    // The answer may take the button away that asked for it.
    effect(() => {
      const reading = this.state.holdingsView().refreshing || this.state.index.view().refreshing;
      const move = this.asked;
      if (!move || reading) return;
      this.asked = null;
      untracked(() => this.moveFocus(move, { onlyIfLost: true, scroll: false }));
    });
    // The end of a run takes the button to stop it away.
    effect(() => {
      if (this.state.run()?.end) untracked(() => this.moveFocus(this.toPanel, { onlyIfLost: true }));
    });
  }

  private readonly toHeading: MoveFocus = (options) => this.heading().nativeElement.focus(options);
  private readonly toStatus: MoveFocus = (options) => this.status()?.focusHeading(options);
  private readonly toPanel: MoveFocus = (options) => this.panel()?.focusHeading(options);

  /** Whether focus is nowhere. Some browsers clear a disabled button's focus only at the next frame. */
  private focusIsLost(): boolean {
    const active = this.document.activeElement;
    return active === this.document.body || !!active?.matches(':disabled');
  }

  /**
   * Moves focus once the page shows what just happened: always, or only if it
   * was lost with a control that is disabled or gone. Where the target is gone
   * or disabled itself, focus goes to the page's heading. Only a keyboard user
   * is scrolled there, unless `scroll` says otherwise.
   */
  private moveFocus(move: MoveFocus, { onlyIfLost = false, scroll = !!this.document.activeElement?.matches(':focus-visible') } = {}): void {
    afterNextRender(
      () => {
        if (onlyIfLost && !this.focusIsLost()) return;
        const options = { preventScroll: !scroll };
        move(options);
        if (this.focusIsLost()) this.toHeading(options);
      },
      { injector: this.injector },
    );
  }

  protected readAgain(): void {
    this.asked = this.toHeading;
    this.state.reread();
  }

  protected readListAgain(): void {
    this.asked = this.toPanel;
    this.state.rereadUnread();
  }

  protected readIndexAgain(): void {
    this.asked = this.toStatus;
    this.state.index.reload();
  }

  /** Sends a registration, which disables the button pressed: focus lost with it moves to the registration's heading. */
  protected register(request: RegistrationRequest, as: Parameters<RegistrationState['submit']>[1]): void {
    this.moveFocus(this.toStatus, { onlyIfLost: true });
    this.state.submit(request, as);
  }

  protected openList({ pack, opener }: OpenListIntent): void {
    this.toOpener = (options) => opener.focus(options);
    // The list stands above the table: unscrolled, a pointer user would not see that it opened.
    this.moveFocus(this.toPanel, { scroll: true });
    this.state.openList([pack]);
  }

  /** Opens the list from below the refusal of a pack of the person's own. That refusal is drawn anew once the list is closed, without the button while what is held is being read. */
  protected openUnheld(): void {
    this.toOpener = (options) => {
      this.toStatus(options);
      this.help()?.focusButton(options);
    };
    this.moveFocus(this.toPanel, { scroll: true });
    this.state.openUnheld();
  }

  protected agree(): void {
    // The button stands below the table: unscrolled, a pointer user would not see that the run began.
    this.moveFocus(this.toPanel, { scroll: true });
    this.state.agree();
  }

  protected askAlone(): void {
    this.moveFocus(this.toStatus, { onlyIfLost: true });
    this.state.askAlone();
  }

  protected closeList(): void {
    this.moveFocus(this.toOpener, { scroll: true });
    this.state.closeList();
  }

  protected stop(): void {
    this.moveFocus(this.toPanel, { onlyIfLost: true });
    this.state.stop();
  }

  protected showMissing(): void {
    this.moveFocus(this.toPanel, { scroll: true });
    this.state.showMissing();
  }

  protected registerFromIndex(intent: IndexPackIntent, assetBaseUrl: string | null): void {
    if (!assetBaseUrl) return;
    const request: RegistrationRequest = {
      via: 'source',
      dryRun: intent.dryRun,
      source: {
        kind: 'https_archive',
        packId: intent.pack.name,
        url: `${assetBaseUrl}/${intent.pack.asset}`,
        sha256: intent.pack.sha256,
      },
    };
    this.register(request, { key: keyOf(intent.pack) });
  }
}
