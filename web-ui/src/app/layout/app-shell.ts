import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ToneBadge, type Tone } from '../ui/tone-badge';
import { ConnectionState } from '../features/charter/state/connection.state';
import { ThemeSelector } from './theme-selector';

const NAV_LINK =
  'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring rounded-md px-2 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 @min-[46rem]:px-3';

// From 46rem the bar is one row and stays: the longest status needs 45.2rem, and a 768px window with a scrollbar
// has 47rem. Below, it wraps and scrolls away. Change every 46rem together, and scroll-padding-top in styles.css
// with the height (h-14). Measured with @container, because its rem follows enlarged text.
@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeSelector, ToneBadge],
  host: {
    class: '@container flex min-h-dvh flex-col bg-background text-foreground',
  },
  template: `
    <header class="border-border bg-background top-0 z-40 w-full border-b @min-[46rem]:sticky">
      <div class="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 @min-[46rem]:h-14 @min-[46rem]:flex-nowrap">
        <a
          routerLink="/"
          class="text-foreground focus-visible:ring-ring rounded-md text-base font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          Pack Composer
        </a>

        <nav aria-label="Primary" class="-mx-2 flex flex-auto flex-wrap items-center gap-1 @min-[46rem]:mx-0 @min-[46rem]:flex-nowrap">
          <a routerLink="/" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }" [class]="navLink">Connection</a>
          <a routerLink="/packs" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [class]="navLink">Offering</a>
          <a routerLink="/activations" routerLinkActive="bg-muted text-foreground" ariaCurrentWhenActive="page" [class]="navLink">Activations</a>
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
