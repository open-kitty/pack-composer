import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import type { Problem } from '../data-access/charter.models';
import { ok, refused, unavailable } from '../data-access/result';
import { RegistrationState } from '../state/registration.state';
import { ACME_ID, DIGEST, EVENT_DRIVEN_INDEX, HoldingFixturePort, LOST_ID, acmeMisses, closureMisses, type PackAnswers } from '../testing';
import { RegistrationPage } from './registration.page';

const idOf = (name: string) => EVENT_DRIVEN_INDEX.index.packs.find((p) => p.name === name)!.descriptor_pack_id!;
const NOT_SENT = 'acme was not sent. Its form is still filled in: send it once the missing packs are held.';
const FILE = new File(['x'], 'acme-1.0.0.tar.gz');

/** The text as it is read: a block starts a new word. */
const text = (node: Element | null | undefined) => {
  const read = node?.cloneNode(true) as Element | undefined;
  read?.querySelectorAll('div, p, li, h2, h3, h4, td').forEach((block) => block.before(' '));
  return read?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
};

const refusal = (problem: Problem): PackAnswers => ({ reads: [{ state: 'refused', problem }] });

/** The page with the form for `acme` filled in; Charter refuses it with this problem. */
async function filled(problem: Problem, { holds = [], answers = {}, index }: { holds?: string[]; answers?: Record<string, PackAnswers>; index?: ReturnType<typeof unavailable> } = {}) {
  const perPack: Record<string, PackAnswers> = { acme: refusal(problem), ...answers };
  const port = new HoldingFixturePort(holds, perPack, index ? { openPacksIndex: index } : {});
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }] });
  const fixture = TestBed.createComponent(RegistrationPage);
  const el = fixture.nativeElement as HTMLElement;
  const announcer = () => el.querySelector(':scope > [role="status"].sr-only');
  const said: string[] = [];
  const spoke = new Set<string>();
  const pass = async (ms = 0) => {
    for (let t = 0; t <= ms; t += 250) {
      for (const step of [0, 0, 0, t ? 250 : 0]) {
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(step);
      }
      TestBed.tick();
      const now = text(announcer());
      if (now !== (said.at(-1) ?? '')) said.push(now);
      if (!el.querySelector('app-registration-list')) continue;
      for (const s of el.querySelectorAll('[role="alert"], [role="status"], [aria-live]')) {
        if (s !== announcer() && !s.closest('[aria-hidden="true"]') && text(s)) spoke.add(text(s));
      }
    }
  };
  fixture.detectChanges();
  await pass();

  const form = el.querySelector('app-registration-form')!;
  const packId = form.querySelector<HTMLInputElement>('input:not([type])')!;
  const file = form.querySelector<HTMLInputElement>('input[type=file]')!;
  packId.value = 'acme';
  packId.dispatchEvent(new Event('input'));
  Object.defineProperty(file, 'files', { value: [FILE] });
  file.dispatchEvent(new Event('change'));
  await pass();

  const status = () => el.querySelector('app-registration-status');
  const help = () => el.querySelector('app-unheld-packs');
  const panel = () => el.querySelector('app-registration-list');
  const button = (label: string, within: Element | null = el) => Array.from(within?.querySelectorAll('button') ?? []).find((b) => text(b) === label);
  const press = async (b: HTMLButtonElement | undefined) => {
    b!.focus();
    b!.click();
    await pass();
  };
  return {
    el, port, perPack, state: fixture.debugElement.injector.get(RegistrationState), said, spoke, pass, status, help, panel, button, press, file, packId, form,
    /** Presses a button of the form and waits for the answer. */
    send: async (label = 'Register') => {
      await press(button(label, form));
      await pass(2000);
    },
    rows: () => Array.from(help()?.querySelectorAll('tbody tr') ?? []).map((r) => [text(r.children[0]), text(r.children[1])]),
    listed: () => Array.from(panel()?.querySelectorAll('tbody th span:first-child') ?? []).map(text),
    title: () => text(panel()?.querySelector('h2')),
    lead: () => text(panel()?.querySelector('h2 + p')),
    sent: () => port.calls.filter((c) => c.method === 'registerFromSource').map((c) => (c.args[0] as { packId: string }).packId),
    uploads: () => port.calls.filter((c) => c.method === 'registerFromArchive').map((c) => c.args),
  };
}

