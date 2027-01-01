import { computed, effect, signal, untracked, type Signal } from '@angular/core';

import { MAX_PAGE_SIZE, type PageInfo } from '../data-access/charter.models';
import type { Ok, Result } from '../data-access/result';
import { viewOf, type CharterView } from './charter-view';

/** The view of a later page. It is `unchecked` when what failed is the check whether the page belongs to the list. */
export type LaterView = CharterView<unknown> & { readonly unchecked?: boolean };

export interface PagedList<T, R = unknown> {
  /** The view of the first page; refusals and unavailability of later pages show in `moreView`. */
  readonly view: Signal<CharterView<T[]>>;
  readonly moreView: Signal<LaterView | null>;
  /** The answer that the rows shown begin with; null while there are none that Charter gave. */
  readonly firstPage: Signal<Ok<R> | null>;
  readonly hasMore: Signal<boolean>;
  /** Whether the list cannot go on from where it stopped, so that `loadMore()` reads it anew. */
  readonly startsOver: Signal<boolean>;
  loadMore(): void;
  /** The index of the first item that the latest press of the button below the list brought; null when it brought none since the list was read. */
  lastPageStart(): number | null;
  /** Reads the list again, or asks once more for one that could not be read. */
  reload(): void;
}

/** The paging of a page, under the member name the operation uses (page or pageInfo). */
function pagingOf(page: { page?: PageInfo; pageInfo?: PageInfo }): PageInfo | undefined {
  return page.page ?? page.pageInfo;
}

function reading(view: CharterView<unknown> | null): boolean {
  return view?.status === 'loading' || !!view?.refreshing;
}

/** Why a later page adds nothing. When the place is `lost`, asking for it again does not help. */
interface Stopped {
  readonly kind: 'stopped';
  readonly view: LaterView & { readonly lost?: boolean };
}

/** Charter answers a cursor of another state of the list with a `400` without a code. */
function isCursorRefused(result: Result<unknown>): boolean {
  return result.kind === 'refused' && result.problem.status === 400 && !result.problem.code;
}

function nextCursor(page: { page?: PageInfo; pageInfo?: PageInfo }): string | null {
  const paging = pagingOf(page);
  return paging?.hasNextPage ? paging.nextPageCursor : null;
}

/**
 * A list Charter answers page by page, as a signal. Pages are fetched by the
 * cursor Charter gives; the list restarts whenever `params` changes. Reading
 * the same list again brings as many rows as were shown.
 */
