import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifactDetail, EffectiveArtifactPage } from '../data-access/charter.models';
import { ok, refused } from '../data-access/result';
import { HeldCharterPort as HeldPort, OLDER_MISSION_TYPE, smallGraph } from '../testing';
import { EffectiveArtifactState } from './activation.state';
import { RelationsState } from './relations.state';

/** Until nothing is read any more. */
const settled = () => TestBed.inject(ApplicationRef).whenStable();

/** Until everything that is not held back has arrived. */
async function arrived(): Promise<void> {
  for (let i = 0; i < 20; i++) {
    TestBed.tick();
    await Promise.resolve();
  }
}

async function open(activationId: string, port = new HeldPort()) {
  TestBed.configureTestingModule({
    providers: [RelationsState, EffectiveArtifactState, { provide: CharterPort, useValue: port }],
  });
  const state = TestBed.inject(RelationsState);
  const artifact = TestBed.inject(EffectiveArtifactState);
  state.select(activationId);
  await settled();
  const choose = async (urn: string | undefined) => {
    state.choose(urn);
    await settled();
  };
  return { port, state, artifact, choose };
}

/** The id of the artefact asked for last: not every answer names it. */
function lastArtifact(port: HeldPort): unknown {
  return port.calls.filter((c) => c.method === 'effectiveArtifact').at(-1)?.args[2];
}

/** One page of titles, as Charter answers it. */
function titlesPage(
  ids: Record<string, unknown>,
  next: string | null = null,
  revision = 'sha256:aaa',
): EffectiveArtifactPage {
  return {
    activationId: 'my-project',
    revision,
    governanceFingerprint: 'sha256:fff',
    items: Object.entries(ids).map(([artifactId, title]) => ({
      kind: 'directive',
      artifactId,
      packId: 'p',
      state: 'active',
      body: { directive: { title } },
    })),
    pageInfo: { hasNextPage: next !== null, nextPageCursor: next, pageSize: 50 },
  };
}

afterEach(() => TestBed.resetTestingModule());

describe('RelationsState, reading', () => {
  it('asks once for the graph and once for the titles', async () => {
    const { port, state } = await open('java-project');
    expect(port.calls).toEqual([
      { method: 'effectiveGraph', args: ['java-project'] },
      {
        method: 'effectiveArtifacts',
        args: [
          'java-project',
          { kind: 'directive', state: 'active', include: 'body', pageSize: 50 },
        ],
      },
    ]);
    expect(state.graph.view().status).toBe('ready');
    expect(state.artifactChosen()).toBe(false);
  });
});

describe('RelationsState, the chosen node', () => {
  it('reads the artefact of a node that is chosen before the graph is there', async () => {
    const port = new HeldPort();
    port.hold();
    TestBed.configureTestingModule({
      providers: [RelationsState, EffectiveArtifactState, { provide: CharterPort, useValue: port }],
    });
    const state = TestBed.inject(RelationsState);
    state.select('my-project');
    state.choose('glossary_context:spec-kitty-core');
    await arrived();
    expect(port.counts()).toEqual({ effectiveGraph: 1 });
    port.release('effectiveGraph');
    await arrived();
    expect(port.calls.find((c) => c.method === 'effectiveArtifact')?.args).toEqual([
      'my-project',
      'glossary',
      'spec-kitty-core',
    ]);
  });

  it.each([
    'action:software-dev/implement',
    'anti_pattern:big-upfront-design',
    'directive:DIRECTIVE_999',
    undefined,
  ])('reads no artefact for %s, and leaves none of the one before', async (urn) => {
    const { port, state, artifact, choose } = await open('my-project');
    await choose('directive:DIRECTIVE_001');
    expect(state.artifactChosen()).toBe(true);
    expect(lastArtifact(port)).toBe('DIRECTIVE_001');
    expect(artifact.effective.view().data).toBeDefined();
    expect(artifact.body.view().data).toBeDefined();
    port.calls.length = 0;
    await choose(urn);
    expect(state.artifactChosen()).toBe(false);
    expect(artifact.effective.view().data).toBeUndefined();
    expect(artifact.body.view().data).toBeUndefined();
    expect(port.calls).toEqual([]);
  });

  it('is read under the activation that is shown', async () => {
    const { port, state, choose } = await open('my-project');
    await choose('directive:DIRECTIVE_001');
    port.calls.length = 0;
    state.select('other');
    await settled();
    expect(port.calls.find((c) => c.method === 'effectiveArtifact')?.args[0]).toBe('other');
  });
});

