import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Location } from '@angular/common';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ok, refused, unavailable } from '../data-access/result';
import { HeldCharterPort, smallGraph } from '../testing';
import { text } from '../testing/text';
import { Visit, openVisit, startVisit } from '../testing/visit';

const LIST = '/activations/my-project/relations';
class RelationsVisit extends Visit {
  get field(): HTMLInputElement {
    return this.page.querySelector('input')!;
  }
  get status(): string {
    return text(this.page.querySelector('app-node-list [role=status]'));
  }
  get live(): HTMLElement {
    return this.page.querySelector('[aria-live=polite]')!;
  }
  async type(value: string): Promise<void> {
    this.field.focus();
    this.field.value = value;
    this.field.dispatchEvent(new Event('input'));
    await this.settled();
  }
}

const start = (first: string, port?: HeldCharterPort) => startVisit(RelationsVisit, first, port);
const open = (url: string, port?: HeldCharterPort) => openVisit(RelationsVisit, url, port);

describe('RelationsPage, its address', () => {
  it('names the node in the title of the document, also when only the query changes', async () => {
    const visit = await open(LIST);
    expect(document.title).toBe('Relations');
    await visit.follow('generic-agent');
    expect(document.title).toBe('Relations of generic-agent');
    expect(text(visit.h1)).toBe('Relations of generic-agent');
    await visit.follow('DIRECTIVE_001 Architectural Integrity directive');
    expect(document.title).toBe('Relations of DIRECTIVE_001');
    expect(visit.location.path()).toBe(`${LIST}?node=directive:DIRECTIVE_001`);
    await visit.back();
    expect(document.title).toBe('Relations of generic-agent');
    expect(text(visit.h1)).toBe('Relations of generic-agent');
  });

  it('finds a node by the address of its artefact, split at the first slash', async () => {
    const graph = smallGraph('my-project');
    graph.nodes.push({
      urn: 'styleguide:a/b.c',
      kind: 'styleguide',
      _links: {
        'effective-artifact': {
          href: '/api/v1/activations/my-project/artifacts/styleguide/a%2Fb.c',
        },
      },
    });
    const visit = await open(
      `${LIST}?artifact=styleguide/a%2Fb.c`,
      new HeldCharterPort({ effectiveGraph: ok(graph) }),
    );
    expect(document.title).toBe('Relations of a/b.c');
    expect(text(visit.page.querySelector('app-node-card h2'))).toBe('a/b.c');
    expect(visit.text).toContain('Charter lists no relation between a/b.c and anything else');
  });

  it('goes by the node when both are given', async () => {
    const visit = await open(`${LIST}?artifact=tactic/lane-recovery&node=directive:DIRECTIVE_054`);
    expect(text(visit.h1)).toBe('Relations of DIRECTIVE_054');
    expect(document.title).toBe('Relations of DIRECTIVE_054');
    expect(visit.text).toContain('tension with DIRECTIVE_024');
  });

  it('reads the graph and the titles once, and at most twice for a chosen node', async () => {
    const visit = await open(LIST);
    const { port } = visit;
    expect([port.count('effectiveGraph'), port.count('effectiveArtifacts')]).toEqual([1, 1]);
    port.calls.length = 0;
    await visit.follow('generic-agent');
    expect(port.counts()).toEqual({ effectiveArtifact: 1, effectiveBody: 1 });
    port.calls.length = 0;
    await visit.follow('DIRECTIVE_001 Architectural Integrity directive');
    expect(port.calls).toHaveLength(2);
    port.calls.length = 0;
    await visit.follow('big-upfront-design anti_pattern');
    expect(port.calls).toEqual([]);
    expect(visit.text).toContain('Charter offers no page for this kind.');
  });
});

