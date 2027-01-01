import type { EffectiveQuery } from '../data-access/charter-port';
import type {
  EffectiveArtifact,
  EffectiveArtifactDetail,
  EffectiveArtifactPage,
  Offering,
} from '../data-access/charter.models';
import type { EffectiveGraph, GraphEdge, GraphNode } from '../data-access/graph.models';
import { ok, refused, unavailable, type Result } from '../data-access/result';

/**
 * Graphs by activation id, with the artefacts and titles that belong to them.
 *
 * - `minimal`, `java-project`, `everything`: recorded from a running Charter
 * - `charter-0-3-0`: recorded from Charter 0.3.0, which links most artefacts by `meta` alone
 * - `nothing`, `gone`, `unavailable`: an empty, a refused and a missing graph
 * - `titles-refused`, `titles-partly`: the small graph, whose titles fail
 * - `partial`: the small graph, of which Charter says that something is missing
 * - `moved`: the small graph, whose artefacts were answered at another moment
 * - any other id: the small graph
 */
export async function graphOf(activationId: string): Promise<Result<EffectiveGraph>> {
  switch (activationId) {
    // Loaded only when asked for: together they are 400 kB.
    case 'minimal':
      return ok((await import('./recorded/graph-minimal.json')).default);
    case 'java-project':
      return ok((await import('./recorded/graph-java-project.json')).default);
    case 'everything':
      return ok((await import('./recorded/graph-everything.json')).default);
    case 'charter-0-3-0':
      return ok((await import('./recorded/graph-charter-0-3-0.json')).default);
    case 'partial':
      return ok({ ...smallGraph(activationId), completeness: 'partial' });
    case 'nothing':
      return ok({ ...smallGraph(activationId), nodes: [], edges: [], layerOverrides: [] });
    case 'gone':
      return refused({
        title: 'Activation not found',
        status: 404,
        code: 'activation_not_found',
        detail: 'No activation gone.',
      });
    case 'unavailable':
      return unavailable('charter', 'ECONNREFUSED');
    default:
      return ok(smallGraph(activationId));
  }
}

const TACTICS = [
  'acceptance-test-first',
  'autonomous-operation-protocol',
  'black-box-integration-testing',
  'change-apply-smallest-viable-diff',
  'dependency-hygiene',
  'focused-function-complexity-check',
  'function-over-form-testing',
  'generated-code-stewardship',
  'input-validation-fail-fast',
  'lane-recovery',
  'quality-gate-verification',
  'secure-design-checklist',
  'stopping-conditions',
  'supply-chain-install-safety',
  'tdd-red-green-refactor',
  'testing-select-appropriate-level',
];

const STEP = 'action:software-dev/implement';

