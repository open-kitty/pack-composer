import type { Problem } from './charter.models';

/**
 * What a call to Charter came to. A port never throws: a refusal is Charter's
 * answer and is carried unchanged; unavailable means the answer could not be
 * had, which is not the same as an empty answer (Wayfinder ADR-0007).
 */
export type Result<T> = Ok<T> | Refused | Unavailable;

export interface Ok<T> {
  readonly kind: 'ok';
  readonly data: T;
  /** The entity tag Charter answered, quotes included, when it answered one. */
  readonly etag?: string;
  readonly status: number;
}

export interface Refused {
  readonly kind: 'refused';
  /** Charter's problem, unchanged. */
  readonly problem: Problem;
  readonly status: number;
  /** Charter's `Retry-After`, as sent: whole seconds or an HTTP date. */
  readonly retryAfter?: string;
}

export interface Unavailable {
  readonly kind: 'unavailable';
  /** Who could not answer: the host itself, Charter behind it, or the network to the host. */
  readonly source: 'host' | 'charter' | 'network';
  readonly reason: string;
  /** The host's own problem, when the host answered one. */
  readonly problem?: Problem;
}

export const ok = <T>(data: T, status = 200, etag?: string): Ok<T> => ({ kind: 'ok', data, status, etag });
export const refused = (problem: Problem, retryAfter?: string): Refused => ({ kind: 'refused', problem, status: problem.status, retryAfter });
export const unavailable = (source: Unavailable['source'], reason: string, problem?: Problem): Unavailable => ({
  kind: 'unavailable',
  source,
  reason,
  problem,
});

export function mapOk<T, U>(result: Result<T>, fn: (data: T) => U): Result<U> {
  return result.kind === 'ok' ? { ...result, data: fn(result.data) } : result;
}