const HELD_NOW = 'Charter now holds the packs named here. Press Register to send acme again.';
const SEND_AGAIN = 'acme was not sent. Its form is still filled in. Charter now holds the packs its refusal named. Press Register to send acme again.';

describe("RegistrationPage, with a pack of one's own that Charter refuses", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('names what is missing below the refusal, which stays as it came', async () => {
    const problem = acmeMisses(idOf('testing'), LOST_ID, idOf('foundation'));
    const p = await filled(problem, { holds: ['foundation'] });
    await p.send();
    const shown = text(p.status()!.querySelector('app-problem-view'));
    for (const words of [problem.title, problem.code!, problem.detail!, ...problem.violations!.map((v) => v.detail)]) expect(shown).toContain(words);
    expect(p.rows().map(([id]) => id)).toEqual([idOf('testing'), LOST_ID]);
    expect(p.rows()[0][1]).toBe('testing 4.0.0');
    expect(p.rows()[1][1]).toContain('Not in Open Packs v0.4.0.');
    expect(text(p.help())).not.toContain(ACME_ID);
    expect(p.sent()).toEqual([]);
  });

  it('shows the same for a preview', async () => {
    const p = await filled(acmeMisses(idOf('testing')));
    await p.send('Preview (dry run)');
    expect(text(p.status())).toContain('dry run: stores nothing');
    expect(p.rows()).toEqual([[idOf('testing'), 'testing 4.0.0']]);
    await p.press(p.button('Show what testing needs'));
    expect(p.listed()).toEqual(['foundation', 'testing']);
  });

  it('shows the same when Charter refuses the request itself', async () => {
    const p = await filled(DIGEST, { answers: { acme: { request: refused(acmeMisses(idOf('testing'))) } } });
    await p.send();
    expect(p.rows()).toEqual([[idOf('testing'), 'testing 4.0.0']]);
  });

  it('opens a list that cannot be agreed to where another pack holds the id of the one it names', async () => {
    const p = await filled(acmeMisses(idOf('testing')), { holds: ['foundation'] });
    p.port.hold('testing', { descriptorPackId: 'D-OTHER' });
    await p.send();
    await p.press(p.button('Show what testing needs'));
    expect(p.title()).toBe('testing is still to be registered');
    expect(p.button('Register testing')!.disabled).toBe(true);
    expect(text(p.panel()!.querySelector('#reg-list-reason'))).toBe('This list cannot be agreed to while another pack holds the id testing.');
    await p.press(p.button('Register testing'));
    expect(p.sent()).toEqual([]);
    await p.press(p.button('Close'));
    expect(document.activeElement).toBe(p.button('Show what testing needs'));
    expect(p.packId.value).toBe('acme');
  });

  it('does not say that it asks for what another pack it builds on misses', async () => {
    const p = await filled(closureMisses({ name: 'house-rules', id: '01M4P01D5TWB5FKZGNNQG3943S' }, idOf('testing'), LOST_ID));
    await p.send();
    expect(p.rows().map(([id]) => id)).toEqual([idOf('testing'), LOST_ID]);
    const asks = /acme asks|it asks|wrote acme|every pack it builds on/;
    expect(text(p.help())).toContain('Charter has not said which version of it is asked for.');
    expect(text(p.help())).not.toMatch(asks);
    await p.press(p.button('Show what testing needs'));
    expect(p.lead()).toContain('Charter has not said which version of testing is asked for; the index offers 4.0.0.');
    expect(p.lead()).not.toMatch(asks);
    await p.press(p.button('Register these 2 packs'));
    await p.pass(20_000);
    expect(p.lead().endsWith(NOT_SENT)).toBe(true);
  });

  it('gives no help where Charter did not say whether it accepted the pack', async () => {
    const p = await filled(DIGEST, { answers: { acme: { request: refused({ ...acmeMisses(idOf('testing')), status: 500 }) } } });
    await p.send();
    expect(text(p.status())).toContain('Charter has not said how this ended.');
    expect(p.help()).toBeNull();
  });

  it('shows only the refusal when nothing can be read out of it', async () => {
    const p = await filled({ ...acmeMisses(idOf('testing')), detail: 'acme needs a pack that is not held' });
    await p.send();
    expect(text(p.status())).toContain('acme needs a pack that is not held');
    expect(p.help()).toBeNull();
  });

  it('says nothing of a form for a pack of the index that is refused', async () => {
    const p = await filled(DIGEST, { answers: { foundation: refusal(acmeMisses(LOST_ID)) } });
    await p.press(p.el.querySelector<HTMLButtonElement>('[aria-label="Register foundation"]')!);
    await p.pass(2000);
    expect(text(p.status())).toContain(LOST_ID);
    expect(p.help()).toBeNull();
  });

  it('lists the packs in the index and what they build on, for several, and not its own', async () => {
    const p = await filled(acmeMisses(idOf('writing'), LOST_ID, idOf('testing')));
    await p.send();
    await p.press(p.button('Show what these 2 packs need'));
    expect(p.listed()).toEqual(['foundation', 'testing', 'writing']);
    expect(p.title()).toBe('3 packs are still to be registered');
    expect(p.lead()).toContain('acme itself is not among them. Charter has not said which versions of testing and writing are asked for; the index offers testing 4.0.0 and writing 4.0.0.');
    expect(Array.from(p.panel()!.querySelectorAll('button')).map(text)).toEqual(['Register these 3 packs', 'Close']);
    expect(p.sent()).toEqual([]);
  });

  it('keeps the form through the run, and sends the pack only when its button is pressed', async () => {
    const p = await filled(acmeMisses(idOf('testing'), idOf('writing')), { holds: ['foundation'] });
    await p.send();
    await p.press(p.button('Show what these 2 packs need'));
    await p.press(p.button('Register these 2 packs'));
    await p.pass(20_000);
    expect(p.sent()).toEqual(['testing', 'writing']);
    expect(p.title()).toBe('Both packs are registered');
    expect(p.lead().endsWith(SEND_AGAIN)).toBe(true);
    expect(Array.from(p.panel()!.querySelectorAll('nav a')).map(text)).toEqual(['Browse testing', 'Browse writing', 'Create an activation with them']);
    expect(p.uploads()).toHaveLength(1);

    await p.press(p.button('Close'));
    await p.pass(5000);
    expect(p.uploads()).toHaveLength(1);
    expect(text(p.status())).toContain(HELD_NOW);
    expect([p.packId.isConnected, p.packId.value, p.file.isConnected, p.file.disabled]).toEqual([true, 'acme', true, false]);
    p.perPack['acme'] = {};
    await p.send();
    expect(p.uploads()).toEqual([1, 2].map(() => ['acme', FILE, 'application/gzip', false, { ifNoneMatch: '*' }]));
    expect(text(p.status())).toContain('succeeded');
    expect(text(p.status())).not.toContain('Charter now holds');
    expect(p.help()).toBeNull();
  });

  it('says of a preview only that it can be tried again', async () => {
    const p = await filled(acmeMisses(idOf('testing')));
    await p.send('Preview (dry run)');
    expect(text(p.status())).not.toContain('Charter now holds');
    await p.press(p.button('Show what testing needs'));
    await p.press(p.button('Register these 2 packs'));
    await p.pass(20_000);
    await p.press(p.button('Close'));
    expect(text(p.status())).toContain('Charter now holds the packs named here. Press Preview (dry run) to try acme again.');
    expect(text(p.status())).not.toContain('Press Register');
  });

  it('says so as the button of its form reads when it would replace a held pack', async () => {
    const p = await filled(acmeMisses(idOf('testing')), { holds: ['foundation', 'acme'] });
    await p.send('Replace held pack');
    await p.press(p.button('Show what testing needs'));
    await p.press(p.button('Register testing'));
    await p.pass(20_000);
    expect(p.lead().endsWith('Press Replace held pack to send acme again.')).toBe(true);
    await p.press(p.button('Close'));
    expect(text(p.status())).toContain('Press Replace held pack to send acme again.');
    expect(p.button('Replace held pack', p.form)?.disabled).toBe(false);
  });

  it('says nothing of the kind of a refusal that names no missing pack, or while what is held is not known', async () => {
    const p = await filled(DIGEST);
    await p.send();
    expect(text(p.status())).not.toContain('Charter now holds');
    TestBed.resetTestingModule();
    const q = await filled(acmeMisses(idOf('testing')));
    await q.send();
    q.port.hold('testing');
    const read = q.port.offering.bind(q.port);
    q.port.offering = () => Promise.resolve(unavailable('charter', 'down')) as never;
    q.state.reread();
    await q.pass();
    expect(text(q.status())).not.toContain('Charter now holds');
    q.port.offering = read;
    q.state.reread();
    await q.pass();
    expect(text(q.status())).toContain(HELD_NOW);
  });

  describe('when a pack it builds on was removed after the page read what Charter holds', () => {
    /** Refused for a pack that the page still takes for held; reading again waits for `answer`. */
    const gone = async (label = 'Register') => {
      const p = await filled(acmeMisses(idOf('testing')), { holds: ['foundation', 'testing'] });
      p.port.held.delete('testing');
      const read = p.port.offering.bind(p.port);
      let answer: (with_?: ReturnType<typeof unavailable>) => void = () => {};
      p.port.offering = () => new Promise((resolve) => (answer = (failed) => resolve(failed ? (failed as never) : read())));
      await p.send(label);
      return { ...p, answer: async (failed?: ReturnType<typeof unavailable>) => (answer(failed), p.pass(500)) };
    };
    const reading = (el: Element) => Array.from(el.querySelectorAll('[role="status"]')).map(text).filter((t) => t.startsWith('Reading what'));

    for (const label of ['Register', 'Preview (dry run)']) {
      it(`says what is missing only from what is read after the refusal (${label})`, async () => {
        const p = await gone(label);
        expect(text(p.status())).toContain('Pack dependency unknown');
        expect(text(p.status())).not.toContain('Charter now holds');
        expect(p.help()).toBeNull();
        expect(reading(p.el)).toEqual(['Reading what Charter holds again…']);
        const focused = document.activeElement;
        expect(focused).toBe(p.status()!.querySelector('h2'));
        await p.answer();
        expect(p.rows()).toEqual([[idOf('testing'), 'testing 4.0.0']]);
        expect(text(p.status())).not.toContain('Charter now holds');
        expect(document.activeElement).toBe(focused);
      });
    }

    it('says nothing of what is held when that reading fails, and offers to read it again', async () => {
      const p = await gone();
      await p.answer(unavailable('charter', 'down'));
      expect(text(p.status())).not.toContain('Charter now holds');
      expect(p.help()).toBeNull();
      await p.press(p.button('Read it again'));
      await p.answer();
      expect(p.rows()).toEqual([[idOf('testing'), 'testing 4.0.0']]);
    });
  });

  it('does not read what is held again for a refusal that names no missing pack', async () => {
    const p = await filled(DIGEST);
    const reads = () => p.port.calls.filter((c) => c.method === 'offering').length;
    const before = reads();
    await p.send();
    expect(reads()).toBe(before);
  });

  it('is told of in the list again after a run that ended early', async () => {
    const p = await filled(acmeMisses(idOf('testing'), idOf('writing')), { answers: { writing: { request: refused(DIGEST) } } });
    await p.send();
    await p.press(p.button('Show what these 2 packs need'));
    await p.press(p.button('Register these 3 packs'));
    await p.pass(20_000);
    expect(p.title()).toBe('Stopped at writing: 2 of 3 packs registered');
    expect(p.lead().endsWith(NOT_SENT)).toBe(true);
    await p.press(p.button('Show what is still missing'));
    expect(p.title()).toBe('writing is still to be registered');
    expect(p.lead()).toContain('acme itself is not among them.');
    await p.press(p.button('Close'));
    expect(p.rows()).toEqual([[idOf('writing'), 'writing 4.0.0']]);
  });

  it('cannot tell without the index, never says "not in", and offers to read it again', async () => {
    const p = await filled(acmeMisses(idOf('testing'), LOST_ID), { index: unavailable('host', 'no route') });
    await p.send();
    expect(p.rows().map((r) => r[1])).toEqual(['not known', 'not known']);
    expect(text(p.help())).toContain('This page cannot tell whether Open Packs lists these packs. The Open Packs index could not be read: no route');
    expect(text(p.help())).not.toMatch(/not in/i);
    p.port.openPacksIndex = () => Promise.resolve(ok(EVENT_DRIVEN_INDEX));
    await p.press(p.button('Read it again', p.help()));
    expect(p.rows()[0][1]).toBe('testing 4.0.0');
    expect(document.activeElement).toBe(p.status()!.querySelector('h2'));
  });

  it('is announced in one place, and ends with the pack that was not sent', async () => {
    const p = await filled(acmeMisses(idOf('testing')));
    await p.send();
    await p.press(p.button('Show what testing needs'));
    await p.press(p.button('Register these 2 packs'));
    await p.pass(20_000);
    expect(p.said).toEqual([
      'Registering 2 packs, one after the other, starting with foundation.',
      'foundation is registered, 1 of 2.',
      `testing is registered, 2 of 2. Both packs are registered. Browse testing, or create an activation with it. ${NOT_SENT}`,
    ]);
    expect([...p.spoke]).toEqual([]);
  });

  describe('where focus goes', () => {
    const opened = async () => {
      const p = await filled(acmeMisses(idOf('testing')));
      await p.send();
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      p.button('Show what testing needs')!.click();
      await p.pass();
      return { ...p, focus };
    };
    const heading = (within: Element | null) => within!.querySelector('h2');

    it('to the list, and back to the button that opened it, scrolling everybody', async () => {
      const p = await opened();
      expect(document.activeElement).toBe(heading(p.panel()));
      expect(p.focus.mock.lastCall).toEqual([{ preventScroll: false }]);
      p.button('Close')!.click();
      await p.pass();
      expect(document.activeElement).toBe(p.button('Show what testing needs'));
      expect(p.focus.mock.lastCall).toEqual([{ preventScroll: false }]);
    });

    it("to the refusal's heading when that button is gone", async () => {
      const p = await opened();
      await p.press(p.button('Register these 2 packs'));
      await p.pass(20_000);
      await p.press(p.button('Close'));
      expect(p.help()).toBeNull();
      expect(document.activeElement).toBe(heading(p.status()));
    });

    it('nowhere once a list of the index was closed, when what is held was read', async () => {
      const p = await filled(DIGEST);
      const read = p.port.offering.bind(p.port);
      let answer = () => {};
      const opener = p.el.querySelector<HTMLButtonElement>('[aria-label^="Register with 1 other"]')!;
      await p.press(opener);
      p.port.offering = () => new Promise((resolve) => (answer = () => resolve(read())));
      await p.press(p.button('Register these 2 packs'));
      await p.pass(20_000);
      await p.press(p.button('Close'));
      (document.activeElement as HTMLElement).blur();
      answer();
      await p.pass(500);
      expect(document.activeElement).toBe(document.body);
    });

    it("to the refusal's heading while what is held is read again, and leaves it there", async () => {
      const p = await opened();
      const read = p.port.offering.bind(p.port);
      let answer = () => {};
      p.port.offering = () => new Promise((resolve) => (answer = () => resolve(read())));
      await p.press(p.button('Register these 2 packs'));
      await p.pass(20_000);
      await p.press(p.button('Close'));
      expect(p.help()).toBeNull();
      expect(document.activeElement).toBe(heading(p.status()));
      answer();
      await p.pass(500);
      expect(p.help()).toBeNull();
      expect(document.activeElement).toBe(heading(p.status()));
    });
  });
});
