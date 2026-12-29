import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CharterPort } from '../data-access/charter-port';
import type { PackRegistrationStatus, Problem } from '../data-access/charter.models';
import { ok, refused, unavailable, type Result } from '../data-access/result';
import { RegistrationStatusView } from '../organisms/registration-status';
import { FixtureCharterPort } from '../testing';
import { followRegistration, type RegistrationEnd, type RegistrationInHand } from './registration-follow';
import { RegistrationState } from './registration.state';

type Answer = Result<PackRegistrationStatus>;

const PENDING = ok<PackRegistrationStatus>({ registrationId: 'R1', state: 'pending', packId: 'foundation', acceptedAt: 't' }, 202);
const status = (state: string, problem?: Problem) =>
  ok<PackRegistrationStatus>({ registrationId: 'R1', state, packId: 'foundation', acceptedAt: 't', problem });
const UPLOAD = { via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false } as const;
const statusReads = (port: FixtureCharterPort) => port.calls.filter((c) => c.method === 'registration').length;

describe('following a registration in the page state', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  /** The state after an upload was sent to a Charter that gives this answer to every status read. */
  async function sent(registration: Answer, answers: ConstructorParameters<typeof FixtureCharterPort>[0] = {}, dryRun = false) {
    const port = new FixtureCharterPort({ registration, ...answers });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    // Let the offering and the held revisions be read first.
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
    }
    state.submit({ ...UPLOAD, dryRun });
    await vi.advanceTimersByTimeAsync(0);
    return { port, state };
  }

  it('stops after five status reads in a row without an answer', async () => {
    const { port, state } = await sent(unavailable('charter', 'blip'));
    await vi.advanceTimersByTimeAsync(4000);
    expect(state.inHand()).toMatchObject({ following: true, result: PENDING, note: expect.stringContaining('still following') });
    await vi.advanceTimersByTimeAsync(1000);
    expect(state.inHand()).toMatchObject({
      following: false,
      end: 'noAnswer',
      result: { kind: 'unavailable', reason: 'blip' },
      note: expect.stringContaining('did not answer 5 status reads in a row'),
    });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(statusReads(port)).toBe(5);
  });

  it('names no end when nothing was sent', async () => {
    const { port, state } = await sent(PENDING, { pack: refused({ title: 'Internal error', status: 500 }) });
    expect(state.inHand()).toMatchObject({ following: false, unsent: true });
    expect(state.inHand()?.end).toBeUndefined();
    expect(port.calls.some((c) => c.method === 'registerFromArchive')).toBe(false);
  });

  it('does not take a 412 to a status read for a changed pack', async () => {
    // Of a preview, since what is held is read again after any other registration without an answer.
    const { port, state } = await sent(refused({ title: 'Precondition Failed', status: 412 }), {}, true);
    const before = port.calls.filter((c) => c.method === 'offering').length;
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    expect(state.inHand()).toMatchObject({ following: false, stale: false });
    expect(port.calls.filter((c) => c.method === 'offering')).toHaveLength(before);
  });
});