export function pagedList<P, T, R extends { items: T[]; page?: PageInfo; pageInfo?: PageInfo }>(options: {
  params: () => P | undefined;
  /** Reads a page: the first without a cursor, in the size Charter chooses without a size. */
  load: (params: P, cursor?: string, size?: number) => Promise<Result<R>>;
  emptyWhenNone?: boolean;
  /** Called when the rows of a list that started over come: what else was read before may be older than it from then on. */
  startedOver?: () => void;
  /**
   * Called with the first page of each reading that has more to come. Gives the
   * check that each later page must pass: whether it belongs to the rows before
   * it, or why that cannot be found out.
   */
  follow?: (params: P, first: Ok<R>) => (later: Ok<R>) => Promise<Result<boolean>>;
}): PagedList<T, R> {
  const first = signal<CharterView<T[]>>({ status: 'loading' });
  const more = signal<Stopped['view'] | null>(null);
  const firstPage = signal<Ok<R> | null>(null);
  const cursor = signal<string | null>(null);
  const reloadToken = signal(0);
  let generation = 0;
  let current: P | undefined;
  /** Whether the list is empty: no item in any page so far, and no next page by the last answer. */
  const isEmpty = (items: T[], last: R) => (options.emptyWhenNone ?? true) && items.length === 0 && !pagingOf(last)?.hasNextPage;
  let lastPageStart: number | null = null;
  /**
   * How many rows a list read again asks for, and in how many requests at most:
   * what "Load more" brought, and one page more once the list starts over.
   */
  let wanted = 0;
  let pages = 1;
  /** How many rows Charter gives in a page when it is asked for no size. */
  let pageSize = 0;
  /** The check of the latest reading, if it has one. */
  let belongs: ((later: Ok<R>) => Promise<Result<boolean>>) | undefined;

  const readLater = async (params: P, gen: number, from: string, size?: number): Promise<Ok<R> | Stopped> => {
    const result = await options.load(params, from, size);
    if (result.kind !== 'ok') return { kind: 'stopped', view: { ...viewOf(result), lost: isCursorRefused(result) } };
    if (!belongs || gen !== generation) return result;
    const answer = await belongs(result);
    if (answer.kind !== 'ok') return { kind: 'stopped', view: { ...viewOf(answer), unchecked: true } };
    return answer.data ? result : { kind: 'stopped', view: { status: 'ready', lost: true } };
  };

  /**
   * Reads `wanted` rows in at most `pages` requests, from the first page on: a
   * cursor from before a change is refused after it, or its page does not pass
   * `follow`. The new rows are shown once all are in, so old and new never mix.
   * Rows after the first `shownBefore` count as a later page. `keptFrom` is the
   * cursor of rows that stay when the first request fails.
   */
  const read = async (params: P, gen: number, shownBefore: number, keptFrom: string | null) => {
    const items: T[] = [];
    let next: string | null = null;
    let asked = 0;
    let result: Result<R> | Stopped;
    let begins: Ok<R> | null = null;
    do {
      const missing = wanted - items.length;
      const size = missing > 0 ? Math.min(missing, MAX_PAGE_SIZE) : undefined;
      result = await (next === null ? options.load(params, undefined, size) : readLater(params, gen, next, size));
      if (gen !== generation) return;
      asked++;
      if (result.kind === 'ok') {
        items.push(...result.data.items);
        next = nextCursor(result.data);
        if (size === undefined) pageSize = pagingOf(result.data)?.pageSize ?? pageSize;
        if (asked === 1) {
          begins = result;
          belongs = next === null ? undefined : options.follow?.(params, result);
        }
      }
    } while (result.kind === 'ok' && next !== null && items.length < wanted && asked < pages);

    if (keptFrom !== null && asked === 1 && (result.kind === 'refused' || result.kind === 'unavailable')) {
      // The button below the rows asked and nothing came: the reason goes below them, and asking again starts over.
      first.update((v) => ({ ...v, refreshing: false }));
      more.set({ ...viewOf(result), lost: true });
      cursor.set(keptFrom);
      return;
    }
    // The rows are about to be replaced by those of a list that started over.
    if (keptFrom !== null) options.startedOver?.();

    firstPage.set(begins);
    if (result.kind === 'stopped') {
      // What could be read is shown, and `next` still names the page that adds nothing.
      first.set({ status: 'ready', data: items });
      more.set(result.view);
    } else {
      const view = viewOf(result, (r) => isEmpty(items, r));
      first.set({ ...view, data: view.data && items, refreshing: false } as CharterView<T[]>);
      more.set(null);
    }
    if (items.length > shownBefore) lastPageStart = shownBefore;
    cursor.set(next);
  };

  /** Reads the list from its first page on. `forTheRest`: the button below the rows asked, so what stands there stays. */
  const start = (params: P | undefined, again: boolean, forTheRest = false) => {
    const gen = ++generation;
    current = params;
    lastPageStart = null;
    if (!again) {
      wanted = 0;
      pages = 1;
      firstPage.set(null);
    }
    // Reading the same list again keeps the rows shown, marked as refreshing;
    // a read for other params starts empty, so two choices never mix.
    first.update((v) => (again && v.status !== 'loading' ? { ...v, refreshing: true } : { status: 'loading' }));
    more.update((v) => (forTheRest && v ? { ...v, refreshing: true } : null));
    const keptFrom = forTheRest ? untracked(cursor) : null;
    cursor.set(null);
    if (params === undefined) return;
    void read(params, gen, (forTheRest && untracked(first).data?.length) || Infinity, keptFrom);
  };

  let lastKey: string | undefined;
  effect(() => {
    const params = options.params();
    reloadToken();
    const key = JSON.stringify(params ?? null);
    const again = key === lastKey;
    lastKey = key;
    untracked(() => start(params, again));
  });

  return {
    view: first.asReadonly(),
    moreView: more.asReadonly(),
    firstPage: firstPage.asReadonly(),
    hasMore: computed(() => cursor() !== null && first().status === 'ready' && !reading(more())),
    startsOver: computed(() => !!more()?.lost),
    loadMore: () => {
      const c = cursor();
      if (c === null || current === undefined || reading(more())) return;
      if (more()?.lost) {
        // Only the first page leads on. The person asked for more, so one page more than is shown.
        const enough = (untracked(first).data?.length ?? 0) + pageSize;
        if (enough > wanted) {
          wanted = enough;
          pages++;
        }
        return start(current, true, true);
      }
      const gen = generation;
      // After a failure the reason stays, marked as refreshing, until the answer is in.
      more.update((v) => (v ? { ...v, refreshing: true } : { status: 'loading' }));
      void readLater(current, gen, c).then((result) => {
        if (gen !== generation) return;
        if (result.kind === 'stopped') {
          more.set(result.view);
          return;
        }
        lastPageStart = untracked(first).data?.length ?? 0;
        more.set(null);
        first.update((v) => {
          const data = [...(v.data ?? []), ...result.data.items];
          return { ...v, status: isEmpty(data, result.data) ? 'empty' : 'ready', data };
        });
        cursor.set(nextCursor(result.data));
        wanted = Math.max(wanted, untracked(first).data?.length ?? 0);
        pages++;
      });
    },
    lastPageStart: () => lastPageStart,
    reload: () => reloadToken.update((n) => n + 1),
  };
}
