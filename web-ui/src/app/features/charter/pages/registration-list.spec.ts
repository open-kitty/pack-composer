import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import { ok, refused, unavailable } from '../data-access/result';
import { RegistrationState } from '../state/registration.state';
import { EVENT_DRIVEN_INDEX, HoldingFixturePort, type PackAnswers } from '../testing';
import { RegistrationPage } from './registration.page';

const PACKS = EVENT_DRIVEN_INDEX.index.packs;
const NAMES = PACKS.map((p) => p.name);
const CREATE = { ifNoneMatch: '*' };
const DIGEST = { title: 'Pack source refused', status: 422, code: 'pack_source_refused', detail: 'digest_mismatch' };

/** The text as it is read: a block starts a new word. */
const text = (node: Element | null | undefined) => {
  const read = node?.cloneNode(true) as Element | undefined;
  read?.querySelectorAll('div, p, li, h2, h3, h4').forEach((block) => block.before(' '));
  return read?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
};

/** The page over this port, once the index and what is held are shown. */
async function open(port: HoldingFixturePort) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
  });
  const fixture = TestBed.createComponent(RegistrationPage);
  const el = fixture.nativeElement as HTMLElement;
  const announcer = () => el.querySelector(':scope > [role="status"].sr-only');
  const said: string[] = [];
  /** Lets time go by in steps, so that every sentence said in between is noted. */
  const pass = async (ms = 0) => {
    for (let t = 0; t <= ms; t += 250) {
      for (const step of [0, 0, 0, t ? 250 : 0]) {
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(step);
      }
      TestBed.tick();
      const now = text(announcer());
      if (now !== (said.at(-1) ?? '')) said.push(now);
    }
  };
  fixture.detectChanges();
  await pass();
  const panel = () => el.querySelector('app-registration-list');
  const button = (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b) === label);
  const rowButton = (name: string) => {
    const row = Array.from(el.querySelectorAll('app-index-table tbody tr')).find((r) => text(r.querySelector('td:nth-child(2) span')) === name);
    return row!.querySelector<HTMLButtonElement>('button:last-of-type')!;
  };
  return {
    el,
    port,
    said,
    pass,
    announcer,
    panel,
    button,
    rowButton,
    state: fixture.debugElement.injector.get(RegistrationState),
    h1: () => el.querySelector('h1'),
    /** What the list says that Charter holds of each pack. */
    holds: () => Array.from(panel()?.querySelectorAll('tbody td:nth-child(4)') ?? []).map(text),
    heading: () => panel()?.querySelector('h2'),
    title: () => text(panel()?.querySelector('h2')),
    lead: () => text(panel()?.querySelector('h2 + p')),
    stands: () => Array.from(panel()?.querySelectorAll('tbody tr') ?? []).map((r) => text(r.querySelector('td:last-child'))),
    /** Presses it as the keyboard does: focused first. */
    press: async (b: HTMLButtonElement | undefined) => {
      b!.focus();
      b!.click();
      await pass();
    },
    sent: () => port.calls.filter((c) => c.method === 'registerFromSource').map((c) => c.args),
    sentNames: () => port.calls.filter((c) => c.method === 'registerFromSource').map((c) => (c.args[0] as { packId: string }).packId),
  };
}

/** What is sent for a pack of the index, under this precondition. */
const request = (name: string, precondition: object) => {
  const { asset, sha256 } = PACKS.find((p) => p.name === name)!;
  return [{ kind: 'https_archive', packId: name, url: `https://example.test/download/v0.4.0/${asset}`, sha256 }, false, precondition];
};

/** The page with the list for `event-driven` open. */
async function listed(port = new HoldingFixturePort()) {
  const p = await open(port);
  await p.press(p.rowButton('event-driven'));
  return p;
}

/** The page with that list agreed to. */
async function agreedTo(port = new HoldingFixturePort()) {
  const p = await listed(port);
  await p.press(p.panel()!.querySelector<HTMLButtonElement>('button')!);
  return p;
}