describe('followRegistration', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Everything said while a registration is followed for longer than ten minutes. */
  async function follow(answers: { request?: Answer; status?: Answer }, dryRun = false) {
    const port = new FixtureCharterPort({ registerFromArchive: answers.request ?? PENDING, registration: answers.status });
    const said: RegistrationInHand[] = [];
    const following = followRegistration(port, { ...UPLOAD, dryRun }, { ifNoneMatch: '*' }).subscribe((h) => said.push(h));
    await vi.advanceTimersByTimeAsync(700_000);
    expect(following.closed).toBe(true);
    return said;
  }

  const refusal = (code: number) => refused({ title: 'Refused', status: code });

  const requests: [string, Answer, RegistrationEnd][] = [
    ['is accepted as succeeded', status('succeeded'), 'succeeded'],
    ['is accepted as refused', status('refused'), 'refused'],
    ...[400, 401, 403, 404, 409, 412, 422, 503].map((code): [string, Answer, RegistrationEnd] => [`is refused with ${code}`, refusal(code), 'refused']),
    ...[500, 501, 502, 504, 507].map((code): [string, Answer, RegistrationEnd] => [`is answered ${code}`, refusal(code), 'noAnswer']),
    ['goes unanswered', unavailable('charter', 'blip'), 'noAnswer'],
  ];
  for (const [what, answer, end] of requests) {
    it(`ends as ${end} when the request ${what}`, async () => {
      const said = await follow({ request: answer });
      expect(said).toHaveLength(1);
      expect(said[0]).toMatchObject({ following: false, end, accepted: answer.kind === 'ok', result: answer });
    });
  }

  const statuses: [string, Answer, RegistrationEnd, number][] = [
    ['says succeeded', status('succeeded'), 'succeeded', 1],
    ['says refused', status('refused'), 'refused', 1],
    ...[401, 403, 404, 412, 500, 502, 503].map((code): [string, Answer, RegistrationEnd, number] => [`is refused with ${code}`, refusal(code), 'noAnswer', 1]),
    ['goes unanswered five times in a row', unavailable('charter', 'blip'), 'noAnswer', 5],
    ['says running for ten minutes', status('running'), 'noAnswer', 600],
  ];
  for (const [what, answer, end, later] of statuses) {
    it(`ends as ${end} when the status read ${what}`, async () => {
      const said = await follow({ status: answer });
      expect(said).toHaveLength(1 + later);
      for (const h of said.slice(0, -1)) {
        expect(h.following).toBe(true);
        expect(h.end).toBeUndefined();
      }
      expect(said.at(-1)).toMatchObject({ following: false, end, accepted: true, result: answer });
    });
  }

  const changed: [string, { request?: Answer; status?: Answer }, boolean][] = [
    ['to the request', { request: refusal(412) }, true],
    ['in a refused status', { status: status('refused', { title: 'Refused', status: 412 }) }, true],
    ['to a status read', { status: refusal(412) }, false],
  ];
  for (const [where, answers, stale] of changed) {
    it(`${stale ? 'takes' : 'does not take'} a 412 ${where} for a changed pack`, async () => {
      expect((await follow(answers)).at(-1)?.stale).toBe(stale);
    });
  }

  it('counts only unanswered status reads in a row', async () => {
    const port = new FixtureCharterPort({ registerFromArchive: PENDING });
    const lost: Answer[] = Array(4).fill(unavailable('charter', 'blip'));
    const answers = [...lost, status('running'), ...lost, status('succeeded')];
    port.registration = () => Promise.resolve(answers.shift()!);
    const said: RegistrationInHand[] = [];
    followRegistration(port, UPLOAD, { ifNoneMatch: '*' }).subscribe((h) => said.push(h));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(said.at(-1)).toMatchObject({ following: false, end: 'succeeded' });
    expect(answers).toEqual([]);
  });

  for (const [how, answerAfter] of [['takes half a minute', 30_000], ['never comes', Infinity]] as const) {
    it(`stops ten minutes after Charter accepted, also when the answer to a status read ${how}`, async () => {
      const port = new FixtureCharterPort({ registerFromArchive: PENDING });
      port.registration = () => new Promise((resolve) => (answerAfter < Infinity ? setTimeout(() => resolve(status('running')), answerAfter) : undefined));
      const said: RegistrationInHand[] = [];
      const following = followRegistration(port, UPLOAD, { ifNoneMatch: '*' }).subscribe((h) => said.push(h));
      await vi.advanceTimersByTimeAsync(599_000);
      expect(said.at(-1)?.following).toBe(true);
      await vi.advanceTimersByTimeAsync(1000);
      expect(said.at(-1)).toMatchObject({ following: false, end: 'noAnswer', note: expect.stringContaining('after ten minutes') });
      expect(following.closed).toBe(true);
    });
  }

  const reasons: [string, Answer, string][] = [
    ['five unanswered reads', unavailable('charter', 'blip'), 'Charter did not answer 5 status reads in a row; this page stopped following.'],
    ['ten minutes', PENDING, 'This page stopped following after ten minutes.'],
  ];
  for (const [when, answer, note] of reasons) {
    it(`says why it stopped following after ${when}, of a preview too`, async () => {
      for (const dryRun of [false, true]) expect((await follow({ status: answer }, dryRun)).at(-1)?.note).toBe(note);
    });
  }

  it('sends nothing until it is subscribed to', () => {
    const port = new FixtureCharterPort();
    const following = followRegistration(port, UPLOAD, { ifNoneMatch: '*' });
    expect(port.calls).toEqual([]);
    following.subscribe().unsubscribe();
    expect(port.calls.map((c) => c.method)).toEqual(['registerFromArchive']);
  });
});

