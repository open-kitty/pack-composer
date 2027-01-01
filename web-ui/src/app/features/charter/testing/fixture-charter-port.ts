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
  EffectiveArtifact,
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
import type { EffectiveGraph } from '../data-access/graph.models';
import { ok, refused, type Result } from '../data-access/result';
import { directiveTitles, graphArtifact, graphOf, recordedOffering } from './fixture-graphs';

/** Fixtures shaped like the answers of a running Charter 0.3.0. */
export const FIXTURES = {
  host: { charterUrl: 'http://127.0.0.1:18080', tokenConfigured: true, tokenSource: 'CHARTER_TOKEN_FILE' } as HostInfo,
  info: {
    serviceVersion: '0.3.0',
    contractVersion: '0.3.0',
    packsContractVersion: '0.3.0',
    packSchemaVersions: [{ schema: 'pack-descriptor', schemaVersion: '2.0' }],
  } as ServiceInfo,
  offering: {
    packs: [
      { packId: 'foundation', descriptorPackId: 'D-F', name: 'foundation', version: '4.0.0', level: 'built-in', dependsOn: [], registrationState: 'registered' },
      { packId: 'python', descriptorPackId: 'D-P', name: 'python', version: '3.1.0', level: 'org', dependsOn: [{ descriptorPackId: 'D-F', range: '>=4.0,<5' }], registrationState: 'modified' },
    ],
    completeness: 'complete',
    refusedClosures: [],
  } as Offering,
  kinds: {
    kinds: [
      { kind: 'directive', artifact: true, activatable: true, artifactKind: 'directive', _links: { artifacts: { href: '/api/v1/packs/{packId}/artifacts?kind=directive', templated: true } } },
      { kind: 'agent_profile', artifact: true, activatable: true, artifactKind: 'agent_profile', _links: { artifacts: { href: '/api/v1/packs/{packId}/artifacts?kind=agent_profile', templated: true } } },
      { kind: 'anti_pattern', artifact: true, activatable: true, artifactKind: 'anti_pattern', _links: {} },
      { kind: 'mission_type', artifact: true, activatable: true, artifactKind: 'mission_type', _links: { artifacts: { href: '/api/v1/packs/{packId}/artifacts?kind=mission_type', templated: true } } },
      { kind: 'lifecycle', artifact: true, activatable: false, artifactKind: 'lifecycle', _links: {} },
    ],
  } as KindTaxonomy,
  activation: {
    activationId: 'my-project',
    revision: 'sha256:aaa',
    config: { schemaVersion: 2, packs: [{ packId: 'foundation' }], selected: { directive: ['DIRECTIVE_001'] } },
  } as Activation,
  /** The body of a mission type under an activation: Charter answers it as a pack's artefact. */
  effectiveMissionType: {
    kind: 'mission_type',
    id: 'software-dev',
    packId: 'foundation',
    completeness: 'complete',
    missionType: { id: 'software-dev', title: 'Software Development', steps: [{ id: 'specify', title: 'Specify' }, { id: 'plan', title: 'Plan' }] },
  } as ArtifactEnvelope,
  effective: {
    activationId: 'my-project',
    revision: 'sha256:aaa',
    governanceFingerprint: 'sha256:fff',
    completeness: 'complete',
    summary: { active: 1, inactive: 1 },
    pageInfo: { hasNextPage: true, nextPageCursor: 'c1', pageSize: 2 },
    items: [
      { kind: 'directive', artifactId: 'DIRECTIVE_001', packId: 'foundation', state: 'active', reason: 'selected', required: false, policy: 'open', enforcement: 'required', _links: { meta: { href: '/api/v1/activations/my-project/artifacts/directive/DIRECTIVE_001/meta' }, artifact: { href: '/api/v1/packs/foundation/artifacts/directive/DIRECTIVE_001' } } },
      { kind: 'agent_profile', artifactId: 'generic-agent', packId: 'foundation', state: 'active', reason: 'locked', required: true, policy: 'locked', _links: { meta: { href: '/api/v1/activations/my-project/artifacts/agent_profile/generic-agent/meta' }, 'effective-artifact': { href: '/api/v1/activations/my-project/artifacts/agent_profile/generic-agent' }, artifact: { href: '/api/v1/packs/foundation/artifacts/agent_profile/generic-agent' } } },
    ],
  } as EffectiveArtifactPage,
  presets: {
    items: [
      { id: 'starter', description: 'The directives to begin with.', activatedDirectives: [{ id: 'DIRECTIVE_001', mustHave: true }, { id: 'DIRECTIVE_002', mustHave: false }] },
    ],
  } as PresetList,
  references: {
    items: [
      { reference: 'DIRECTIVE_002', relation: 'requires', holdingPack: { packId: 'foundation' } },
      { reference: 'DIRECTIVE_099', relation: 'suggests' },
    ],
  } as ReferenceList,
  tensions: {
    activationId: 'my-project',
    revision: 'sha256:aaa',
    governanceFingerprint: 'sha256:fff',
    tensions: [{ summary: 'Two directives pull apart' }],
    findings: [{ summary: 'One directive names a missing tactic' }],
  } as TensionsReport,
  missionType: {
    title: 'Software development',
    steps: [
      { id: 'specify', title: 'Specify the change', transitions: [{ event: 'specified', to: 'plan', guards: ['spec_committed'] }] },
      { id: 'plan', title: 'Plan the work' },
      { id: 'retrospect', onDemand: true },
    ],
    workPackageLifecycle: {
      ref: 'work-package', pack: 'foundation', id: 'work-package', title: 'Work package', initial: 'planned',
      states: [
        { id: 'planned', title: 'Planned', terminal: false },
        { id: 'in_review', title: 'In review', terminal: false },
        { id: 'done', title: 'Done', terminal: true },
      ],
      transitions: [{ from: 'planned', to: 'in_review', event: 'submitted', guards: [], actions: [] }],
    },
  },
};

