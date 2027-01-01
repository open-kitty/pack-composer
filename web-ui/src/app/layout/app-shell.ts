import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ToneBadge, type Tone } from '../ui/tone-badge';
import { ConnectionState } from '../features/charter/state/connection.state';
import { UnsavedDraft } from '../features/charter/state/unsaved-draft';
import { ThemeSelector } from './theme-selector';

const NAV_LINK =
  'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring rounded-md px-2 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 @min-[50rem]:px-3';

// From 47rem the bar is one row and stays, also in a 768px window with a scrollbar: the longest status needs 46.7rem
// with tight links, and 49.2rem with the room they have from 50rem on. Below, it wraps and scrolls away.
// Change every 47rem together, and scroll-padding-top in styles.css
// with the height (h-14). Measured with @container, because its rem follows enlarged text.
@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeSelector, ToneBadge],
  host: {
    class: '@container flex min-h-dvh flex-col bg-background text-foreground',
  },
  template: `
    <header class="border-border bg-background top-0 z-40 w-full border-b @min-[47rem]:sticky">
      <div class="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 @min-[47rem]:h-14 @min-[47rem]:flex-nowrap">
        <a
          routerLink="/"
          class="text-foreground focus-visible:ring-ring rounded-md text-base font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          Pack Composer
        </a>

        <nav aria-label="Primary" class="-mx-2 flex flex-auto flex-wrap items-center gap-1 @min-[47rem]:mx-0 @min-[47rem]:flex-nowrap">
          <a routerLink="/" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }" [class]="navLink">Connection</a>
          <a routerLink="/packs" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [class]="navLink">Offering</a>
          <a routerLink="/activations" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [class]="navLink">Activations</a>
          <a routerLink="/drafts" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" class="relative" [class]="navLink">
            Drafts
            @if (unsavedDraft()) {
              <!-- A border, because forced colours take a background away. It takes no room in the bar. -->
              <span aria-hidden="true" class="absolute top-1 right-px size-0 rounded-full border-[3px] border-current"></span>
              <span class="sr-only">(unsaved changes)</span>
            }
          </a>
          <a routerLink="/register" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [class]="navLink">Register</a>
        </nav>

        <a routerLink="/" [attr.aria-label]="'Connection status: ' + statusLabel()" class="inline-flex">
          <app-tone-badge [label]="statusLabel()" [tone]="statusTone()" />
        </a>
        <app-theme-selector />
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
      <router-outlet />
    </main>
  `,
})
export class AppShell {
  private readonly connection = inject(ConnectionState);
  protected readonly navLink = NAV_LINK;
  protected readonly unsavedDraft = inject(UnsavedDraft).any.asReadonly();

  protected readonly statusLabel = computed(() => {
    const s = this.connection.summary();
    const v = this.connection.contractVersion();
    return s === 'connected' && v ? `Charter ${v}` : `Charter ${s}`;
  });
  protected readonly statusTone = computed<Tone>(() => {
    switch (this.connection.summary()) {
      case 'connected':
        return this.connection.contractMatches() ? 'positive' : 'caution';
      case 'connecting':
        return 'neutral';
      default:
        return 'negative';
    }
  });
}
