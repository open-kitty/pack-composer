import { CharterPort, type EffectiveQuery, type HostInfo } from '../data-access/charter-port';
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
  ReferenceList,
  ServiceInfo,
  SkippedReport,
  TensionsReport,
} from '../data-access/charter.models';
import { ok, refused, type Result } from '../data-access/result';

/** Fixtures shaped like the answers of a running Charter 0.2.0-rc.10. */
export const FIXTURES = {
  host: { charterUrl: 'http://127.0.0.1:18080', tokenConfigured: true, tokenSource: 'CHARTER_TOKEN_FILE' } as HostInfo,
  info: {
    serviceVersion: '0.1.0-rc.10',
    contractVersion: '0.2.0-rc.10',
    packsContractVersion: '0.1.0-rc.5',
    packSchemaVersions: [{ schema: 'pack-descriptor', schemaVersion: '2.0' }],
  } as ServiceInfo,
  offering: {
    packs: [
      { packId: 'foundation', descriptorPackId: 'D-F', name: 'foundation', version: '4.0.0', level: 'built-in', dependsOn: [], registrationState: 'registered' },
      { packId: 'python', descriptorPackId: 'D-P', name: 'python', version: '3.1.0', level: 'org', dependsOn: [{ descriptorPackId: 'D-F', range: '>=4.0,<5' }], registrationState: 'modified' },
    ],
    refusedClosures: [],
  } as Offering,
  kinds: {
    kinds: [
      { kind: 'directive', artifact: true, activatable: true },
      { kind: 'agent_profile', artifact: true, activatable: true },
      { kind: 'mission_type', artifact: true, activatable: true },
      { kind: 'lifecycle', artifact: false, activatable: false },
    ],
  } as KindTaxonomy,
  activation: {
    activationId: 'my-project',
    revision: 'sha256:aaa',
    config: { schemaVersion: 2, packs: [{ packId: 'foundation' }], selected: { directive: ['DIRECTIVE_001'] } },
  } as Activation,
  effective: {
    activationId: 'my-project',
    revision: 'sha256:aaa',
    governanceFingerprint: 'sha256:fff',
    summary: { active: 1, inactive: 1 },
    pageInfo: { hasNextPage: true, nextPageCursor: 'c1', pageSize: 2 },
    items: [
      { kind: 'directive', artifactId: 'DIRECTIVE_001', packId: 'foundation', state: 'active', reason: 'selected', required: false, policy: 'open', enforcement: 'required' },
      { kind: 'agent_profile', artifactId: 'generic-agent', packId: 'foundation', state: 'active', reason: 'locked', required: true, policy: 'locked' },
    ],
  } as EffectiveArtifactPage,
};

type Answers = { [K in keyof CharterPort]?: CharterPort[K] extends (...args: never[]) => Promise<infer R> ? R : never };

/**
 * A Charter port that answers from fixtures: for tests, and for working on
 * the interface without a running Charter. Any answer can be overridden.
 */
export class FixtureCharterPort extends CharterPort {
  readonly calls: { method: string; args: unknown[] }[] = [];

  constructor(private readonly answers: Answers = {}) {
    super();
  }

  private answer<T>(method: keyof CharterPort, args: unknown[], fallback: Result<T>): Promise<Result<T>> {
    this.calls.push({ method, args });
    const override = this.answers[method] as Result<T> | undefined;
    return Promise.resolve(override ?? fallback);
  }

  override lastContractVersion(): string | null {
    return FIXTURES.info.contractVersion;
  }
  override hostInfo() {
    return this.answer<HostInfo>('hostInfo', [], ok(FIXTURES.host));
  }
  override root() {
    return this.answer<ApiRoot>('root', [], ok({ _links: {} }));
  }
  override info() {
    return this.answer<ServiceInfo>('info', [], ok(FIXTURES.info));
  }
  override offering() {
    return this.answer<Offering>('offering', [], ok(FIXTURES.offering));
  }
  override kinds() {
    return this.answer<KindTaxonomy>('kinds', [], ok(FIXTURES.kinds));
  }
  override pack(packId: string) {
    // Echoes the pack of the offering this port answers, read without recording a call.
    const offering = (this.answers.offering ?? ok(FIXTURES.offering)) as Result<Offering>;
    const listed = offering.kind === 'ok' ? offering.data.packs.find((p) => p.packId === packId) : undefined;
    const { descriptorPackId, name, version, registrationState } = listed ?? { descriptorPackId: 'D', name: packId, version: '1', registrationState: 'registered' };
    return this.answer<Pack>('pack', [packId], ok({ packId, descriptorPackId, name, version, revision: 'sha256:p', registrationState }));
  }
  override packDocument(packId: string) {
    return this.answer<PackDocument>('packDocument', [packId], ok({ description: 'A pack.' }));
  }
  override packPresets(packId: string) {
    return this.answer<PresetList>('packPresets', [packId], ok({ items: [] }));
  }
  override packArtifacts(packId: string, kind?: string, pageCursor?: string) {
    return this.answer<ArtifactPage>('packArtifacts', [packId, kind, pageCursor], ok({ items: [{ kind: 'directive', id: 'DIRECTIVE_001', title: 'Architectural Integrity' }] }));
  }
  override packArtifact(packId: string, kind: string, artifactId: string) {
    return this.answer<ArtifactEnvelope>('packArtifact', [packId, kind, artifactId], ok({ kind, id: artifactId, packId, directive: { title: 'Architectural Integrity', intent: 'Keep boundaries.' } }));
  }
  override artifactReferences(packId: string, kind: string, artifactId: string) {
    return this.answer<ReferenceList>('artifactReferences', [packId, kind, artifactId], ok({ items: [] }));
  }
  override activations() {
    return this.answer<ActivationList>('activations', [], ok({ items: [{ activationId: 'my-project', revision: 'sha256:aaa' }] }));
  }
  override activation(activationId: string) {
    return this.answer<Activation>('activation', [activationId], ok(FIXTURES.activation, 200, '"sha256:etag"'));
  }
  override activationPacks(activationId: string) {
    return this.answer<ActivationPackList>('activationPacks', [activationId], ok({ packs: [FIXTURES.offering.packs[0]] }));
  }
  override effectiveArtifacts(activationId: string, query: EffectiveQuery = {}) {
    return this.answer<EffectiveArtifactPage>('effectiveArtifacts', [activationId, query], ok(FIXTURES.effective));
  }
  override effectiveArtifact(activationId: string, kind: string, artifactId: string) {
    const item = FIXTURES.effective.items.find((i) => i.kind === kind && i.artifactId === artifactId);
    return this.answer<EffectiveArtifactDetail>(
      'effectiveArtifact',
      [activationId, kind, artifactId],
      item
        ? ok({ ...item, activationId, revision: 'sha256:aaa', governanceFingerprint: 'sha256:fff' })
        : refused({ title: 'Artifact not found', status: 404, code: 'artifact_not_found' }),
    );
  }
  override effectiveBody(activationId: string, kind: string, artifactId: string) {
    return this.answer<ArtifactEnvelope>('effectiveBody', [activationId, kind, artifactId], ok({ kind, id: artifactId, packId: 'foundation' }));
  }
  override tensions(activationId: string) {
    return this.answer<TensionsReport>('tensions', [activationId], ok({ activationId, revision: 'r', governanceFingerprint: 'g', tensions: [], findings: [] }));
  }
  override skipped(activationId: string) {
    return this.answer<SkippedReport>('skipped', [activationId], ok({ activationId, revision: 'r', governanceFingerprint: 'g', report: { skippedByScope: [], staleIds: ['x'] } }));
  }