describe('RelationsPage, the list', () => {
  it('keeps the typed text in the address without a navigation, a read or a move of the focus', async () => {
    const visit = await open(LIST);
    const entry = visit.location.getState() as object;
    expect(Object.keys(entry)).toContain('navigationId');
    visit.port.calls.length = 0;
    await visit.type('ref');
    await visit.type('refactoring');
    expect(visit.status).toBe('1 of 29 match');
    expect(visit.location.path()).toBe(`${LIST}?find=refactoring`);
    expect(document.activeElement).toBe(visit.field);
    expect(visit.port.calls).toEqual([]);
    // What the router keeps with the entry stays with it.
    expect(visit.location.getState()).toMatchObject(entry);
    await visit.type('');
    expect(visit.location.path()).toBe(LIST);
    // No entry was added: Back leaves the page.
    await visit.back();
    expect(visit.location.path()).toBe('/activations');
  });

  it('goes on searching when the browser refuses to change the address', async () => {
    // Safari does after too many changes in a short time.
    const visit = await open(LIST);
    const refusing = vi.spyOn(Location.prototype, 'replaceState').mockImplementation(() => {
      throw new DOMException('Too many calls', 'SecurityError');
    });
    const failed = vi.spyOn(TestBed.inject(ErrorHandler), 'handleError').mockReturnValue();
    await visit.type('scout');
    expect(visit.status).toBe('1 of 29 match');
    expect(refusing).toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
    refusing.mockRestore();
    await visit.type('refactoring');
    expect(visit.location.path()).toBe(`${LIST}?find=refactoring`);
  });

  it('gives back text and opened kinds on Back, also when the page was left for the page of an artefact', async () => {
    const visit = await open(LIST);
    await visit.press('Show all 16 tactic');
    await visit.type('DIREC');
    await visit.follow('DIRECTIVE_001 Architectural Integrity');
    await visit.follow('Open artefact');
    expect(visit.location.path()).toBe('/activations/my-project/directive/DIRECTIVE_001');
    await visit.back();
    await visit.back();
    expect(visit.field.value).toBe('DIREC');
    expect(visit.status).toBe('5 of 29 match');
    await visit.type('');
    expect(visit.button('Show all 16 tactic')).toBeUndefined();
  });

  it('begins empty when it is reached by a link', async () => {
    const visit = await open(LIST);
    await visit.press('Show all 16 tactic');
    await visit.type('generic');
    await visit.follow('generic-agent');
    await visit.follow('All in force');
    expect(visit.field.value).toBe('');
    expect(visit.status).toBe('29 listed');
    expect(visit.button('Show all 16 tactic')).toBeDefined();
  });

  it('keeps text and opened kinds when the document is loaded again', async () => {
    // What the browser still holds for this entry.
    vi.spyOn(Location.prototype, 'getState').mockReturnValue({ opened: ['tactic'] });
    const visit = await start(`${LIST}?find=e`);
    expect(visit.field.value).toBe('e');
    await visit.type('');
    expect(visit.button('Show all 16 tactic')).toBeUndefined();
    vi.restoreAllMocks();
  });

  it('changes the number of matches when titles arrive late', async () => {
    const visit = await start('/activations');
    visit.port.hold();
    await visit.go(`${LIST}?find=scout`, true);
    visit.port.release('effectiveGraph');
    await visit.arrived();
    expect(visit.status).toBe(
      'No id contains “scout”. The titles of directives are still being read.',
    );
    visit.port.release();
    await visit.settled();
    expect(visit.status).toBe('1 of 29 match');
  });
});

describe('RelationsPage, the card while Charter is read again', () => {
  it.each(['effectiveArtifact', 'effectiveBody'])(
    'says so as long as %s is not in, also when the graph is',
    async (late) => {
      const visit = await open(`${LIST}?node=directive:DIRECTIVE_001`);
      const card = () => text(visit.page.querySelector('app-node-card'));
      visit.port.hold();
      await visit.press('Read again', true);
      for (const method of [
        'effectiveGraph',
        'effectiveArtifacts',
        'effectiveArtifact',
        'effectiveBody',
      ]) {
        if (method !== late) visit.port.release(method);
        await visit.arrived();
      }
      expect(card()).toContain('Reading Charter again…');
      expect(card()).toContain('selected');
      visit.port.release();
      await visit.settled();
      expect(card()).not.toContain('Reading Charter again…');
      expect(card()).toContain('selected');
    },
  );
});

