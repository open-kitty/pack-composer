import { Component, ElementRef, Injector, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { AppBreadcrumb, ConfirmDialog, EmptyState, HoldFocus, StructuredValue } from '../../../ui';
import {
  ChangedNote,
  CharterViewFrame,
  EffectiveTable,
  KindFilter,
  LaterPage,
  OfferingTable,
  PackChooser,
  PresetApply,
  RefusedClosures,
  SkippedReportView,
  TensionsReportView,
  UnreadActivation,
  WriteOutcomeView,
  handFocusOn,
} from '../organisms';
import { ActivationState, type ActivationIntent, type ActivationOutcome, type ListedTarget } from '../state';

/** One activation: what is in force under it and why, its packs, tensions, skips and stored document. */
@Component({
  selector: 'app-activation-page',
  imports: [
    AppBreadcrumb,
    ChangedNote,
    EmptyState,
    CharterViewFrame,
    ConfirmDialog,
    HoldFocus,
    PackChooser,
    PresetApply,
    RefusedClosures,
    WriteOutcomeView,
    EffectiveTable,
    KindFilter,
    LaterPage,
    OfferingTable,
    UnreadActivation,
    SkippedReportView,
    StructuredValue,
    TensionsReportView,
    RouterLink,
    HlmButtonImports,
    HlmTabsImports,
  ],
  providers: [ActivationState],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <app-breadcrumb [items]="[{ label: 'Activations', routerLink: ['/activations'] }, { label: activationId() }]" />

    <header class="flex flex-wrap items-start justify-between gap-3 wrap-anywhere">
      @let facts = state.facts();
      @let unread = facts.status !== 'loading' && !facts.data;
      <!-- The buttons keep their place beside a long reason. -->
      <div [class]="unread ? 'min-w-0 grow basis-80' : ''">
        <h1 class="font-mono text-2xl font-semibold tracking-tight">{{ activationId() }}</h1>
        @if (unread) {
          <h2 class="mt-1 mb-2 text-sm font-semibold">The revision, the governance fingerprint and the counts by state could not be read</h2>
        }
        <app-charter-view-frame [view]="facts" refusedContext="Charter refused to read the revision, the fingerprint and the counts" readAgainLabel="Read these again" (retry)="state.summary.reload()">
          @if (facts.data; as s) {
            <dl class="text-muted-foreground mt-1 fact-list gap-y-0.5 text-xs">
              <dt>Revision</dt><dd class="font-mono break-all">{{ s.revision }}</dd>
              <dt>Governance fingerprint</dt><dd class="font-mono break-all">{{ s.governanceFingerprint }}</dd>
            </dl>
          } @else {
            <p class="text-muted-foreground text-xs">The Document section says why.</p>
          }
        </app-charter-view-frame>
      </div>
      <div class="flex flex-wrap gap-2">
        <a hlmBtn variant="outline" size="sm" [routerLink]="['/activations', activationId(), 'relations']">Relations</a>
        <button hlmBtn variant="outline" size="sm" type="button" (click)="state.reloadAll()">Read again</button>
        <button hlmBtn variant="destructive" size="sm" type="button" [appHoldFocus]="!state.canDelete()" (pressed)="askDelete()">Delete</button>
      </div>
    </header>

    <app-confirm-dialog
      [(open)]="confirmDelete"
      [title]="'Delete activation ' + activationId() + '?'"
      [description]="
        deleteTarget()
          ? 'Charter refused to read this activation, so this page cannot show what it holds. Charter removes the stored activation at the revision its list gives: ' + deleteTarget()?.revision + '. Nothing else changes.'
          : 'Charter removes the stored activation at the revision this page read. Nothing else changes.'
      "
      confirmLabel="Delete"
      confirmVariant="destructive"
      (confirmed)="deleteConfirmed()"
    />

    @if (state.unreadId() !== undefined) {
      <section aria-labelledby="unread-heading" class="border-border rounded-md border p-4">
        <h2 id="unread-heading" class="mb-1 text-sm font-semibold">Charter refused to read this activation</h2>
        <app-charter-view-frame [view]="state.list.view()" refusedContext="Charter refused to list the activations" (retry)="state.list.reload()">
          @if (state.listed(); as listed) {
            <app-unread-activation [listed]="listed" />
          }
        </app-charter-view-frame>
      </section>
    }

    <div aria-live="polite" aria-atomic="false">
      @if (state.listed()) {
        <p class="sr-only">{{ state.listedTarget() ? 'This activation can be deleted.' : 'This activation cannot be deleted here.' }}</p>
      }
      @if (state.busy()) {
        <p class="text-muted-foreground text-sm">Asking Charter…</p>
      }
      @if (state.notice(); as outcome) {
        <app-write-outcome [outcome]="outcome" (reread)="state.reloadAll()" (dismiss)="closeNotice()" />
      }
    </div>

    @if (state.summaryEntries().length) {
      <ul class="flex flex-wrap gap-2" role="list" aria-label="Charter's summary of the effective set">
        @for (e of state.summaryEntries(); track e[0]) {
          <li class="border-border inline-flex gap-1.5 rounded-md border px-2 py-1 text-xs">
            <span class="font-mono">{{ e[0] }}</span><span class="font-semibold">{{ e[1] }}</span>
          </li>
        }
      </ul>
    }

    <hlm-tabs tab="effective" class="w-full">
      <hlm-tabs-list aria-label="Activation sections" class="justify-start">
        <button type="button" hlmTabsTrigger="effective">Effective</button>
        <button type="button" hlmTabsTrigger="packs">Packs</button>
        <button type="button" hlmTabsTrigger="presets">Presets</button>
        <button type="button" hlmTabsTrigger="tensions">Tensions</button>
        <button type="button" hlmTabsTrigger="skipped">Skipped</button>
        <button type="button" hlmTabsTrigger="document">Document</button>
      </hlm-tabs-list>

      <div hlmTabsContent="effective" class="mt-4 flex flex-col gap-3">
        <app-kind-filter [view]="state.kinds.view()" [names]="state.activatableKinds()" [(kind)]="state.kind" (retry)="state.kinds.reload()">
          <label class="flex min-w-0 items-center gap-2 text-sm">
            <span>State</span>
            <select class="min-w-0 border-input bg-background rounded-md border px-2 py-1 text-sm" [value]="state.state()" (change)="state.state.set($any($event.target).value)">
              <option value="">every state</option>
              @for (s of state.stateChoices(); track s) {
                <option [value]="s" [selected]="s === state.state()">{{ s }}</option>
              }
            </select>
          </label>
        </app-kind-filter>
        <app-changed-note
          [show]="state.revisions.mayDiffer()"
          [comparing]="state.revisions.comparing()"
          what="This activation or one of its packs"
          [list]="listFrame"
          listName="Effective artefacts"
          (again)="state.reloadAll()"
        />
        <app-charter-view-frame
          #list
          [view]="state.effective.view()"
          emptyMessage="Charter lists no artefact for this choice."
          refusedContext="Charter refused to read the effective set"
          (retry)="state.effective.reload()"
        >
          @if (state.effective.view().data?.length) {
            <app-effective-table
              [activationId]="activationId()"
              [items]="state.effective.view().data ?? []"
              [editable]="state.etag() !== null"
              [disabled]="!state.canWrite()"
              [selected]="state.selectedKeys()"
              [excluded]="state.excludedKeys()"
              (intent)="act($event)"
            />
          } @else {
            <p class="text-muted-foreground text-sm">Charter has listed nothing so far, and has more.</p>
          }
          <app-later-page
            [view]="state.effective.moreView()"
            [hasMore]="state.effective.hasMore()"
            [startsOver]="state.effective.startsOver()"
            possibleReason="The activation or one of its packs may have changed."
            [firstNew]="firstNew"
            (more)="state.effective.loadMore()"
          />
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="packs" class="mt-4 flex flex-col gap-6">
        <section aria-labelledby="closure-heading">
          <h2 id="closure-heading" class="mb-2 text-sm font-semibold">The closure, as Charter lists it</h2>
          <app-charter-view-frame [view]="state.packs.view()" emptyMessage="This activation's closure holds no pack." (retry)="state.packs.reload()">
            <app-offering-table [packs]="state.packs.view().data?.packs ?? []" />
          </app-charter-view-frame>
        </section>
        <section aria-labelledby="roots-heading">
          <h2 id="roots-heading" class="mb-2 text-sm font-semibold">The packs it builds on</h2>
          <p class="text-muted-foreground mb-2 text-xs">
            Changing these replaces the activation's document with the same document over other packs. It needs a token with activation:compose.
          </p>
          <!-- The chooser stays while there are stored packs, whatever a read answers: a failed read must not destroy it, and an unsaved choice with it. The frames only hide it. -->
          <app-charter-view-frame [view]="state.activation.view()" refusedContext="Charter refused to read the activation" (retry)="state.activation.reload()">
            <app-charter-view-frame
              [view]="state.activation.view().refreshing ? { ...state.offering.view(), refreshing: false } : state.offering.view()"
              refusedContext="Charter refused to read the offering"
              (retry)="state.offering.reload()"
            >
              @if (state.offering.view().data; as offering) {
                @if (offering.refusedClosures?.length) {
                  <app-refused-closures class="mb-4" [headingLevel]="3" [closures]="offering.refusedClosures!" />
                } @else if (!offering.packs.length) {
                  <app-empty-state class="mb-4" message="Charter holds no packs to build on yet." />
                }
              }
              @if (state.offering.view().data?.packs?.length || state.rootPackIds().length) {
                <app-pack-chooser
                  [packs]="state.offering.view().data?.packs ?? []"
                  [initial]="state.rootPackIds()"
                  legend="Build on"
                  submitLabel="Save packs"
                  [disabled]="!state.canWrite() || !!state.activation.view().refreshing"
                  (choose)="act({ type: 'setPacks', packIds: $event })"
                />
              }
            </app-charter-view-frame>
          </app-charter-view-frame>
        </section>
      </div>

      <div hlmTabsContent="presets" class="mt-4">
        <p class="text-muted-foreground mb-3 text-sm">
          A preset adds its members to what the activation selects. Which preset suits is the pack authors' call; Charter applies what you choose.
        </p>
        <app-charter-view-frame [view]="state.presets.view()" emptyMessage="No pack of this activation declares a preset." refusedContext="Charter refused to list this activation's packs" (retry)="state.presets.reload()">
          <app-preset-apply
            [groups]="state.presets.view().data ?? []"
            [disabled]="!state.canWrite()"
            (apply)="act({ type: 'applyPreset', presetId: $event.presetId, force: $event.force, replace: $event.replace })"
          />
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="tensions" class="mt-4">
        <app-charter-view-frame [view]="state.tensions.view()" refusedContext="Charter refused to report tensions" (retry)="state.tensions.reload()">
          @if (state.tensions.view().data; as t) {
            <app-tensions-report [report]="t" />
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="skipped" class="mt-4">
        <app-charter-view-frame [view]="state.skipped.view()" refusedContext="Charter refused to report what it skipped" (retry)="state.skipped.reload()">
          @if (state.skipped.view().data; as s) {
            <app-skipped-report [report]="s" />
          }
        </app-charter-view-frame>
      </div>

      <div hlmTabsContent="document" class="mt-4">
        <p class="text-muted-foreground mb-2 text-sm">The activation's stored document, as Charter answers it.</p>
        <app-charter-view-frame [view]="state.activation.view()" refusedContext="Charter refused to read the activation" (retry)="state.activation.reload()">
          <app-structured-value [value]="state.activation.view().data?.config" />
        </app-charter-view-frame>
      </div>
    </hlm-tabs>
  `,
})
export class ActivationPage {
  readonly activationId = input.required<string>();
  protected readonly state = inject(ActivationState);
  private readonly router = inject(Router);
  protected readonly confirmDelete = signal(false);
  /** What the confirmation names when the activation was not read. Kept as shown, so that no other revision is sent. */
  protected readonly deleteTarget = signal<ListedTarget | null>(null);

  private readonly list = viewChild.required<string, ElementRef<HTMLElement>>('list', { read: ElementRef });
  protected readonly listFrame = () => this.list().nativeElement;
  private readonly table = viewChild(EffectiveTable);
  protected readonly firstNew = () => this.table()?.linkIn(this.state.effective.lastPageStart());

  constructor() {
    effect(() => this.state.select(this.activationId()));
    // A confirmation is for the activation it was opened for.
    effect(() => {
      this.activationId();
      this.confirmDelete.set(false);
    });
    effect(() => {
      const target = this.deleteTarget();
      if (target && target.activationId !== this.state.unreadId()) this.confirmDelete.set(false);
    });
    // What the notice asks for is done, by whichever button.
    effect(() => {
      if (this.state.staleReread()) untracked(() => this.closeNotice());
    });
    // A notice told as read since offers no "Read it again"; the focus on it goes to "Dismiss".
    const readSince = computed(() => !!this.state.notice()?.readSince);
    effect(() => {
      if (readSince()) untracked(() => this.keepFocusInNotice());
    });
  }

  protected askDelete(): void {
    this.deleteTarget.set(this.state.listedTarget());
    this.confirmDelete.set(true);
  }

  protected async deleteConfirmed(): Promise<void> {
    const target = this.deleteTarget();
    if (!target) return this.act({ type: 'delete' });
    await this.leaveIfDeleted(this.state.deleteListed(target));
  }

  protected async act(intent: ActivationIntent): Promise<void> {
    await this.leaveIfDeleted(this.state.perform(intent));
  }

  /**
   * Goes to the list after a done delete, unless the person has gone on to another activation or is on their way to
   * another page. The address says so before the state does, which follows when the page is drawn.
   */
  private async leaveIfDeleted(answer: Promise<ActivationOutcome | null>): Promise<void> {
    const id = this.activationId();
    const outcome = await answer;
    if (outcome?.kind !== 'changed' || !outcome.deleted) return;
    if (id === this.activationId() && !this.router.currentNavigation()) await this.router.navigate(['/activations']);
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** A button of the notice goes with it. Its focus goes to the chosen tab, the first control below. */
  protected closeNotice(): void {
    const notice = this.host.querySelector<HTMLElement>('app-write-outcome');
    if (notice) {
      handFocusOn(notice, this.injector, 'read', (_, lost) => {
        // The page scrolls to it if needed: a long notice can leave it out of sight.
        if (lost) this.host.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
      });
    }
    this.state.outcome.set(null);
  }

  /** A button of the notice goes while the notice stays. Its focus goes to the notice's "Dismiss". */
  private keepFocusInNotice(): void {
    const notice = this.host.querySelector<HTMLElement>('app-write-outcome');
    if (!notice) return;
    handFocusOn(notice, this.injector, 'read', (_, lost) => {
      if (lost) Array.from(notice.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Dismiss')?.focus();
    });
  }
}
