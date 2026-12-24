import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ToneBadge, type Tone } from '../ui/tone-badge';
import { ConnectionState } from '../features/charter/state/connection.state';
import { ThemeSelector } from './theme-selector';

const NAV_LINK =
  'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring rounded-md px-3 py-1.5 text-sm font-medium outline-none focus-visible:ring-2';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeSelector, ToneBadge],
  host: {
    class: 'flex min-h-dvh flex-col bg-background text-foreground',
  },
  template: `
    <header class="border-border bg-background sticky top-0 z-40 w-full border-b">
      <div class="mx-auto flex h-14 w-full max-w-7xl items-center gap-6 px-4">
        <a
          routerLink="/"
          class="text-foreground focus-visible:ring-ring rounded-md text-base font-semibold tracking-tight outline-none focus-visible:ring-2"
        >
          Pack Composer
        </a>

        <nav aria-label="Primary" class="flex flex-1 items-center gap-1">
          <a routerLink="/" routerLinkActive="bg-muted text-foreground" [routerLinkActiveOptions]="{ exact: true }" [class]="navLink">Connection</a>
          <a routerLink="/packs" routerLinkActive="bg-muted text-foreground" [class]="navLink">Offering</a>
          <a routerLink="/activations" routerLinkActive="bg-muted text-foreground" [class]="navLink">Activations</a>
          <a routerLink="/register" routerLinkActive="bg-muted text-foreground" [class]="navLink">Register</a>
        </nav>

        <a routerLink="/" aria-label="Connection status" class="inline-flex">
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