describe('RegistrationPage, with the packs a pack builds on', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  describe('the buttons of the index', () => {
    it('say how many others would be registered, by the words they show', async () => {
      const p = await open(new HoldingFixturePort());
      expect(NAMES.map((n) => text(p.rowButton(n)))).toEqual([
        'Register',
        'Register with 1 other…',
        'Register with 1 other…',
        'Register with 2 others…',
        'Register with 4 others…',
        'Register with 5 others…',
      ]);
      expect(p.rowButton('event-driven').getAttribute('aria-label')).toBe('Register with 5 others… event-driven');
      expect(p.rowButton('foundation').getAttribute('aria-label')).toBe('Register foundation');
    });

    it('say that the wanted pack would be replaced', async () => {
      const p = await open(new HoldingFixturePort(['foundation', 'event-driven']));
      expect(text(p.rowButton('event-driven'))).toBe('Replace with 4 others…');
      expect(text(p.rowButton('foundation'))).toBe('Replace');
    });

    it('are only Preview where another pack holds the id, also where others are missing', async () => {
      const port = new HoldingFixturePort(['foundation']);
      port.hold('event-driven', { descriptorPackId: 'D-OTHER' });
      const p = await open(port);
      const row = p.rowButton('event-driven').closest('tr')!;
      expect(Array.from(row.querySelectorAll('button')).map(text)).toEqual(['Preview']);
      expect(text(row)).toContain('No replacement is offered here.');
      expect(p.state.lists()?.get(PACKS[5])?.othersMissing).toBe(4);
    });

    it('register at once, without a list, where nothing is missing', async () => {
      const p = await open(new HoldingFixturePort(NAMES.slice(0, -1)));
      expect(text(p.rowButton('event-driven'))).toBe('Register');
      await p.press(p.rowButton('event-driven'));
      expect(p.panel()).toBeNull();
      expect(p.sent()).toEqual([request('event-driven', CREATE)]);
    });
  });

  it('registers six packs with two presses, as the list showed them', async () => {
    const p = await listed();
    expect(p.sent()).toEqual([]);
    await p.press(p.button('Register these 6 packs'));
    await p.pass(20_000);
    expect(p.sent()).toEqual(NAMES.map((n) => request(n, CREATE)));
    expect(p.title()).toBe('All 6 packs are registered');
    expect(p.stands()).toEqual(NAMES.map(() => 'succeeded created'));
    expect(text(p.rowButton('event-driven'))).toBe('Replace');
  });

  describe('the second click of a double click', () => {
    /** One click as the browser counts it: 2 is the second of a double click, 0 a key. */
    const click = async (p: Awaited<ReturnType<typeof open>>, b: HTMLButtonElement | undefined, detail: number) => {
      b!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
      await p.pass();
    };

    it('registers, previews and opens nothing in the index, wherever the page moved it', async () => {
      const p = await open(new HoldingFixturePort(['foundation']));
      await click(p, p.rowButton('foundation'), 2);
      await click(p, p.rowButton('testing'), 2);
      await click(p, p.el.querySelector<HTMLButtonElement>('[aria-label="Preview testing"]')!, 2);
      await click(p, p.rowButton('event-driven'), 2);
      expect(p.sent()).toEqual([]);
      expect(p.panel()).toBeNull();
    });

    it('agrees to nothing, asks for nothing and closes nothing in the list', async () => {
      const p = await open(new HoldingFixturePort());
      await click(p, p.rowButton('event-driven'), 1);
      for (const label of ['Register these 6 packs', 'Ask Charter for event-driven alone', 'Close']) {
        await click(p, p.button(label), 2);
        expect(p.title()).toBe('event-driven builds on packs Charter does not hold');
      }
      expect(p.sent()).toEqual([]);
    });

    for (const [what, detail] of [['a single click', 1], ['a key', 0]] as const) {
      it(`is told from ${what}, which works`, async () => {
        const p = await open(new HoldingFixturePort());
        await click(p, p.rowButton('event-driven'), detail);
        await click(p, p.button('Register these 6 packs'), detail);
        expect(p.sentNames()).toEqual(['foundation']);
      });
    }
  });

  it('sends nothing when the list is opened and closed', async () => {
    const p = await listed();
    await p.press(p.button('Close'));
    await p.pass(5000);
    expect(p.panel()).toBeNull();
    expect(p.sent()).toEqual([]);
  });

  it('asks for the wanted pack alone, once', async () => {
    const p = await listed();
    await p.press(p.button('Ask Charter for event-driven alone'));
    await p.pass(5000);
    expect(p.sent()).toEqual([request('event-driven', CREATE)]);
    expect(p.panel()).toBeNull();
    expect(p.el.querySelector('app-registration-status')).not.toBeNull();
  });

  it('opens from each of two rows with one descriptor id the list that row counted', async () => {
    const [foundation, testing, , refactoring] = PACKS;
    const packs = [foundation, testing, refactoring, { ...refactoring, version: '5.0.0', depends_on: [refactoring.depends_on![0]] }];
    const p = await open(new HoldingFixturePort([], {}, { openPacksIndex: ok({ ...EVENT_DRIVEN_INDEX, index: { ...EVENT_DRIVEN_INDEX.index, packs } }) }));
    const buttons = Array.from(p.el.querySelectorAll<HTMLButtonElement>('app-index-table tbody tr button:last-of-type')).slice(2);
    expect(buttons.map(text)).toEqual(['Register with 2 others…', 'Register with 1 other…']);
    await p.press(buttons[1]);
    expect(Array.from(p.panel()!.querySelectorAll('tbody th')).map((th) => text(th).split(' ').slice(0, 2))).toEqual([['foundation', '4.0.0'], ['refactoring', '5.0.0']]);
  });

  describe('where another pack holds an id of the list', () => {
    const REMOVE = 'can be removed through Charter\'s API, not here, if Charter allows it. The README says how, under "Registering packs".';
    const TAKEN = 'not sent Another pack holds this id, and is not replaced from here.';
    const GONE = refused({ title: 'Precondition Failed', status: 412 });

    it('sends nothing, and once that pack is gone sends what the new list shows', async () => {
      const port = new HoldingFixturePort(['foundation']);
      port.hold('refactoring', { descriptorPackId: 'D-OTHER' });
      const p = await listed(port);
      expect(text(p.rowButton('event-driven'))).toBe('Register with 4 others…');
      expect(p.stands()[3]).toBe(TAKEN);
      await p.press(p.button('Register these 5 packs'));
      expect(p.sent()).toEqual([]);
      expect(text(p.panel()!.querySelector('#reg-list-reason'))).toBe('This list cannot be agreed to while another pack holds the id refactoring.');

      expect(text(p.panel())).toContain(`The other pack ${REMOVE}`);

      port.held.delete('refactoring');
      p.state.reread();
      await p.pass(1000);
      expect(p.said).toEqual(['The list changed.']);
      expect(p.panel()!.querySelector('#reg-list-reason')).toBeNull();
      await p.press(p.button('Register these 5 packs'));
      await p.pass(20_000);
      expect(p.sent()).toEqual(NAMES.slice(1).map((n) => request(n, CREATE)));
    });

    it('still asks for the wanted pack alone, whose own id is free, and shows what Charter says', async () => {
      const missing = { title: 'Pack dependency unknown', status: 422, code: 'pack_dependency_unknown', detail: 'It depends on a pack that no configured pack declares' };
      const port = new HoldingFixturePort(['foundation'], { 'event-driven': { request: refused(missing) } });
      port.hold('refactoring', { descriptorPackId: 'D-OTHER' });
      const p = await listed(port);
      await p.press(p.button('Ask Charter for event-driven alone'));
      expect(p.sent()).toEqual([request('event-driven', CREATE)]);
      expect(p.panel()).toBeNull();
      expect(text(p.el.querySelector('app-registration-status'))).toContain(missing.detail);
      expect(document.activeElement).toBe(p.el.querySelector('app-registration-status h2'));
    });

    for (const name of ['writing', 'event-driven']) {
      it(`since the person agreed, ends the run at ${name} as for any changed pack, and the next list says so`, async () => {
        const port = new HoldingFixturePort(['foundation'], { [name]: { request: GONE } });
        const p = await agreedTo(port);
        port.hold(name, { descriptorPackId: 'D-OTHER' });
        await p.pass(20_000);
        const sent = NAMES.slice(1, NAMES.indexOf(name) + 1);
        expect(p.sentNames()).toEqual(sent);
        expect(p.lead()).toContain(`A pack was registered as ${name} after the list was made, and was not replaced. To go on, look at what is still missing and agree again.`);
        expect(p.holds()[NAMES.indexOf(name)]).toBe('another pack holds this id its descriptor id D-OTHER');

        p.said.length = 0;
        await p.press(p.button('Show what is still missing'));
        const heading = name === 'writing' ? 'event-driven builds on packs Charter does not hold' : 'event-driven is still to be registered';
        expect(p.title()).toBe(heading);
        expect(p.said.at(-1)).toBe(`${heading}.`);
        expect(document.activeElement).toBe(p.heading());
        expect(p.stands().filter((s) => s !== 'left as it is' && s !== 'would be registered new')).toEqual([TAKEN]);
        expect(text(p.panel()!.querySelector('#reg-list-reason'))).toBe(`This list cannot be agreed to while another pack holds the id ${name}.`);
        const buttons = Array.from(p.panel()!.querySelectorAll('button'));
        expect(buttons.filter((b) => !b.disabled).map(text)).toEqual(name === 'writing' ? ['Ask Charter for event-driven alone', 'Close'] : ['Close']);
        expect(p.sentNames()).toEqual(sent);
      });
    }

    it('since the list was shown, reads as a pack that changed when the wanted pack is asked for alone, and the row then offers only Preview', async () => {
      const port = new HoldingFixturePort(['foundation'], { 'event-driven': { request: GONE } });
      const p = await listed(port);
      port.hold('event-driven', { descriptorPackId: 'D-OTHER' });
      await p.press(p.button('Ask Charter for event-driven alone'));
      const status = p.el.querySelector('app-registration-status');
      expect(p.sent()).toEqual([request('event-driven', CREATE)]);
      expect(text(status)).toContain('What Charter holds under this id changed since this page read it. Nothing was registered.');
      expect(Array.from(status!.querySelectorAll('button')).map(text)).toEqual(['Read it again']);
      expect(Array.from(p.rowButton('event-driven').closest('tr')!.querySelectorAll('button')).map(text)).toEqual(['Preview']);
    });
  });

  it('forgets that there was no answer about a new pack once Charter holds it', async () => {
    const p = await listed(new HoldingFixturePort(NAMES.slice(0, -2), { 'event-driven': { request: unavailable('charter', 'connection reset') } }));
    await p.press(p.button('Ask Charter for event-driven alone'));
    p.port.hold('event-driven');
    p.state.reread();
    await p.pass(1000);
    await p.press(p.rowButton('event-driven'));
    expect(p.stands().at(-1)).toBe('would replace the held one');
    await p.press(p.button('Register 1 pack and replace event-driven'));
    await p.press(p.button('Stop after architecture'));
    await p.pass(5000);
    await p.press(p.button('Show what is still missing'));
    expect(p.title()).toBe('event-driven is still to be replaced');
    expect(p.stands().at(-1)).toBe('would replace the held one');
  });

  it('says once that the open list changed, and sends what stands there at the press', async () => {
    const p = await listed(new HoldingFixturePort(['foundation']));
    p.port.hold('writing', { version: '3.0.0' });
    p.state.reread();
    await p.pass(1000);
    p.port.hold('testing');
    p.state.reread();
    await p.pass(1000);
    expect(p.said).toEqual(['The list changed.']);
    await p.press(p.button('Register these 3 packs'));
    // Registered by somebody else during the run, and read by the page: it is still only created.
    p.port.hold('architecture');
    p.state.reread();
    await p.pass(10_000);
    expect(p.sent()).toEqual(['refactoring', 'architecture', 'event-driven'].map((n) => request(n, CREATE)));
  });

  it('disables everything that would send while a run is going', async () => {
    const p = await agreedTo();
    await p.pass(2000);
    const all = Array.from(p.el.querySelectorAll('app-index-table button, app-registration-form input, app-registration-form button'));
    expect(all.length).toBeGreaterThan(12);
    expect(all.every((c) => c.matches(':disabled'))).toBe(true);
    await p.pass(20_000);
    expect(all.some((c) => c.matches(':disabled') && c.isConnected && c.closest('app-index-table'))).toBe(false);
  });

  describe('a run that ends early', () => {
    it('stops when asked, and the next list holds what is still missing', async () => {
      const p = await agreedTo();
      await p.press(p.button('Stop after foundation'));
      expect(text(p.panel())).toContain('Stopping after foundation: no other pack is sent.');
      await p.pass(20_000);
      expect(p.sentNames()).toEqual(['foundation']);
      expect(p.title()).toBe('Stopped after foundation: 1 of 6 packs registered');
      expect(p.stands()).toEqual(['succeeded created', ...NAMES.slice(1).map(() => 'not sent')]);
      await p.press(p.button('Show what is still missing'));
      expect(p.stands()).toEqual(['left as it is', ...NAMES.slice(1).map(() => 'would be registered new')]);
      expect(p.sentNames()).toEqual(['foundation']);
    });

    it('shows a refusal, and sends only what a second agreement says', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      await p.pass(20_000);
      expect(p.sentNames()).toEqual(['foundation', 'testing']);
      expect(p.title()).toBe('Stopped at testing: 1 of 6 packs registered');
      expect(p.stands()).toEqual(['succeeded created', 'refused reason below', 'not sent', 'not sent', 'not sent', 'not sent']);
      expect(text(p.panel()!.querySelector('app-problem-view'))).toContain('digest_mismatch');
      // The wanted pack is held by the time the list is made again: it was to be created, so it is left alone.
      p.port.hold('event-driven');
      await p.press(p.button('Show what is still missing'));
      expect(p.title()).toBe('Nothing is left to send');
      expect(p.button('Close')).toBeDefined();
      expect(p.panel()!.querySelectorAll('button')).toHaveLength(1);
      expect(p.sentNames()).toEqual(['foundation', 'testing']);
    });

    it('says that there was no answer, also in the next list', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { reads: [unavailable('charter', 'down')] } }));
      await p.pass(20_000);
      expect(p.title()).toBe('No answer about testing: 1 of 6 packs registered');
      expect(text(p.panel())).toContain('Charter did not answer 5 status reads in a row; this page stopped following testing. Charter may still finish it.');
      await p.press(p.button('Show what is still missing'));
      expect(p.stands()[1]).toBe('would be registered new There was no answer about it earlier: Charter may still be finishing it.');
      expect(p.stands()[2]).toBe('would be registered new');
    });
  });

  describe('what Charter holds, once a run ended,', () => {
    /** The page with a run that ends at `testing`, after which reading what is held waits for `answer`. */
    async function endedAt(testing: PackAnswers) {
      const port = new HoldingFixturePort(['foundation'], { testing });
      const p = await listed(port);
      const read = port.offering.bind(port);
      let answer = () => {};
      port.offering = () => new Promise((resolve) => (answer = () => resolve(read())));
      await p.press(p.button('Register these 5 packs'));
      await p.pass(10_000);
      expect(p.heading()?.textContent).toMatch(/testing/);
      return { ...p, answer: async () => (answer(), p.pass()) };
    }
    const FOUNDATION = '4.0.0 registered ==4.0.0 asked by testing ==4.0.0 asked by writing ==4.0.0 asked by refactoring ==4.0.0 asked by architecture';

    it('is what is read after it, for a pack that was held, sent or not sent', async () => {
      const p = await endedAt({ request: refused({ title: 'Precondition Failed', status: 412 }) });
      expect(p.holds()).toEqual([FOUNDATION, 'not known', 'not held', 'not held', 'not held', 'not held']);
      p.port.hold('foundation', { version: '4.0.1', registrationState: 'modified' });
      p.port.hold('testing', { version: '4.9.0' });
      p.port.hold('writing', { descriptorPackId: 'D-OTHER' });
      p.port.hold('mine', { descriptorPackId: PACKS[4].descriptor_pack_id! });
      await p.answer();
      expect(p.holds()).toEqual([
        FOUNDATION.replace('4.0.0 registered', '4.0.1 modified'),
        '4.9.0 registered ==4.0.0 asked by refactoring',
        'another pack holds this id its descriptor id D-OTHER',
        'not held',
        'held as mine 1.0.0 registered >=4.0,<5 asked by event-driven',
        'not held',
      ]);
      // What was agreed to stays as it was.
      expect(p.stands()).toEqual(['left as it is', 'refused reason below', 'not sent', 'not sent', 'not sent', 'not sent']);
    });

    it('is read too for a pack without an answer', async () => {
      const p = await endedAt({ request: unavailable('charter', 'connection reset') });
      expect(p.holds()[1]).toBe('not known');
      p.port.hold('testing');
      await p.answer();
      expect(p.holds()[1]).toContain('4.0.0 registered');
      expect(p.stands()[1]).toBe('no answer may or may not be registered');
    });

    for (const [what, answer] of [['refused', refused({ title: 'Precondition Failed', status: 412 })], ['left without an answer', unavailable('charter', 'reset')]] as const) {
      it(`gives the revision read after it for a replacement that was ${what}`, async () => {
        const port = new HoldingFixturePort(['architecture', 'event-driven'], { 'event-driven': { request: answer } });
        const p = await open(port);
        p.state.openList([PACKS[5].descriptor_pack_id!]);
        await p.pass();
        expect(p.holds()[1]).toContain('sha256:held-eve…');
        port.hold('event-driven', { version: '4.3.0', revision: 'sha256:new-revision' });
        await p.press(p.button('Replace event-driven'));
        await p.pass(2000);
        expect(p.holds()[1]).toBe('4.3.0 registered sha256:new-revi…');
      });
    }

    it('stays as it was agreed to when reading it fails, and is read again on request', async () => {
      const port = new HoldingFixturePort(['foundation'], { testing: { request: unavailable('charter', 'connection reset') } });
      const p = await listed(port);
      const read = port.offering.bind(port);
      port.offering = () => Promise.resolve(unavailable('charter', 'down')) as never;
      await p.press(p.button('Register these 5 packs'));
      await p.pass(10_000);
      expect(p.holds().slice(0, 3)).toEqual([FOUNDATION, 'not known', 'not held']);
      port.offering = read;
      await p.press(p.button('Read it again'));
      expect(p.holds().slice(0, 3)).toEqual([FOUNDATION, 'not held', 'not held']);
    });

    it('is only the version for a pack that was registered, or that it is gone again', async () => {
      const port = new HoldingFixturePort(['foundation']);
      const p = await listed(port);
      const read = port.offering.bind(port);
      port.offering = () => (port.held.delete('writing'), port.hold('testing', { version: '5.0.0' }), read());
      await p.press(p.button('Register these 5 packs'));
      await p.pass(20_000);
      expect(p.title()).toBe('All 5 packs are registered');
      expect(p.holds()).toEqual([FOUNDATION, '5.0.0', 'not held', '4.0.0', '4.0.0', '4.2.0']);
    });
  });

  it('warns before it replaces a modified pack, and shows what Charter says each registration changes', async () => {
    const port = new HoldingFixturePort(NAMES.slice(0, -2));
    port.hold('event-driven', { registrationState: 'modified', revision: 'sha256:shown' });
    const read = port.registration.bind(port);
    port.registration = async (id) => {
      const answer = await read(id);
      if (answer.kind === 'ok' && answer.data.result) answer.data.result.notices = { note: `notice for ${answer.data.packId}` };
      return answer;
    };
    const p = await listed(port);
    expect(text(p.panel())).toContain('changes made to it in Charter are lost: it reads “modified”.');
    await p.press(p.button('Register 1 pack and replace event-driven'));
    await p.pass(10_000);
    expect(p.sent()).toEqual([request('architecture', CREATE), request('event-driven', { ifMatch: '"sha256:shown"' })]);
    expect(text(p.panel())).toContain('notice for architecture');
    expect(text(p.panel())).toContain('notice for event-driven');
  });

  describe('what is announced', () => {
    const started = 'Registering 6 packs, one after the other, starting with foundation.';

    it('has one polite announcer, always there and empty at first, outside the live region of a single registration', async () => {
      const p = await open(new HoldingFixturePort());
      expect(p.announcer()).not.toBeNull();
      expect(text(p.announcer())).toBe('');
      expect(p.announcer()!.closest('[aria-live]')).toBeNull();
      const same = p.announcer();
      await p.press(p.rowButton('event-driven'));
      await p.press(p.button('Register these 6 packs'));
      expect(p.announcer()).toBe(same);
      expect(p.panel()!.closest('[aria-live]')).toBeNull();
    });

    it('is the start, each pack and the end of a full run', async () => {
      const p = await agreedTo();
      await p.pass(20_000);
      expect(p.said).toEqual([
        started,
        'foundation is registered, 1 of 6.',
        'testing is registered, 2 of 6.',
        'writing is registered, 3 of 6.',
        'refactoring is registered, 4 of 6.',
        'architecture is registered, 5 of 6.',
        'event-driven is registered, 6 of 6. All 6 packs are registered. Browse event-driven, or create an activation with it.',
      ]);
    });

    it('is one sentence for the pack that was refused and the end', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { reads: [{ state: 'refused', problem: DIGEST }] } }));
      await p.pass(20_000);
      expect(p.said).toEqual([
        started,
        'foundation is registered, 1 of 6.',
        'Charter refused testing, 2 of 6: Pack source refused. 1 of 6 packs registered, 4 not sent. Asking again helps only once what Charter names below has changed.',
      ]);
    });

    it('is one sentence for the pack without an answer and the end', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { reads: [unavailable('charter', 'down')] } }));
      await p.pass(20_000);
      expect(p.said).toEqual([
        started,
        'foundation is registered, 1 of 6.',
        'No answer about testing, 2 of 6. Charter did not answer 5 status reads in a row; this page stopped following testing. Charter may still finish it. 1 of 6 packs registered, 4 not sent. Show what is still missing to read again what Charter holds.',
      ]);
    });

    it('says that a stop was asked for, and then that it stopped', async () => {
      const p = await agreedTo();
      await p.pass(1500);
      await p.press(p.button('Stop after testing'));
      await p.pass(20_000);
      expect(p.said).toEqual([
        started,
        'foundation is registered, 1 of 6.',
        'Stopping after testing: no other pack is sent.',
        'testing is registered, 2 of 6. Stopped as you asked. 2 of 6 packs registered, 4 not sent. To go on, look at what is still missing and agree again.',
      ]);
    });

    it('says what came out of "Show what is still missing"', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      await p.pass(20_000);
      const read = p.port.offering.bind(p.port);
      p.said.length = 0;
      await p.press(p.button('Show what is still missing'));
      expect(p.said.at(-1)).toBe('event-driven builds on packs Charter does not hold.');

      await p.press(p.button('Register these 5 packs'));
      await p.pass(20_000);
      p.port.offering = () => Promise.resolve(unavailable('charter', 'connection refused')) as never;
      await p.press(p.button('Show what is still missing'));
      expect(p.said.at(-1)).toBe('What Charter holds could not be read: connection refused.');
      p.port.offering = read;
      await p.press(p.button('Read it again'));
      expect(p.said.at(-1)).toBe('event-driven builds on packs Charter does not hold.');
    });

    it('says again why what is held could not be read when reading it again fails too', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      await p.pass(20_000);
      const reason = 'What Charter holds could not be read: down';
      const down = unavailable('charter', 'down');
      p.port.offering = () => Promise.resolve(down) as never;
      await p.press(p.button('Show what is still missing'));
      let answer = (_: typeof down) => {};
      p.port.offering = () => new Promise((resolve) => (answer = resolve)) as never;
      await p.press(p.button('Read it again'));
      expect(text(p.panel())).toContain('What Charter holds is being read again.');
      expect(text(p.panel())).not.toContain(reason);
      expect(p.button('Read it again')).toBeUndefined();
      answer(down);
      await p.pass();
      expect(text(p.panel())).toContain(reason);
      expect(p.button('Read it again')).toBeDefined();
      expect(p.said.slice(-3)).toEqual([`${reason}.`, '', `${reason}.`]);
      expect(document.activeElement).toBe(p.heading());
    });

    it('is all that speaks while a list or a run is shown, also when reading again fails', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      const read = p.port.offering.bind(p.port);
      const speaking = () =>
        Array.from(p.el.querySelectorAll('[role="alert"], [role="status"], [aria-live]')).filter((s) => !s.closest('[aria-hidden="true"]') && s !== p.announcer() && text(s));
      p.port.offering = () => Promise.resolve(refused({ title: 'Forbidden', status: 403 })) as never;
      for (let i = 0; i < 12; i++) {
        await p.pass(250);
        expect(speaking()).toEqual([]);
      }
      expect(p.title()).toContain('Stopped at testing');
      expect(text(p.panel())).toContain('What Charter holds could not be read; it was refused: Forbidden');
      p.port.offering = read;
      await p.press(p.button('Read it again'));
      expect(text(p.panel())).not.toContain('could not be read');
      expect(document.activeElement).toBe(p.heading());
    });
  });

  describe('where focus goes', () => {
    it('to the heading of the list when it is opened, to that of the run when it is agreed to', async () => {
      const p = await open(new HoldingFixturePort());
      const opener = p.rowButton('event-driven');
      await p.press(opener);
      expect(document.activeElement).toBe(p.heading());
      // Agreeing moves focus also when it is elsewhere.
      p.el.querySelector<HTMLButtonElement>('hlm-tabs button')!.focus();
      p.button('Register these 6 packs')!.click();
      await p.pass();
      expect(p.title()).toContain('Registering 6 packs');
      expect(document.activeElement).toBe(p.heading());
    });

    it('back to the button that opened the list when it is closed', async () => {
      const p = await open(new HoldingFixturePort());
      const opener = p.rowButton('event-driven');
      await p.press(opener);
      await p.press(p.button('Close'));
      expect(document.activeElement).toBe(opener);
    });

    it("to the page's heading when that button is gone", async () => {
      const p = await agreedTo();
      await p.pass(20_000);
      await p.press(p.button('Close'));
      expect(p.panel()).toBeNull();
      expect(document.activeElement).toBe(p.h1());
    });

    it("to the page's heading when that button is disabled", async () => {
      const p = await listed();
      p.port.offering = () => new Promise(() => {});
      p.state.reread();
      await p.press(p.button('Close'));
      expect(document.activeElement).toBe(p.h1());
    });

    it('nowhere when a pack finishes', async () => {
      const p = await agreedTo();
      const stop = p.button('Stop after foundation')!;
      stop.focus();
      await p.pass(1500);
      expect(text(stop)).toBe('Stop after testing');
      expect(document.activeElement).toBe(stop);
    });

    it('to the heading of the run when "Stop after" is pressed, or goes with the end', async () => {
      const p = await agreedTo();
      await p.press(p.button('Stop after foundation'));
      expect(document.activeElement).toBe(p.heading());
      TestBed.resetTestingModule();

      const q = await agreedTo(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      q.button('Stop after foundation')!.focus();
      await q.pass(20_000);
      expect(document.activeElement).toBe(q.heading());
    });

    it('nowhere at the end when the person is elsewhere', async () => {
      const p = await agreedTo();
      const tab = p.el.querySelector<HTMLButtonElement>('hlm-tabs button')!;
      tab.focus();
      await p.pass(20_000);
      expect(p.title()).toContain('All 6');
      expect(document.activeElement).toBe(tab);
    });

    it('to the heading of the next list, and to that of a single registration', async () => {
      const p = await agreedTo(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      await p.pass(20_000);
      await p.press(p.button('Show what is still missing'));
      expect(document.activeElement).toBe(p.heading());
      await p.press(p.button('Ask Charter for event-driven alone'));
      expect(document.activeElement).toBe(p.el.querySelector('app-registration-status h2'));
    });

    /** How the page moved focus to this element last. */
    const movedTo = (focus: { mock: { calls: unknown[][]; contexts: unknown[] } }, element: Element | null | undefined) => focus.mock.calls[focus.mock.contexts.lastIndexOf(element)];

    it('and scrolls everybody there when a list is opened, agreed to, asked for after a run, or closed', async () => {
      const p = await open(new HoldingFixturePort([], { testing: { request: refused(DIGEST) } }));
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      const press = async (b: HTMLButtonElement) => {
        focus.mockClear();
        b.click();
        await p.pass();
      };
      const opener = p.rowButton('event-driven');
      await press(opener);
      expect(movedTo(focus, p.heading())).toEqual([{ preventScroll: false }]);
      await press(p.button('Close')!);
      expect(movedTo(focus, opener)).toEqual([{ preventScroll: false }]);
      await press(opener);
      await press(p.button('Register these 6 packs')!);
      expect(movedTo(focus, p.heading())).toEqual([{ preventScroll: false }]);
      await p.pass(20_000);
      await press(p.button('Show what is still missing')!);
      expect(movedTo(focus, p.heading())).toEqual([{ preventScroll: false }]);
    });
  });
});