describe('RelationsPage, the focus', () => {
  it('is left alone on the first load of the document', async () => {
    const visit = await start(`${LIST}?node=directive:DIRECTIVE_001`);
    expect(visit.text).toContain('DIRECTIVE_001 rejects');
    expect(document.activeElement).toBe(document.body);
  });

  it('goes to the heading before the graph is there, and stays on it when answers arrive', async () => {
    const visit = await start('/activations');
    visit.port.hold();
    await visit.go(`${LIST}?artifact=directive/DIRECTIVE_001`, true);
    const heading = visit.h1;
    expect(visit.page.querySelector('app-loading-indicator')).not.toBeNull();
    expect(text(heading)).toBe('Relations of DIRECTIVE_001');
    expect(document.activeElement).toBe(heading);
    for (const method of ['effectiveGraph', 'effectiveArtifacts', 'effectiveArtifact']) {
      visit.port.release(method);
      await visit.arrived();
      expect(visit.h1).toBe(heading);
      expect(document.activeElement).toBe(heading);
    }
    visit.port.release();
    await visit.settled();
    expect(visit.text).toContain('DIRECTIVE_001 rejects');
    expect(visit.h1).toBe(heading);
    expect(document.activeElement).toBe(heading);
  });

  it('is not taken from where the person is when answers arrive', async () => {
    const visit = await start('/activations');
    visit.port.hold();
    await visit.go(`${LIST}?node=directive:DIRECTIVE_001`, true);
    visit.link('All in force')!.focus();
    for (const method of ['effectiveGraph', 'effectiveArtifacts', 'effectiveArtifact', undefined]) {
      visit.port.release(method);
      await visit.arrived();
      expect(text(document.activeElement)).toBe('All in force');
    }
  });

  it('stays on "Read again", whose answers change nothing of it', async () => {
    const visit = await open(`${LIST}?node=directive:DIRECTIVE_001`);
    visit.port.calls.length = 0;
    await visit.press('Read again');
    expect(visit.port.count('effectiveGraph')).toBe(1);
    expect(visit.port.count('effectiveArtifact')).toBe(1);
    expect(text(document.activeElement)).toBe('Read again');
    expect(text(visit.h1)).toBe('Relations of DIRECTIVE_001');
  });

  it('goes to the heading when "Try again" brings the graph', async () => {
    const port = new HeldCharterPort();
    const graph = vi
      .spyOn(port, 'effectiveGraph')
      .mockResolvedValue(unavailable('charter', 'ECONNREFUSED'));
    const visit = await open(LIST, port);
    expect(visit.text).toContain('Charter is unavailable.');
    graph.mockRestore();
    await visit.press('Try again');
    expect(visit.status).toBe('29 listed');
    expect(document.activeElement).toBe(visit.h1);
  });

  it('goes to the heading when "Try again" on the card brings the artefact', async () => {
    const port = new HeldCharterPort();
    const artifact = vi
      .spyOn(port, 'effectiveArtifact')
      .mockResolvedValue(unavailable('charter', 'ECONNREFUSED'));
    const visit = await open(`${LIST}?node=directive:DIRECTIVE_001`, port);
    expect(visit.text).toContain('DIRECTIVE_001 rejects');
    artifact.mockRestore();
    await visit.press('Try again');
    expect(visit.text).toContain('From pack');
    expect(document.activeElement).toBe(visit.h1);
  });
});

