import type { EffectiveGraph, GraphEdge, GraphNode } from '../data-access/graph.models';
import { graphOf, smallGraph } from '../testing';
import { nodeAt, nodesByKind, pageOf, relationsOf, type NodeRelations } from './relations';
import { idOf } from './urn';

async function recorded(activationId: string): Promise<EffectiveGraph> {
  const answer = await graphOf(activationId);
  if (answer.kind !== 'ok') throw new Error(`no graph ${activationId}`);
  return answer.data;
}

const small = smallGraph('my-project');

function graphWith(nodes: GraphNode[], edges: GraphEdge[] = []): EffectiveGraph {
  return { ...small, nodes, edges, layerOverrides: [] };
}

function linked(urn: string, path: string): GraphNode {
  const href = `/api/v1/activations/a.b/artifacts/${path}`;
  return { urn, kind: urn.split(':')[0], _links: { 'effective-artifact': { href } } };
}

/** A node with the link most have since Charter 0.3.0. */
function standing(urn: string, path: string): GraphNode {
  const href = `/api/v1/activations/a.b/artifacts/${path}`;
  return { urn, kind: urn.split(':')[0], _links: { meta: { href } } };
}

/** Everything shown for a node, one line each, to compare with the edges themselves. */
function shown(urn: string, relations: NodeRelations | undefined): string[] {
  const groups = (relations?.groups ?? []).flatMap((g) =>
    g.nodes.map((n) => `${g.direction} ${g.relation} ${n.urn}`),
  );
  const tensions = (relations?.tensions ?? []).map(
    (t) => `tension ${t.other.urn} ${t.reason} ${t.reconciledBy.map((n) => n.urn)}`,
  );
  return [...groups, ...tensions].sort();
}

function expected(urn: string, edges: GraphEdge[]): string[] {
  const tensions = edges.filter((e) => e.relation === 'tension');
  const others = edges.filter((e) => e.relation !== 'tension');
  return [
    ...others.filter((e) => e.target === urn).map((e) => `in ${e.relation} ${e.source}`),
    ...others.filter((e) => e.source === urn).map((e) => `out ${e.relation} ${e.target}`),
    ...tensions
      .filter((e) => e.source === urn)
      .map((e) => `tension ${e.target} ${e.reason} ${e.reconciledBy}`),
    ...tensions
      .filter((e) => e.target === urn)
      .map((e) => `tension ${e.source} ${e.reason} ${e.reconciledBy}`),
  ].sort();
}

describe('the id of a node', () => {
  it('is what follows the first colon', () => {
    expect(idOf('directive:DIRECTIVE_001')).toBe('DIRECTIVE_001');
    expect(idOf('tactic:a:b.c')).toBe('a:b.c');
    expect(idOf('action:software-dev/implement')).toBe('software-dev/implement');
  });
});

