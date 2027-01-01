import { Component, DestroyRef, ElementRef, afterRenderEffect, computed, inject, input, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { DraftBar } from '../organisms/draft-bar';
import { DraftFileList } from '../organisms/draft-file-list';
import { DraftTextField } from '../organisms/draft-text-field';
import { DISCARD, DraftState } from '../state/draft.state';

/** The files of the draft, one of them open as text. */
@Component({
  selector: 'app-draft-content-page',
  imports: [DraftBar, DraftFileList, DraftTextField, RouterLink],
  host: { class: 'flex flex-col gap-4' },
  template: `
    @if (state.draft(); as draft) {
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
      @if (state.refused(); as r) {
        <p class="border-destructive/40 bg-destructive/5 rounded-md border p-3 text-sm">
          <span class="font-mono break-all">{{ r.name }}</span> was not opened, and this draft stays.
          <a class="underline underline-offset-4" routerLink="/drafts">See why</a>
        </p>
      }
      @if (!state.hasPackFile()) {
        <p class="border-caution-border bg-caution-surface rounded-md border p-3 text-sm">
          There is no <span class="font-mono">pack.yaml</span> at the top of this archive, so it may be no pack, or be packed one folder too deep.
        </p>
      }
      @if (draft.emptyFolders.length) {
        <p class="border-caution-border bg-caution-surface rounded-md border p-3 text-sm">
          A draft holds files, so folders without one are not in a saved file:
          <span class="font-mono break-all">{{ draft.emptyFolders.slice(0, 10).join(', ') }}</span>
          @if (draft.emptyFolders.length > 10) {
            and {{ draft.emptyFolders.length - 10 }} more
          }
        </p>
      }
      @if (draft.beside.length) {
        <p class="border-caution-border bg-caution-surface rounded-md border p-3 text-sm">
          macOS put this beside the pack's folder. It is no part of the pack and not in a saved file:
          <span class="font-mono break-all">{{ draft.beside.slice(0, 10).join(', ') }}</span>
          @if (draft.beside.length > 10) {
            and {{ draft.beside.length - 10 }} more
          }
        </p>
      }
      <div class="grid gap-5 md:grid-cols-[17rem_minmax(0,1fr)]">
        <app-draft-file-list
          class="md:max-h-[80vh] md:overflow-y-auto"
          [groups]="state.groups()"
          [current]="shown()?.path ?? null"
          (choose)="choose($event)"
          (again)="focusFile()"
        />
        @if (shown(); as f) {
          <section class="flex min-w-0 flex-col gap-3" aria-labelledby="draft-file">
            <h2 #fileHeading id="draft-file" tabindex="-1" class="scroll-mt-20 font-mono text-lg font-semibold break-all outline-none">{{ f.path }}</h2>
            @if (f.isManifest) {
              <p class="text-sm">
                It lists the checksums of the pack's files and is not written by hand.
                {{ state.withoutManifest() ? 'Files have changed, so it no longer fits and is left out when you save.' : 'It is kept as long as you change nothing, and left out after that.' }}
              </p>
            } @else if (f.changed) {
              <p class="text-muted-foreground text-sm">Changed since you opened it.</p>
            }
            <!-- Made anew for each file and each draft, so that undo never brings back the text of another. -->
            @for (place of [state.nth() + ' ' + f.path]; track place) {
              @if (f.text !== null) {
                <app-draft-text-field [path]="f.path" [text]="f.text" [readOnly]="f.isManifest" (edited)="state.edit(f.path, $event)" />
              } @else {
                <p class="text-sm">This file is {{ f.tooLarge ? 'too large to change here' : 'not text' }}. It has {{ f.size.toLocaleString('en') }} bytes and stays as it is.</p>
              }
            }
          </section>
        } @else {
          <section aria-labelledby="draft-file">
            <h2 #fileHeading id="draft-file" tabindex="-1" class="scroll-mt-20 text-lg font-semibold outline-none">Not in this draft</h2>
            <p class="text-sm">The draft has no file <span class="font-mono break-all">{{ file() }}</span>. Choose one from the list.</p>
          </section>
        }
      </div>
    } @else {
      <h1 #none tabindex="-1" class="scroll-mt-20 text-2xl font-semibold tracking-tight outline-none">There is no draft in this tab</h1>
      <p class="text-sm">
        A draft is gone once the page is reloaded or closed. If you saved it as a file, you can
        <a class="underline underline-offset-4" routerLink="/drafts">open that file</a>.
      </p>
    }
  `,
})
export class DraftContentPage {
  protected readonly state = inject(DraftState);
  private readonly router = inject(Router);

  /** The file to show, from the address. */
  readonly file = input<string>();

  private readonly bar = viewChild(DraftBar);
  private readonly none = viewChild<ElementRef<HTMLElement>>('none');
  private readonly fileHeading = viewChild<ElementRef<HTMLElement>>('fileHeading');

  protected readonly shown = computed(() => this.state.file(this.file()));

  /** The draft whose heading had the focus last; another can take its place while this page is open. */
  private arrivedAt: number | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.state.news.set(''));
    afterRenderEffect(() => {
      this.file();
      const nth = this.state.nth();
      untracked(() => {
        if (this.arrivedAt !== nth) {
          this.bar()?.focusHeading();
          this.none()?.nativeElement.focus();
        } else this.focusFile();
        this.arrivedAt = nth;
      });
    });
  }

  protected focusFile(): void {
    this.fileHeading()?.nativeElement.focus();
  }

  protected choose(path: string): void {
    if (path === this.shown()?.path) this.focusFile();
    else void this.router.navigate(['/drafts/content'], { queryParams: { file: path } });
  }

  /** The page it leads to does it, so that this one never shows a draft that is gone. */
  protected discard(): void {
    void this.router.navigate(['/drafts'], { info: DISCARD });
  }
}