describe('RelationsPage, its states', () => {
  it.each([
    ['nothing', 'Charter lists nothing in force under this activation.'],
    ['gone', 'Charter refused to read the relations: Activation not found'],
    ['unavailable', 'Charter is unavailable. This is not an empty answer'],
  ])('says for %s what Charter answered, below heading and ways out', async (id, words) => {
    const visit = await open(`/activations/${id}/relations?node=directive:DIRECTIVE_001`);
    expect(visit.text).toContain(words);
    expect(text(visit.h1)).toBe('Relations of DIRECTIVE_001');
    expect(visit.button('Read again')).toBeDefined();
    expect(visit.link('All in force')).toBeDefined();
    expect(visit.link(id)?.getAttribute('href')).toBe(`/activations/${id}`);
    expect(visit.text).not.toContain('does not list');
    expect(visit.text).not.toContain('titles');
  });

  const PARTIAL =
    'Charter says that its answer is not complete, so artefacts and relations may be missing here.';

  it.each(['', '?node=directive:DIRECTIVE_001', '?node=directive:NOT_LISTED'])(
    'says that the graph is not complete when Charter does, at "%s"',
    async (query) => {
      const visit = await open(`/activations/partial/relations${query}`);
      expect(text(visit.live)).toBe(PARTIAL);
    },
  );

  it('does not say that nothing in the activation matches when the graph is not complete', async () => {
    const visit = await open('/activations/partial/relations?find=zzz');
    expect(visit.status).toBe('Nothing listed here contains “zzz”. The list is not complete.');
  });

  it('says so also when a graph that is not complete lists nothing', async () => {
    const graph = { ...smallGraph('my-project'), nodes: [], edges: [], completeness: 'partial' };
    const visit = await open(LIST, new HeldCharterPort({ effectiveGraph: ok(graph) }));
    expect(text(visit.live)).toBe(PARTIAL);
  });

  it('finds a directive of Charter 0.3.0 by its title, and leads to its page and back', async () => {
    const visit = await open('/activations/charter-0-3-0/relations?find=integrity');
    expect(visit.status).toBe('1 of 175 match');
    await visit.follow('DIRECTIVE_001 Architectural Integrity Standard');
    const page = '/activations/charter-0-3-0/directive/DIRECTIVE_001';
    expect(visit.link('Open artefact')?.getAttribute('href')).toBe(page);
    await visit.go('/activations/charter-0-3-0/relations?artifact=directive/DIRECTIVE_001');
    expect(visit.text).toContain('Architectural Integrity Standard');
    expect(visit.text).not.toContain('has no link to');
    // Charter calls this one complete.
    expect(text(visit.live)).toBe('');
  });

  it('shows revision and fingerprint whole', async () => {
    const visit = await open('/activations/java-project/relations');
    const [revision, fingerprint] = [...visit.page.querySelectorAll('dd')].map(text);
    expect(revision).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(fingerprint).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(visit.text).toContain(
      '175 artefacts and steps in force under java-project, with 455 relations among them.',
    );
  });

  it('counts a single node and a single relation as one', async () => {
    const graph = smallGraph('my-project');
    const own = { source: 'tactic:own', relation: 'refines', target: 'tactic:own' };
    const [one, two] = ['tactic:own', 'tactic:other'].map((urn) => ({ urn, kind: 'tactic' }));
    const said = async (answer: object) => {
      TestBed.resetTestingModule();
      const port = new HeldCharterPort({ effectiveGraph: ok({ ...graph, ...answer }) });
      return (await open(LIST, port)).text;
    };
    expect(await said({ nodes: [one], edges: [own] })).toContain(
      '1 artefact or step in force under my-project, with 1 relation.',
    );
    expect(await said({ nodes: [one, two], edges: [own] })).toContain(
      '2 artefacts and steps in force under my-project, with 1 relation among them.',
    );
  });

  it.each(['foo', 'tactic/'])(
    'names what the address holds when it is no kind and id: %s',
    async (artifact) => {
      const visit = await open(`${LIST}?artifact=${artifact}`);
      expect(visit.text).toContain(`Charter's graph of this activation does not list ${artifact}.`);
      expect(text(visit.h1)).toBe(`Relations of ${artifact}`);
      expect(visit.link('Back to the artefact')).toBeUndefined();
      expect(visit.link('All in force')).toBeDefined();
    },
  );

  it('says that the graph has no link to an artefact, and leads back to it and to the list', async () => {
    const visit = await open(`${LIST}?artifact=tactic/not-in-force`);
    expect(visit.text).toContain(
      "Charter's graph of this activation has no link to tactic not-in-force, so its relations cannot be shown from here.",
    );
    expect(visit.link('Back to the artefact')?.getAttribute('href')).toBe(
      '/activations/my-project/tactic/not-in-force',
    );
    await visit.follow('All in force');
    expect(visit.status).toBe('29 listed');
  });

  it('does not call an artefact unlisted that the graph lists without a link', async () => {
    const visit = await open(`${LIST}?artifact=anti_pattern/big-upfront-design`);
    expect(visit.text).toContain('has no link to anti_pattern big-upfront-design, so');
    expect(visit.text).not.toContain('does not list');
    await visit.follow('All in force');
    expect(visit.link('big-upfront-design')).toBeDefined();
  });

  it('names no page for a node the graph does not list, whatever else is given', async () => {
    const visit = await open(`${LIST}?artifact=tactic/lane-recovery&node=tactic:not-in-force`);
    expect(visit.text).toContain(
      "Charter's graph of this activation does not list tactic:not-in-force.",
    );
    expect(visit.link('Back to the artefact')).toBeUndefined();
    expect(visit.link('All in force')).toBeDefined();
  });

  it('shows the facts of an artefact whose body is refused', async () => {
    const visit = await open(
      `${LIST}?node=directive:DIRECTIVE_001`,
      new HeldCharterPort({ packArtifact: refused({ title: 'Forbidden', status: 403 }) }),
    );
    expect([...visit.page.querySelectorAll('app-node-card dt')].map(text)).toHaveLength(3);
    expect(visit.text).toContain('Charter refused to read its body: Forbidden');
    // The title is known from the titles of directives.
    expect(text(visit.page.querySelector('app-node-card h2'))).toBe('Architectural Integrity');
  });

  it('names an artefact that is no directive by the title of its body', async () => {
    const visit = await open(`${LIST}?artifact=tactic/lane-recovery`);
    expect(visit.port.count('packArtifact')).toBe(1);
    expect(text(visit.page.querySelector('app-node-card h2'))).toBe('Architectural Integrity');
    expect(text(visit.page.querySelector('app-node-card h2 + p'))).toBe('lane-recovery');
  });
});

