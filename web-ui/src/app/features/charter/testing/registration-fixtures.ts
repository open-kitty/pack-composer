import type {
  IndexPack,
  OpenPacksIndexAnswer,
  Pack,
  PackRegistrationStatus,
  PackSource,
  Problem,
  RegistrationPrecondition,
} from '../data-access/charter.models';
import { ok, refused, type Refused, type Result, type Unavailable } from '../data-access/result';
import { FixtureCharterPort } from './fixture-charter-port';

/** `event-driven` and the packs it builds on, as Open Packs v0.4.0 publishes them. */
const PACKS: IndexPack[] = [
  {
    name: 'foundation', asset: 'foundation-v0.4.0.tar.gz', sha256: 'bf33b982689ebc06e5881de06309de52415573b9fb8a5ec5478c3e98f31b66a8',
    descriptor_pack_id: '01M75HSYR9S9KPA372PHGT0EX3', version: '4.0.0', level: 'built-in',
    depends_on: [],
  },
  {
    name: 'testing', asset: 'testing-v0.4.0.tar.gz', sha256: 'b579e5575a1be241c77593e02e2f91ca563f540bcf2e9a980359ab2a0d4d3351',
    descriptor_pack_id: '01M75PCTC6HS38NX8HJGT26VTP', version: '4.0.0', level: 'built-in',
    depends_on: [{ descriptor_pack_id: '01M75HSYR9S9KPA372PHGT0EX3', range: '==4.0.0', name: 'foundation' }],
  },
  {
    name: 'writing', asset: 'writing-v0.4.0.tar.gz', sha256: 'dcc5b9a2d4932feec042ae88558aae08b538ec9fa2ab81f04cbf8840fab7217f',
    descriptor_pack_id: '01M75HSYS69RYRFPB4WCC5AC9D', version: '4.0.0', level: 'built-in',
    depends_on: [{ descriptor_pack_id: '01M75HSYR9S9KPA372PHGT0EX3', range: '==4.0.0', name: 'foundation' }],
  },
  {
    name: 'refactoring', asset: 'refactoring-v0.4.0.tar.gz', sha256: '90a6b957b7f68bc574d08492fb7428ea496fa35f969e486e796f9847d90041c7',
    descriptor_pack_id: '01M75PCTD0V3AFZA9EAXDJ894D', version: '4.0.0', level: 'built-in',
    depends_on: [
      { descriptor_pack_id: '01M75HSYR9S9KPA372PHGT0EX3', range: '==4.0.0', name: 'foundation' },
      { descriptor_pack_id: '01M75PCTC6HS38NX8HJGT26VTP', range: '==4.0.0', name: 'testing' },
    ],
  },
  {
    name: 'architecture', asset: 'architecture-v0.4.0.tar.gz', sha256: '1470d95f1b9a016218901c2fe9e8726a6ee6e670c23dd55d42220e55845242cd',
    descriptor_pack_id: '01M75PCTDT75M19ZMXHRES4CSJ', version: '4.0.0', level: 'built-in',
    depends_on: [
      { descriptor_pack_id: '01M75HSYR9S9KPA372PHGT0EX3', range: '==4.0.0', name: 'foundation' },
      { descriptor_pack_id: '01M75PCTD0V3AFZA9EAXDJ894D', range: '==4.0.0', name: 'refactoring' },
      { descriptor_pack_id: '01M75HSYS69RYRFPB4WCC5AC9D', range: '==4.0.0', name: 'writing' },
    ],
  },
  {
    name: 'event-driven', asset: 'event-driven-v0.4.0.tar.gz', sha256: 'b7d6d7d0ad5a2024c17b307bb38f3fce1cb7ddc8af62e2ac85aed6c3d9b8aa1d',
    descriptor_pack_id: '01M6MF4FV4FEBPHD67V9PECGTD', version: '4.2.0', level: 'org',
    depends_on: [{ descriptor_pack_id: '01M75PCTDT75M19ZMXHRES4CSJ', range: '>=4.0,<5', name: 'architecture' }],
  },
];

/** The host's answer for an index of these six packs. */
export const EVENT_DRIVEN_INDEX: OpenPacksIndexAnswer = {
  source: { kind: 'url', location: 'https://example.test/registration-index-v0.4.0.json' },
  assetBaseUrl: 'https://example.test/download/v0.4.0',
  index: { schema_version: 1, tag: 'v0.4.0', packs: PACKS },
};

/** The descriptor id of `acme`, a pack of one's own, and of a pack that is in no index. */
export const ACME_ID = '01M4P01D5TWB5FKZGNNQG3943R';
export const LOST_ID = '01M4P01D5TWB5FKZGNNQG3943Q';

/** Charter's refusal of `acme` because it holds none of the packs with these descriptor ids, in its own words. */
export function acmeMisses(...ids: string[]): Problem {
  return closureMisses({ name: 'acme', id: ACME_ID }, ...ids);
}

/** The same where another pack in what `acme` builds on is the one that depends on them. */
export function closureMisses(dependent: { name: string; id: string }, ...ids: string[]): Problem {
  const code = 'pack_dependency_unknown';
  const violations = ids.map((id) => ({
    pointer: '',
    code,
    detail: `In the closure rooted at acme: pack \`${dependent.name}\` (${dependent.id}) depends on pack \`${id}\`, which no configured pack declares`,
  }));
  const problem = { title: 'Pack dependency unknown', status: 422, code, packs: [{ descriptorPackId: dependent.id, packId: dependent.name, name: dependent.name }] };
  if (ids.length === 1) return { ...problem, detail: violations[0].detail };
  return { ...problem, detail: `${violations[0].detail} (${ids.length} fault(s); every one is in violations)`, violations };
}