/** A small graph, made by hand, with one of everything a page has to show. */
export function smallGraph(activationId: string): EffectiveGraph {
  const at = (...parts: string[]) => ({
    href: [
      '/api/v1/activations',
      ...[activationId, 'artifacts', ...parts].map(encodeURIComponent),
    ].join('/'),
  });
  // Every artefact links how it stands; some kinds also have a read of their own.
  const artifact = (kind: string, id: string): GraphNode => ({
    urn: `${kind}:${id}`,
    kind,
    _links: {
      meta: at(kind, id, 'meta'),
      ...(['agent_profile', 'mission_type'].includes(kind) && {
        'effective-artifact': at(kind, id),
      }),
    },
  });
  const edge = (source: string, relation: string, target: string): GraphEdge => ({
    source,
    relation,
    target,
  });

  const nodes: GraphNode[] = [
    ...['DIRECTIVE_001', 'DIRECTIVE_024', 'DIRECTIVE_025', 'DIRECTIVE_034', 'DIRECTIVE_054'].map(
      (id) => artifact('directive', id),
    ),
    ...TACTICS.map((id) => artifact('tactic', id)),
    artifact('agent_profile', 'generic-agent'),
    artifact('mission_type', 'software-dev'),
    artifact('procedure', 'refactoring'),
    // No relation at all.
    artifact('toolguide', 'powershell-syntax'),
    {
      urn: STEP,
      kind: 'action',
      _links: { 'effective-artifact': at('mission_type', 'software-dev', 'steps', 'implement') },
    },
    // The graph names this kind differently from the artefact's page.
    {
      urn: 'glossary_context:spec-kitty-core',
      kind: 'glossary_context',
      _links: { meta: at('glossary', 'spec-kitty-core', 'meta') },
    },
    // Charter offers no page for these.
    { urn: 'anti_pattern:big-upfront-design', kind: 'anti_pattern' },
    { urn: 'playbook:first-week', kind: 'playbook' },
  ];

  const edges: GraphEdge[] = [
    // A group of 16, and one of exactly 15.
    ...TACTICS.map((id) => edge(STEP, 'scope', `tactic:${id}`)),
    ...TACTICS.slice(0, 15).map((id) =>
      edge('agent_profile:generic-agent', 'suggests', `tactic:${id}`),
    ),
    edge('agent_profile:generic-agent', 'requires', 'directive:DIRECTIVE_001'),
    edge('agent_profile:generic-agent', 'requires', 'directive:DIRECTIVE_034'),
    edge('agent_profile:generic-agent', 'vocabulary', 'glossary_context:spec-kitty-core'),
    edge('mission_type:software-dev', 'requires', STEP),
    edge('directive:DIRECTIVE_001', 'rejects', 'anti_pattern:big-upfront-design'),
    // A word and a kind that no release of Charter knows.
    edge('directive:DIRECTIVE_001', 'illustrates', 'playbook:first-week'),
    edge('tactic:stopping-conditions', 'refines', 'tactic:stopping-conditions'),
    {
      ...edge('directive:DIRECTIVE_025', 'tension', 'tactic:change-apply-smallest-viable-diff'),
      reason: 'Leaving code better than found can widen a change beyond its goal.',
      reconciledBy: ['procedure:refactoring'],
    },
    edge('directive:DIRECTIVE_025', 'requires', 'tactic:change-apply-smallest-viable-diff'),
    edge('procedure:refactoring', 'reconciles_tension', 'directive:DIRECTIVE_025'),
    edge('procedure:refactoring', 'reconciles_tension', 'tactic:change-apply-smallest-viable-diff'),
    edge('procedure:refactoring', 'requires', 'directive:DIRECTIVE_025'),
    // The only relation DIRECTIVE_054 has.
    {
      ...edge('directive:DIRECTIVE_024', 'tension', 'directive:DIRECTIVE_054'),
      when: 'when a change crosses a boundary between modules',
      reconciledBy: [],
    },
  ];

  const replacedBy = (loser: string) => ({
    artifact: 'tactic:acceptance-test-first',
    winner: { packId: 'java' },
    loser: { packId: loser },
  });

  return {
    activationId,
    revision: 'sha256:aaa',
    governanceFingerprint: 'sha256:fff',
    nodes: sorted(nodes, (n) => n.urn),
    edges: sorted(edges, (e) => `${e.source} ${e.relation} ${e.target}`),
    layerOverrides: [replacedBy('foundation'), replacedBy('testing')],
    _links: { self: { href: `/api/v1/activations/${encodeURIComponent(activationId)}/graph` } },
  };
}

/** Charter sorts nodes and edges; so do we. */
function sorted<T>(items: T[], by: (item: T) => string): T[] {
  return items.sort((a, b) => (by(a) < by(b) ? -1 : 1));
}

/**
 * How an artefact stands under the activation; undefined if the graph does not link it.
 * Which address Charter answers it at is the adapter's matter.
 */