describe('RelationsPage, the titles of directives', () => {
  it('are said to be read, but not aloud', async () => {
    const visit = await start('/activations');
    visit.port.hold();
    await visit.go(LIST, true);
    visit.port.release('effectiveGraph');
    await visit.arrived();
    expect(visit.text).toContain('The titles of directives are being read.');
    expect(text(visit.live)).toBe('');
    expect(visit.page.querySelector('app-loading-indicator')).toBeNull();
    visit.port.release();
    await visit.settled();
    expect(visit.text).not.toContain('being read');
  });

  it('are said to be missing, and why, in a region that stood there empty', async () => {
    const visit = await start('/activations');
    visit.port.hold();
    await visit.go('/activations/titles-refused/relations?node=directive:DIRECTIVE_001', true);
    const { live } = visit;
    expect(text(live)).toBe('');
    visit.port.release('effectiveGraph');
    await visit.arrived();
    expect(text(live)).toBe('');
    visit.port.release();
    await visit.settled();
    expect(visit.live).toBe(live);
    expect(text(live)).toContain(
      'The titles of directives could not be read, so directives are found by id only.',
    );
    expect(text(live)).toContain('Charter refused: Forbidden (403 scope_missing).');
    expect(text(live)).toContain('The token does not hold offering:read.');
    expect(visit.text).toContain('DIRECTIVE_001 rejects');
    expect(visit.page.querySelectorAll('[aria-live]')).toHaveLength(1);
  });

  it('are said to be missing in part, and the others are used', async () => {
    const visit = await open('/activations/titles-partly/relations?find=integrity');
    expect(text(visit.live)).toContain(
      'Some titles of directives could not be read. Those directives are found by id only.',
    );
    expect(text(visit.live)).toContain('Charter could not answer: ECONNRESET');
    expect(visit.status).toBe('1 of 29 match');
  });

  it.each([
    [unavailable('host', 'ETIMEDOUT'), 'The local host could not answer: ETIMEDOUT'],
    [unavailable('charter', ''), 'Charter could not answer.'],
    [
      refused({ title: 'Not offered', status: 405, code: 'host_operation_not_offered' }),
      'The local host refused: Not offered (405 host_operation_not_offered).',
    ],
  ])('are said to be missing because of the one who did not answer', async (answer, words) => {
    const visit = await open(LIST, new HeldCharterPort({ effectiveArtifacts: answer }));
    expect(text(visit.live)).toContain(`by id only. ${words} Read titles again`);
  });

  it('are said to be missing again when reading them again fails as before', async () => {
    const failure = (detail: string) => refused({ title: 'Forbidden', status: 403, detail });
    const port = new HeldCharterPort();
    const titles = vi.spyOn(port, 'effectiveArtifacts').mockResolvedValue(failure('No scope.'));
    const visit = await open(LIST, port);
    const said = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    const again = () =>
      said.mock.calls.filter(([words]) => String(words).includes('again not be read'));
    await visit.press('Read titles again');
    expect(again()).toHaveLength(1);
    expect(text(document.activeElement)).toBe('Read titles again');
    // Another reason changes what stands in the live region, which is read out by itself.
    titles.mockResolvedValue(failure('No token.'));
    await visit.press('Read titles again');
    expect(text(visit.live)).toContain('No token.');
    expect(again()).toHaveLength(1);
  });

  it('are read again alone; the button stays meanwhile, and hands the focus on when it goes', async () => {
    const port = new HeldCharterPort();
    const titles = vi
      .spyOn(port, 'effectiveArtifacts')
      .mockResolvedValue(refused({ title: 'Forbidden', status: 403 }));
    const visit = await open(LIST, port);
    titles.mockRestore();
    port.calls.length = 0;
    port.hold();
    await visit.press('Read titles again', true);
    const button = visit.button('Read titles again')!;
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    button.click();
    await visit.arrived();
    expect(port.counts()).toEqual({ effectiveArtifacts: 1 });
    port.release();
    await visit.settled();
    expect(text(visit.live)).toBe('');
    expect(document.activeElement).toBe(visit.h1);
  });
});

