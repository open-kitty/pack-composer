import type { Links } from './charter.models';

/**
 * Charter's graph of an activation: what is in force, and the relations among
 * it. Kinds and relation words are plain strings, because Charter may add to them.
 */
export interface EffectiveGraph {
  activationId: string;
  revision: string;
  governanceFingerprint: string;
  /** `complete`, or `partial` when something is missing. Older services do not say. */
  completeness?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  layerOverrides: LayerOverride[];
  _links?: Links;
}

/** An artefact in force, or a step of a mission type in force. */
export interface GraphNode {
  urn: string;
  kind: string;
  /**
   * How the node can be read under the activation. `meta`: how the artefact stands.
   * `effective-artifact`: a read of its own, which only some kinds and the steps have
   * since Charter 0.3.0; before, whatever had a page had it, and nothing had `meta`.
   * Some kinds have no link at all.
   */
  _links?: Links;
}

export interface GraphEdge {
  source: string;
  relation: string;
  target: string;
  /** Only a `tension` carries the members below. It has no direction: Charter writes it once. */
  when?: string;
  reason?: string;
  reconciledBy?: string[];
}

/** One replaced version of an artefact; one replaced twice has two of these. */
export interface LayerOverride {
  artifact: string;
  winner: { packId: string };
  loser: { packId: string };
}