/** What Charter says a registration changes for force: it gives this for every pack of Open Packs. */
export const NOTICES = {
  activationsAffected: [],
  floorAdded: [],
  floorRemoved: [],
  locksAdded: [{ kind: 'agent_profile', artifactId: 'generic-agent' }],
  locksRemoved: [],
  packsAwaitingUpgrade: [],
};

/** What Charter says of one registration: a state it is in, or an answer that gives none. */
export type RegistrationAnswer = { state: string; problem?: Problem } | Refused | Unavailable;

/** Charter's answers for one pack. By default it accepts the request, and the first status read says succeeded. */
export interface PackAnswers {
  readonly request?: RegistrationAnswer;
  /** One for each status read; the last one stands for all later reads. */
  readonly reads?: readonly RegistrationAnswer[];
}

/** Answers for the rest of the port; those about registrations are given per pack. */
type Answers = Omit<
  NonNullable<ConstructorParameters<typeof FixtureCharterPort>[0]>,
  'registerFromSource' | 'registerFromArchive' | 'registration'
>;

/** The shared fixture port with answers per pack id, and a registration id of its own for each request. */
export class RegistrationFixturePort extends FixtureCharterPort {
  private readonly accepted: { packId: string; outcome: string; reads: RegistrationAnswer[] }[] = [];

  constructor(
    private readonly perPack: Readonly<Record<string, PackAnswers>> = {},
    answers: Answers = {},
  ) {
    super({ openPacksIndex: ok(EVENT_DRIVEN_INDEX), ...answers });
  }

  override registerFromSource(source: PackSource, dryRun: boolean, precondition: RegistrationPrecondition) {
    this.calls.push({ method: 'registerFromSource', args: [source, dryRun, precondition] });
    return this.register(source.packId, precondition);
  }

  override registerFromArchive(packId: string, archive: Blob, contentType: string, dryRun: boolean, precondition: RegistrationPrecondition) {
    this.calls.push({ method: 'registerFromArchive', args: [packId, archive, contentType, dryRun, precondition] });
    return this.register(packId, precondition);
  }

  override registration(registrationId: string) {
    this.calls.push({ method: 'registration', args: [registrationId] });
    const registration = this.accepted[Number(registrationId.slice(1)) - 1];
    if (!registration) return Promise.resolve(refused({ title: 'Registration not found', status: 404 }));
    const { packId, outcome, reads } = registration;
    return Promise.resolve(this.status(registrationId, packId, outcome, reads.length > 1 ? reads.shift()! : reads[0]));
  }

  private register(packId: string, precondition: RegistrationPrecondition) {
    const outcome = 'ifMatch' in precondition ? 'replaced' : 'created';
    const { request = { state: 'pending' }, reads = [{ state: 'succeeded' }] } = this.perPack[packId] ?? {};
    if ('state' in request) this.accepted.push({ packId, outcome, reads: [...reads] });
    return Promise.resolve(this.status(`R${this.accepted.length}`, packId, outcome, request, 202));
  }

  private status(registrationId: string, packId: string, outcome: string, answer: RegistrationAnswer, code = 200): Result<PackRegistrationStatus> {
    if (!('state' in answer)) return answer;
    const listed = PACKS.find((p) => p.name === packId);
    const result = {
      packId, descriptorPackId: listed?.descriptor_pack_id ?? `D-${packId}`, name: packId, version: listed?.version ?? '1.0.0',
      revision: `sha256:${packId}`, registrationState: 'registered', outcome, notices: NOTICES,
    };
    return ok({ registrationId, packId, acceptedAt: 't', ...answer, result: answer.state === 'succeeded' ? result : undefined }, code);
  }
}

/**
 * The same port, which also holds what it registered: the offering and each
 * pack are answered from `held`, by pack id, and every registration read as
 * succeeded is added to it.
 */
export class HoldingFixturePort extends RegistrationFixturePort {
  readonly held = new Map<string, Pack>();

  constructor(names: readonly string[] = [], perPack: Readonly<Record<string, PackAnswers>> = {}, answers: Answers = {}) {
    super(perPack, answers);
    for (const name of names) this.hold(name);
  }

  /** Holds this pack as the index lists it, but for what is given. */
  hold(name: string, but: Partial<Pack> = {}): void {
    const listed = PACKS.find((p) => p.name === name);
    this.held.set(name, {
      packId: name, descriptorPackId: listed?.descriptor_pack_id ?? `D-${name}`, name, version: listed?.version ?? '1.0.0',
      revision: `sha256:held-${name}`, registrationState: 'registered', ...but,
    });
  }

  override offering() {
    this.calls.push({ method: 'offering', args: [] });
    return Promise.resolve(ok({ packs: [...this.held.values()].map((p) => ({ ...p, dependsOn: [] })), refusedClosures: [] }));
  }

  override pack(packId: string) {
    this.calls.push({ method: 'pack', args: [packId] });
    const pack = this.held.get(packId);
    return Promise.resolve(pack ? ok(pack) : refused({ title: 'Pack not found', status: 404 }));
  }

  override async registration(registrationId: string) {
    const read = await super.registration(registrationId);
    if (read.kind === 'ok' && read.data.result) this.hold(read.data.packId, { revision: read.data.result.revision });
    return read;
  }
}
