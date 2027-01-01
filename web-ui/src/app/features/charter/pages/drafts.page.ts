import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, Injector, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import { ConfirmDialog } from '../../../ui';
import { DraftBar, lossOf } from '../organisms/draft-bar';
import { DISCARD, DraftState } from '../state/draft.state';

/** How many refused entries are named one by one. */
const NAMED = 10;

/** Open a pack from a file as a draft, or go on with the one that is open. */
@Component({
  selector: 'app-drafts-page',
  imports: [ConfirmDialog, DraftBar, HlmButtonImports, RouterLink],
  host: { class: 'flex flex-col gap-6' },
  template: `
    @if (state.draft(); as draft) {
      <div class="flex flex-col gap-3">
        <app-draft-bar
          [draft]="draft"
          [changed]="state.changed()"
          [unsaved]="state.unsaved()"
          [doubt]="state.doubt()"
          [busy]="state.busy() !== null"
          [news]="state.news()"
          [notSaved]="state.notSaved()"
          [telling]="state.telling()"
          (hidden)="state.telling.set(false)"
          (confirmed)="state.confirmFile()"
          (save)="state.handOver()"
          (discard)="discard()"
        />
        <a hlmBtn class="h-auto min-h-8 max-w-full self-start py-1 text-center whitespace-normal" routerLink="/drafts/content">Go on with this draft</a>
      </div>
    } @else {
      <header>
        <h1 #heading tabindex="-1" class="scroll-mt-20 text-2xl font-semibold tracking-tight outline-none">Drafts</h1>
        <p class="text-muted-foreground max-w-3xl text-sm">
          Open a pack from a file, change it here, and save it as a file again. The draft lives only in this browser tab: nothing
          of it is sent to Charter or kept anywhere, and closing or reloading the tab loses what you have not saved.
        </p>
      </header>
      <p class="sr-only" role="status">{{ state.news() }}</p>
    }

    <section class="border-border bg-card flex max-w-3xl flex-col gap-3 rounded-lg border p-5" aria-labelledby="open-pack">
      <h2 id="open-pack" class="text-base font-semibold">{{ state.draft() ? 'Open another pack' : 'Open a pack from a file' }}</h2>

      @if (state.refused(); as r) {
        <div #refusal tabindex="-1" role="group" aria-labelledby="not-opened" class="scroll-mt-20 border-destructive/40 bg-destructive/5 focus-visible:ring-ring rounded-md border p-3 text-sm outline-none focus-visible:ring-2">
          <h3 id="not-opened" class="text-destructive font-semibold"><span class="font-mono break-all">{{ r.name }}</span> was not opened</h3>
          <ul class="mt-1 flex flex-col gap-1">
            @for (p of r.problems.slice(0, named); track $index) {
              <li>
                @if (p.entry !== null) {
                  <span class="font-mono break-all">{{ p.entry }}</span>:
                }
                {{ p.reason }}
              </li>
            }
          </ul>
          @if (r.problems.length > named) {
            <p class="mt-1">And {{ r.problems.length - named }} more.</p>
          }
          <p class="mt-2">A pack is opened whole or not at all, so that nothing is left out unseen.</p>
        </div>
      }

      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">Pack archive (.tar.gz)</span>
        <input #field type="file" class="file:border-input file:bg-background hover:file:bg-muted focus-visible:ring-ring max-w-full rounded-md text-sm outline-none file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-solid file:px-3 file:py-1.5 file:font-medium focus-visible:ring-2" accept=".tar.gz,.tgz,application/gzip" [disabled]="state.busy() !== null" (change)="pick(field)" />
      </label>
      @if (state.busy() === 'opening') {
        <p class="text-sm">Opening…</p>
      }
      <div class="text-muted-foreground flex flex-col gap-2 text-sm">
        <p>
          The files are changed as text, so this is for people who know the pack format. There are no forms yet.
        </p>
        <p>
          A pack that Charter holds cannot be opened yet: Charter does not hand out a whole pack. Open the archive it was
          published as. The <a class="underline underline-offset-4" routerLink="/register">Register page</a> links those of Open Packs.
        </p>
      </div>
    </section>

    <app-confirm-dialog
      [open]="next() !== null"
      (openChange)="$event || next.set(null)"
      title="Discard the open draft?"
      [description]="'To open ' + (next()?.name ?? '') + ', the draft that is open has to go. ' + loss()"
      confirmLabel="Discard and open"
      cancelLabel="Keep it"
      confirmVariant="destructive"
      (confirmed)="open(next()!)"
    />
  `,
})
export class DraftsPage {
  protected readonly state = inject(DraftState);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly refusal = viewChild<ElementRef<HTMLElement>>('refusal');

  protected readonly named = NAMED;
  private left = false;
  /** An archive that waits for the person to give up the open draft. */
  protected readonly next = signal<File | null>(null);
  protected readonly loss = computed(() => {
    const draft = this.state.draft();
    return draft ? lossOf(draft, this.state.unsaved(), this.state.doubt()) : '';
  });

  constructor() {
    // On leaving, not on coming: an archive refused while the person was elsewhere is still to be said.
    inject(DestroyRef).onDestroy(() => {
      this.left = true;
      this.state.forgetNews();
    });
    if (this.router.currentNavigation()?.extras.info === DISCARD) this.discard();
    else if (this.state.refused()) this.focusSoon(() => this.refusal());
  }

  protected pick(field: HTMLInputElement): void {
    const file = field.files?.[0];
    // Emptied, so that the same file can be chosen again after it was mended.
    field.value = '';
    if (!file) return;
    if (this.state.draft()) this.next.set(file);
    else void this.open(file);
  }

  protected async open(file: File): Promise<void> {
    const opened = await this.state.open(file);
    // Someone who went to another page meanwhile stays there.
    if (this.left) return;
    if (opened) await this.router.navigate(['/drafts/content']);
    else this.focusSoon(() => this.refusal());
  }

  protected discard(): void {
    this.state.discard();
    this.focusSoon(() => this.heading());
  }

  private focusSoon(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }
}