describe('the relations of a node', () => {
  it.each([
    ['minimal', 21, 32],
    ['java-project', 175, 455],
    ['charter-0-3-0', 175, 446],
    ['everything', 762, 1801],
  ])('are exactly the edges that touch it, for every node of %s', async (id, nodes, edges) => {
    const graph = await recorded(id);
    expect([graph.nodes.length, graph.edges.length]).toEqual([nodes, edges]);
    for (const { urn } of graph.nodes) {
      expect(shown(urn, relationsOf(graph, urn)), urn).toEqual(expected(urn, graph.edges));
    }
  });

  it('are grouped by direction and word, in the order Charter names them', () => {
    const node = (urn: string): GraphNode => ({ urn, kind: 'k' });
    const graph = graphWith(['k:a', 'k:b', 'k:c', 'k:d'].map(node), [
      { source: 'k:a', relation: 'suggests', target: 'k:d' },
      { source: 'k:b', relation: 'requires', target: 'k:a' },
      { source: 'k:a', relation: 'requires', target: 'k:c' },
      { source: 'k:a', relation: 'suggests', target: 'k:b' },
    ]);
    const ref = (id: string) => ({ urn: `k:${id}`, kind: 'k', id });
    expect(relationsOf(graph, 'k:a')?.groups).toEqual([
      { direction: 'out', relation: 'suggests', nodes: [ref('d'), ref('b')] },
      { direction: 'in', relation: 'requires', nodes: [ref('b')] },
      { direction: 'out', relation: 'requires', nodes: [ref('c')] },
    ]);
  });

  it('keep two relations on one pair, and a tension apart from both', () => {
    const relations = relationsOf(small, 'directive:DIRECTIVE_025')!;
    const refactoring = { urn: 'procedure:refactoring', kind: 'procedure', id: 'refactoring' };
    const tactic = {
      urn: 'tactic:change-apply-smallest-viable-diff',
      kind: 'tactic',
      id: 'change-apply-smallest-viable-diff',
    };
    expect(relations.groups).toEqual([
      { direction: 'out', relation: 'requires', nodes: [tactic] },
      { direction: 'in', relation: 'reconciles_tension', nodes: [refactoring] },
      { direction: 'in', relation: 'requires', nodes: [refactoring] },
    ]);
    expect(relations.tensions).toEqual([
      {
        other: tactic,
        reason: 'Leaving code better than found can widen a change beyond its goal.',
        reconciledBy: [refactoring],
      },
    ]);
  });

  it('show a tension from either side, with its condition and without a reconciling artefact', () => {
    const tension = (id: string) => ({
      other: { urn: `directive:${id}`, kind: 'directive', id },
      when: 'when a change crosses a boundary between modules',
      reconciledBy: [],
    });
    expect(relationsOf(small, 'directive:DIRECTIVE_024')?.tensions).toEqual([
      tension('DIRECTIVE_054'),
    ]);
    expect(relationsOf(small, 'directive:DIRECTIVE_054')).toMatchObject({
      groups: [],
      tensions: [tension('DIRECTIVE_024')],
    });
  });

  it('have an empty list of reconciling artefacts when Charter leaves it out', () => {
    const graph = graphWith(
      [
        { urn: 'k:a', kind: 'k' },
        { urn: 'k:b', kind: 'k' },
      ],
      [{ source: 'k:a', relation: 'tension', target: 'k:b' }],
    );
    expect(relationsOf(graph, 'k:a')?.tensions).toEqual([
      { other: { urn: 'k:b', kind: 'k', id: 'b' }, reconciledBy: [] },
    ]);
  });

  it('keep a word and a kind this interface does not know', () => {
    const groups = relationsOf(small, 'directive:DIRECTIVE_001')!.groups;
    expect(groups).toContainEqual({
      direction: 'out',
      relation: 'illustrates',
      nodes: [{ urn: 'playbook:first-week', kind: 'playbook', id: 'first-week' }],
    });
  });

  it('carry the titles that were read, and none for the others', () => {
    const titles = new Map([
      ['directive:DIRECTIVE_001', 'Architectural Integrity'],
      ['procedure:refactoring', 'Refactoring'],
    ]);
    expect(relationsOf(small, 'directive:DIRECTIVE_001', titles)?.node.title).toBe(
      'Architectural Integrity',
    );
    const agent = relationsOf(small, 'agent_profile:generic-agent', titles)!;
    expect(agent.node).not.toHaveProperty('title');
    expect(agent.groups.find((g) => g.relation === 'requires')?.nodes).toEqual([
      {
        urn: 'directive:DIRECTIVE_001',
        kind: 'directive',
        id: 'DIRECTIVE_001',
        title: 'Architectural Integrity',
      },
      { urn: 'directive:DIRECTIVE_034', kind: 'directive', id: 'DIRECTIVE_034' },
    ]);
    expect(
      relationsOf(small, 'directive:DIRECTIVE_025', titles)?.tensions[0].reconciledBy[0].title,
    ).toBe('Refactoring');
  });

  it('are nothing for a node the graph does not list, and empty for one without any', () => {
    expect(relationsOf(small, 'directive:DIRECTIVE_999')).toBeUndefined();
    expect(relationsOf(small, 'toolguide:powershell-syntax')).toEqual({
      node: { urn: 'toolguide:powershell-syntax', kind: 'toolguide', id: 'powershell-syntax' },
      page: { kind: 'toolguide', artifactId: 'powershell-syntax', step: false },
      groups: [],
      tensions: [],
      replaced: [],
    });
  });
});

