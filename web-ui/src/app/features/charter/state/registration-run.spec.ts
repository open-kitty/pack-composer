import { EMPTY, concat, of, take, throwError, type Observable } from 'rxjs';

import type { PackSource, RegistrationPrecondition } from '../data-access/charter.models';
import { refused, unavailable, type Result } from '../data-access/result';
import { EVENT_DRIVEN_INDEX, RegistrationFixturePort, type PackAnswers, type RegistrationAnswer } from '../testing';
import type { HeldPack } from './held-match';
import { followRegistration, type RegistrationInHand } from './registration-follow';
import { agreed, registrationList } from './registration-list';
import { registrationRun, type RegistrationRun, type RunEnd, type RunPackState } from './registration-run';

const NAMES = ['foundation', 'testing', 'writing', 'refactoring', 'architecture', 'event-driven'];
const LAST = NAMES.length - 1;

/** How long the port takes for an answer, and how long a pack takes that succeeds at the first status read. */
const ANSWER_MS = 300;
const PACK_MS = ANSWER_MS + 1000 + ANSWER_MS;
/** Longer than any registration is followed. */
const LONG = 1_000_000;

/** Answers after a while, and counts how many requests are out at once. */
class SlowPort extends RegistrationFixturePort {
  mostOut = 0;
  private out = 0;

  override registerFromSource(source: PackSource, dryRun: boolean, precondition: RegistrationPrecondition) {
    return this.slowly(super.registerFromSource(source, dryRun, precondition));
  }
  override registration(registrationId: string) {
    return this.slowly(super.registration(registrationId));
  }

  private async slowly<T>(answer: Promise<Result<T>>): Promise<Result<T>> {
    this.mostOut = Math.max(this.mostOut, ++this.out);
    await new Promise((resolve) => setTimeout(resolve, ANSWER_MS));
    this.out--;
    return answer;
  }
}

function listFor(held: ReadonlyMap<string, HeldPack>) {
  const { index, assetBaseUrl } = EVENT_DRIVEN_INDEX;
  return registrationList({ wanted: ['event-driven'], index: index.packs, held, assetBaseUrl });
}

function holding(name: string, revision: string): HeldPack {
  const pack = EVENT_DRIVEN_INDEX.index.packs.find((p) => p.name === name)!;
  return { pack: { packId: name, descriptorPackId: pack.descriptor_pack_id, version: pack.version }, revision };
}

/** Agrees to the list for `event-driven` and starts the run. */
function start(answers: Record<string, PackAnswers> = {}, held: ReadonlyMap<string, HeldPack> = new Map()) {
  const port = new SlowPort(answers);
  const packs = agreed(listFor(held));
  const said: RegistrationRun[] = [];
  /** How many registrations had been sent when each was said. */
  const sentBefore: number[] = [];
  let stop = false;
  const sent = () => port.calls.filter((c) => c.method === 'registerFromSource').map((c) => c.args);
  const running = registrationRun(packs, (request, precondition) => followRegistration(port, request, precondition), () => stop).subscribe((run) => {
    said.push(run);
    sentBefore.push(sent().length);
  });
  return {
    port,
    packs,
    said,
    sentBefore,
    running,
    sent,
    statusReads: () => port.calls.filter((c) => c.method === 'registration').map((c) => c.args[0]),
    pressStop: () => (stop = true),
    last: () => said.at(-1)!,
  };
}
type Started = ReturnType<typeof start>;

const states = (run: RegistrationRun) => run.packs.map((p) => p.state);
/** The pack at this position reads `state`, those before it succeeded and those after it read `later`. */
const account = (at: number, state: RunPackState, later: RunPackState) => NAMES.map((_, i) => (i < at ? 'succeeded' : i === at ? state : later));

/** Lets a long time go by, then checks the whole account of a run that ended at this position. */
async function expectEnded(run: Started, at: number, end: RunEnd, state: RunPackState) {
  await vi.advanceTimersByTimeAsync(LONG);
  expect(run.last()).toMatchObject({ at, end });
  expect(states(run.last())).toEqual(account(at, state, 'notSent'));
  expect(run.last().packs.map((p) => p.agreed)).toEqual(run.packs);
  expect(run.last().packs.map((p) => p.inHand?.end)).toEqual(NAMES.map((_, i) => (i < at ? 'succeeded' : i === at ? state : undefined)));
  expect(run.sent()).toEqual(run.packs.slice(0, at + 1).map(({ request, precondition }) => [request.via === 'source' && request.source, false, precondition]));
  expect(run.port.mostOut).toBe(1);
  expect(run.running.closed).toBe(true);
  // Until the end one pack was in hand, and only at the last word it ended.
  for (const earlier of run.said.slice(0, -1)) {
    expect(earlier.end).toBeNull();
    expect(states(earlier)).toEqual(account(earlier.at, 'inHand', 'notSentYet'));
  }
}

