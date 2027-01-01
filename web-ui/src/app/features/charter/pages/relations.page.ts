import { Location } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { filter } from 'rxjs';

import { AppBreadcrumb } from '../../../ui';
import { CharterViewFrame, handFocusOn } from '../organisms';
// Not from the index: every page loads what the index holds.
import { NodeList } from '../organisms/node-list';
import { NodeRelationsView } from '../organisms/node-relations';
import { TitlesNotice } from '../organisms/titles-notice';
import { EffectiveArtifactState, relationsTitle, type CharterView } from '../state';
import { nodeAt, nodesByKind, relationsOf } from '../state/relations';
import { RelationsState } from '../state/relations.state';
import { titleOf } from './artifact.page';
import { focusHeading } from './focus-heading';

interface MissingTitles {
  partly: boolean;
  why: CharterView<unknown>;
}

/**
 * The relations among what is in force under an activation: one node with
 * everything that points at it and that it points at, or, when the address
 * names none, the list to choose one from.
 */
@Component({
  selector: 'app-relations-page',
  imports: [
    AppBreadcrumb,
    CharterViewFrame,
    HlmButtonImports,
    NodeList,
    NodeRelationsView,
    RouterLink,
    TitlesNotice,
  ],
  providers: [RelationsState, EffectiveArtifactState],
  host: {
    class: 'flex flex-col gap-4',
  },
  template: `
    <app-breadcrumb
      class="[&_a]:py-0.5"
      [items]="[
        { label: 'Activations', routerLink: ['/activations'] },
        { label: activationId(), routerLink: ['/activations', activationId()] },
        { label: 'Relations' },
      ]"
    />

    <header class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <!-- A new element for each address, so that a screen reader says it again. -->
        @for (named of [{ address: address(), title: title() }]; track named.address) {
          <h1
            #heading
            tabindex="-1"
            class="text-2xl font-semibold tracking-tight outline-none [overflow-wrap:anywhere]"
          >
            {{ named.title }}
          </h1>
        }
        @if (graph(); as g) {
          @if (g.nodes.length) {
            <p class="text-muted-foreground mt-1 text-sm [overflow-wrap:anywhere]">
              {{ g.nodes.length }}
              {{ g.nodes.length === 1 ? 'artefact or step' : 'artefacts and steps' }} in force under
              <span class="font-mono text-xs">{{ activationId() }}</span
              >, with {{ g.edges.length }} {{ g.edges.length === 1 ? 'relation' : 'relations'
              }}{{ g.nodes.length === 1 ? '' : ' among them' }}.
              @if (state.titlesStatus() === 'reading') {
                The titles of directives are being read.
              }
            </p>
          }
          <dl class="text-muted-foreground mt-1 fact-list gap-y-0.5 text-xs">
            <dt>Revision</dt>
            <dd class="font-mono break-all">{{ g.revision }}</dd>
            <dt>Governance fingerprint</dt>
            <dd class="font-mono break-all">{{ g.governanceFingerprint }}</dd>
          </dl>
        }
      </div>
      <div class="flex flex-wrap gap-2">
        @if (address() !== list) {
          <a hlmBtn variant="outline" size="sm" [routerLink]="[]">All in force</a>
        }
        <button hlmBtn variant="outline" size="sm" type="button" (click)="state.readAgain()">
          Read again
        </button>
      </div>
    </header>

    <!-- Stands here empty from the start: only what is written into it later is read out. -->
    <div aria-live="polite" class="flex flex-col gap-2 empty:-mt-4">
      @if (missingTitles(); as missing) {
        <app-titles-notice
          [partly]="missing.partly"
          [why]="missing.why"
          [reading]="state.titlesStatus() === 'reading'"
          (readAgain)="state.readTitlesAgain()"
        />
      }
      @if (state.graphIncomplete()) {
        <p class="border-caution-border bg-caution-surface rounded-md border p-3 text-sm">
          Charter says that its answer is not complete, so artefacts and relations may be missing
          here.
        </p>
      }
      @if (state.differentMoments()) {
        <div
          class="border-caution-border bg-caution-surface flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm"
        >
          <p>Charter changed between the answers on this page, so they may not match.</p>
          &ngsp;<button
            hlmBtn
            variant="outline"
            size="sm"
            type="button"
            (click)="state.readAgain()"
          >
            Read again
          </button>
        </div>
      }
    </div>

    <app-charter-view-frame
      loadingLabel="Reading the relations"
      emptyMessage="Charter lists nothing in force under this activation."
      refusedContext="Charter refused to read the relations"
      [view]="state.graph.view()"
      (retry)="state.graph.reload()"
    >
      @if (address() === list) {
        <app-node-list
          [groups]="kinds()"
          [find]="find()"
          [opened]="opened()"
          [titlesStatus]="state.titlesStatus()"
          [incomplete]="state.graphIncomplete()"
          (findChange)="keep({ find: $event })"
          (openKind)="keep({ opened: [...opened(), $event] })"
        />
      } @else if (relations(); as related) {
        <app-node-relations
          [activationId]="activationId()"
          [relations]="related"
          [title]="artifactTitle()"
          [artifact]="artifact.effective.view().data"
          [reading]="artifactReading()"
          (retry)="artifact.readAgain()"
        />
      } @else {
        <div class="border-border flex flex-col items-center gap-2 rounded-md border p-6 text-sm">
          <p class="text-center [overflow-wrap:anywhere]">
            @let shown = node() || named().join(' ') || address();
            @if (!node() && named().length === 2) {
              <!-- An artefact is found by the node's link; the graph may list it without one. -->
              Charter's graph of this activation has no link to
              <span class="font-mono">{{ shown }}</span
              >, so its relations cannot be shown from here. It may still be in the list of all in
              force.
            } @else {
              Charter's graph of this activation does not list
              <span class="font-mono">{{ shown }}</span
              >.
            }
          </p>
          @if (!node() && named().length === 2) {
            <a
              class="inline-flex min-h-6 items-center underline underline-offset-4"
              [routerLink]="['/activations', activationId(), named()[0], named()[1]]"
              >Back to the artefact</a
            >
          }
          <a class="inline-flex min-h-6 items-center underline underline-offset-4" [routerLink]="[]"
            >All in force</a
          >
        </div>
      }
    </app-charter-view-frame>
  `,
})
export class RelationsPage {
  readonly activationId = input.required<string>();
  /** The URN of the node to show. */
  readonly node = input<string>();
  /** The node to show, as `{kind}/{artifactId}`: the way the page of its artefact names it. */
  readonly artifactAddress = input<string>(undefined, { alias: 'artifact' });