describe('the page of a node', () => {
  it("is read from the node's link, part by part", () => {
    expect(pageOf(linked('directive:D.1', 'directive/D.1'))).toEqual({
      kind: 'directive',
      artifactId: 'D.1',
      step: false,
    });
    expect(pageOf(linked('glossary_context:core', 'glossary/core'))).toEqual({
      kind: 'glossary',
      artifactId: 'core',
      step: false,
    });
    expect(pageOf(linked('tactic:a/b:c', 'tactic/a%2Fb%3Ac'))).toEqual({
      kind: 'tactic',
      artifactId: 'a/b:c',
      step: false,
    });
    expect(pageOf(linked('odd:x', 'odd%2Fkind%3A1/x'))).toEqual({
      kind: 'odd/kind:1',
      artifactId: 'x',
      step: false,
    });
  });

  it('is read from the link to how the artefact stands, which is no step', () => {
    const page = { kind: 'tactic', artifactId: 'a/b', step: false };
    expect(pageOf(standing('tactic:a/b', 'tactic/a%2Fb/meta'))).toEqual(page);
    expect(pageOf(standing('tactic:meta', 'tactic/meta/meta'))).toEqual({
      ...page,
      artifactId: 'meta',
    });
    expect(pageOf(linked('tactic:meta', 'tactic/meta'))).toEqual({ ...page, artifactId: 'meta' });
  });

  it('is read from the other link when one of the two cannot be read', () => {
    const page = { kind: 'skill', artifactId: 'x', step: false };
    for (const broken of ['skill/x', 'skill/x/other', 'skill/%E0%A4%A/meta', 'skill/x/y/meta']) {
      const node = standing('skill:x', broken);
      expect(pageOf(node), broken).toBeNull();
      Object.assign(node._links!, linked('skill:x', 'skill/x')._links);
      expect(pageOf(node), broken).toEqual(page);
    }
  });

  it('is there for every node Charter 0.3.0 answers, and each artefact finds its node', async () => {
    const graph = await recorded('charter-0-3-0');
    expect(graph.nodes.filter((node) => !node._links?.['effective-artifact'])).toHaveLength(159);
    for (const node of graph.nodes) {
      const page = pageOf(node);
      expect(page, node.urn).not.toBeNull();
      expect(page!.step, node.urn).toBe(node.kind === 'action');
      if (!page!.step) expect(nodeAt(graph, page!.kind, page!.artifactId)).toBe(node);
    }
  });

  it('is that of the mission type for a step', () => {
    expect(pageOf(linked('action:dev/build', 'mission_type/dev/steps/build'))).toEqual({
      kind: 'mission_type',
      artifactId: 'dev',
      step: true,
    });
  });

  it('is missing without a link, and for a link that cannot be read', () => {
    expect(pageOf({ urn: 'anti_pattern:x', kind: 'anti_pattern' })).toBeNull();
    expect(pageOf(linked('tactic:x', 'tactic/%E0%A4%A'))).toBeNull();
    expect(
      pageOf({
        urn: 'tactic:x',
        kind: 'tactic',
        _links: { 'effective-artifact': { href: 'https://elsewhere.example/artifacts/tactic/x' } },
      }),
    ).toBeNull();
  });

  it('is not confused by an activation that is called artifacts', () => {
    const href = '/api/v1/activations/artifacts/artifacts/tactic/x';
    expect(
      pageOf({ urn: 'tactic:x', kind: 'tactic', _links: { 'effective-artifact': { href } } }),
    ).toEqual({ kind: 'tactic', artifactId: 'x', step: false });
  });
});

describe('the node of a page', () => {
  const graph = graphWith([
    linked('action:dev/build', 'mission_type/dev/steps/build'),
    linked('glossary_context:core', 'glossary/core'),
    linked('mission_type:dev', 'mission_type/dev'),
    linked('tactic:a.b', 'tactic/a.b'),
    linked('tactic:a:b', 'tactic/a%3Ab'),
    linked('tactic:a/b', 'tactic/a%2Fb'),
    linked('action:dev/lonely', 'mission_type/lonely/steps/only'),
    { urn: 'anti_pattern:x', kind: 'anti_pattern' },
  ]);

  it.each([
    ['glossary', 'core', 'glossary_context:core'],
    ['mission_type', 'dev', 'mission_type:dev'],
    ['tactic', 'a.b', 'tactic:a.b'],
    ['tactic', 'a:b', 'tactic:a:b'],
    ['tactic', 'a/b', 'tactic:a/b'],
  ])('is found for %s %s', (kind, artifactId, urn) => {
    expect(nodeAt(graph, kind, artifactId)?.urn).toBe(urn);
  });

  it.each([
    ['mission_type', 'lonely'],
    ['tactic', 'a'],
    ['tactic', 'a%2Fb'],
    ['glossary_context', 'core'],
    ['anti_pattern', 'x'],
  ])('is not found for %s %s', (kind, artifactId) => {
    expect(nodeAt(graph, kind, artifactId)).toBeUndefined();
  });
});

describe('the nodes by kind', () => {
  it("hold every node once, in Charter's order, with the titles read", async () => {
    const graph = await recorded('java-project');
    const groups = nodesByKind(
      graph,
      new Map([['directive:DIRECTIVE_001', 'Architectural Integrity Standard']]),
    );
    expect(groups.map((g) => g.kind)).toEqual([...new Set(graph.nodes.map((n) => n.kind))]);
    expect(groups.flatMap((g) => g.nodes.map((n) => n.urn))).toEqual(graph.nodes.map((n) => n.urn));
    const directives = groups.find((g) => g.kind === 'directive')!.nodes;
    expect(directives[0]).toEqual({
      urn: 'directive:DIRECTIVE_001',
      kind: 'directive',
      id: 'DIRECTIVE_001',
      title: 'Architectural Integrity Standard',
    });
    expect(directives[1]).not.toHaveProperty('title');
  });
});
