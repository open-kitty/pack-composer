import { TestBed } from '@angular/core/testing';

import { CharterPort } from '../data-access/charter-port';
import { ok, refused, unavailable } from '../data-access/result';
import { EVENT_DRIVEN_INDEX, HoldingFixturePort, type PackAnswers } from '../testing';
import { RegistrationState, type RegistrationRequest } from './registration.state';

const NAMES = ['foundation', 'testing', 'writing', 'refactoring', 'architecture', 'event-driven'];
/** Longer than any registration is followed. */
const LONG = 700_000;

const idOf = (name: string) => EVENT_DRIVEN_INDEX.index.packs.find((p) => p.name === name)!.descriptor_pack_id!;
const UPLOAD: RegistrationRequest = { via: 'archive', packId: 'acme', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'acme.tar.gz', dryRun: false };
const PROBLEM = { title: 'Pack dependency unknown', status: 422, code: 'pack_dependency_unknown' };

/** Lets this much time go by, with every read and answer that is due in it. */
async function pass(ms = 0) {
  for (const step of [0, 0, ms, 0, 0]) {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(step);
  }
  TestBed.tick();
}

/** The state over this port, once the index and what is held were read. */
async function stateOf(port: HoldingFixturePort) {
  TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
  const state = TestBed.inject(RegistrationState);
  await pass();
  return {
    port,
    state,
    sent: () => port.calls.filter((c) => c.method.startsWith('registerFrom')).map((c) => (c.method === 'registerFromArchive' ? c.args[0] : (c.args[0] as { packId: string }).packId)),
    preconditions: () => port.calls.filter((c) => c.method === 'registerFromSource').map((c) => c.args[2]),
    offeringReads: () => port.calls.filter((c) => c.method === 'offering').length,
    rows: () => state.list()?.entries.map((e) => [e.name, e.action.kind]),
    ran: () => state.run()?.packs.map((p) => p.state),
  };
}

/** The state with the list for `event-driven` open and on screen. */
async function listed(port = new HoldingFixturePort()) {
  const s = await stateOf(port);
  s.state.openList([idOf('event-driven')]);
  expect(s.state.list()).not.toBeNull();
  return s;
}