describe('RelationsState, "Read again"', () => {
  it('reads graph, titles, artefact and body once each, and keeps every old answer until the new one is in', async () => {
    const { port, state, artifact, choose } = await open('my-project');
    await choose('directive:DIRECTIVE_001');
    port.calls.length = 0;
    port.hold();
    const readings = {
      effectiveGraph: 1,
      effectiveArtifacts: 1,
      effectiveArtifact: 1,
      packArtifact: 1,
    };
    const old = () => {
      expect(state.graph.view()).toMatchObject({ status: 'ready', refreshing: true });
      expect(state.titles().get('directive:DIRECTIVE_001')).toBe('Architectural Integrity');
      expect(artifact.effective.view()).toMatchObject({
        status: 'ready',
        refreshing: true,
        data: { state: 'active' },
      });
      expect(artifact.body.view()).toMatchObject({
        status: 'ready',
        refreshing: true,
        data: { directive: { title: 'Architectural Integrity' } },
      });
    };

    state.readAgain();
    await arrived();
    expect(port.counts()).toEqual(readings);
    old();

    // The artefact arrives first: its body is neither dropped nor read twice.
    port.release('effectiveArtifact');
    await arrived();
    expect(artifact.effective.view().refreshing).toBeFalsy();
    expect(artifact.body.view()).toMatchObject({ status: 'ready', refreshing: true });
    expect(port.counts()).toEqual(readings);

    port.release();
    await settled();
    expect(port.counts()).toEqual(readings);
    expect(state.graph.view().refreshing).toBeFalsy();
    expect(artifact.body.view().refreshing).toBeFalsy();
    expect(state.titlesStatus()).toBe('complete');
  });

  it('reads the body once more when the artefact now comes from another pack', async () => {
    const { port, state, artifact, choose } = await open('my-project');
    await choose('tactic:lane-recovery');
    expect(port.calls.at(-1)).toEqual({
      method: 'packArtifact',
      args: ['foundation', 'tactic', 'lane-recovery'],
    });
    port.calls.length = 0;
    const moved = { ...artifact.effective.view().data, packId: 'java' } as EffectiveArtifactDetail;
    vi.spyOn(port, 'effectiveArtifact').mockResolvedValue(ok(moved));
    state.readAgain();
    await settled();
    expect(port.calls.filter((c) => c.method === 'packArtifact').map((c) => c.args[0])).toEqual([
      'foundation',
      'java',
    ]);
    expect(artifact.body.view().data?.packId).toBe('java');
  });
});

