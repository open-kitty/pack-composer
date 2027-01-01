import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';

import { CharterViewFrame, OfferingTable, RefusedClosures } from '../organisms';
// Not from the index: every page loads what the index holds.
import { PackPicture } from '../organisms/pack-picture';
import { OfferingState } from '../state';
import { focusHeading } from './focus-heading';

/** The offering: every pack Charter holds, as a list in its order or as a picture of what depends on what. */
@Component({
  selector: 'app-offering-page',
  imports: [CharterViewFrame, OfferingTable, PackPicture, RefusedClosures, RouterLink],
  providers: [OfferingState],
  host: {
    class: 'flex flex-col gap-4',
  },
  styles: `
    nav {
      display: inline-flex;
      flex-wrap: wrap;
      padding: 3px;
      border-radius: var(--radius);
      background: var(--muted);
    }
    nav a {
      padding: 0.125rem 0.75rem;
      border-radius: var(--radius-md);
      color: var(--muted-foreground);
    }
    nav a[aria-current] {
      background: var(--background);
      color: var(--foreground);
      box-shadow: 0 1px 2px rgb(0 0 0 / 15%);
    }
    /* A person's own colours replace the background and take away the shadow. */
    @media (forced-colors: active) {
      nav a[aria-current] {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
    }
  `,
  template: `
    <header>
      <h1 #title tabindex="-1" class="text-2xl font-semibold tracking-tight outline-none">
        Offering
      </h1>
      <p class="text-muted-foreground text-sm">
        The packs Charter holds{{ picture() ? '' : ', in the order it lists them' }}. Being on offer
        adopts nothing: an activation puts a pack in force only when it names it.
      </p>
    </header>
    <app-charter-view-frame
      [view]="state.offering.view()"
      emptyMessage="Charter holds no packs yet. Register one, or place packs in Charter's configuration root."
      refusedContext="Charter refused to read the offering"
      (retry)="state.offering.reload()"
    >
      @if (state.offering.view().data; as offering) {
        @if (offering.refusedClosures?.length) {
          <app-refused-closures class="mb-4" [closures]="offering.refusedClosures!" />
        }
        <nav aria-label="How the packs are shown" class="mb-4 text-sm font-medium">
          <a [routerLink]="[]" [attr.aria-current]="picture() ? null : 'true'">List</a>
          <a
            [routerLink]="[]"
            [queryParams]="{ view: 'picture' }"
            [attr.aria-current]="picture() ? 'true' : null"
            >Picture</a
          >
        </nav>
        @if (picture()) {
          @if (offering.packs.length) {
            <p class="text-muted-foreground mb-4 text-sm">
              A pack stands to the right of every pack it depends on. A line runs from a pack to
              each pack that needs it. Choose a pack to see in words what it depends on and what
              needs it. A pack can also build on a parent pack. Charter's offering does not name
              parents, or what a refused pack depends on, so the picture does not show them.
            </p>
          }
          <app-pack-picture [packs]="offering.packs" [chosen]="chosen()" [refused]="refused()" />
        } @else {
          <app-offering-table [packs]="offering.packs" />
        }
        <p class="text-muted-foreground mt-2 text-xs">
          Charter does not merge the offering yet; what is in force is read per activation.
        </p>
      }
    </app-charter-view-frame>
  `,
})
export class OfferingPage {
  /** `picture`, or anything else for the list. */
  readonly view = input<string>();
  /** The pack chosen in the picture. */
  readonly pack = input<string>();

  protected readonly state = inject(OfferingState);
  private readonly router = inject(Router);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly shown = viewChild(PackPicture);

  protected readonly picture = computed(() => this.view() === 'picture');
  protected readonly refused = computed(() =>
    (this.state.offering.view().data?.refusedClosures ?? []).map((closure) => closure.root),
  );
  protected readonly chosen = computed(() => (this.picture() && this.pack()) || undefined);

  /** A navigation whose heading did not get the focus yet: whether it was Back, and what had the focus then. */
  private readonly landing = signal<{ back: boolean; from: Element | null } | null>(null);

  constructor() {
    // On the first load of the document the shell makes the page after the navigation has ended.
    // So nothing here runs, and the focus stays where the browser puts it.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        const back = this.router.lastSuccessfulNavigation()?.trigger === 'popstate';
        this.landing.set({ back, from: document.activeElement });
      });
    afterRenderEffect(() => this.land());
  }

  /**
   * Gives the focus to the heading of the chosen pack, or on Back to no pack to
   * that of the page. The links that switch between list and picture keep it.
   */
  private land(): void {
    const landing = this.landing();
    if (!landing) return;
    const chosen = this.chosen();
    const heading = chosen ? this.shown()?.heading() : undefined;
    // The panel comes with the offering, which is read anew after the page of a pack.
    if (chosen && !heading && this.state.offering.view().status === 'loading') return;

    this.landing.set(null);
    const focused = document.activeElement;
    const moved = focused !== document.body && focused !== landing.from;
    if (moved || (!chosen && !landing.back)) return;
    focusHeading((heading ?? this.title()).nativeElement);
  }
}