  protected readonly state = inject(RelationsState);
  protected readonly artifact = inject(EffectiveArtifactState);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly list = '';
  /** What the address names; empty for the list. */
  protected readonly address = computed(() => this.node() || this.artifactAddress() || this.list);
  protected readonly title = computed(() =>
    relationsTitle({ node: this.node(), artifact: this.artifactAddress() }),
  );
  /** Kind and id of the artefact the address names, split at the first slash: an id may hold more. */
  protected readonly named = computed(() => {
    const [, ...parts] = /^([^/]+)\/(.+)$/.exec(this.artifactAddress() ?? '') ?? [];
    return parts;
  });

  protected readonly graph = computed(() => this.state.graph.view().data);
  protected readonly kinds = computed(() => {
    const graph = this.graph();
    return graph ? nodesByKind(graph, this.state.titles()) : [];
  });
  private readonly urn = computed(() => {
    const graph = this.graph();
    const [kind, id] = this.named();
    return this.node() || (graph && id ? nodeAt(graph, kind, id)?.urn : undefined);
  });
  protected readonly relations = computed(() => {
    const graph = this.graph();
    const urn = this.urn();
    return graph && urn ? relationsOf(graph, urn, this.state.titles()) : undefined;
  });

  protected readonly artifactTitle = computed(
    // A directive has the title it has in the lists, so that it does not change when its body arrives.
    () => this.relations()?.node.title ?? titleOf(this.artifact.body.view().data),
  );
  /** The artefact and then its body, as one reading; null for a node without an artefact. */
  protected readonly artifactReading = computed<CharterView<unknown> | null>(() => {
    if (!this.state.artifactChosen()) return null;
    const effective = this.artifact.effective.view();
    // Without a pack there is no body to wait for.
    if (!effective.data?.packId) return effective;
    const body = this.artifact.body.view();
    // The body can be in before the artefact it belongs to is read again.
    return effective.refreshing && body.status !== 'loading' ? { ...body, refreshing: true } : body;
  });

  /** Why titles are missing. While they are read again, what was last known. */
  protected readonly missingTitles = linkedSignal<MissingTitles | null, MissingTitles | null>({
    source: () => {
      const why = this.graph() ? this.state.titlesProblem() : null;
      return why && { why, partly: this.state.titlesStatus() === 'partly' };
    },
    computation: (now, before) =>
      now ?? (this.state.titlesStatus() === 'reading' ? (before?.value ?? null) : null),
  });

  protected readonly find = signal('');
  protected readonly opened = signal<readonly string[]>([]);

  constructor() {
    effect(() => this.state.select(this.activationId()));
    effect(() => this.state.choose(this.urn()));
    effect(() => this.followFocus());
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.readList();
        afterNextRender(() => this.focusHeading(), { injector: this.injector });
      });
    // On the first load of the document the shell makes the page after the navigation has ended.
    // So nothing above runs, and the focus stays where the browser puts it.
    this.readList();
  }

  /**
   * Keeps what the person did to the list with this entry of the history: the
   * text in its address, the opened kinds in its state. No navigation, so
   * nothing is read, no entry is added and the focus stays.
   */
  protected keep({ find = this.find(), opened = this.opened() }): void {
    this.find.set(find);
    this.opened.set(opened);
    const url = this.router.createUrlTree(['/activations', this.activationId(), 'relations'], {
      queryParams: { find: find || null },
    });
    try {
      this.location.replaceState(this.router.serializeUrl(url), '', {
        ...(this.location.getState() as object | null),
        opened,
      });
    } catch {
      // Safari refuses too many changes in a short time. The list goes on; the next change that is
      // let through brings the address up to date.
    }
  }

  /**
   * The list follows the address of every navigation. An input would not do:
   * the router does not know the typed text, so it sees no change when a link
   * leads to the list without it.
   */
  private readList(): void {
    this.find.set(this.router.parseUrl(this.location.path()).queryParamMap.get('find') ?? '');
    const { opened } = (this.location.getState() ?? {}) as { opened?: unknown };
    this.opened.set(Array.isArray(opened) ? opened : []);
  }

  /** An answer can take away the button that asked for it. The heading takes the focus over then. */
  private followFocus(): void {
    this.state.graph.view();
    this.missingTitles();
    this.state.differentMoments();
    this.artifactReading();
    // Before a section does: the heading also says which relations these are.
    handFocusOn(this.host, this.injector, 'mixedReadWrite', (_, lost) => {
      if (lost) this.focusHeading();
    });
  }

  private focusHeading(): void {
    focusHeading(this.heading().nativeElement);
  }
}
