import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifact, EffectiveArtifactPage } from '../data-access/charter.models';
import {
  ok,
  unavailable,
  type Refused,
  type Result,
  type Unavailable,
} from '../data-access/result';
import { EffectiveArtifactState, type EffectiveKey } from './activation.state';
import { charterResource, viewOf, type CharterView } from './charter-view';
import { nodeAt, pageOf } from './relations';

/**
 * How far the titles of the directives are read: no directive to read one for,
 * being read, all pages in, some pages in and a later one not, or no page in.
 * With `gaps` all pages are in, but Charter calls one partial, or a title
 * belongs to no node this page can tell.
 */
export type TitlesStatus = 'none' | 'reading' | 'complete' | 'gaps' | 'partly' | 'missing';

interface TitlesKey {
  activationId: string;
  reading: number;
}

interface TitlesRead {
  pages: EffectiveArtifactPage[];
  /** Why the pages after these are missing. */
  failure?: Refused | Unavailable;
}

/** What Charter ties an answer to. An older Charter answers a mission type without both. */
type Moment = Partial<Pick<EffectiveArtifactPage, 'revision' | 'governanceFingerprint'>>;

/**
 * Charter's graph of one activation, the titles of its directives, and the
 * node looked at. The artefact of that node is read by the
 * `EffectiveArtifactState` provided beside this one.
 */
@Injectable()
export class RelationsState {
  private readonly port = inject(CharterPort);
  private readonly artifact = inject(EffectiveArtifactState);
  private readonly activationId = signal<string | undefined>(undefined);
  private readonly chosen = signal<string | undefined>(undefined);