/**
 * The effective list with, as its last item, one Charter serves no read of: it carries no `_links`.
 * Kept apart, because specs build on the items of `FIXTURES.effective` and count them.
 */
const EFFECTIVE_WITH_UNREADABLE: EffectiveArtifactPage = {
  ...FIXTURES.effective,
  summary: { active: 2, inactive: 1 },
  pageInfo: { hasNextPage: true, nextPageCursor: 'c1', pageSize: 3 },
  items: [
    ...FIXTURES.effective.items,
    { kind: 'anti_pattern', artifactId: 'anemic-domain-model', packId: 'architecture', state: 'inactive', reason: 'not_selected', required: false, policy: 'open' },
  ],
};

/** How the mission type stands under the activation. Its body is a read of its own. */
const MISSION_TYPE_STANDING: EffectiveArtifact = {
  kind: 'mission_type', artifactId: FIXTURES.effectiveMissionType.id, packId: 'foundation', state: 'active', reason: 'selected', required: false, policy: 'open',
};

/** The member an envelope holds its body in, as Charter names it: `agent_profile` in `agentProfile`. */
const memberOf = (kind: string) => kind.replace(/_(\w)/g, (_, c: string) => c.toUpperCase());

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

  private answer<T>(method: keyof CharterPort, args: unknown[], fallback: Result<T> | Promise<Result<T>>): Promise<Result<T>> {
    this.calls.push({ method, args });
    const override = this.answers[method] as Result<T> | undefined;
    return Promise.resolve(override ?? fallback);
  }

  /** Charter has one read for a mission type under an activation: it gives the pack and the body at once. */
  private effectiveMissionType(id: string): Result<ArtifactEnvelope> {
    return id === FIXTURES.effectiveMissionType.id
      ? ok(FIXTURES.effectiveMissionType)
      : refused({ title: 'Mission type not found', status: 404, code: 'mission_type_not_found' });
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
    return this.answer<Offering>('offering', [], recordedOffering() ?? ok(FIXTURES.offering));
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
    return this.answer<PresetList>('packPresets', [packId], ok(FIXTURES.presets));
  }
  override packArtifacts(packId: string, kind?: string, pageCursor?: string, pageSize?: number) {
    return this.answer<ArtifactPage>('packArtifacts', [packId, kind, pageCursor, pageSize], ok({ items: [{ kind: 'directive', id: 'DIRECTIVE_001', title: 'Architectural Integrity' }] }));
  }
  override packArtifact(packId: string, kind: string, artifactId: string) {
    const body =
      kind === 'mission_type'
        ? { missionType: FIXTURES.missionType }
        : { [memberOf(kind)]: { title: 'Architectural Integrity', intent: 'Keep boundaries.' } };
    return this.answer<ArtifactEnvelope>('packArtifact', [packId, kind, artifactId], ok({ kind, id: artifactId, packId, completeness: 'complete', ...body }));
  }
  override artifactReferences(packId: string, kind: string, artifactId: string) {
    return this.answer<ReferenceList>('artifactReferences', [packId, kind, artifactId], ok(FIXTURES.references));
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
    return this.answer<EffectiveArtifactPage>(
      'effectiveArtifacts',
      [activationId, query],
      query.kind === 'directive' && query.include === 'body' ? directiveTitles(activationId, query) : ok(EFFECTIVE_WITH_UNREADABLE),
    );
  }
  override effectiveArtifact(activationId: string, kind: string, artifactId: string) {
    const item = [...FIXTURES.effective.items, MISSION_TYPE_STANDING].find((i) => i.kind === kind && i.artifactId === artifactId);
    return this.answer<EffectiveArtifactDetail>(
      'effectiveArtifact',
      [activationId, kind, artifactId],
      graphArtifact(activationId, kind, artifactId, item).then(
        (detail) =>
          detail ??
          (item
            ? ok({ ...item, activationId, revision: 'sha256:aaa', governanceFingerprint: 'sha256:fff' })
            : refused({ title: 'Artifact not found', status: 404, code: 'artifact_not_found' })),
      ),
    );
  }
  override effectiveBody(activationId: string, kind: string, artifactId: string) {
    if (kind === 'mission_type') {
      return this.answer<ArtifactEnvelope>('effectiveBody', [activationId, kind, artifactId], this.effectiveMissionType(artifactId));
    }
    return this.answer<ArtifactEnvelope>('effectiveBody', [activationId, kind, artifactId], ok({ kind, id: artifactId, packId: 'foundation', ...(kind === 'agent_profile' && { completeness: 'complete' }), [memberOf(kind)]: { name: artifactId } }));
  }
  override effectiveGraph(activationId: string) {
    return this.answer<EffectiveGraph>('effectiveGraph', [activationId], graphOf(activationId));
  }
  override tensions(activationId: string) {
    return this.answer<TensionsReport>('tensions', [activationId], ok({ ...FIXTURES.tensions, activationId }));
  }
  override skipped(activationId: string) {
    return this.answer<SkippedReport>('skipped', [activationId], ok({ activationId, revision: 'r', governanceFingerprint: 'g', report: { skippedByScope: [], staleIds: ['x'] } }));
  }

  private change(method: keyof CharterPort, args: unknown[], change: string, kind = 'directive', artifactId = 'DIRECTIVE_001') {
    return this.answer<ActivationChange>(method, args, ok({ revision: 'sha256:bbb', applied: [{ kind, artifactId, change }], cleared: [], skipped: {}, warnings: [] }));
  }
  /** Charter creates under a chosen id only when it stores none there. */
  override createActivation(config: ActivationConfig, activationId?: string) {
    if (activationId === FIXTURES.activation.activationId) {
      return this.answer<Activation>(
        'createActivation',
        [config, activationId],
        refused({ title: 'Precondition Failed', status: 412, detail: 'An activation is already stored under this id.' }),
      );
    }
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
  /** Charter refuses to exclude what a pack requires and locks. */
  override excludeArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string) {
    const item = FIXTURES.effective.items.find((i) => i.kind === kind && i.artifactId === artifactId);
    if (item?.required && item.policy === 'locked') {
      return this.answer<ActivationChange>(
        'excludeArtifact',
        [activationId, kind, artifactId, ifMatch],
        refused({
          title: 'Conflict',
          status: 409,
          detail: `${kind} ${artifactId} is required and locked.`,
          requiredBy: [{ packId: item.packId }],
        }),
      );
    }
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
  /** Reports the pack last asked for as registered. */
  override registration(registrationId: string) {
    const asked = [...this.calls].reverse().find((c) => c.method.startsWith('registerFrom'));
    const source = asked?.args[0] as PackSource | string | undefined;
    const packId = (typeof source === 'string' ? source : source?.packId) ?? 'foundation';
    const { descriptorPackId, version } =
      packId === 'rust'
        ? { descriptorPackId: 'D-R', version: '2.1.0' }
        : (FIXTURES.offering.packs.find((p) => p.packId === packId) ?? { descriptorPackId: 'D-OWN', version: '1.0.0' });
    return this.answer<PackRegistrationStatus>('registration', [registrationId], ok({
      registrationId, state: 'succeeded', packId, acceptedAt: 't', finishedAt: 't2',
      result: {
        packId, descriptorPackId, name: packId, version, revision: 'sha256:r', registrationState: 'registered', outcome: 'created',
        notices: { newlyRequired: ['directive DIRECTIVE_001'] },
        diagnostics: [{ severity: 'warning', detail: 'One tactic names no directive.' }],
      },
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
