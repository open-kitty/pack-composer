import { computed, effect, signal, untracked, type Signal } from '@angular/core';

import type { PageInfo } from '../data-access/charter.models';
import type { Result } from '../data-access/result';
import { viewOf, type CharterView } from './charter-view';

export interface PagedList<T> {
  /** The view of the first page; refusals and unavailability of later pages show in `moreView`. */
  readonly view: Signal<CharterView<T[]>>;
  readonly moreView: Signal<CharterView<unknown> | null>;
  readonly hasMore: Signal<boolean>;
  loadMore(): void;
  reload(): void;
}

/**
 * A list Charter answers page by page, as a signal. Pages are fetched by the
 * cursor Charter gives; the list restarts whenever `params` changes.
 */
/** The paging of a page, under the member name the operation uses (page or pageInfo). */
function pagingOf(page: { page?: PageInfo; pageInfo?: PageInfo }): PageInfo | undefined {
  return page.page ?? page.pageInfo;
}

function nextCursor(page: { page?: PageInfo; pageInfo?: PageInfo }): string | null {
  const paging = pagingOf(page);
  return paging?.hasNextPage ? paging.nextPageCursor : null;
}

export function pagedList<P, T, R extends { items: T[]; page?: PageInfo; pageInfo?: PageInfo }>(options: {
  params: () => P | undefined;
  load: (params: P, cursor?: string) => Promise<Result<R>>;
  emptyWhenNone?: boolean;
}): PagedList<T> {
  const first = signal<CharterView<T[]>>({ status: 'loading' });
  const more = signal<CharterView<unknown> | null>(null);
  const cursor = signal<string | null>(null);
  const reloadToken = signal(0);
  let generation = 0;
  let current: P | undefined;

  const start = (params: P | undefined, again: boolean) => {
    const gen = ++generation;
    current = params;
    // Reading the same list again keeps the rows shown, marked as refreshing;
    // a read for other params starts empty, so two choices never mix.
    first.update((v) => (again && v.status !== 'loading' ? { ...v, refreshing: true } : { status: 'loading' }));
    more.set(null);
    cursor.set(null);
    if (params === undefined) return;
    void options.load(params).then((result) => {
      if (gen !== generation) return;
      const view = viewOf(result, (r) => (options.emptyWhenNone ?? true) && r.items.length === 0);
      first.set({ ...view, data: view.data?.items, refreshing: false } as CharterView<T[]>);
      if (result.kind === 'ok') cursor.set(nextCursor(result.data));
    });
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
    hasMore: computed(() => cursor() !== null && first().status === 'ready' && more()?.status !== 'loading'),
    loadMore: () => {
      const c = cursor();
      if (c === null || current === undefined || more()?.status === 'loading') return;
      const gen = generation;
      more.set({ status: 'loading' });
      void options.load(current, c).then((result) => {
        if (gen !== generation) return;
        if (result.kind !== 'ok') {
          more.set(viewOf(result));
          return;
        }
        more.set(null);
        first.update((v) => ({ ...v, data: [...(v.data ?? []), ...result.data.items] }));
        cursor.set(nextCursor(result.data));
      });
    },
    reload: () => reloadToken.update((n) => n + 1),
  };
}