describe('RegistrationFixturePort', () => {
  it('says created or replaced, as the precondition asks', async () => {
    const outcomeOf = async (precondition: RegistrationPrecondition) => {
      const port = new RegistrationFixturePort();
      await port.registerFromSource({ kind: 'https_archive', packId: 'writing' }, false, precondition);
      const read = await port.registration('R1');
      return read.kind === 'ok' && read.data.result?.outcome;
    };
    expect(await outcomeOf({ ifNoneMatch: '*' })).toBe('created');
    expect(await outcomeOf({ ifMatch: '"sha256:shown"' })).toBe('replaced');
  });

  it('takes the answers about registrations per pack only', () => {
    const answer = unavailable('charter', 'blip');
    // @ts-expect-error: it would be ignored
    new RegistrationFixturePort({}, { registerFromSource: answer });
    // @ts-expect-error: it would be ignored
    new RegistrationFixturePort({}, { registerFromArchive: answer });
    // @ts-expect-error: it would be ignored
    new RegistrationFixturePort({}, { registration: answer });
    expect(new RegistrationFixturePort({}, { offering: answer })).toBeTruthy();
  });
});

describe('registrationRun', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sends the packs one by one in the order agreed, each to be created only', async () => {
    const run = start();
    await expectEnded(run, LAST, 'completed', 'succeeded');
    expect(run.sent()).toEqual(
      [
        ['foundation', 'bf33b982689ebc06e5881de06309de52415573b9fb8a5ec5478c3e98f31b66a8'],
        ['testing', 'b579e5575a1be241c77593e02e2f91ca563f540bcf2e9a980359ab2a0d4d3351'],
        ['writing', 'dcc5b9a2d4932feec042ae88558aae08b538ec9fa2ab81f04cbf8840fab7217f'],
        ['refactoring', '90a6b957b7f68bc574d08492fb7428ea496fa35f969e486e796f9847d90041c7'],
        ['architecture', '1470d95f1b9a016218901c2fe9e8726a6ee6e670c23dd55d42220e55845242cd'],
        ['event-driven', 'b7d6d7d0ad5a2024c17b307bb38f3fce1cb7ddc8af62e2ac85aed6c3d9b8aa1d'],
      ].map(([packId, sha256]) => [
        { kind: 'https_archive', packId, url: `https://example.test/download/v0.4.0/${packId}-v0.4.0.tar.gz`, sha256 },
        false,
        { ifNoneMatch: '*' },
      ]),
    );
    expect(run.statusReads()).toEqual(['R1', 'R2', 'R3', 'R4', 'R5', 'R6']);
  });

  it('says which pack is in hand before it is sent', async () => {
    const run = start();
    expect(run.said).toHaveLength(1);
    expect(run.said[0]).toMatchObject({ at: 0, end: null });
    expect(run.said[0].packs[0]).toEqual({ agreed: run.packs[0], state: 'inHand', inHand: null });
    await vi.advanceTimersByTimeAsync(LONG);
    const unanswered = run.said.flatMap((r, i) => (r.end === null && r.packs[r.at].inHand === null ? [[r.at, run.sentBefore[i]]] : []));
    expect(unanswered).toEqual(NAMES.map((_, at) => [at, at]));
  });

  it('sends the next pack only after Charter said that the one before succeeded', async () => {
    const run = start({ foundation: { reads: [{ state: 'pending' }, { state: 'running' }, { state: 'succeeded' }] } });
    await vi.advanceTimersByTimeAsync(ANSWER_MS + 3 * (1000 + ANSWER_MS) - 1);
    expect(run.sent()).toHaveLength(1);
    expect(run.last().packs[0]).toMatchObject({ state: 'inHand', inHand: { result: { data: { state: 'running' } } } });
    await vi.advanceTimersByTimeAsync(1);
    expect(run.sent()).toHaveLength(2);
    expect(states(run.last())).toEqual(account(1, 'inHand', 'notSentYet'));
  });

  it('does nothing when nothing was agreed to', () => {
    const follow = vi.fn();
    const heard = { next: vi.fn(), error: vi.fn(), complete: vi.fn() };
    registrationRun([], follow, () => false).subscribe(heard);
    expect(follow).not.toHaveBeenCalled();
    expect(heard.next).not.toHaveBeenCalled();
    expect(heard.error).not.toHaveBeenCalled();
    expect(heard.complete).toHaveBeenCalledOnce();
  });

  describe('ends at the first pack that does not succeed, whichever it is', () => {
    const problem = (status: number) => refused({ title: `Answer ${status}`, status, detail: 'In its own words.' });
    const lost = unavailable('charter', 'blip');
    const ways: [string, PackAnswers, RegistrationAnswer, RunEnd & RunPackState][] = [
      // what happens, Charter's answers, the answer that stays beside the pack, how pack and run end
      ...[400, 401, 403, 404, 409, 412, 422, 503].map((s): (typeof ways)[number] => [`the request is refused with ${s}`, { request: problem(s) }, problem(s), 'refused']),
      ['it is accepted, then refused', { reads: [{ state: 'running' }, { state: 'refused', problem: problem(422).problem }] }, { state: 'refused', problem: problem(422).problem }, 'refused'],
      ['the request gets no answer', { request: lost }, lost, 'noAnswer'],
      ...[500, 502, 504].map((s): (typeof ways)[number] => [`the request is answered ${s}`, { request: problem(s) }, problem(s), 'noAnswer']),
      ...[401, 403, 404, 500].map((s): (typeof ways)[number] => [`the status read is answered ${s}`, { reads: [problem(s)] }, problem(s), 'noAnswer']),
      ['five status reads get no answer', { reads: [lost] }, lost, 'noAnswer'],
      ['it is still pending after ten minutes', { reads: [{ state: 'pending' }] }, { state: 'pending' }, 'noAnswer'],
      ['it is still running after ten minutes', { reads: [{ state: 'running' }] }, { state: 'running' }, 'noAnswer'],
    ];
    for (const [what, answers, answer, end] of ways) {
      it(`${end}: ${what}`, async () => {
        for (const [at, name] of NAMES.entries()) {
          const run = start({ [name]: answers });
          await expectEnded(run, at, end, end);
          expect(run.last().packs[at].inHand?.result).toMatchObject('state' in answer ? { kind: 'ok', data: answer } : answer);
        }
      });
    }
  });

  describe('ends without an answer about the pack in hand when following it breaks off', () => {
    const word = (more: Partial<RegistrationInHand>): RegistrationInHand => ({ label: 'l', dryRun: false, packId: 'p', result: null, following: true, ...more });
    const accepted = word({ accepted: true });
    const broken = throwError(() => new Error('broken'));
    const ways: [string, () => Observable<RegistrationInHand>, RegistrationInHand | null][] = [
      ['with an error before any answer', () => broken, null],
      ['with an error after it was accepted', () => concat(of(accepted), broken), accepted],
      ['without a word', () => EMPTY, null],
      ['without an end after it was accepted', () => of(accepted), accepted],
      ['by throwing at once', () => { throw new Error('broken'); }, null],
    ];
    for (const [how, follow, latest] of ways) {
      it(how, () => {
        for (const at of [0, 2, LAST]) {
          const said: RegistrationRun[] = [];
          const failed = vi.fn();
          let followed = 0;
          registrationRun(
            agreed(listFor(new Map())),
            () => (followed++ === at ? follow() : of(word({ following: false, end: 'succeeded' }))),
            () => false,
          ).subscribe({ next: (r) => said.push(r), error: failed });
          expect(failed).not.toHaveBeenCalled();
          expect(followed).toBe(at + 1);
          expect(said.at(-1)).toMatchObject({ at, end: 'noAnswer' });
          expect(states(said.at(-1)!)).toEqual(account(at, 'noAnswer', 'notSent'));
          // No `end` of its own: that tells it from a pack that was followed as long as the page follows any.
          expect(said.at(-1)!.packs[at].inHand).toEqual(latest && { ...latest, following: false });
          expect(said.filter((r) => r.end)).toHaveLength(1);
        }
      });
    }
  });

  describe('when a stop is asked for', () => {
    const presses: [string, number][] = [
      ['while the request is out', 100],
      ['between two status reads', ANSWER_MS + 500],
      ['while a status read is out', ANSWER_MS + 1100],
    ];
    const slow: PackAnswers = { reads: [{ state: 'running' }, { state: 'running' }, { state: 'succeeded' }] };

    for (const [when, ms] of presses) {
      it(`${when}, follows that pack to its end and sends no other`, async () => {
        for (const [at, name] of NAMES.entries()) {
          const run = start({ [name]: slow });
          await vi.advanceTimersByTimeAsync(at * PACK_MS + ms);
          expect(run.last().at).toBe(at);
          run.pressStop();
          await expectEnded(run, at, at === LAST ? 'completed' : 'stopped', 'succeeded');
          expect(run.statusReads().filter((id) => id === `R${at + 1}`)).toHaveLength(3);
        }
      });
    }

    it('and the pack in hand does not succeed, ends as that pack does', async () => {
      const ways: [PackAnswers, RunEnd & RunPackState][] = [
        [{ reads: [{ state: 'refused' }] }, 'refused'],
        [{ reads: [refused({ title: 'Not Found', status: 404 })] }, 'noAnswer'],
      ];
      for (const [answers, end] of ways) {
        const run = start({ testing: answers });
        await vi.advanceTimersByTimeAsync(PACK_MS + 100);
        run.pressStop();
        await expectEnded(run, 1, end, end);
      }
    });
  });

  describe('sends what was agreed, whatever Charter holds later', () => {
    it('asks to create a pack that somebody else registered meanwhile, and ends at the refusal', async () => {
      const held = new Map<string, HeldPack>();
      const run = start({ writing: { request: refused({ title: 'Precondition Failed', status: 412 }) } }, held);
      await vi.advanceTimersByTimeAsync(ANSWER_MS);
      held.set('writing', holding('writing', 'sha256:theirs'));
      expect(listFor(held).entries.find((e) => e.name === 'writing')?.action).toEqual({ kind: 'leave' });
      await expectEnded(run, 2, 'refused', 'refused');
      expect(run.sent()[2][2]).toEqual({ ifNoneMatch: '*' });
      expect(run.last().packs[2].inHand?.stale).toBe(true);
    });

    it('replaces the wanted pack only at the revision that was shown', async () => {
      const held = new Map([['event-driven', holding('event-driven', 'sha256:shown')]]);
      const run = start({ 'event-driven': { request: refused({ title: 'Precondition Failed', status: 412 }) } }, held);
      await vi.advanceTimersByTimeAsync(ANSWER_MS);
      held.set('event-driven', holding('event-driven', 'sha256:theirs'));
      await expectEnded(run, LAST, 'refused', 'refused');
      expect(run.sent().map((args) => args[2])).toEqual([...Array(LAST).fill({ ifNoneMatch: '*' }), { ifMatch: '"sha256:shown"' }]);
    });
  });

  it('sends what was agreed when the list it was given is changed afterwards', async () => {
    const port = new SlowPort();
    const packs = agreed(listFor(new Map()));
    const given = [...packs];
    const said: RegistrationRun[] = [];
    const run = registrationRun(given, (r, p) => followRegistration(port, r, p), () => false);
    given[1] = { ...given[1], precondition: { ifMatch: '"sha256:theirs"' } };
    expect(port.calls).toEqual([]);
    run.subscribe((r) => said.push(r));
    await vi.advanceTimersByTimeAsync(ANSWER_MS);
    given.splice(3, 1);
    await vi.advanceTimersByTimeAsync(LONG);
    expect(said.at(-1)?.packs.map((p) => p.agreed)).toEqual(packs);
    const sent = port.calls.filter((c) => c.method === 'registerFromSource').map((c) => [(c.args[0] as PackSource).packId, c.args[2]]);
    expect(sent).toEqual(NAMES.map((name) => [name, { ifNoneMatch: '*' }]));
  });

  describe('sends nothing more once it is unsubscribed from', () => {
    const moments: [string, number][] = [
      ['while a request is out', PACK_MS + 100],
      ['between two status reads', PACK_MS + ANSWER_MS + 500],
      ['while a status read is out', PACK_MS + ANSWER_MS + 1100],
    ];
    for (const [when, ms] of moments) {
      it(when, async () => {
        const run = start();
        await vi.advanceTimersByTimeAsync(ms);
        expect(run.sent()).toHaveLength(2);
        const calls = run.port.calls.length;
        const said = run.said.length;
        run.running.unsubscribe();
        await vi.advanceTimersByTimeAsync(LONG);
        expect(run.port.calls).toHaveLength(calls);
        expect(run.said).toHaveLength(said);
      });
    }

    it('before the first request is out', async () => {
      const port = new SlowPort();
      registrationRun(agreed(listFor(new Map())), (r, p) => followRegistration(port, r, p), () => false)
        .pipe(take(1))
        .subscribe();
      await vi.advanceTimersByTimeAsync(LONG);
      expect(port.calls).toEqual([]);
    });
  });
});
