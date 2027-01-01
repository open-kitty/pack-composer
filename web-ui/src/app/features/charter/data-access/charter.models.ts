/**
 * The parts of Charter's contract (charter API 0.3.0) this interface
 * reads. Written from the published OpenAPI document and the answers of a
 * running 0.3.0, not from any copy of Charter's rules. Values Charter names
 * from a closed list it may extend (a state, a reason, a policy) are kept as
 * plain strings: the interface shows what Charter says.
 */

/** The contract release this interface was written against. */
export const PINNED_CONTRACT_VERSION = '0.3.0';

export interface Link {
  href: string;
  method?: string;
  templated?: boolean;
}
export type Links = Record<string, Link | undefined>;

/** application/problem+json, as Charter answers every refusal. */
export interface Problem {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  code?: string;
  retryable?: boolean;
  violations?: RefusalViolation[];
  packs?: RefusalPack[];
  requiredBy?: { packId: string; name?: string; descriptorPackId?: string }[];
}

export interface RefusalViolation {
  pointer: string;
  code: string;
  detail: string;
}

export interface RefusalPack {
  descriptorPackId: string;
  packId: string;
  name: string;
}

export interface ServiceInfo {
  serviceVersion: string;
  contractVersion: string;
  packsContractVersion: string;
  packSchemaVersions: { schema: string; schemaVersion: string }[];
  worktree?: string;
  sourceFingerprint?: string;
  _links?: Links;
}

export interface ApiRoot {
  _links: Links;
}

export interface PackDependency {
  descriptorPackId: string;
  range?: string;
  version?: string;
}

export interface OfferingPack {
  packId: string;
  descriptorPackId: string;
  name: string;
  version: string;
  level?: string;
  dependsOn: PackDependency[];
  registrationState: string;
  registeredRevision?: string;
  _links?: Links;
}

export interface RefusedClosure {
  /** The pack id the closure starts from. */
  root?: string;
  code?: string;
  detail?: string;
  packs?: RefusalPack[];
  [key: string]: unknown;
}

export interface Offering {
  /** `partial` exactly when `refusedClosures` lists something. Older services do not say. */
  completeness?: string;
  packs: OfferingPack[];
  refusedClosures?: RefusedClosure[];
  _links?: Links;
}

export interface KindEntry {
  kind: string;
  artifact: boolean;
  activatable: boolean;
  plural?: string;
  /** The word Charter's lists take and show for the kind; not always the kind's own. */
  artifactKind?: string;
  _links?: Links;
}

export interface KindTaxonomy {
  kinds: KindEntry[];
}

export interface Pack {
  packId: string;
  descriptorPackId: string;
  name: string;
  version: string;
  revision: string;
  registrationState: string;
  registeredRevision?: string;
  _links?: Links;
}

/** The most items a request may ask for in one page. */
export const MAX_PAGE_SIZE = 200;

export interface PageInfo {
  hasNextPage: boolean;
  nextPageCursor: string | null;
  pageSize: number;
}

export interface ArtifactSummary {
  kind: string;
  id: string;
  title?: string;
  _links?: Links;
}

export interface ArtifactPage {
  items: ArtifactSummary[];
  page?: PageInfo;
  _links?: Links;
}

/**
 * An artefact as Charter answers it: kind, id and pack, plus the member that
 * holds the kind's own body (for example `directive`, `agentProfile` or
 * `missionType`). The interface renders that body as it comes. Other members
 * may stand beside it, such as `governance` or `diagnostics`.
 */
export interface ArtifactEnvelope {
  kind: string;
  id: string;
  packId: string;
  /** Whether Charter could answer all of it: `complete`, or another word. Not every answer says it; 0.2.0-rc.10 never does. */
  completeness?: string;
  _links?: Links;
  [member: string]: unknown;
}

export interface ArtifactReference {
  reference: string;
  relation: string;
  urn?: string;
  holdingPack?: { packId: string; name?: string };
  _links?: Links;
}

export interface ReferenceList {
  items: ArtifactReference[];
}

export interface PresetMember {
  id: string;
  mustHave: boolean;
}

export interface Preset {
  id: string;
  description?: string;
  _links?: Links;
  /** activatedDirectives, activatedTactics, activatedMissionTypes and the like. */
  [member: string]: unknown;
}

export interface PresetList {
  items: Preset[];
}

export interface PackDocument {
  [member: string]: unknown;
}

export interface ActivationConfig {
  schemaVersion: number;
  packs: { packId: string; [key: string]: unknown }[];
  selected?: Record<string, string[]>;
  deactivated?: Record<string, string[]>;
  [member: string]: unknown;
}

export interface Activation {
  activationId: string;
  revision: string;
  config: ActivationConfig;
  denyNotApplied?: unknown[];
  _links?: Links;
}