  readonly graph = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.effectiveGraph(id),
    isEmpty: (g) => g.nodes.length === 0,
  });

  /** The artefact Charter links the chosen node to. A step has none: its link leads to its mission type. */
  private readonly artifactKey = computed<EffectiveKey | undefined>(() => {
    const activationId = this.activationId();
    const node = this.graph.view().data?.nodes.find((n) => n.urn === this.chosen());
    const page = node && pageOf(node);
    if (activationId === undefined || !page || page.step) return undefined;
    return { activationId, kind: page.kind, artifactId: page.artifactId };
  });
  /** Whether an artefact is read for the chosen node; if not, there is nothing to wait for. */
  readonly artifactChosen = computed(() => this.artifactKey() !== undefined);

  private readonly titlesReading = signal(0);
  private readonly listsDirective = computed(
    () => this.graph.view().data?.nodes.some((n) => n.kind === 'directive') ?? false,
  );
  /** Another graph answer is no new key: the titles are read once for an activation, and when asked for again. */
  private readonly titlesKey = computed<TitlesKey | undefined>(() => {
    const activationId = this.activationId();
    const reading = this.titlesReading();
    return activationId !== undefined && this.listsDirective()
      ? { activationId, reading }
      : undefined;
  });
  /** The pages last read for this activation. A new reading leaves them until it ends. */
  private readonly titlesShown = signal<EffectiveArtifactPage[]>([]);
  private readonly titlesRead = charterResource({
    params: () => this.titlesKey(),
    load: async (key) => {
      const answer = await this.readTitles(key);
      if (this.titlesKey() === key) {
        this.titlesShown.set(answer.kind === 'ok' ? answer.data.pages : []);
      }
      return answer;
    },
  });

  /** The titles read so far, by the URN of the directive, and whether one belongs to no node. */
  private readonly titlesPlaced = computed(() => {
    const titles = new Map<string, string>();
    let unplaced = false;
    const graph = this.graph.view().data;
    if (!graph) return { titles, unplaced };
    for (const item of this.titlesShown().flatMap((page) => page.items)) {
      const title = titleOf(item);
      if (!title) continue;
      const node = nodeAt(graph, 'directive', item.artifactId);
      if (node) titles.set(node.urn, title);
      else unplaced = true;
    }
    return { titles, unplaced };
  });
  readonly titles = computed<ReadonlyMap<string, string>>(() => this.titlesPlaced().titles);
  readonly titlesStatus = computed<TitlesStatus>(() => {
    if (!this.titlesKey()) return 'none';
    const { status, data } = this.titlesRead.view();
    if (status === 'loading') return 'reading';
    if (!data) return 'missing';
    if (data.failure) return 'partly';
    return this.titlesPlaced().unplaced || data.pages.some(incomplete) ? 'gaps' : 'complete';
  });
  /** Why titles are missing, as the port answered it. */
  readonly titlesProblem = computed<CharterView<unknown> | null>(() => {
    const view = this.titlesRead.view();
    if (this.titlesStatus() === 'missing') return view;
    return view.data?.failure ? viewOf(view.data.failure) : null;
  });

  /**
   * Whether the artefact or the titles carry another revision or fingerprint
   * than the graph. Not said while one of them is being read: the answer on
   * its way may settle it.
   */
  readonly differentMoments = computed(() => {
    const graph = this.graph.view();
    const artifact = this.artifactChosen() ? this.artifact.effective.view() : undefined;
    const reading = [graph, artifact].some(
      (view) => view?.status === 'loading' || view?.refreshing,
    );
    if (reading || this.titlesStatus() === 'reading') return false;
    const pages = this.titlesRead.view().data?.pages ?? [];
    return [artifact?.data, ...pages].some((answer) => differ(graph.data, answer));
  });

  /** Whether Charter says that something is missing in its graph. */
  readonly graphIncomplete = computed(() => incomplete(this.graph.view().data));

  constructor() {
    effect(() => this.artifact.select(this.artifactKey()));
  }

  select(activationId: string): void {
    if (activationId !== this.activationId()) this.titlesShown.set([]);
    this.activationId.set(activationId);
  }

  /** Looks at a node. May come before the graph; a node the graph does not list has no artefact to read. */
  choose(urn: string | undefined): void {
    this.chosen.set(urn);
  }

  /** Reads everything shown once more; it stays until the new answers are in. */
  readAgain(): void {
    this.graph.reload();
    this.readTitlesAgain();
    this.artifact.readAgain();
  }

  readTitlesAgain(): void {
    this.titlesReading.update((n) => n + 1);
  }

  /** Reads page after page to the last, or until another reading takes this one's place. */
  private async readTitles(key: TitlesKey): Promise<Result<TitlesRead>> {
    const pages: EffectiveArtifactPage[] = [];
    const cursors = new Set<string>();
    let pageCursor: string | undefined;
    do {
      const answer = await this.port.effectiveArtifacts(key.activationId, {
        kind: 'directive',
        state: 'active',
        include: 'body',
        pageSize: 50,
        pageCursor,
      });
      if (answer.kind !== 'ok') return pages.length > 0 ? ok({ pages, failure: answer }) : answer;
      pages.push(answer.data);
      if (!answer.data.pageInfo?.hasNextPage) break;

      const next = answer.data.pageInfo.nextPageCursor;
      if (!next || cursors.has(next)) {
        const failure = unavailable(
          'charter',
          'Charter says that there is another page, but does not say where.',
        );
        return ok({ pages, failure });
      }
      cursors.add(next);
      pageCursor = next;
    } while (this.titlesKey() === key);
    return ok({ pages });
  }
}

/** Charter names an answer `complete` or not; an older service does not say, and that is no claim. */
function incomplete(answer: { completeness?: unknown } | undefined): boolean {
  return answer?.completeness !== undefined && answer.completeness !== 'complete';
}

function titleOf(item: EffectiveArtifact): string | undefined {
  const body = item['body'] as { directive?: { title?: unknown } } | undefined;
  const title = body?.directive?.title;
  return typeof title === 'string' ? title : undefined;
}

/** Only a value both answers carry can differ. */
function differ(a: Moment | undefined, b: Moment | undefined): boolean {
  const other = (x?: string, y?: string) => x !== undefined && y !== undefined && x !== y;
  return (
    other(a?.revision, b?.revision) || other(a?.governanceFingerprint, b?.governanceFingerprint)
  );
}
