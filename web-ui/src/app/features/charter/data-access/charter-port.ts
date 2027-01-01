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
} from './charter.models';
import type { EffectiveGraph } from './graph.models';
import type { Result } from './result';

/** What the host says about itself: never the token, only whether it has one. */
export interface HostInfo {
  charterUrl: string;
  tokenConfigured: boolean;
  tokenSource: string;
}

export interface EffectiveQuery {
  kind?: string;
  state?: string;
  pageCursor?: string;
  /** Asks for each artefact's body with it. */
  include?: 'body';
  pageSize?: number;
}

/**
 * The Charter port: transport-free, typed from the contract, and never throws.
 * Feature state depends on this abstraction; the HTTP adapter and test
 * fixtures implement it.
 */
export abstract class CharterPort {
  abstract hostInfo(): Promise<Result<HostInfo>>;
  abstract root(): Promise<Result<ApiRoot>>;
  abstract info(): Promise<Result<ServiceInfo>>;
  abstract offering(): Promise<Result<Offering>>;
  abstract kinds(): Promise<Result<KindTaxonomy>>;

  abstract pack(packId: string): Promise<Result<Pack>>;
  abstract packDocument(packId: string): Promise<Result<PackDocument>>;
  abstract packPresets(packId: string): Promise<Result<PresetList>>;
  abstract packArtifacts(packId: string, kind?: string, pageCursor?: string, pageSize?: number): Promise<Result<ArtifactPage>>;
  abstract packArtifact(packId: string, kind: string, artifactId: string): Promise<Result<ArtifactEnvelope>>;
  abstract artifactReferences(packId: string, kind: string, artifactId: string): Promise<Result<ReferenceList>>;

  abstract activations(): Promise<Result<ActivationList>>;
  abstract activation(activationId: string): Promise<Result<Activation>>;
  abstract activationPacks(activationId: string): Promise<Result<ActivationPackList>>;
  abstract effectiveArtifacts(activationId: string, query?: EffectiveQuery): Promise<Result<EffectiveArtifactPage>>;
  /** How one item stands under an activation. Where Charter answers that depends on the kind; the adapter finds it. */
  abstract effectiveArtifact(activationId: string, kind: string, artifactId: string): Promise<Result<EffectiveArtifactDetail>>;
  /**
   * The body of an artefact as it is in force under an activation, for the
   * kinds read there (agent_profile, skill, mission_type). It can differ from
   * the pack's: a mission type carries the guards the step enhancements in
   * force add. A skill is answered as its pack declares it.
   */
  abstract effectiveBody(activationId: string, kind: string, artifactId: string): Promise<Result<ArtifactEnvelope>>;
  /** What is in force under an activation and the relations among it, in one answer. */
  abstract effectiveGraph(activationId: string): Promise<Result<EffectiveGraph>>;
  abstract tensions(activationId: string): Promise<Result<TensionsReport>>;
  abstract skipped(activationId: string): Promise<Result<SkippedReport>>;

  // Activation administration (slice S3). Every write but a create names the
  // revision it was read at (If-Match); Charter refuses a stale one (412) and
  // the port never retries.

  /** Creates an activation: under the id given (refused if it exists), or under an id Charter mints. */
  abstract createActivation(config: ActivationConfig, activationId?: string): Promise<Result<Activation>>;
  abstract replaceActivation(activationId: string, config: ActivationConfig, ifMatch: string): Promise<Result<Activation>>;
  abstract deleteActivation(activationId: string, ifMatch: string): Promise<Result<null>>;
  abstract selectArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string, options?: SelectionOptions): Promise<Result<ActivationChange>>;
  abstract unselectArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string): Promise<Result<ActivationChange>>;
  abstract excludeArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string): Promise<Result<ActivationChange>>;
  abstract reactivateArtifact(activationId: string, kind: string, artifactId: string, ifMatch: string): Promise<Result<ActivationChange>>;
  abstract applyPreset(activationId: string, presetId: string, ifMatch: string, options?: PresetOptions): Promise<Result<ActivationChange>>;

  // Pack registration (slice S4). A registration is asynchronous: Charter
  // answers 202 with a status, which is then followed until it ends.

  /** Registers a whole pack from a source Charter fetches. With dryRun, Charter judges it and stores nothing. */
  abstract registerFromSource(source: PackSource, dryRun: boolean, precondition: RegistrationPrecondition): Promise<Result<PackRegistrationStatus>>;
  /** Registers a whole pack from an archive the person uploads. */
  abstract registerFromArchive(packId: string, archive: Blob, contentType: string, dryRun: boolean, precondition: RegistrationPrecondition): Promise<Result<PackRegistrationStatus>>;
  abstract registration(registrationId: string): Promise<Result<PackRegistrationStatus>>;
  /** Open Packs' published registration index, read by the host. Discovery only: Charter says what is registered. */
  abstract openPacksIndex(): Promise<Result<OpenPacksIndexAnswer>>;

  /** The contract version the last answer from Charter named, if any. */
  abstract lastContractVersion(): string | null;
}
