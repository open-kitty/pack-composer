import { InjectionToken, inject, signal } from '@angular/core';

import type {
  RegistrationPrecondition,
  OpenPacksIndexAnswer,
  PackRegistrationStatus,
  PackSource,
  Activation,
  ActivationChange,
  ActivationConfig,
  PresetOptions,
  SelectionOptions,
  ActivationList,
  ActivationPackList,
  ApiRoot,
  ArtifactEnvelope,
  ArtifactPage,
  EffectiveArtifactDetail,
  EffectiveArtifactPage,
  KindTaxonomy,
  Offering,
  Pack,
  PackDocument,
  PresetList,
  Problem,
  ReferenceList,
  ServiceInfo,
  SkippedReport,
  TensionsReport,
} from './charter.models';
import type { EffectiveGraph } from './graph.models';
import { CharterPort, type EffectiveQuery, type HostInfo } from './charter-port';
import { ok, refused, unavailable, type Result } from './result';

/** Where the same-origin host forwards Charter's /api/v1 root. */
export const CHARTER_BASE = '/api/charter';
export const HOST_INFO_PATH = '/host/info';
export const INDEX_PATH = '/host/open-packs-index';
/** The header that marks a request as the page's own write, for the host's write guard. */
export const INTENT_HEADER = 'x-pack-composer-intent';

/** The fetch the adapter uses; a test substitutes its own. */
export const FETCH = new InjectionToken<typeof fetch>('FETCH', {
  providedIn: 'root',
  factory: () => (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
});

const enc = encodeURIComponent;

/**
 * Turns one of Charter's link targets (`/api/v1/...`) into the host's path
 * for it. Any other target is refused, so a link never leads the page away
 * from its host.
 */
export function hostPathOf(charterHref: string): string | null {
  const href = charterHref.replace(/\{[^}]*\}$/, '');
  if (href === '/api/v1' || href.startsWith('/api/v1/')) {
    return CHARTER_BASE + href.slice('/api/v1'.length);
  }
  return null;
}

function isProblem(value: unknown): value is Problem {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Problem).title === 'string' &&
    typeof (value as Problem).status === 'number'
  );
}

const HTTP_DATE = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} GMT$/;

/** A `Retry-After` of whole seconds or an HTTP date, as sent; anything else is left out. */
function delayOf(header: string | null): string | undefined {
  return header !== null && (/^\d+$/.test(header) || HTTP_DATE.test(header)) ? header : undefined;
}

/**
 * The Charter port over HTTP, through the same-origin host. The browser never
 * talks to Charter directly (Charter refuses browsers by design) and never
 * holds a token: the host adds it.
 */
export class CharterHttpAdapter extends CharterPort {
  private readonly fetchFn = inject(FETCH);
  private readonly contractVersion = signal<string | null>(null);

  /** The contract version Charter last named, as a signal. */
  readonly contractVersionSignal = this.contractVersion.asReadonly();

  override lastContractVersion(): string | null {
    return this.contractVersion();
  }

