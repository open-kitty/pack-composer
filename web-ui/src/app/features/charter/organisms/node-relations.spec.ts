import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import type { EffectiveArtifactDetail } from '../data-access/charter.models';
import type { EffectiveGraph } from '../data-access/graph.models';
import type { CharterView } from '../state/charter-view';
import { relationsOf } from '../state/relations';
import { graphOf, smallGraph } from '../testing';
import { text } from '../testing/text';
import { NodeRelationsView } from './node-relations';
import { relationLines, type Box } from './relation-lines';

const small = smallGraph('my-project');
const TITLES = new Map([
  ['directive:DIRECTIVE_024', 'Locality of Change'],
  ['directive:DIRECTIVE_054', 'Mock Only at the Responsibility Boundary'],
]);
const DETAIL = {
  kind: 'elsewhere',
  artifactId: 'elsewhere',
  packId: 'foundation',
  state: 'active',
  reason: 'selected',
} as EffectiveArtifactDetail;

interface Inputs {
  graph?: EffectiveGraph;
  title?: string | null;
  artifact?: EffectiveArtifactDetail;
  reading?: CharterView<unknown> | null;
}

async function render(urn: string, { graph = small, ...inputs }: Inputs = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideSpartanHlm()] });
  const fixture = TestBed.createComponent(NodeRelationsView);
  const set = (name: string, value: unknown) => fixture.componentRef.setInput(name, value);
  set('activationId', 'my-project');
  set('relations', relationsOf(graph, urn, TITLES));
  for (const [name, value] of Object.entries(inputs)) set(name, value);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return {
    el,
    fixture,
    set,
    headings: (level: string) => [...el.querySelectorAll(level)].map(text),
    link: (name: string) => [...el.querySelectorAll('a')].find((a) => text(a) === name),
    /** The rows under a heading, found the way a screen reader names the list. */
    list: (name: string) =>
      [...el.querySelectorAll('ul')].find(
        (ul) => text(document.getElementById(ul.getAttribute('aria-labelledby') ?? '')) === name,
      ),
    button: () => el.querySelector('button'),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('NodeRelationsView, what points where', () => {
  it('names both sides and each group in a sentence, in the order they are read', async () => {
    const { headings } = await render('directive:DIRECTIVE_025');
    expect(headings('h2')).toEqual([
      'DIRECTIVE_025',
      'tension with change-apply-smallest-viable-diff tactic',
      'What points at DIRECTIVE_025 (2)',
      'What DIRECTIVE_025 points at (1)',
    ]);
    expect(headings('h3')).toEqual([
      'reconciles_tension DIRECTIVE_025',
      'requires DIRECTIVE_025',
      'DIRECTIVE_025 requires',
    ]);
  });

  it('names a neighbour by id, title and kind', async () => {
    const { list } = await render('agent_profile:generic-agent', {
      graph: {
        ...small,
        edges: [
          {
            source: 'agent_profile:generic-agent',
            relation: 'requires',
            target: 'directive:DIRECTIVE_024',
          },
          {
            source: 'agent_profile:generic-agent',
            relation: 'requires',
            target: 'playbook:first-week',
          },
        ],
      },
    });
    const links = [...list('generic-agent requires')!.querySelectorAll('a')];
    expect(links.map(text)).toEqual([
      'DIRECTIVE_024 Locality of Change directive',
      'first-week playbook',
    ]);
    expect(links[0].getAttribute('href')).toContain('?node=directive:DIRECTIVE_024');
  });

  it('gives no two headings of a page the same name, and every list a name of its own', async () => {
    const answer = await graphOf('java-project');
    const graph = answer.kind === 'ok' ? answer.data : small;
    const { el, fixture, headings, set } = await render(graph.nodes[0].urn, { graph });
    for (const { urn } of graph.nodes.filter((_, i) => i % 9 === 0)) {
      set('relations', relationsOf(graph, urn, TITLES));
      await fixture.whenStable();
      const names = [...headings('h2'), ...headings('h3')];
      expect(names.length).toBeGreaterThan(0);
      expect(new Set(names).size, urn).toBe(names.length);
      const lists = [...el.querySelectorAll('ul')].map((ul) => ul.getAttribute('aria-labelledby'));
      const ids = [...el.querySelectorAll('[id]')].map((named) => named.id);
      expect(lists.every((list) => ids.filter((id) => id === list).length === 1)).toBe(true);
      expect(new Set(lists).size).toBe(lists.length);
    }
  });

  it('writes a relation of a node to itself as text in both directions', async () => {
    const { list } = await render('tactic:stopping-conditions');
    for (const name of ['refines stopping-conditions', 'stopping-conditions refines']) {
      expect(text(list(name))).toBe('stopping-conditions itself tactic');
      expect(list(name)!.querySelector('a')).toBeNull();
    }
  });

  it('says of an empty side that Charter lists nothing there', async () => {
    const { el } = await render('directive:DIRECTIVE_054');
    expect(text(el)).toContain('Charter lists nothing in force that points at it.');
    expect(text(el)).toContain('Charter lists nothing in force that it points at.');
    // It has a tension, so "no relation" would be false.
    expect(text(el)).not.toContain('Charter lists no relation');
  });

  it('says once that Charter lists no relation when there is none at all', async () => {
    const { el, headings } = await render('toolguide:powershell-syntax');
    expect(text(el)).toContain(
      'Charter lists no relation between powershell-syntax and anything else in force.',
    );
    expect(headings('h2')).toEqual(['powershell-syntax']);
  });

  it('cuts a group above 15, and gives the focus to the first row that was hidden', async () => {
    const { list, button, fixture, set } = await render('action:software-dev/implement');
    const name = 'software-dev/implement scope';
    expect(list(name)!.children).toHaveLength(12);
    expect(text(button())).toBe('Show all 16 of software-dev/implement scope');
    button()!.focus();
    button()!.click();
    await fixture.whenStable();
    expect(list(name)!.children).toHaveLength(16);
    expect(button()).toBeNull();
    expect(document.activeElement).toBe(list(name)!.children[12].querySelector('a'));

    // Another node begins cut again.
    set('relations', relationsOf(small, 'tactic:lane-recovery'));
    await fixture.whenStable();
    set('relations', relationsOf(small, 'action:software-dev/implement'));
    await fixture.whenStable();
    expect(list(name)!.children).toHaveLength(12);
  });

  it('leaves a group of 15 whole', async () => {
    const { list, button } = await render('agent_profile:generic-agent');
    expect(list('generic-agent suggests')!.children).toHaveLength(15);
    expect(button()).toBeNull();
  });
});

describe('NodeRelationsView, a tension', () => {
  it('stands beside every other tension of the same node', async () => {
    const answer = await graphOf('everything');
    const graph = answer.kind === 'ok' ? answer.data : undefined;
    const { headings } = await render('procedure:keep-change-local', { graph });
    expect(headings('h2').filter((h) => h.startsWith('tension with'))).toHaveLength(3);
  });

  it('names the other side, its condition, and that nothing in force reconciles them', async () => {
    const { el, headings, link } = await render('directive:DIRECTIVE_024');
    expect(headings('h2')).toContain(
      'tension with DIRECTIVE_054 Mock Only at the Responsibility Boundary directive',
    );
    expect(text(el)).toContain('when a change crosses a boundary between modules');
    expect(text(el)).toContain('Charter names nothing in force that reconciles them.');
    expect(
      link('DIRECTIVE_054 Mock Only at the Responsibility Boundary directive')?.getAttribute(
        'href',
      ),
    ).toContain('?node=directive:DIRECTIVE_054');
  });

  it('gives the reason and links every artefact that reconciles it', async () => {
    const graph: EffectiveGraph = {
      ...small,
      edges: [
        {
          source: 'directive:DIRECTIVE_025',
          relation: 'tension',
          target: 'tactic:lane-recovery',
          reason: 'They <b>pull</b> apart.',
          reconciledBy: ['procedure:refactoring', 'directive:DIRECTIVE_024'],
        },
      ],
    };
    const { el, link } = await render('directive:DIRECTIVE_025', { graph });
    expect(text(el)).toContain('They <b>pull</b> apart.');
    expect(text(el)).toContain(
      'Reconciled by refactoring procedure and DIRECTIVE_024 Locality of Change directive',
    );
    expect(text(el)).not.toContain('Charter names nothing');
    expect(link('refactoring procedure')?.getAttribute('href')).toContain('procedure:refactoring');
  });
});

describe('NodeRelationsView, the card', () => {
  const ready = { status: 'ready' as const };

  it('shows title, id, kind, state, reason and pack, with ways taken from the graph', async () => {
    const { el, link, headings } = await render('glossary_context:spec-kitty-core', {
      title: 'Core terms',
      artifact: DETAIL,
      reading: ready,
    });
    expect(headings('h2')[0]).toBe('Core terms');
    expect(text(el)).toContain('spec-kitty-core');
    expect(text(el)).toContain('glossary_context');
    expect([...el.querySelectorAll('dt')].map(text)).toEqual(['State', 'Reason', 'From pack']);
    expect([...el.querySelectorAll('dd')].map(text)).toEqual(['active', 'selected', 'foundation']);
    expect(link('Open artefact')?.getAttribute('href')).toBe(
      '/activations/my-project/glossary/spec-kitty-core',
    );
    expect(text(el)).toContain('Only relations between things in force are here.');
    expect(link('Everything it refers to, in its pack')?.getAttribute('href')).toBe(
      '/packs/foundation/glossary/spec-kitty-core',
    );
  });

  it('leaves out what the answer about a mission type lacks', async () => {
    const { el, link } = await render('mission_type:software-dev', {
      artifact: { kind: 'mission_type', packId: 'foundation' } as EffectiveArtifactDetail,
      reading: ready,
    });
    expect([...el.querySelectorAll('dt')].map(text)).toEqual(['From pack']);
    expect(link('Everything it refers to, in its pack')?.getAttribute('href')).toBe(
      '/packs/foundation/mission_type/software-dev',
    );
    expect(el.innerHTML).not.toContain('undefined');
  });

  it('leads from a step to its mission type, and names the way so', async () => {
    const step = await render('action:software-dev/implement');
    expect(step.link('Open its mission type')?.getAttribute('href')).toBe(
      '/activations/my-project/mission_type/software-dev',
    );
    expect(step.link('Open artefact')).toBeUndefined();
    expect(text(step.el)).toContain('Only relations between things in force are here.');
    expect(step.el.querySelector('app-charter-view-frame')).toBeNull();
  });

  it.each(['anti_pattern:x', 'step_enhancement:x'])('offers no page for %s', async (urn) => {
    const graph = { ...small, nodes: [...small.nodes, { urn, kind: urn.split(':')[0] }] };
    const { el } = await render(urn, { graph });
    expect(text(el)).toContain('Charter offers no page for this kind.');
    expect(text(el)).toContain('Only relations between things in force are here.');
    expect(el.querySelectorAll('a')).toHaveLength(0);
    expect(el.querySelector('app-charter-view-frame')).toBeNull();
  });

  it('shows id and kind while the artefact is read, and the refusal beside the relations', async () => {
    const { el, set, fixture, list } = await render('directive:DIRECTIVE_001', {
      reading: { status: 'loading' },
    });
    expect(el.querySelector('app-loading-indicator')).not.toBeNull();
    expect(text(el.querySelector('h2'))).toBe('DIRECTIVE_001');
    expect(list('DIRECTIVE_001 rejects')).toBeDefined();
    set('reading', { status: 'refused', problem: { title: 'Forbidden', status: 403 } });
    await fixture.whenStable();
    expect(el.querySelector('app-loading-indicator')).toBeNull();
    expect(text(el)).toContain('Charter refused to read this artefact: Forbidden');
    expect(list('DIRECTIVE_001 rejects')).toBeDefined();
    expect(text(el)).toContain('Only relations between things in force are here.');
  });

  it('links the page in the pack only once the artefact is read', async () => {
    const { link, set, fixture } = await render('directive:DIRECTIVE_001', {
      artifact: DETAIL,
      reading: { status: 'loading' },
    });
    expect(link('Everything it refers to, in its pack')).toBeUndefined();
    set('reading', ready);
    await fixture.whenStable();
    expect(link('Everything it refers to, in its pack')).toBeDefined();
  });

  it('asks to read the artefact again when Charter was unavailable', async () => {
    const { el, fixture, button } = await render('directive:DIRECTIVE_001', {
      reading: { status: 'unavailable', source: 'charter' },
    });
    const asked = vi.fn();
    fixture.componentInstance.retry.subscribe(asked);
    expect(text(el)).toContain('Charter is unavailable.');
    button()!.click();
    expect(asked).toHaveBeenCalledOnce();
  });

  it('names every replaced version, and nothing where Charter lists none', async () => {
    const two = await render('tactic:acceptance-test-first');
    expect(text(two.el)).toContain(
      'The version of java is in force. It replaced those of foundation and testing.',
    );
    TestBed.resetTestingModule();
    const one = await render('tactic:acceptance-test-first', {
      graph: { ...small, layerOverrides: small.layerOverrides.slice(0, 1) },
    });
    expect(text(one.el)).toContain('It replaced that of foundation.');
    TestBed.resetTestingModule();
    expect(text((await render('tactic:lane-recovery')).el)).not.toContain('is in force. It');
  });
});

describe('NodeRelationsView, the lines', () => {
  it('are decoration, one curve for each group, drawn again when a size changes', async () => {
    let sized = () => {};
    const released = vi.fn();
    const observed: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          sized = callback;
        }
        observe = (el: Element) => observed.push(el);
        disconnect = released;
      },
    );
    let width = 0;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ left: 0, right: width, width, top: 0, bottom: 10, height: 10 }) as DOMRect,
    );
    const { el, fixture, set } = await render('agent_profile:generic-agent');
    expect(observed.length).toBeGreaterThan(0);
    expect(el.querySelectorAll('svg path[data-curve]')).toHaveLength(0);

    width = 72;
    sized();
    await fixture.whenStable();
    const curves = [...el.querySelectorAll('path[data-curve]')];
    expect(curves).toHaveLength(3);
    expect(curves.map((p) => p.hasAttribute('stroke-dasharray'))).toEqual([false, true, false]);
    expect(curves.every((p) => p.closest('svg')!.getAttribute('aria-hidden') === 'true')).toBe(
      true,
    );

    // Each ends in the arrow head of its own drawing.
    for (const curve of curves) {
      const id = curve.closest('svg')!.querySelector('marker')!.id;
      expect(curve.getAttribute('marker-end')).toBe(`url(#${id})`);
    }

    // Another node, whose boxes have the same size: nothing was observed.
    set('relations', relationsOf(small, 'directive:DIRECTIVE_001'));
    await fixture.whenStable();
    await fixture.whenStable();
    const others = [...el.querySelectorAll('path[data-curve]')];
    expect(others.map((p) => p.hasAttribute('stroke-dasharray'))).toEqual([false, false, false]);

    const before = released.mock.calls.length;
    fixture.destroy();
    expect(released.mock.calls.length).toBe(before + 1);
  });

  const box = (left: number, right: number, top: number, bottom: number): Box => ({
    left,
    right,
    top,
    bottom,
  });
  const gap = box(400, 472, 100, 900);
  const card = box(472, 776, 140, 340);

  /** Every point a path names, measured from the corner of the gap, in the order it is drawn. */
  const pointsOf = (path: string) => {
    let [x, y] = [0, 0];
    return [...path.matchAll(/([MCHV])([^MCHV]+)/g)].flatMap(([, letter, numbers]) => {
      const n = numbers.trim().split(/[ ,]+/).map(Number);
      const named = letter === 'H' ? [n[0], y] : letter === 'V' ? [x, n[0]] : n;
      [x, y] = named.slice(-2);
      return named.flatMap((_, i) => (i % 2 ? [] : [{ x: named[i], y: named[i + 1] }]));
    });
  };

  it.each(['in', 'out'] as const)(
    'run between the middle of each row and the card, the way of the relation, inside the gap: %s',
    (side) => {
      const rows = [box(110, 390, 150, 170), box(110, 390, 170, 190)];
      const [{ comb, curve }] = relationLines(side, gap, card, [{ dashed: false, rows }]);
      const atRows = side === 'in' ? 0 : 72;
      const teeth = pointsOf(comb).filter(({ x }) => x === atRows);
      expect(teeth.map(({ y }) => y + gap.top)).toEqual([160, 180]);

      const points = pointsOf(curve);
      const [rowEnd, cardEnd] =
        side === 'in' ? [points[0], points.at(-1)!] : [points.at(-1)!, points[0]];
      expect(rowEnd.y + gap.top).toBeGreaterThanOrEqual(160);
      expect(rowEnd.y + gap.top).toBeLessThanOrEqual(180);
      expect(Math.abs(cardEnd.x - (72 - atRows))).toBeLessThan(2);
      expect(cardEnd.y + gap.top).toBeGreaterThan(card.top);
      expect(cardEnd.y + gap.top).toBeLessThan(card.bottom);
      for (const { x } of [...points, ...pointsOf(comb)]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(72);
      }
    },
  );

  it('end apart on the card, in the order of their groups, and are none without a gap', () => {
    const rows = [box(110, 390, 150, 170)];
    const groups = [1, 2, 3].map(() => ({ dashed: false, rows }));
    const ends = relationLines('in', gap, card, groups).map(
      ({ curve }) => pointsOf(curve).at(-1)!.y + gap.top,
    );
    expect(new Set(ends).size).toBe(3);
    expect(ends).toEqual([...ends].sort((a, b) => a - b));
    expect(ends[0]).toBeGreaterThan(card.top);
    expect(ends[2]).toBeLessThan(card.bottom);
    expect(relationLines('in', box(0, 0, 0, 0), card, groups)).toEqual([]);
    expect(relationLines('in', gap, card, [{ dashed: false, rows: [] }])).toEqual([]);
  });
});