describe('RelationsState, the titles of directives', () => {
  it('are read to the last page', async () => {
    const { port, state } = await open('everything');
    const pages = port.calls.filter((c) => c.method === 'effectiveArtifacts').map((c) => c.args[1]);
    expect(pages).toMatchObject([{ pageSize: 50 }, { pageSize: 50, pageCursor: '50' }]);
    expect(state.titlesStatus()).toBe('complete');
    expect(state.titlesProblem()).toBeNull();
    // On the second page.
    expect(state.titles().get('directive:RED_MAIN_RELEASE_DISCIPLINE')).toBe(
      'Red Main & Release Discipline',
    );
  });

  it('are all placed when the graph links directives by how they stand alone', async () => {
    const { state } = await open('charter-0-3-0');
    expect(state.titles().size).toBe(24);
    expect(state.titles().get('directive:DIRECTIVE_001')).toBe('Architectural Integrity Standard');
    expect(state.titlesStatus()).toBe('complete');
  });

  it('have gaps, which is no failure, when one belongs to no node', async () => {
    const graph = smallGraph('my-project');
    delete graph.nodes.find((n) => n.urn === 'directive:DIRECTIVE_001')!._links;
    const { state } = await open('my-project', new HeldPort({ effectiveGraph: ok(graph) }));
    expect(state.titles().has('directive:DIRECTIVE_024')).toBe(true);
    expect(state.titlesStatus()).toBe('gaps');
    expect(state.titlesProblem()).toBeNull();
  });

  it.each([
    ['partial', 'gaps'],
    ['complete', 'complete'],
  ])('are %s in what Charter says of a page, so their status is %s', async (says, status) => {
    const page = { ...titlesPage({ DIRECTIVE_001: 'One' }), completeness: says };
    const { state } = await open('my-project', new HeldPort({ effectiveArtifacts: ok(page) }));
    expect(state.titlesStatus()).toBe(status);
  });

  it('leave out an item that has none, which is not a failure', async () => {
    const { state } = await open('my-project');
    expect([...state.titles()]).toEqual([
      ['directive:DIRECTIVE_001', 'Architectural Integrity'],
      ['directive:DIRECTIVE_024', 'Locality of Change'],
      ['directive:DIRECTIVE_025', 'Boy Scout Rule'],
      ['directive:DIRECTIVE_054', 'Mock Only at the Responsibility Boundary'],
    ]);
    expect(state.titlesStatus()).toBe('complete');
  });

  it('belong to the node whose link names the artefact, whatever its URN is', async () => {
    const graph = smallGraph('my-project');
    graph.nodes.find((n) => n.urn === 'directive:DIRECTIVE_001')!.urn = 'directive:first';
    const { state } = await open('my-project', new HeldPort({ effectiveGraph: ok(graph) }));
    expect(state.titles().get('directive:first')).toBe('Architectural Integrity');
    expect(state.titles().has('directive:DIRECTIVE_001')).toBe(false);
  });

  it('are not asked for when the graph lists no directive', async () => {
    const graph = smallGraph('my-project');
    graph.nodes = graph.nodes.filter((n) => n.kind !== 'directive');
    const { port, state } = await open('my-project', new HeldPort({ effectiveGraph: ok(graph) }));
    expect(port.counts()).toEqual({ effectiveGraph: 1 });
    expect(state.titlesStatus()).toBe('none');
  });

  it.each([
    ['repeats', 'c1'],
    ['lacks', ''],
  ])('are partly there when Charter %s the cursor of the next page', async (_, second) => {
    const port = new HeldPort();
    let pages = 0;
    vi.spyOn(port, 'effectiveArtifacts').mockImplementation(async () => {
      if (++pages > 5) throw new Error('reads without end');
      return ok(titlesPage({ DIRECTIVE_001: `Page ${pages}` }, pages === 1 ? 'c1' : second));
    });
    const { state } = await open('my-project', port);
    expect(pages).toBe(2);
    expect(state.titlesStatus()).toBe('partly');
    expect(state.titlesProblem()).toMatchObject({ status: 'unavailable', source: 'charter' });
  });

  it('are gone and missing when reading them again fails', async () => {
    const { port, state } = await open('my-project');
    expect(state.titles().size).toBe(4);
    vi.spyOn(port, 'effectiveArtifacts').mockResolvedValue(
      refused({ title: 'Forbidden', status: 403 }),
    );
    state.readTitlesAgain();
    await settled();
    expect(state.titlesStatus()).toBe('missing');
    expect(state.titles().size).toBe(0);
  });

  it('are not read again when only the graph is', async () => {
    const { port, state } = await open('my-project');
    port.calls.length = 0;
    state.graph.reload();
    await settled();
    expect(port.counts()).toEqual({ effectiveGraph: 1 });
  });

  it('of an earlier reading are dropped, and that reading asks for no further page', async () => {
    const port = new HeldPort();
    const answers: ((page: EffectiveArtifactPage) => void)[] = [];
    vi.spyOn(port, 'effectiveArtifacts').mockImplementation(
      () => new Promise((resolve) => answers.push((page) => resolve(ok(page)))),
    );
    TestBed.configureTestingModule({
      providers: [RelationsState, EffectiveArtifactState, { provide: CharterPort, useValue: port }],
    });
    const state = TestBed.inject(RelationsState);
    state.select('my-project');
    await arrived();
    expect(answers).toHaveLength(1);
    state.readAgain();
    await arrived();
    expect(answers).toHaveLength(2);

    answers[0](titlesPage({ DIRECTIVE_001: 'Old' }, 'c1'));
    await arrived();
    expect(answers).toHaveLength(2);
    expect(state.titlesStatus()).toBe('reading');
    expect(state.titles().size).toBe(0);

    answers[1](titlesPage({ DIRECTIVE_001: 'New' }));
    await arrived();
    expect(state.titlesStatus()).toBe('complete');
    expect(state.titles().get('directive:DIRECTIVE_001')).toBe('New');
  });

  it('of another activation are dropped, whether they came before or come late', async () => {
    const { port, state } = await open('my-project');
    expect(state.titles().size).toBe(4);
    port.hold();
    state.select('titles-refused');
    await arrived();
    port.release('effectiveGraph');
    await arrived();
    expect(state.titlesStatus()).toBe('reading');
    expect(state.titles().size).toBe(0);

    // Back to the first, while the second is still being read.
    state.select('my-project');
    await arrived();
    port.release('effectiveGraph');
    await arrived();
    port.release();
    await settled();
    expect(state.titlesStatus()).toBe('complete');
    expect(state.titles().size).toBe(4);
  });
});

