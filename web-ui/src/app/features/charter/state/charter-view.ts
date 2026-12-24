import { computed, resource, type Signal } from '@angular/core';

import type { Problem } from '../data-access/charter.models';
import type { Result } from '../data-access/result';

/** The five view states every Charter-backed section can be in. */
export type ViewStatus = 'loading' | 'ready' | 'empty' | 'refused' | 'unavailable';

export interface CharterView<T> {
  readonly status: ViewStatus;
  readonly data?: T;
  readonly etag?: string;
  /** Charter's (or the host's) problem, unchanged, when refused or unavailable. */
  readonly problem?: Problem;
  /** Why it is unavailable, and who could not answer. */
  readonly reason?: string;
  readonly source?: 'host' | 'charter' | 'network';
  /** True while the same read is being made again; the data shown is the previous answer. */
  readonly refreshing?: boolean;
}

/** Maps a port result onto a view state. */
export function viewOf<T>(result: Result<T> | undefined, isEmpty?: (data: T) => boolean): CharterView<T> {
  if (!result) return { status: 'loading' };
  switch (result.kind) {
    case 'ok':
      return {
        status: isEmpty?.(result.data) ? 'empty' : 'ready',
        data: result.data,
        etag: result.etag,
      };
    case 'refused':
      return { status: 'refused', problem: result.problem };
    case 'unavailable':
      return { status: 'unavailable', reason: result.reason, source: result.source, problem: result.problem };
  }
}

export interface CharterResource<T> {
  readonly view: Signal<CharterView<T>>;
  reload(): void;
}

/**
 * A read from Charter as a signal. The loader is re-run whenever `params`
 * changes; `undefined` params mean "nothing to read yet". The previous answer
 * is not shown while a read for other params loads. Reading the same params
 * again keeps the previous answer, marked as refreshing, until the new one is in.
 */
export function charterResource<P, T>(options: {
  params: () => P | undefined;
  load: (params: P) => Promise<Result<T>>;
  isEmpty?: (data: T) => boolean;
}): CharterResource<T> {
  const res = resource({
    params: options.params,
    loader: ({ params }) => options.load(params as P),
  });
  const view = computed<CharterView<T>>(() => {
    if (res.status() === 'reloading' && res.hasValue()) {
      // The same read again (after a write, or "Read again"): keep showing the
      // previous answer, marked as refreshing, so the section and its focus stay.
      return { ...viewOf(res.value(), options.isEmpty), refreshing: true };
    }
    if (res.isLoading()) return { status: 'loading' };
    if (res.status() === 'error') {
      // A port never throws; reaching here is a fault in this interface.
      return { status: 'unavailable', source: 'host', reason: String(res.error()) };
    }
    return viewOf(res.hasValue() ? res.value() : undefined, options.isEmpty);
  });
  return { view, reload: () => res.reload() };
}
