import { TestBed } from '@angular/core/testing';

import { CharterHttpAdapter, FETCH, hostPathOf } from './charter-http.adapter';

function respond(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

function adapterAnswering(answer: () => Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  TestBed.configureTestingModule({
    providers: [
      CharterHttpAdapter,
      {
        provide: FETCH,
        useValue: (url: string, init?: RequestInit) => {
          calls.push({ url, init });
          return answer();
        },
      },
    ],
  });
  return { adapter: TestBed.inject(CharterHttpAdapter), calls };
}

describe('CharterHttpAdapter', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('reads through the host and keeps the ETag and contract version', async () => {
    const { adapter, calls } = adapterAnswering(async () =>
      respond(200, { activationId: 'a' }, { etag: '"sha256:1"', 'charter-contract-version': '0.2.0-rc.10' }),
    );
    const result = await adapter.activation('a b');
    expect(calls[0].url).toBe('/api/charter/activations/a%20b');
    expect(result).toMatchObject({ kind: 'ok', etag: '"sha256:1"', data: { activationId: 'a' } });
    expect(adapter.lastContractVersion()).toBe('0.2.0-rc.10');
  });

  it("carries Charter's refusal unchanged", async () => {
    const problem = {
      title: 'Bad Request',
      status: 400,
      violations: [{ pointer: '/packs/0', code: 'unknown_pack', detail: 'No such pack.' }],
    };
    const { adapter } = adapterAnswering(async () =>
      respond(400, problem, { 'content-type': 'application/problem+json' }),
    );
    expect(await adapter.offering()).toEqual({ kind: 'refused', status: 400, problem });
  });

  const busy = { title: 'Service Unavailable', status: 503, code: 'registration_busy' };
  const delays: [string | undefined, string | undefined][] = [
    ['5', '5'],
    ['0', '0'],
    ['Wed, 21 Oct 2026 07:28:00 GMT', 'Wed, 21 Oct 2026 07:28:00 GMT'],
    ['-1', undefined],
    ['1.5', undefined],
    ['soon 1', undefined],
    ['5, 5', undefined],
    ['Wed, 21 Oct 2026 07:28:00 GMT, 5', undefined],
    [undefined, undefined],
  ];
  for (const [sent, kept] of delays) {
    it(`keeps Retry-After ${sent ?? '(absent)'} on a refusal as ${kept ?? 'nothing'}`, async () => {
      const { adapter } = adapterAnswering(async () => respond(503, busy, sent === undefined ? {} : { 'retry-after': sent }));
      const result = await adapter.offering();
      expect(result).toMatchObject({ kind: 'refused', status: 503 });
      expect(result.kind === 'refused' && result.problem).toEqual(busy);
      expect(result.kind === 'refused' && result.retryAfter).toBe(kept);
    });
  }

  it('keeps Retry-After on a refusal without a problem body', async () => {
    const { adapter } = adapterAnswering(async () => respond(429, {}, { 'retry-after': '5' }));
    expect(await adapter.offering()).toMatchObject({ kind: 'refused', status: 429, retryAfter: '5' });
  });

  it("never says Charter asked to wait for the host's own refusal", async () => {
    const problem = { title: 'Operation not offered by this host', status: 405, code: 'host_operation_not_offered' };
    const { adapter } = adapterAnswering(async () =>
      respond(405, problem, { 'x-pack-composer-host': 'host_operation_not_offered', 'retry-after': '5' }),
    );
    const result = await adapter.offering();
    expect(result).toEqual({ kind: 'refused', status: 405, problem });
  });

  it('says Charter is unavailable when the host cannot reach it, rather than empty', async () => {
    const { adapter } = adapterAnswering(async () =>
      respond(
        502,
        { title: 'Charter is unavailable', status: 502, code: 'host_charter_unavailable', detail: 'ECONNREFUSED' },
        { 'x-pack-composer-host': 'host_charter_unavailable' },
      ),
    );
    expect(await adapter.offering()).toMatchObject({ kind: 'unavailable', source: 'charter', reason: 'ECONNREFUSED' });
  });

  it('says the host is unavailable for work when it holds no token', async () => {
    const { adapter } = adapterAnswering(async () =>
      respond(503, { title: 'No token', status: 503, code: 'host_token_missing', detail: 'Start the host with a token.' }, { 'x-pack-composer-host': 'host_token_missing' }),
    );
    expect(await adapter.info()).toMatchObject({ kind: 'unavailable', source: 'host' });
  });

  it('reports a host that does not answer as a network failure, without throwing', async () => {
    const { adapter } = adapterAnswering(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await adapter.info()).toMatchObject({ kind: 'unavailable', source: 'network' });
  });

  it('reports an answer that cannot be read as unavailable, never as an empty success', async () => {
    const cut = { ok: true, status: 200, headers: new Headers(), text: () => Promise.reject(new TypeError('terminated')) } as unknown as Response;
    expect(await adapterAnswering(async () => cut).adapter.offering()).toMatchObject({ kind: 'unavailable', source: 'charter' });
    TestBed.resetTestingModule();
    const notJson = new Response('<html>', { status: 200 });
    expect(await adapterAnswering(async () => notJson).adapter.offering()).toMatchObject({ kind: 'unavailable', source: 'charter' });
  });

  it("carries the host's own refusal as a refusal", async () => {
    const { adapter } = adapterAnswering(async () =>
      respond(405, { title: 'Operation not offered by this host', status: 405, code: 'host_operation_not_offered' }, { 'x-pack-composer-host': 'host_operation_not_offered' }),
    );
    expect(await adapter.offering()).toMatchObject({ kind: 'refused', problem: { code: 'host_operation_not_offered' } });
  });

  it('maps Charter link targets to the host, and nothing else', () => {
    expect(hostPathOf('/api/v1/packs/foundation')).toBe('/api/charter/packs/foundation');
    expect(hostPathOf('/api/v1/activations/a/artifacts{?kind,state}')).toBe('/api/charter/activations/a/artifacts');
    expect(hostPathOf('https://elsewhere.example/api/v1/x')).toBeNull();
  });
});

