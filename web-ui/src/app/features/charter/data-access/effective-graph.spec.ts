import { TestBed } from '@angular/core/testing';

import { CharterHttpAdapter, FETCH } from './charter-http.adapter';

function adapterAnswering(answer: () => Promise<Response>) {
  const urls: string[] = [];
  TestBed.configureTestingModule({
    providers: [
      CharterHttpAdapter,
      {
        provide: FETCH,
        useValue: (url: string) => {
          urls.push(url);
          return answer();
        },
      },
    ],
  });
  return { adapter: TestBed.inject(CharterHttpAdapter), urls };
}

const answering =
  (body: unknown, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });

describe('CharterHttpAdapter, the graph of an activation', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('reads the graph and keeps it as Charter answered it', async () => {
    const graph = {
      activationId: 'a',
      nodes: [{ urn: 'x:y', kind: 'x' }],
      edges: [],
      layerOverrides: [],
    };
    const { adapter, urls } = adapterAnswering(answering(graph));
    expect(await adapter.effectiveGraph('a')).toMatchObject({ kind: 'ok', data: graph });
    expect(urls).toEqual(['/api/charter/activations/a/graph']);
  });

  it('encodes an id with a space and a slash', async () => {
    const { adapter, urls } = adapterAnswering(answering({}));
    await adapter.effectiveGraph('a b/c');
    expect(urls).toEqual(['/api/charter/activations/a%20b%2Fc/graph']);
  });
});

describe('CharterHttpAdapter, the effective list with bodies', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('asks for bodies and a page size when the query names them', async () => {
    const { adapter, urls } = adapterAnswering(answering({ items: [] }));
    await adapter.effectiveArtifacts('a', {
      kind: 'directive',
      state: 'active',
      include: 'body',
      pageSize: 50,
      pageCursor: 'c1',
    });
    const [path, query] = urls[0].split('?');
    expect(path).toBe('/api/charter/activations/a/artifacts');
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      kind: 'directive',
      state: 'active',
      include: 'body',
      pageSize: '50',
      pageCursor: 'c1',
    });
  });
});
