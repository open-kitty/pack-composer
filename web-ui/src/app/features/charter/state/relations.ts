import type { EffectiveGraph, GraphNode } from '../data-access/graph.models';
import { idOf } from './urn';

/** A node as a page names it. */
export interface NodeRef {
  urn: string;
  kind: string;
  id: string;
  /** Only for a directive whose title was read. */
  title?: string;
}

/** The neighbours a node has under one relation word, on one side. */
export interface NodeGroup {
  /** `in`: the neighbours point at the node. `out`: the node points at them. */
  direction: 'in' | 'out';
  relation: string;
  nodes: NodeRef[];
}

/** A tension has two sides and no direction. */
export interface NodeTension {
  other: NodeRef;
  when?: string;
  reason?: string;
  /** Empty when Charter names none in force. */
  reconciledBy: NodeRef[];
}

export interface NodeRelations {
  node: NodeRef;
  page: NodePage | null;
  groups: NodeGroup[];
  tensions: NodeTension[];
  /** The packs whose versions the version in force replaced, by the pack that holds it. */
  replaced: { winner: string; losers: string[] }[];
}

export interface KindGroup {
  kind: string;
  nodes: NodeRef[];
}

/** The artefact's page Charter links a node to. A step has none of its own: it names its mission type's. */
export interface NodePage {
  kind: string;
  artifactId: string;
  step: boolean;
}

/** `meta` leads to how the artefact stands, one step below its address. */
const STANDING = /^\/api\/v1\/activations\/[^/]+\/artifacts\/([^/]+)\/([^/]+)\/meta$/;
/** What follows kind and id is a step of a mission type. */
const OWN_READ = /^\/api\/v1\/activations\/[^/]+\/artifacts\/([^/]+)\/([^/]+)(\/.+)?$/;

/** The page a node's own link leads to; null when Charter offers none, or a link that cannot be read. */
export function pageOf(node: GraphNode): NodePage | null {
  return (
    pageAt(STANDING.exec(node._links?.['meta']?.href ?? '')) ??
    pageAt(OWN_READ.exec(node._links?.['effective-artifact']?.href ?? ''))
  );
}

function pageAt(link: RegExpExecArray | null): NodePage | null {
  if (!link) return null;
  try {
    return {
      kind: decodeURIComponent(link[1]),
      artifactId: decodeURIComponent(link[2]),
      step: link[3] !== undefined,
    };
  } catch {
    return null;
  }
}

/**
 * The node an artefact's page is about. Found by the node's link, because the
 * graph may name the kind differently: a `glossary` is a `glossary_context` there.
 */
export function nodeAt(
  graph: EffectiveGraph,
  kind: string,
  artifactId: string,
): GraphNode | undefined {
  return graph.nodes.find((node) => {
    const page = pageOf(node);
    return page !== null && !page.step && page.kind === kind && page.artifactId === artifactId;
  });
}

type Titles = ReadonlyMap<string, string>;

/** Every relation Charter's graph holds for a node, and no other; undefined if it does not list the node. */
export function relationsOf(
  graph: EffectiveGraph,
  urn: string,
  titles?: Titles,
): NodeRelations | undefined {
  const nodes = new Map(graph.nodes.map((node) => [node.urn, node]));
  const node = nodes.get(urn);
  if (!node) return undefined;

  // Charter relates only nodes it lists. If it ever named another, the URN's own first part stands in.
  const ref = (other: string) =>
    refOf(nodes.get(other) ?? { urn: other, kind: other.split(':')[0] }, titles);
  const groups: NodeGroup[] = [];
  const add = (direction: NodeGroup['direction'], relation: string, other: string) => {
    let group = groups.find((g) => g.direction === direction && g.relation === relation);
    if (!group) groups.push((group = { direction, relation, nodes: [] }));
    group.nodes.push(ref(other));
  };
  const tensions: NodeTension[] = [];
  for (const { source, relation, target, when, reason, reconciledBy } of graph.edges) {
    if (source !== urn && target !== urn) continue;
    if (relation === 'tension') {
      tensions.push({
        other: ref(source === urn ? target : source),
        when,
        reason,
        reconciledBy: (reconciledBy ?? []).map(ref),
      });
      continue;
    }
    // Both hold for a relation from the node to itself.
    if (target === urn) add('in', relation, source);
    if (source === urn) add('out', relation, target);
  }

  return {
    node: refOf(node, titles),
    page: pageOf(node),
    groups,
    tensions,
    replaced: replacedAt(graph, urn),
  };
}

/** Every node of the graph, by kind, both in Charter's order. */
export function nodesByKind(graph: EffectiveGraph, titles?: Titles): KindGroup[] {
  const groups = new Map<string, NodeRef[]>();
  for (const node of graph.nodes) {
    const nodes = groups.get(node.kind) ?? [];
    groups.set(node.kind, nodes);
    nodes.push(refOf(node, titles));
  }
  return [...groups].map(([kind, nodes]) => ({ kind, nodes }));
}

function refOf({ urn, kind }: GraphNode, titles?: Titles): NodeRef {
  const title = titles?.get(urn);
  return { urn, kind, id: idOf(urn), ...(title !== undefined && { title }) };
}

function replacedAt(graph: EffectiveGraph, urn: string): NodeRelations['replaced'] {
  const losers = new Map<string, string[]>();
  for (const { artifact, winner, loser } of graph.layerOverrides) {
    if (artifact === urn)
      losers.set(winner.packId, [...(losers.get(winner.packId) ?? []), loser.packId]);
  }
  return [...losers].map(([winner, packIds]) => ({ winner, losers: packIds }));
}