describe('what the page says at the end of following', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  const NOT_SAID = 'Charter has not said how this ended.';
  const CHECK = 'The pack may be registered all the same: check what Charter holds before trying again.';
  const FIVE = 'Charter did not answer 5 status reads in a row; this page stopped following.';
  const TEN = 'This page stopped following after ten minutes.';
  const problem = refused({ title: 'Something broke', status: 500, code: 'internal_error', detail: 'In its own words.' });

  /** The status view once a registration with these answers has ended. */
  async function shown(answers: { registerFromArchive?: Answer; registration?: Answer }, dryRun = false) {
    const port = new FixtureCharterPort({ registerFromArchive: PENDING, ...answers });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(RegistrationStatusView);
    followRegistration(port, { ...UPLOAD, dryRun }, { ifNoneMatch: '*' }).subscribe((h) => fixture.componentRef.setInput('inHand', h));
    await vi.advanceTimersByTimeAsync(700_000);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texts = (selector: string) => Array.from(el.querySelectorAll(selector)).map((e) => e.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    return { text: texts(':scope > section')[0], problems: texts('app-problem-view :is(h2, h3)'), badges: texts('app-tone-badge'), paragraphs: texts(':scope > section > p, :scope > section > div p') };
  }

  it('says a refused status read is no answer, with its problem', async () => {
    const page = await shown({ registration: problem });
    expect(page.text).toContain(`${NOT_SAID} ${CHECK}`);
    expect(page.problems).toEqual(["Charter's answer to the status read: Something broke"]);
    expect(page.text.indexOf('In its own words.')).toBeGreaterThan(page.text.indexOf(CHECK));
    expect(page.text).not.toContain('refused the request');
  });

  it('says a request answered 500 is no answer, with its problem', async () => {
    const page = await shown({ registerFromArchive: problem });
    expect(page.text).toContain(`${NOT_SAID} ${CHECK}`);
    expect(page.problems).toEqual(["Charter's answer to the request: Something broke"]);
    expect(page.text).not.toContain('refused the request');
  });

  it('says it is not known after five unanswered reads, once', async () => {
    const page = await shown({ registration: unavailable('charter', 'blip') });
    expect(page.paragraphs).toEqual([`${FIVE} ${CHECK}`]);
    expect(page.problems).toEqual([]);
  });

  it("says it is not known after ten minutes, once, beside Charter's last state", async () => {
    const page = await shown({ registration: PENDING });
    expect(page.paragraphs).toEqual([`${TEN} ${CHECK}`]);
    expect(page.badges).toEqual(['pending']);
  });

  it('says of a preview only that its result is not known', async () => {
    const page = await shown({ registration: problem }, true);
    expect(page.text).toContain(`${NOT_SAID} The result of this preview is not known.`);
    expect(page.text).not.toContain('may be registered');
  });

  it('still says that Charter refused the request when it did', async () => {
    const page = await shown({ registerFromArchive: refused({ title: 'Pack source unavailable', status: 503 }) });
    expect(page.problems).toEqual(['Charter refused the request: Pack source unavailable']);
    expect(page.text).not.toContain('has not said');
  });

  it('says no such thing of a registration that ended', async () => {
    expect((await shown({})).text).not.toContain('has not said');
    TestBed.resetTestingModule();
    expect((await shown({ registration: status('refused', { title: 'Refused', status: 422 }) })).problems).toEqual(['Charter refused the registration: Refused']);
  });
});