  private change(method: keyof CharterPort, args: unknown[], change: string, kind = 'directive', artifactId = 'DIRECTIVE_001') {
    return this.answer<ActivationChange>(method, args, ok({ revision: 'sha256:bbb', applied: [{ kind, artifactId, change }], cleared: [], skipped: {}, warnings: [] }));
  }
  override createActivation(config: ActivationConfig, activationId?: string) {
    return this.answer<Activation>('createActivation', [config, activationId], ok({ activationId: activationId ?? '01MINTED', revision: 'sha256:new', config }, 201));
  }
  override replaceActivation(activationId: string, config: ActivationConfig, ifMatch: string) {
    return this.answer<Activation>('replaceActivation', [activationId, config, ifMatch], ok({ activationId, revision: 'sha256:rep', config }));
  }
  override deleteActivation(activationId: string, ifMatch: string) {
    return this.answer<null>('deleteActivation', [activationId, ifMatch], ok(null, 204));
  }
  override selectArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string, options?: SelectionOptions) {
    return this.change('selectArtifact', [activationId, kind, artifactId, ifMatch, options], 'added', kind, artifactId);
  }
  override unselectArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    return this.change('unselectArtifact', [activationId, kind, artifactId, ifMatch], 'removed', kind, artifactId);
  }
  override excludeArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    return this.change('excludeArtifact', [activationId, kind, artifactId, ifMatch], 'deactivated', kind, artifactId);
  }
  override reactivateArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    return this.change('reactivateArtifact', [activationId, kind, artifactId, ifMatch], 'reactivated', kind, artifactId);
  }
  override applyPreset(activationId: string, presetId: string, ifMatch: string, options?: PresetOptions) {
    return this.change('applyPreset', [activationId, presetId, ifMatch, options], 'added');
  }

  override registerFromSource(source: PackSource, dryRun: boolean, precondition: RegistrationPrecondition) {
    return this.answer<PackRegistrationStatus>('registerFromSource', [source, dryRun, precondition], ok({ registrationId: 'R1', state: 'pending', packId: source.packId, acceptedAt: 't' }, 202));
  }
  override registerFromArchive(packId: string, archive: Blob, contentType: string, dryRun: boolean, precondition: RegistrationPrecondition) {
    return this.answer<PackRegistrationStatus>('registerFromArchive', [packId, archive, contentType, dryRun, precondition], ok({ registrationId: 'R1', state: 'pending', packId, acceptedAt: 't' }, 202));
  }
  override registration(registrationId: string) {
    return this.answer<PackRegistrationStatus>('registration', [registrationId], ok({
      registrationId, state: 'succeeded', packId: 'foundation', acceptedAt: 't', finishedAt: 't2',
      result: { packId: 'foundation', descriptorPackId: 'D-F', name: 'foundation', version: '4.0.0', revision: 'sha256:r', registrationState: 'registered', outcome: 'created' },
    }));
  }
  override openPacksIndex() {
    return this.answer<OpenPacksIndexAnswer>('openPacksIndex', [], ok({
      source: { kind: 'url', location: 'https://example.test/registration-index-v0.4.0.json' },
      assetBaseUrl: 'https://example.test/download/v0.4.0',
      index: { schema_version: 1, tag: 'v0.4.0', packs: [
        { name: 'foundation', asset: 'foundation-v0.4.0.tar.gz', sha256: 'a'.repeat(64), descriptor_pack_id: 'D-F', version: '4.0.0', level: 'built-in', depends_on: [] },
        { name: 'rust', asset: 'rust-v0.4.0.tar.gz', sha256: 'b'.repeat(64), descriptor_pack_id: 'D-R', version: '2.1.0', level: 'org', depends_on: [{ name: 'foundation', range: '>=4.0,<5' }] },
      ] },
    }));
  }
}