export async function graphArtifact(
  activationId: string,
  kind: string,
  artifactId: string,
  known?: EffectiveArtifact,
): Promise<Result<EffectiveArtifactDetail> | undefined> {
  const graph = await graphOf(activationId);
  if (graph.kind !== 'ok') return undefined;
  const base = `/api/v1/activations/${encodeURIComponent(activationId)}`;
  const href = `${base}/artifacts/${encodeURIComponent(kind)}/${encodeURIComponent(artifactId)}`;
  const node = graph.data.nodes.find(
    ({ _links }) =>
      _links?.['effective-artifact']?.href === href || _links?.['meta']?.href === `${href}/meta`,
  );
  if (!node) return undefined;

  const packId =
    graph.data.layerOverrides.find((o) => o.artifact === node.urn)?.winner.packId ?? 'foundation';
  const inPack = {
    href: `/api/v1/packs/${packId}/artifacts/${encodeURIComponent(kind)}/${encodeURIComponent(artifactId)}`,
  };
  const _links = { self: { href }, artifact: inPack, up: { href: base } };
  return ok({
    ...(known ?? {
      kind,
      artifactId,
      packId,
      state: 'active',
      reason: 'selected',
      required: false,
      policy: 'open',
      _links,
    }),
    activationId,
    revision: graph.data.revision,
    governanceFingerprint:
      activationId === 'moved' ? 'sha256:moved' : graph.data.governanceFingerprint,
  });
}

/** Charter 0.2.0-rc.10 answers a mission type with its definition: no state, reason, revision or fingerprint. */
export const OLDER_MISSION_TYPE = {
  kind: 'mission_type',
  id: 'software-dev',
  packId: 'foundation',
  missionType: { id: 'software-dev', title: 'Software Development', guards: [], steps: [] },
} as unknown as EffectiveArtifactDetail;

/** DIRECTIVE_034 has no title here, as a body may lack one. */
const SMALL_TITLES: Record<string, string> = {
  DIRECTIVE_001: 'Architectural Integrity',
  DIRECTIVE_024: 'Locality of Change',
  DIRECTIVE_025: 'Boy Scout Rule',
  DIRECTIVE_054: 'Mock Only at the Responsibility Boundary',
};

/** One page of the directives of a graph, with their bodies cut to the title. */
export async function directiveTitles(
  activationId: string,
  query: EffectiveQuery,
): Promise<Result<EffectiveArtifactPage>> {
  if (activationId === 'titles-refused') {
    return refused({
      title: 'Forbidden',
      status: 403,
      code: 'scope_missing',
      detail: 'The token does not hold offering:read.',
    });
  }
  if (activationId === 'titles-partly' && query.pageCursor)
    return unavailable('charter', 'ECONNRESET');

  if (activationId === 'charter-0-3-0')
    return ok((await import('./recorded/titles-charter-0-3-0.json')).default);

  const graph = await graphOf(activationId);
  if (graph.kind !== 'ok') return graph;
  const { revision, governanceFingerprint } = graph.data;

  let titles = SMALL_TITLES;
  if (['minimal', 'java-project', 'everything'].includes(activationId)) {
    const recorded = (await import('./recorded/titles-java-project.json')).default;
    if (activationId === 'java-project') return ok(recorded);
    // Only one activation's titles are recorded; `everything` lacks those of the directives it adds.
    titles = Object.fromEntries(recorded.items.map((i) => [i.artifactId, i.body.directive.title]));
  }

  const pageSize = activationId === 'titles-partly' ? 2 : (query.pageSize ?? 50);
  const start = Number(query.pageCursor ?? 0);
  const end = start + pageSize;
  const ids = graph.data.nodes
    .filter((n) => n.kind === 'directive')
    .map((n) => n.urn.slice('directive:'.length));
  return ok({
    activationId,
    revision,
    governanceFingerprint,
    items: ids.slice(start, end).map((artifactId) => ({
      kind: 'directive',
      artifactId,
      packId: 'foundation',
      state: 'active',
      body: { directive: { title: titles[artifactId] } },
    })),
    pageInfo: {
      hasNextPage: end < ids.length,
      nextPageCursor: end < ids.length ? String(end) : null,
      pageSize,
    },
  });
}

/** A browser test asks for the 19 recorded packs with this key: the offering has no id to choose by. */
export const FIXTURE_OFFERING_KEY = 'pack-composer-fixture-offering';

export function recordedOffering(): Promise<Result<Offering>> | undefined {
  if (
    typeof localStorage === 'undefined' ||
    localStorage.getItem(FIXTURE_OFFERING_KEY) !== 'recorded'
  )
    return undefined;
  return import('./recorded/offering.json').then((file) => ok<Offering>(file.default));
}