export interface ActivationSummary {
  activationId: string;
  revision?: string;
  _links?: Links;
  [member: string]: unknown;
}

export interface ActivationList {
  items: ActivationSummary[];
  unreadable?: unknown[];
  _links?: Links;
}

export interface EffectiveArtifact {
  kind: string;
  artifactId: string;
  packId: string;
  state: string;
  reason?: string;
  required?: boolean;
  policy?: string;
  enforcement?: string;
  _links?: Links;
  [member: string]: unknown;
}

export interface EffectiveSummary {
  [state: string]: number;
}

export interface EffectiveArtifactPage {
  activationId: string;
  revision: string;
  governanceFingerprint: string;
  /** `complete`, or `partial` when something is missing. Older services do not say. */
  completeness?: string;
  summary?: EffectiveSummary;
  items: EffectiveArtifact[];
  /** The effective list names its paging pageInfo (a pack's artefact list names it page). */
  pageInfo?: PageInfo;
  _links?: Links;
}

/**
 * One artefact under one activation. What Charter says of it depends on the
 * kind: a mission type is answered in the envelope of a pack's artefact, with
 * only its kind, id, pack, body and links; an asset has no state, reason,
 * required or enforcement.
 * The activation and the artefact's id are left out here: a mission type's
 * answer has no activation and calls its id `id`. Take both from what was
 * asked for.
 */
export interface EffectiveArtifactDetail {
  kind: string;
  packId: string;
  state?: string;
  reason?: string;
  required?: boolean;
  policy?: string;
  enforcement?: string;
  revision?: string;
  governanceFingerprint?: string;
  _links?: Links;
}

export interface TensionsReport {
  activationId: string;
  revision: string;
  governanceFingerprint: string;
  tensions: Record<string, unknown>[];
  findings: Record<string, unknown>[];
}

export interface SkippedReport {
  activationId: string;
  revision: string;
  governanceFingerprint: string;
  report: Record<string, unknown[]>;
}

export interface ActivationPackList {
  packs: OfferingPack[];
}

/** One change a write made, as Charter reports it. */
export interface AppliedChange {
  kind: string;
  artifactId: string;
  change: string;
  [member: string]: unknown;
}

/** What a per-artefact write or a preset changed (ActivationChange). */
export interface ActivationChange {
  revision: string;
  applied: AppliedChange[];
  cleared?: AppliedChange[];
  skipped?: Record<string, unknown[]>;
  droppedPins?: unknown[];
  warnings?: unknown[];
  _links?: Links;
}

export interface SelectionOptions {
  /** The kinds the selection cascades into; absent means no cascade. */
  cascade?: string[];
  includeDeactivated?: boolean;
}

export interface PresetOptions {
  force?: boolean;
  replace?: boolean;
}

/** The body of a registration from a source (PackSource): one closed object. */
export interface PackSource {
  kind: 'https_archive' | 'git' | 'filesystem';
  packId: string;
  url?: string;
  ref?: string;
  commit?: string;
  sha256?: string;
  path?: string;
}

export interface PackRegistrationResult {
  packId: string;
  descriptorPackId: string;
  name: string;
  version: string;
  revision: string;
  registrationState: string;
  outcome?: string;
  previousVersion?: string;
  previousRevision?: string;
  previousRegistrationState?: string;
  dryRun?: boolean;
  source?: Record<string, unknown>;
  notices?: Record<string, unknown>;
  diagnostics?: Record<string, unknown>[];
  _links?: Links;
}

/** The status of one registration: pending, running, then succeeded or refused for good. */
export interface PackRegistrationStatus {
  registrationId: string;
  state: string;
  packId: string;
  acceptedAt: string;
  finishedAt?: string;
  result?: PackRegistrationResult;
  problem?: Problem;
  _links?: Links;
}

/** One pack of Open Packs' registration index, as Open Packs publishes it. */
export interface IndexPack {
  name: string;
  asset: string;
  sha256: string;
  descriptor_pack_id?: string;
  version: string;
  level?: string;
  depends_on?: { name?: string; range?: string; descriptor_pack_id?: string }[];
}

export interface RegistrationIndex {
  schema_version: number;
  tag: string;
  commit?: string;
  packs: IndexPack[];
}

/** What the host answers for the index: the index, where it came from, and where its archives are. */
export interface OpenPacksIndexAnswer {
  source: { kind: string; location: string };
  assetBaseUrl: string | null;
  index: RegistrationIndex;
}

/**
 * The precondition a registration names: replace the pack only at the revision
 * the page read (If-Match), or create it only if Charter holds none under the
 * id (If-None-Match: *). Without one, Charter's last writer wins on the whole
 * pack.
 */
export type RegistrationPrecondition = { ifMatch: string } | { ifNoneMatch: '*' };