describe('RelationsState, answers of two moments', () => {
  it('are noticed when the artefact carries another fingerprint than the graph', async () => {
    const { state, choose } = await open('moved');
    expect(state.differentMoments()).toBe(false);
    await choose('directive:DIRECTIVE_001');
    expect(state.differentMoments()).toBe(true);
  });

  it('are not claimed when all answers agree', async () => {
    const { state, choose } = await open('my-project');
    await choose('directive:DIRECTIVE_001');
    expect(state.differentMoments()).toBe(false);
  });

  it('are noticed at a step when a page of titles carries another revision', async () => {
    const { state, choose } = await open(
      'my-project',
      new HeldPort({ effectiveArtifacts: ok(titlesPage({}, null, 'sha256:new')) }),
    );
    await choose('action:software-dev/implement');
    expect(state.differentMoments()).toBe(true);
  });

  it('are noticed when only the second page of titles carries another revision', async () => {
    const port = new HeldPort();
    vi.spyOn(port, 'effectiveArtifacts').mockImplementation(async (_, query) =>
      ok(query?.pageCursor ? titlesPage({}, null, 'sha256:new') : titlesPage({}, 'c1')),
    );
    const { state } = await open('my-project', port);
    expect(state.titlesStatus()).toBe('complete');
    expect(state.differentMoments()).toBe(true);
  });

  it('are noticed for graph and titles when the artefact cannot be read', async () => {
    const port = new HeldPort({
      effectiveArtifacts: ok(titlesPage({}, null, 'sha256:new')),
      effectiveArtifact: refused({ title: 'Forbidden', status: 403 }),
    });
    const { state, choose } = await open('my-project', port);
    await choose('directive:DIRECTIVE_001');
    expect(state.differentMoments()).toBe(true);
  });

  it('are not claimed for a mission type whose answer names no moment', async () => {
    const port = new HeldPort({ effectiveArtifact: ok(OLDER_MISSION_TYPE) });
    const { state, artifact, choose } = await open('moved', port);
    await choose('mission_type:software-dev');
    const answer = artifact.effective.view().data!;
    expect('revision' in answer).toBe(false);
    expect('governanceFingerprint' in answer).toBe(false);
    expect(state.differentMoments()).toBe(false);
  });

  it.each(['effectiveGraph', 'effectiveArtifacts', 'effectiveArtifact'])(
    'are not claimed while %s is being answered',
    async (last) => {
      const { port, state, choose } = await open('moved');
      await choose('directive:DIRECTIVE_001');
      expect(state.differentMoments()).toBe(true);
      port.hold();
      state.readAgain();
      await arrived();
      for (const method of ['effectiveGraph', 'effectiveArtifacts', 'effectiveArtifact'].filter(
        (m) => m !== last,
      ))
        port.release(method);
      await arrived();
      expect(state.differentMoments()).toBe(false);
      port.release();
      await settled();
      expect(state.differentMoments()).toBe(true);
    },
  );

  it('are no longer claimed once "Read again" brought answers of one moment', async () => {
    const { port, state, artifact, choose } = await open('moved');
    await choose('directive:DIRECTIVE_001');
    expect(state.differentMoments()).toBe(true);
    vi.spyOn(port, 'effectiveArtifact').mockResolvedValue(
      ok({ ...artifact.effective.view().data!, governanceFingerprint: 'sha256:fff' }),
    );
    state.readAgain();
    await settled();
    expect(state.differentMoments()).toBe(false);
  });
});