describe('RegistrationState, with a list or a run in hand', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('opens and closes a list and sends nothing', async () => {
    const s = await listed();
    expect(s.state.stage()).toBe('list');
    expect(s.rows()).toEqual(NAMES.map((n) => [n, 'create']));
    s.state.closeList();
    await pass(LONG);
    expect(s.state.stage()).toBe('none');
    expect(s.sent()).toEqual([]);
  });

  it('gives each entry of the index its own list, also where a name occurs twice', async () => {
    const [foundation, testing] = EVENT_DRIVEN_INDEX.index.packs;
    const twin = { ...testing, descriptor_pack_id: 'D-TWIN', depends_on: [] };
    const port = new HoldingFixturePort([], {}, { openPacksIndex: ok({ ...EVENT_DRIVEN_INDEX, index: { ...EVENT_DRIVEN_INDEX.index, packs: [foundation, testing, twin] } }) });
    const { state } = await stateOf(port);
    expect([foundation, testing, twin].map((p) => state.lists()?.get(p)?.othersMissing)).toEqual([0, 1, 0]);
  });

  it('sends the whole list, one after the other, and reads what is held once at the end', async () => {
    const s = await listed();
    const reads = s.offeringReads();
    s.state.agree();
    expect(s.state.stage()).toBe('run');
    expect(s.state.busy()).toBe(true);
    await pass(3000);
    expect(s.state.busy()).toBe(true);
    expect(s.offeringReads()).toBe(reads);
    await pass(LONG);
    expect(s.sent()).toEqual(NAMES);
    expect(s.state.run()?.end).toBe('completed');
    expect(s.state.busy()).toBe(false);
    expect(s.offeringReads()).toBe(reads + 1);
  });

  it('sends nothing for a second press or a single registration while a run is going', async () => {
    const s = await listed();
    s.port.registerFromSource = ((take) => (...args: Parameters<typeof take>) => (void take(...args), new Promise<never>(() => {})))(s.port.registerFromSource.bind(s.port));
    s.state.agree();
    s.state.agree();
    s.state.submit(UPLOAD);
    s.state.askAlone();
    s.state.openList([idOf('testing')]);
    s.state.closeList();
    s.state.showMissing();
    await pass(LONG);
    expect(s.sent()).toEqual(['foundation']);
    expect(s.state.stage()).toBe('run');
  });

  it('keeps the list as it stood at the press', async () => {
    const s = await listed(new HoldingFixturePort(['foundation']));
    s.state.agree();
    await pass(LONG);
    expect(s.port.held.size).toBe(6);
    expect(s.rows()).toEqual(NAMES.map((n) => [n, n === 'foundation' ? 'leave' : 'create']));
  });

  it('cannot be agreed to while what is held is read again', async () => {
    const s = await listed();
    s.state.reread();
    s.state.agree();
    s.state.askAlone();
    expect(s.state.unread()).toEqual({ reason: 'What Charter holds is being read again.', failed: false });
    expect(s.state.list()).not.toBeNull();
    expect(s.sent()).toEqual([]);
    await pass();
    expect(s.state.unread()).toBeNull();
    s.state.agree();
    expect(s.sent()).toEqual(['foundation']);
  });

  it('says why there is no list when what is held could not be read, and reads it again', async () => {
    const s = await listed();
    const read = s.port.offering.bind(s.port);
    for (const [answer, reason] of [
      [refused({ title: 'Forbidden', status: 403, detail: 'The token lacks offering:read.' }), 'What Charter holds could not be read; it was refused: The token lacks offering:read.'],
      [unavailable('charter', 'connection refused'), 'What Charter holds could not be read: connection refused'],
    ] as const) {
      s.port.offering = () => Promise.resolve(answer) as never;
      s.state.reread();
      await pass();
      expect(s.state.unread()).toEqual({ reason, failed: true });
      expect(s.state.list()).toBeNull();
      s.state.agree();
      expect(s.sent()).toEqual([]);
    }
    s.port.offering = read;
    s.state.rereadUnread();
    await pass();
    expect(s.rows()).toHaveLength(6);
    expect(s.state.listChanged()).toBe(false);
  });

  it('says so too when the index could not be read, and reads only the index again', async () => {
    const s = await listed();
    const read = s.port.openPacksIndex.bind(s.port);
    const reads = s.offeringReads();
    s.port.openPacksIndex = () => Promise.resolve(unavailable('host', 'no index'));
    s.state.index.reload();
    await pass();
    expect(s.state.unread()).toEqual({ reason: 'The Open Packs index could not be read: no index', failed: true });
    expect(s.state.list()).toBeNull();
    s.port.openPacksIndex = read;
    s.state.rereadUnread();
    await pass();
    expect(s.state.unread()).toBeNull();
    expect(s.rows()).toHaveLength(6);
    expect(s.offeringReads()).toBe(reads);
  });

  it('says that the open list came out different, and only then', async () => {
    const s = await listed();
    s.state.reread();
    await pass();
    expect(s.state.listChanged()).toBe(false);
    s.port.hold('writing');
    s.state.reread();
    await pass();
    expect(s.state.listChanged()).toBe(true);
    s.state.reread();
    await pass();
    expect(s.state.listChanged()).toBe(true);
    s.state.openList([idOf('event-driven')]);
    expect(s.state.listChanged()).toBe(false);
  });

  it('sends nothing, neither the list nor the wanted pack alone, where another pack holds the id of the wanted pack', async () => {
    const port = new HoldingFixturePort();
    port.hold('event-driven', { descriptorPackId: 'D-OTHER' });
    const s = await listed(port);
    expect(s.rows()).toEqual(NAMES.map((n) => [n, n === 'event-driven' ? 'taken' : 'create']));
    s.state.agree();
    s.state.askAlone();
    await pass(LONG);
    expect(s.state.stage()).toBe('list');
    expect(s.sent()).toEqual([]);
  });

  for (const [held, precondition] of [[[], { ifNoneMatch: '*' }], [['event-driven'], { ifMatch: '"sha256:held-event-driven"' }]] as const) {
    it(`asks for the wanted pack alone, but not for the list, where another pack holds the id of one it builds on, with ${held.length ? 'it' : 'nothing'} held`, async () => {
      const port = new HoldingFixturePort(held);
      port.hold('writing', { descriptorPackId: 'D-OTHER' });
      const s = await listed(port);
      s.state.agree();
      await pass(LONG);
      expect(s.state.stage()).toBe('list');
      expect(s.sent()).toEqual([]);
      s.state.askAlone();
      expect(s.state.stage()).toBe('single');
      await pass(LONG);
      expect(s.sent()).toEqual(['event-driven']);
      expect(s.preconditions()).toEqual([precondition]);
    });
  }

  it('asks for the wanted pack alone, to be created only', async () => {
    const s = await listed();
    s.state.askAlone();
    expect(s.state.stage()).toBe('single');
    await pass(LONG);
    expect(s.sent()).toEqual(['event-driven']);
    expect(s.preconditions()).toEqual([{ ifNoneMatch: '*' }]);
  });

  it('notes a missing answer about the pack asked for alone, not about another of its name', async () => {
    const twins = ['D1', 'D2'].map((id) => ({ ...EVENT_DRIVEN_INDEX.index.packs[0], name: 'twin', descriptor_pack_id: id }));
    const openPacksIndex = ok({ ...EVENT_DRIVEN_INDEX, index: { ...EVENT_DRIVEN_INDEX.index, packs: twins } });
    const { state } = await stateOf(new HoldingFixturePort([], { twin: { request: unavailable('charter', 'connection reset') } }, { openPacksIndex }));
    state.openList(['D2']);
    state.askAlone();
    await pass(LONG);
    const noted = ['D1', 'D2'].map((id) => (state.openList([id]), state.list()?.entries.map((e) => [e.key, e.unanswered])));
    expect(noted).toEqual([[['D1', false]], [['D2', true]]]);
  });

  it('does not ask for one pack alone where several are wanted', async () => {
    const s = await stateOf(new HoldingFixturePort());
    s.state.openList([idOf('testing'), idOf('writing')]);
    s.state.askAlone();
    expect(s.state.stage()).toBe('list');
    expect(s.sent()).toEqual([]);
  });

  it("does not ask for one pack alone in a list for one's own pack, whose refusal would be lost", async () => {
    const s = await stateOf(new HoldingFixturePort());
    s.port.registerFromArchive = () => Promise.resolve(refused(PROBLEM));
    s.state.submit(UPLOAD);
    await pass();
    const refusal = s.state.inHand();
    s.state.openList([idOf('testing')], 'acme');
    s.state.askAlone();
    await pass(LONG);
    expect(s.state.stage()).toBe('list');
    expect(s.sent()).toEqual([]);
    s.state.closeList();
    expect(s.state.inHand()).toBe(refusal);
  });

  it('stops after the pack in hand, and only the run it was asked of', async () => {
    const s = await listed();
    s.state.agree();
    s.state.stop();
    await pass(LONG);
    expect(s.sent()).toEqual(['foundation']);
    expect(s.state.run()?.end).toBe('stopped');
    s.state.showMissing();
    await pass();
    s.state.agree();
    await pass(LONG);
    expect(s.sent()).toEqual(NAMES);
    expect(s.state.run()?.end).toBe('completed');
  });

  for (const how of ['throws', 'rejects'] as const) {
    it(`reads "no answer" and is free again when the port ${how}`, async () => {
      const s = await listed();
      const send = s.port.registerFromSource.bind(s.port);
      s.port.registerFromSource = (source, ...rest) => {
        if (source.packId !== 'testing') return send(source, ...rest);
        if (how === 'throws') throw new Error('broken');
        return Promise.reject(new Error('broken'));
      };
      const reads = s.offeringReads();
      s.state.agree();
      await pass(LONG);
      expect(s.ran()).toEqual(['succeeded', 'noAnswer', 'notSent', 'notSent', 'notSent', 'notSent']);
      expect(s.state.run()?.end).toBe('noAnswer');
      expect(s.state.busy()).toBe(false);
      expect(s.offeringReads()).toBe(reads + 1);
    });
  }

  it('makes the next list from what is held then, and offers no replacement of what was to be created', async () => {
    const s = await listed(new HoldingFixturePort([], { writing: { request: unavailable('charter', 'connection reset') } }));
    s.state.agree();
    await pass(LONG);
    expect(s.ran()).toEqual(['succeeded', 'succeeded', 'noAnswer', 'notSent', 'notSent', 'notSent']);
    s.port.hold('event-driven');
    s.state.showMissing();
    expect(s.state.list()).toBeNull();
    await pass();
    expect(s.state.again()).toBe(true);
    expect(s.state.listChanged()).toBe(false);
    expect(s.rows()).toEqual([['event-driven', 'leave']]);

    s.state.openList([idOf('event-driven')]);
    expect(s.state.list()?.entries.filter((e) => e.unanswered).map((e) => e.name)).toEqual(['writing']);
  });

  it('remembers a pack without an answer until it succeeds, whatever else is sent or refused', async () => {
    const lost = unavailable('charter', 'connection reset');
    const answers = { testing: { request: lost }, writing: { request: lost } } as Record<string, PackAnswers>;
    const s = await stateOf(new HoldingFixturePort(['foundation'], answers));
    const run = async (name: string) => {
      s.state.openList([idOf(name)]);
      s.state.agree();
      await pass(LONG);
      s.state.openList([idOf('event-driven')]);
      return s.state.list()?.entries.filter((e) => e.unanswered).map((e) => e.name);
    };
    expect(await run('testing')).toEqual(['testing']);
    expect(await run('writing')).toEqual(['testing', 'writing']);
    answers['writing'] = { request: refused(PROBLEM) };
    expect(await run('writing')).toEqual(['testing', 'writing']);
    delete answers['testing'];
    expect(await run('testing')).toEqual(['writing']);
  });

  it('keeps the note about a replacement without an answer: that Charter holds the pack says nothing about it', async () => {
    const s = await listed(new HoldingFixturePort(['architecture', 'event-driven'], { 'event-driven': { request: unavailable('charter', 'connection reset') } }));
    expect(s.state.list()?.entries.find((e) => e.wanted)?.unanswered).toBe(false);
    s.state.agree();
    await pass(LONG);
    expect(s.preconditions()).toEqual([{ ifMatch: expect.any(String) }]);
    s.state.showMissing();
    await pass();
    expect(s.rows()?.at(-1)).toEqual(['event-driven', 'replace']);
    expect(s.state.list()?.entries.find((e) => e.wanted)?.unanswered).toBe(true);
  });

  it('notes a single registration without an answer for the next list, but not a preview', async () => {
    const s = await stateOf(new HoldingFixturePort(['foundation'], { testing: { request: unavailable('charter', 'connection reset') } }));
    const noted = async (dryRun: boolean) => {
      s.state.submit({ via: 'source', source: { kind: 'https_archive', packId: 'testing' }, dryRun });
      await pass(LONG);
      s.state.openList([idOf('testing')]);
      return s.state.list()?.entries[1].unanswered;
    };
    expect(await noted(true)).toBe(false);
    expect(await noted(false)).toBe(true);
  });

  it('reads what is held again after a single registration without an answer, but not after a preview', async () => {
    const s = await stateOf(new HoldingFixturePort(['foundation']));
    s.port.registerFromArchive = () => (s.port.hold('acme'), Promise.resolve(unavailable('charter', 'connection reset')));
    const reads = s.offeringReads();
    s.state.submit({ ...UPLOAD, dryRun: true });
    await pass();
    expect(s.offeringReads()).toBe(reads);
    s.state.submit(UPLOAD);
    await pass();
    expect(s.offeringReads()).toBe(reads + 1);
    expect(s.state.held()?.has('acme')).toBe(true);
  });

  it('keeps the note when an upload under the same id is refused later', async () => {
    const s = await listed(new HoldingFixturePort(['foundation'], { testing: { request: unavailable('charter', 'connection reset') } }));
    s.state.agree();
    await pass(LONG);
    s.port.registerFromArchive = () => Promise.resolve(refused(PROBLEM));
    s.state.submit({ ...UPLOAD, packId: 'testing' });
    await pass(LONG);
    s.state.openList([idOf('event-driven')]);
    expect(s.state.list()?.entries.filter((e) => e.unanswered).map((e) => e.name)).toEqual(['testing']);
  });

  it('offers the agreed replacement again until it is done', async () => {
    const s = await listed(new HoldingFixturePort(['foundation', 'event-driven'], { writing: { request: refused({ title: 'No', status: 422 }) } }));
    s.state.agree();
    await pass(LONG);
    s.state.showMissing();
    await pass();
    expect(s.rows()?.at(-1)).toEqual(['event-driven', 'replace']);
  });

  it('does not offer an agreed replacement again that was done', async () => {
    const { index } = EVENT_DRIVEN_INDEX;
    // An odd index: it lists a pack before one it builds on.
    const packs = [...index.packs].reverse();
    const answers = { openPacksIndex: ok({ ...EVENT_DRIVEN_INDEX, index: { ...index, packs } }) };
    const s = await listed(new HoldingFixturePort(['foundation', 'event-driven'], { architecture: { request: refused({ title: 'No', status: 422 }) } }, answers));
    s.state.agree();
    await pass(LONG);
    expect(s.ran()?.slice(0, 2)).toEqual(['succeeded', 'refused']);
    s.state.showMissing();
    await pass();
    expect(s.rows()).toEqual([['event-driven', 'leave']]);
  });

  it("shows one's own refused pack again when its list or its run is closed, and leaves held packs alone", async () => {
    const s = await stateOf(new HoldingFixturePort());
    s.port.registerFromArchive = () => Promise.resolve(refused(PROBLEM));
    s.state.submit(UPLOAD);
    await pass();
    const refusal = s.state.inHand();
    s.state.openList([idOf('testing')], 'acme');
    expect(s.state.stage()).toBe('list');
    expect(s.state.own()).toBe('acme');
    s.state.closeList();
    expect(s.state.stage()).toBe('single');
    expect(s.state.inHand()).toBe(refusal);

    s.state.openList([idOf('testing')], 'acme');
    s.state.agree();
    await pass(LONG);
    expect(s.state.own()).toBe('acme');
    s.state.showMissing();
    await pass();
    expect(s.rows()).toEqual([['testing', 'leave']]);
    s.state.closeList();
    expect(s.state.inHand()).toBe(refusal);
  });

  it("never offers to replace a held pack in a list for one's own pack, also when it came to be held while the list is open", async () => {
    const s = await stateOf(new HoldingFixturePort(['foundation']));
    s.state.openList([idOf('testing'), idOf('writing')], 'acme');
    s.port.hold('testing');
    s.state.reread();
    await pass();
    expect(s.rows()).toEqual([['foundation', 'leave'], ['testing', 'leave'], ['writing', 'create']]);
  });

  it('takes a list in place of a single registration, which is not shown again', async () => {
    const s = await stateOf(new HoldingFixturePort());
    s.state.submit(UPLOAD);
    await pass(LONG);
    s.state.openList([idOf('testing')]);
    s.state.closeList();
    expect(s.state.inHand()).toBeNull();
    expect(s.state.stage()).toBe('none');
  });

  it('takes a single registration in place of an open list', async () => {
    const s = await listed();
    s.state.submit(UPLOAD);
    expect(s.state.stage()).toBe('single');
    expect(s.sent()).toEqual(['acme']);
  });

  it('sends nothing more once the page is left', async () => {
    const s = await listed();
    s.state.agree();
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(LONG);
    expect(s.sent()).toEqual(['foundation']);
  });
});