describe('RelationsPage, answers of two moments', () => {
  it('are named in the live region, and "Read again" keeps the node and hands the focus on', async () => {
    const visit = await open('/activations/moved/relations?node=directive:DIRECTIVE_001');
    expect(text(visit.live)).toBe(
      'Charter changed between the answers on this page, so they may not match. Read again',
    );
    visit.port.calls.length = 0;
    const button = visit.live.querySelector('button')!;
    button.focus();
    button.click();
    await visit.settled();
    expect(visit.port.count('effectiveGraph')).toBe(1);
    expect(text(visit.h1)).toBe('Relations of DIRECTIVE_001');
    expect(document.activeElement).toBe(visit.h1);
  });
});

describe('The ways to the relations', () => {
  it('leads from an activation to its list', async () => {
    const visit = await open('/activations/my-project');
    await visit.follow('Relations');
    expect(visit.location.path()).toBe(LIST);
    expect(visit.status).toBe('29 listed');
  });

  it.each([
    ['glossary/spec-kitty-core', 'glossary_context', 'vocabulary spec-kitty-core'],
    ['mission_type/software-dev', 'mission_type', 'software-dev requires'],
    ['directive/DIRECTIVE_001', 'directive', 'DIRECTIVE_001 rejects'],
  ])('leads from the page of %s to its node', async (artifact, kind, heading) => {
    const visit = await open(`/activations/my-project/${artifact}`);
    await visit.follow('Relations');
    expect(decodeURIComponent(visit.location.path())).toBe(`${LIST}?artifact=${artifact}`);
    expect(text(visit.page.querySelector('app-node-card p'))).toBe(kind);
    expect([...visit.page.querySelectorAll('h3')].map(text)).toContain(heading);
  });
});