describe('CharterHttpAdapter writes', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('marks a write as the page intent and names the revision', async () => {
    const { adapter, calls } = adapterAnswering(async () => respond(200, { revision: 'r', applied: [] }));
    await adapter.selectArtifact('a', 'directive', 'D1', '"sha256:1"');
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(calls[0].url).toBe('/api/charter/activations/a/selections/directive/D1');
    expect(calls[0].init?.method).toBe('PUT');
    expect(headers['x-pack-composer-intent']).toBe('write');
    expect(headers['if-match']).toBe('"sha256:1"');
    expect(calls[0].init?.body).toBe('{}');
  });

  it('creates under a chosen id only if none exists, else lets Charter mint one', async () => {
    const { adapter, calls } = adapterAnswering(async () => respond(201, { activationId: 'x' }));
    await adapter.createActivation({ schemaVersion: 2, packs: [{ packId: 'p' }] }, 'mine');
    await adapter.createActivation({ schemaVersion: 2, packs: [{ packId: 'p' }] });
    expect(calls[0].init?.method).toBe('PUT');
    expect((calls[0].init?.headers as Record<string, string>)['if-none-match']).toBe('*');
    expect(calls[1].init?.method).toBe('POST');
    expect(calls[1].url).toBe('/api/charter/activations');
  });

  it('names the precondition of a registration', async () => {
    const { adapter, calls } = adapterAnswering(async () => respond(202, { registrationId: 'R', state: 'pending' }));
    await adapter.registerFromArchive('p', new Blob(['x']), 'application/gzip', true, { ifMatch: '"sha256:r"' });
    await adapter.registerFromSource({ kind: 'git', packId: 'q', url: 'https://h/r.git', ref: 'refs/heads/main' }, false, { ifNoneMatch: '*' });
    expect(calls[0].url).toBe('/api/charter/packs/p?dryRun=true');
    expect((calls[0].init?.headers as Record<string, string>)['if-match']).toBe('"sha256:r"');
    expect((calls[1].init?.headers as Record<string, string>)['if-none-match']).toBe('*');
  });
});