  /** Sends one request and classifies its answer. Never throws. */
  async request<T>(path: string, init: RequestInit = {}): Promise<Result<T>> {
    let response: Response;
    try {
      response = await this.fetchFn(path, {
        ...init,
        headers: { accept: 'application/json, application/problem+json', ...(init.headers ?? {}) },
        credentials: 'same-origin',
        cache: 'no-store',
      });
    } catch (error) {
      return unavailable('network', `The host did not answer: ${error instanceof Error ? error.message : String(error)}.`);
    }

    const version = response.headers.get('charter-contract-version');
    if (version) this.contractVersion.set(version);

    const hostCode = response.headers.get('x-pack-composer-host');
    let body: unknown = null;
    let unreadable: string | null = null;
    let text = '';
    try {
      text = await response.text();
    } catch (error) {
      unreadable = `the answer was cut off: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        unreadable = 'the answer is not JSON';
      }
    }

    if (hostCode) {
      // The host answered for itself. A Charter it cannot reach, or a host
      // without a token, is unavailable; a write the host does not offer is a
      // refusal of the host's, still carried as a problem.
      const problem = isProblem(body) ? body : undefined;
      const unavailableCodes = ['host_charter_unavailable', 'host_token_missing', 'host_page_missing', 'host_index_unavailable'];
      if (unavailableCodes.includes(hostCode)) {
        return unavailable(hostCode === 'host_charter_unavailable' ? 'charter' : 'host', problem?.detail ?? hostCode, problem);
      }
      return refused(problem ?? { title: 'Refused by the host', status: response.status, code: hostCode });
    }

    if (response.ok) {
      if (unreadable !== null || (body === null && response.status !== 204)) {
        // An answer that cannot be read is not an empty one.
        return unavailable('charter', `Charter answered ${response.status}, but ${unreadable ?? 'the answer is empty'}.`);
      }
      const header = (name: string) => response.headers.get(name) ?? undefined;
      return ok(body as T, response.status, header('etag'), header('charter-source-fingerprint'));
    }
    const retryAfter = delayOf(response.headers.get('retry-after'));
    if (isProblem(body)) {
      return refused(body, retryAfter);
    }
    if (response.status >= 500) {
      return unavailable('charter', `Charter answered ${response.status} without a problem body.`);
    }
    return refused({ title: response.statusText || 'Refused', status: response.status }, retryAfter);
  }

  private get<T>(path: string): Promise<Result<T>> {
    return this.request<T>(CHARTER_BASE + path);
  }

  /** A write: marked as the page's intent for the host, with its preconditions. */
  private write<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body: unknown, headers: Record<string, string> = {}): Promise<Result<T>> {
    const raw = body instanceof Blob;
    const init: RequestInit = {
      method,
      headers: {
        [INTENT_HEADER]: 'write',
        ...(body === undefined || raw ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
    };
    if (body !== undefined) init.body = raw ? body : JSON.stringify(body);
    return this.request<T>(CHARTER_BASE + path, init);
  }

  override registerFromSource(source: PackSource, dryRun: boolean, precondition: RegistrationPrecondition) {
    return this.write<PackRegistrationStatus>('POST', `/packs${dryRun ? '?dryRun=true' : ''}`, source, preconditionHeaders(precondition));
  }
  override registerFromArchive(packId: string, archive: Blob, contentType: string, dryRun: boolean, precondition: RegistrationPrecondition) {
    return this.write<PackRegistrationStatus>('PUT', `/packs/${enc(packId)}${dryRun ? '?dryRun=true' : ''}`, archive, {
      'content-type': contentType,
      ...preconditionHeaders(precondition),
    });
  }
  override registration(registrationId: string) {
    return this.get<PackRegistrationStatus>(`/pack-registrations/${enc(registrationId)}`);
  }
  override openPacksIndex() {
    return this.request<OpenPacksIndexAnswer>(INDEX_PATH);
  }

  override createActivation(config: ActivationConfig, activationId?: string) {
    return activationId
      ? this.write<Activation>('PUT', `/activations/${enc(activationId)}`, config, { 'if-none-match': '*' })
      : this.write<Activation>('POST', '/activations', config);
  }
  override replaceActivation(activationId: string, config: ActivationConfig, ifMatch: string) {
    return this.write<Activation>('PUT', `/activations/${enc(activationId)}`, config, { 'if-match': ifMatch });
  }
  override deleteActivation(activationId: string, ifMatch: string) {
    return this.write<null>('DELETE', `/activations/${enc(activationId)}`, undefined, { 'if-match': ifMatch });
  }
  override selectArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string, options: SelectionOptions = {}) {
    return this.write<ActivationChange>('PUT', `/activations/${enc(activationId)}/selections/${enc(kind)}/${enc(artifactId)}`, options, { 'if-match': ifMatch });
  }
  override unselectArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    return this.write<ActivationChange>('DELETE', `/activations/${enc(activationId)}/selections/${enc(kind)}/${enc(artifactId)}`, undefined, { 'if-match': ifMatch });
  }
  override excludeArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    return this.write<ActivationChange>('PUT', `/activations/${enc(activationId)}/exclusions/${enc(kind)}/${enc(artifactId)}`, {}, { 'if-match': ifMatch });
  }
  override reactivateArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    return this.write<ActivationChange>('DELETE', `/activations/${enc(activationId)}/exclusions/${enc(kind)}/${enc(artifactId)}`, undefined, { 'if-match': ifMatch });
  }
  override applyPreset(activationId: string, presetId: string, ifMatch: string, options: PresetOptions = {}) {
    return this.write<ActivationChange>('PUT', `/activations/${enc(activationId)}/presets/${enc(presetId)}`, options, { 'if-match': ifMatch });
  }

  override async hostInfo(): Promise<Result<HostInfo>> {
    return this.request<HostInfo>(HOST_INFO_PATH);
  }
  override root() {
    return this.get<ApiRoot>('/');
  }
  override info() {
    return this.get<ServiceInfo>('/info');
  }
  override offering() {
    return this.get<Offering>('/offering');
  }
  override kinds() {
    return this.get<KindTaxonomy>('/offering/kinds');
  }
  override pack(packId: string) {
    return this.get<Pack>(`/packs/${enc(packId)}`);
  }
  override packDocument(packId: string) {
    return this.get<PackDocument>(`/packs/${enc(packId)}/doc`);
  }
  override packPresets(packId: string) {
    return this.get<PresetList>(`/packs/${enc(packId)}/presets`);
  }
  override packArtifacts(packId: string, kind?: string, pageCursor?: string, pageSize?: number) {
    const query = new URLSearchParams();
    if (kind) query.set('kind', kind);
    if (pageCursor) query.set('pageCursor', pageCursor);
    if (pageSize) query.set('pageSize', String(pageSize));
    const qs = query.toString();
    return this.get<ArtifactPage>(`/packs/${enc(packId)}/artifacts${qs ? `?${qs}` : ''}`);
  }
  override packArtifact(packId: string, kind: string, artifactId: string) {
    return this.get<ArtifactEnvelope>(
      `/packs/${enc(packId)}/artifacts/${enc(kind)}/${enc(artifactId)}`,
    );
  }
  override artifactReferences(packId: string, kind: string, artifactId: string) {
    return this.get<ReferenceList>(
      `/packs/${enc(packId)}/artifacts/${enc(kind)}/${enc(artifactId)}/references`,
    );
  }
  override activations() {
    return this.get<ActivationList>('/activations');
  }
  override activation(activationId: string) {
    return this.get<Activation>(`/activations/${enc(activationId)}`);
  }
  override activationPacks(activationId: string) {
    return this.get<ActivationPackList>(`/activations/${enc(activationId)}/packs`);
  }
  override effectiveArtifacts(activationId: string, query: EffectiveQuery = {}) {
    const params = new URLSearchParams();
    if (query.kind) params.set('kind', query.kind);
    if (query.state) params.set('state', query.state);
    if (query.pageCursor) params.set('pageCursor', query.pageCursor);
    if (query.include) params.set('include', query.include);
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    const qs = params.toString();
    return this.get<EffectiveArtifactPage>(
      `/activations/${enc(activationId)}/artifacts${qs ? `?${qs}` : ''}`,
    );
  }
  /**
   * How an item stands: read at its `/meta`, or, when Charter says it serves
   * none there, at the item's own address. A refusal about the item itself, a
   * refusal for another reason and no answer end the matter.
   */
  override async effectiveArtifact(activationId: string, kind: string, artifactId: string): Promise<Result<EffectiveArtifactDetail>> {
    const own = `/activations/${enc(activationId)}/artifacts/${enc(kind)}/${enc(artifactId)}`;
    const standing = await this.get<EffectiveArtifactDetail>(`${own}/meta`);
    if (!isUnknownAddress(standing) && !isUnknownKind(standing)) return standing;
    const item = await this.get<EffectiveArtifactDetail>(own);
    return isUnknownAddress(item) ? standing : item;
  }
  override effectiveBody(activationId: string, kind: string, artifactId: string) {
    return this.get<ArtifactEnvelope>(`/activations/${enc(activationId)}/artifacts/${enc(kind)}/${enc(artifactId)}`);
  }
  override effectiveGraph(activationId: string) {
    return this.get<EffectiveGraph>(`/activations/${enc(activationId)}/graph`);
  }
  override tensions(activationId: string) {
    return this.get<TensionsReport>(`/activations/${enc(activationId)}/tensions`);
  }
  override skipped(activationId: string) {
    return this.get<SkippedReport>(`/activations/${enc(activationId)}/skipped`);
  }
}

/** Whether Charter has no read at this address: its own reads give every 404 a code. */
function isUnknownAddress(result: Result<unknown>): boolean {
  return result.kind === 'refused' && result.status === 404 && !result.problem.code;
}

/** Whether Charter has the read, but not for items of this kind. */
function isUnknownKind(result: Result<unknown>): boolean {
  return result.kind === 'refused' && result.problem.code === 'kind_not_found';
}

function preconditionHeaders(precondition: RegistrationPrecondition): Record<string, string> {
  return 'ifMatch' in precondition ? { 'if-match': precondition.ifMatch } : { 'if-none-match': '*' };
}

/** Provides the HTTP adapter as the Charter port. */
export function provideCharterHttp() {
  return [CharterHttpAdapter, { provide: CharterPort, useExisting: CharterHttpAdapter }];
}
