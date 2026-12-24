import { viewOf } from './charter-view';
import { ok, refused, unavailable } from '../data-access/result';

describe('viewOf', () => {
  it('is loading before an answer', () => {
    expect(viewOf(undefined).status).toBe('loading');
  });
  it('is ready, or empty when the caller says the answer holds nothing', () => {
    expect(viewOf(ok({ items: [1] }), (d) => d.items.length === 0).status).toBe('ready');
    expect(viewOf(ok({ items: [] }), (d) => d.items.length === 0).status).toBe('empty');
  });
  it('keeps a refusal apart from unavailability', () => {
    const problem = { title: 'Forbidden', status: 403, code: 'scope_missing' };
    expect(viewOf(refused(problem))).toEqual({ status: 'refused', problem });
    expect(viewOf(unavailable('charter', 'down'))).toMatchObject({ status: 'unavailable', source: 'charter', reason: 'down' });
  });
});
