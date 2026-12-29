import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import type { PackRegistrationStatus } from '../data-access/charter.models';
import { refused, unavailable, type Result } from '../data-access/result';
import { agreed } from '../state/registration-list';
import { DIGEST, EVENT_DRIVEN_INDEX, answered, held, listOf, noticed as withNotices, runOf } from '../testing';
import { RegistrationListView } from './registration-list';

const PACKS = EVENT_DRIVEN_INDEX.index.packs;

function render(inputs: Record<string, unknown>) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideSpartanHlm()] });
  const fixture = TestBed.createComponent(RegistrationListView);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  /** The text as it is read: a block starts a new word. */
  const text = (node: Element | null | undefined) => {
    const read = node?.cloneNode(true) as Element | undefined;
    read?.querySelectorAll('div, p, li, h2, h3, h4').forEach((block) => block.before(' '));
    return read?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  };
  return {
    el,
    text: () => text(el),
    heading: () => text(el.querySelector('h2')),
    lead: () => text(el.querySelector('h2 + p')),
    columns: () => Array.from(el.querySelectorAll('thead th')).map(text),
    /** The cells of the row for this pack. */
    row: (name: string) => {
      const row = Array.from(el.querySelectorAll('tbody tr')).find((r) => text(r.querySelector('th span')) === name);
      return Array.from(row?.querySelectorAll('td, th') ?? []).map(text);
    },
    last: () => Array.from(el.querySelectorAll('tbody tr')).map((r) => text(r.querySelector('td:last-child'))),
    badges: () => Array.from(el.querySelectorAll('app-tone-badge')).map(text),
    bullets: () => Array.from(el.querySelectorAll('ul.list-disc li')).map(text),
    links: () => Array.from(el.querySelectorAll('a')).map(text),
    buttons: () => Array.from(el.querySelectorAll('button')).map(text),
    button: (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b) === label)!,
    described: (label: string) =>
      (Array.from(el.querySelectorAll('button')).find((b) => text(b) === label)?.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => text(el.querySelector(`#${id || 'none'}`)))
        .join(' '),
  };
}

const HELD_BULLET = 'Held packs are left as they are, whatever range is asked. If Charter refuses because of one, asking again gives the same list while it is held.';

describe('RegistrationListView, before the person agrees', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows each pack with what the index says, what Charter holds and what agreeing does', () => {
    const v = render({ list: listOf([held('foundation')]) });
    expect(v.heading()).toBe('event-driven builds on packs Charter does not hold');
    expect(v.lead()).toBe(
      'Charter refuses a pack while a pack it builds on is not held. These are the packs the index names, in the order it publishes them. Nothing has been sent yet.',
    );
    expect(v.columns()).toEqual(['#', 'Pack', 'Builds on, says the index', 'Charter holds', 'If you agree']);
    expect(v.row('foundation')).toEqual([
      '–',
      'foundation 4.0.0',
      'nothing',
      '4.0.0 registered ==4.0.0 asked by testing ==4.0.0 asked by writing ==4.0.0 asked by refactoring ==4.0.0 asked by architecture',
      'left as it is',
    ]);
    expect(v.row('refactoring')).toEqual([
      '3',
      'refactoring 4.0.0 refactoring-v0.4.0.tar.gz sha256 90a6b957b7f6…',
      'foundation ==4.0.0 testing ==4.0.0',
      'not held',
      'would be registered new',
    ]);
    expect(v.buttons()).toEqual(['Register these 5 packs', 'Ask Charter for event-driven alone', 'Close']);
    expect(v.described('Ask Charter for event-driven alone')).toBe('Alone, event-driven is refused if Charter misses a pack it builds on.');
  });

  it("offers no way to ask for one pack alone in a list for one's own pack", () => {
    const v = render({ list: listOf([held('foundation')], { keepHeld: true }), own: 'acme' });
    expect(v.buttons()).toEqual(['Register these 5 packs', 'Close']);
    expect(v.bullets().filter((b) => b.startsWith('Alone'))).toEqual([]);
  });

  it('can be scrolled with the keyboard, by a name, and names each row by its pack', () => {
    const v = render({ list: listOf([held('foundation')]) });
    const scrolled = v.el.querySelector('table')!.parentElement!;
    expect([scrolled.tabIndex, scrolled.getAttribute('role'), scrolled.getAttribute('aria-label')]).toEqual([0, 'group', 'Table of the packs']);
    const names = Array.from(v.el.querySelectorAll('tbody th'));
    expect(names.map((n) => [n.getAttribute('scope'), n.querySelector('span')?.textContent])).toEqual(PACKS.map((p) => ['row', p.name]));
  });

  it('says what stays, what leaving does and that held packs are left alone', () => {
    const always = [
      'Charter is asked for one pack at a time, and decides on each. The first one that does not succeed ends it.',
      'A pack that is registered stays registered, also when a later one is refused. Registering puts a new pack in force nowhere; an activation does.',
      'Leaving this page ends it: nothing more is sent. Charter finishes the pack it has already accepted.',
    ];
    const alone = 'Alone, event-driven is refused if Charter misses a pack it builds on.';
    expect(render({ list: listOf() }).bullets()).toEqual([...always, alone]);
    TestBed.resetTestingModule();
    expect(render({ list: listOf([held('foundation')]) }).bullets()).toEqual([...always, HELD_BULLET, alone]);
  });

  it('does not let a held version that differs from the range stand in the way', () => {
    const v = render({ list: listOf([held('foundation', { version: '3.0.0' })]) });
    expect(v.row('foundation')[3]).toContain('3.0.0 registered ==4.0.0 asked by testing');
    expect(v.button('Register these 5 packs').disabled).toBe(false);
  });

  for (const [state, lost] of [['modified', ', and changes made to it in Charter are lost: it reads “modified”.'], ['registered', '.']]) {
    it(`warns of a replacement of a pack that reads ${state}`, () => {
      const v = render({ list: listOf([held('foundation'), held('event-driven', { version: '4.1.0', registrationState: state })]) });
      expect(v.row('event-driven').slice(3)).toEqual([`4.1.0 ${state} sha256:held-eve…`, 'would replace the held one']);
      expect(v.bullets()).toContain(HELD_BULLET.replace('packs are', 'packs other than event-driven are'));
      expect(v.bullets()).toContain(`event-driven is replaced only if it is still at the revision shown here. Activations that use it may change${lost}`);
      expect(v.buttons()[0]).toBe('Register 4 packs and replace event-driven');
    });
  }

  it('names the id a pack is held under, and why Charter refuses its closure', () => {
    const v = render({ list: listOf([held('foundation', { packId: 'base' }, { refusedClosure: 'It lacks a pack.' })]) });
    expect(v.row('foundation')[3]).toContain('held as base 4.0.0 registered');
    expect(v.row('foundation')[3]).toContain('Charter refuses its closure: It lacks a pack.');
  });

  it('says when a held pack was matched by its id only', () => {
    const v = render({ list: listOf([held('foundation', { descriptorPackId: undefined })]) });
    expect(v.row('foundation')[3]).toContain('matched by id only: a descriptor id is missing');
  });

  const ALONE = 'Alone, event-driven is refused if Charter misses a pack it builds on.';
  const NOT_SENT = 'not sent Another pack holds this id, and is not replaced from here.';
  const REMOVE = (packs: string) => `The other ${packs} can be removed through Charter's API, not here, if Charter allows it. The README says how, under "Registering packs".`;

  it('cannot be agreed to, and says why and what can be done, where another pack holds the id of one it builds on', () => {
    const v = render({ list: listOf([held('writing', { descriptorPackId: 'D-OTHER' })]) });
    expect(v.row('writing')[0]).toBe('–');
    expect(v.row('writing').slice(3)).toEqual(['another pack holds this id its descriptor id D-OTHER', NOT_SENT]);
    expect(v.button('Register these 6 packs').disabled).toBe(true);
    expect(v.described('Register these 6 packs')).toBe(`This list cannot be agreed to while another pack holds the id writing. ${REMOVE('pack')}`);
    // Charter is still asked for the wanted pack: its own id is free.
    expect(v.button('Ask Charter for event-driven alone').disabled).toBe(false);
    expect(v.described('Ask Charter for event-driven alone')).toBe(ALONE);
    expect(v.text().split('can be removed')).toHaveLength(2);
    expect(v.buttons()).toEqual(['Register these 6 packs', 'Ask Charter for event-driven alone', 'Close']);
  });

  it('names both where two ids are held by other packs', () => {
    const v = render({ list: listOf([held('writing', { descriptorPackId: 'D-OTHER' }), held('event-driven', { descriptorPackId: 'D-THIRD' })]) });
    expect(v.last().filter((l) => l === NOT_SENT)).toHaveLength(2);
    expect(v.described('Register these 6 packs')).toBe(`This list cannot be agreed to while other packs hold these ids: writing, event-driven. ${REMOVE('packs')}`);
    // The wanted pack is one of them.
    expect(v.button('Ask Charter for event-driven alone').disabled).toBe(true);
    expect(v.described('Ask Charter for event-driven alone')).toBe(`This list cannot be agreed to while other packs hold these ids: writing, event-driven. ${REMOVE('packs')} ${ALONE}`);
  });

  it('offers the wanted pack alone also where it is the only one that can be sent', () => {
    const others = PACKS.slice(0, -2).map((p) => held(p.name));
    const v = render({ list: listOf([...others, held('architecture', { descriptorPackId: 'D-OTHER' })]) });
    expect(v.buttons()).toEqual(['Register these 2 packs', 'Ask Charter for event-driven alone', 'Close']);
    expect(v.button('Register these 2 packs').disabled).toBe(true);
    expect(v.button('Ask Charter for event-driven alone').disabled).toBe(false);
  });

  it('offers neither where the revision to replace could not be read either, and says both', () => {
    const v = render({ list: listOf([held('writing', { descriptorPackId: 'D-OTHER' }), held('event-driven', {}, { revision: null, unreadable: 'Pack unreadable' })]) });
    expect(v.buttons().slice(0, 2).map((b) => v.button(b).disabled)).toEqual([true, true]);
    for (const b of v.buttons().slice(0, 2)) expect(v.described(b)).toContain(`This list cannot be agreed to while another pack holds the id writing. The revision of the held pack could not be read: Pack unreadable ${REMOVE('pack')}`);
  });

  it('with only the pack left whose id another pack holds, does not say that nothing is left', () => {
    const v = render({ list: listOf([held('architecture'), held('event-driven', { descriptorPackId: 'D-OTHER' })]), again: true });
    expect(v.heading()).toBe('event-driven is still to be registered');
    expect(v.last()).toEqual(['left as it is', NOT_SENT]);
    expect(v.buttons()).toEqual(['Register event-driven', 'Close']);
    expect(v.button('Register event-driven').disabled).toBe(true);
    expect(v.described('Register event-driven')).toContain('This list cannot be agreed to while another pack holds the id event-driven.');
  });

  it('says only that it is being read again, while it is', () => {
    const v = render({ list: listOf([held('writing', { descriptorPackId: 'D-OTHER' })]), unread: { reason: 'What Charter holds is being read again.', failed: false } });
    expect(v.button('Ask Charter for event-driven alone').disabled).toBe(true);
    expect(v.described('Register these 6 packs')).toBe('What Charter holds is being read again.');
  });

  const TWICE = (ids: string) => `Charter holds this pack as ${ids} and refuses it under a second id.`;
  const mine = held('event-driven', { packId: 'mine' });
  for (const [when, packs, says] of [
    ['another id', [mine], [TWICE('mine')]],
    ['several other ids', [mine, held('event-driven', { packId: 'yours' })], [TWICE('mine and yours')]],
  ] as const) {
    it(`says before it is agreed to that Charter refuses the wanted pack where it holds it under ${when}`, () => {
      const v = render({ list: listOf([held('foundation'), ...packs]) });
      expect(v.row('event-driven')[4]).toBe(['would be registered new', ...says].join(' '));
      // Charter decides: it stays possible to agree.
      expect(v.button('Register these 5 packs').disabled).toBe(false);
    });
  }

  it('says so too where another pack holds its own id, and does not send it', () => {
    const v = render({ list: listOf([held('foundation'), mine, held('event-driven', { descriptorPackId: 'D-OTHER' })]) });
    expect(v.row('event-driven').slice(3)).toEqual(['another pack holds this id its descriptor id D-OTHER held as mine 4.2.0 registered', `${NOT_SENT} ${TWICE('mine')}`]);
    expect(v.button('Register these 5 packs').disabled).toBe(true);
  });

  it('leaves alone a pack that is only built on and held under another id, whatever pack holds its own', () => {
    const v = render({ list: listOf([held('foundation', { packId: 'base' }), held('foundation', { descriptorPackId: 'D-OTHER' })]) });
    expect(v.row('foundation')[4]).toBe('left as it is');
    expect(v.button('Register these 5 packs').disabled).toBe(false);
    expect(v.text()).not.toContain('can be removed');
  });

  it('says no such thing of a pack that is only built on: held under another id, it is left alone', () => {
    const v = render({ list: listOf([held('foundation', { packId: 'base' })]) });
    expect(v.row('foundation')[4]).toBe('left as it is');
    expect(v.text()).not.toContain('under a second id');
  });

  it('shows a pack in no index as such, and says of it nothing that Charter is asked', () => {
    const index = PACKS.map((p) => (p.name === 'testing' ? { ...p, depends_on: [{ name: 'lost', descriptor_pack_id: 'D-LOST', range: '>=1' }] } : p));
    const v = render({ list: listOf([held('foundation'), held('foundation', { packId: 'lost', descriptorPackId: 'D-OTHER' })], { index }) });
    expect(v.row('lost')).toEqual([
      '–',
      'lost D-LOST not in this index',
      'not known',
      'another pack holds this id its descriptor id D-OTHER >=1 asked by testing',
      'not sent: this index has no archive of it',
    ]);
    expect(v.button('Register these 5 packs').disabled).toBe(false);
  });

  it('cannot be agreed to, and says why, when the revision to replace could not be read', () => {
    const v = render({ list: listOf([held('event-driven', {}, { revision: null, unreadable: 'Pack unreadable' })]) });
    const why = 'The revision of the held pack could not be read: Pack unreadable';
    expect(v.row('event-driven')[4]).toBe(`cannot be sent ${why}`);
    expect(v.buttons()[0]).toBe('Register 5 packs and replace event-driven');
    expect(v.button(v.buttons()[0]).disabled).toBe(true);
    expect(v.described(v.buttons()[0])).toBe(why);
  });

  it('cannot be agreed to, and says why, when the index names no address for its archives', () => {
    const v = render({ list: listOf([], { assetBaseUrl: null }) });
    expect(v.button('Register these 6 packs').disabled).toBe(true);
    expect(v.button('Ask Charter for event-driven alone').disabled).toBe(true);
    expect(v.described('Register these 6 packs')).toBe('The index names no address for its archives');
    expect(v.row('testing')[1]).toContain('testing-v0.4.0.tar.gz');
    expect(v.links()).toEqual([]);
  });

  it('cannot be agreed to while what is held is read again, and stays on screen', () => {
    const v = render({ list: listOf(), unread: { reason: 'What Charter holds is being read again.', failed: false } });
    expect(v.last()).toHaveLength(6);
    expect(v.button('Register these 6 packs').disabled).toBe(true);
    expect(v.described('Register these 6 packs')).toBe('What Charter holds is being read again.');
    expect(v.buttons()).not.toContain('Read it again');
  });

  it('says why there is no list, and offers to read again only what failed', () => {
    const v = render({ list: null, unread: { reason: 'What Charter holds could not be read: down', failed: true } });
    expect(v.text()).toContain('What Charter holds could not be read: down');
    expect(v.buttons()).toEqual(['Read it again', 'Close']);
    TestBed.resetTestingModule();
    expect(render({ list: null, unread: { reason: 'The Open Packs index is being read.', failed: false } }).buttons()).toEqual(['Close']);
  });

  it('says that it came out different', () => {
    const said = 'The list changed while it was open';
    expect(render({ list: listOf() }).text()).not.toContain(said);
    TestBed.resetTestingModule();
    expect(render({ list: listOf(), changed: true }).text()).toContain(said);
  });

  it('after a run, notes the pack without an answer and that the list is a new one', () => {
    const v = render({ list: listOf([held('foundation')], { keepHeld: true, unanswered: new Set([PACKS[2].descriptor_pack_id!]) }), again: true });
    expect(v.lead()).toContain('The list is made from what Charter holds now. Nothing of it has been sent yet.');
    expect(v.row('writing')[4]).toBe('would be registered new There was no answer about it earlier: Charter may still be finishing it.');
    expect(v.row('testing')[4]).toBe('would be registered new');
  });

  it('with one pack left, names it and offers no second button for the same', () => {
    const v = render({ list: listOf([held('architecture')], { keepHeld: true }), again: true });
    expect(v.heading()).toBe('event-driven is still to be registered');
    expect(v.lead()).not.toContain('Charter refuses a pack');
    expect(v.buttons()).toEqual(['Register event-driven', 'Close']);
  });

  it('with nothing left, says so and offers nothing to agree to', () => {
    const v = render({ list: listOf([held('event-driven')], { keepHeld: true }), again: true });
    expect(v.heading()).toBe('Nothing is left to send');
    expect(v.lead()).toBe('Charter holds event-driven. There is nothing to agree to.');
    expect(v.buttons()).toEqual(['Close']);
    expect(v.bullets()).toEqual([]);
  });
});

describe('RegistrationListView, in a run', () => {
  afterEach(() => TestBed.resetTestingModule());
  const list = listOf([held('foundation')]);
  const STAY = 'testing and writing stay registered; nothing is removed here.';
  const NOT_SENT = 'architecture and event-driven were not sent.';
  const FORCE = 'Registering puts a new pack in force nowhere; an activation does. Nothing is sent again by itself.';
  const GO_ON = 'To go on, look at what is still missing and agree again.';

  it('says which pack is in hand and how each stands, with no link and one button', () => {
    const v = render({ list, run: runOf(list, 1, 'inHand', answered('running'), null) });
    expect(v.heading()).toBe('Registering 5 packs: 2 of 5, writing');
    expect(v.lead()).toBe(
      'The next pack is sent when Charter says this one succeeded. Leaving this page ends it; Charter finishes the pack it has accepted. The index table still shows what was held before; it is read again at the end.',
    );
    expect(v.columns()[4]).toBe('How it stands');
    expect(v.last()).toEqual(['left as it is', 'succeeded created', 'running', 'not sent yet', 'not sent yet', 'not sent yet']);
    expect(v.row('testing')[3]).toBe('9.9.9');
    expect(v.row('writing')[1]).toContain('writing-v0.4.0.tar.gz');
    expect(v.links()).toEqual([]);
    expect(v.buttons()).toEqual(['Stop after writing']);
  });

  it('says that a pack was sent before Charter answers', () => {
    const v = render({ list, run: runOf(list, 0, 'inHand', null, null, false) });
    expect(v.row('testing')[4]).toBe('sent to Charter');
    expect(v.badges()).toEqual(['registered']);
  });

  it('says that it stops once asked to', () => {
    const v = render({ list, run: runOf(list, 1, 'inHand', answered('running'), null), stopAsked: true });
    expect(v.text()).toContain('Stopping after writing: no other pack is sent.');
    expect(v.text()).not.toContain('The next pack is sent');
    expect(v.buttons()).toEqual([]);
  });

  it('ends with the links to go on when every pack is registered', () => {
    const v = render({ list, run: runOf(list, 4, 'succeeded', answered('succeeded'), 'completed') });
    expect(v.heading()).toBe('All 5 packs are registered');
    expect(v.lead()).toBe('Charter holds event-driven and every pack the index says it builds on.');
    expect(v.links().slice(-2)).toEqual(['Browse event-driven', 'Create an activation with it']);
    expect(v.text()).toContain('Registering puts nothing in force; an activation does.');
    expect(v.buttons()).toEqual(['Close']);
  });

  it('shows what Charter says each registration changes for force, at the end', () => {
    const run = runOf(list, 4, 'succeeded', answered('succeeded'), 'completed');
    const noticed = {
      ...run,
      packs: run.packs.map((p, i) => {
        const result = p.inHand!.result!;
        if (i % 2 || result.kind !== 'ok') return p;
        return { ...p, inHand: { ...p.inHand!, result: { ...result, data: { ...result.data, result: { ...result.data.result!, notices: { note: `notice ${i}` } } } } } };
      }),
    };
    const v = render({ list, run: noticed });
    expect(Array.from(v.el.querySelectorAll('h3')).map((h) => h.textContent)).toEqual(['testing', 'refactoring', 'event-driven'].map((n) => `What ${n} changes for force`));
    expect(v.text()).toContain('notice 4');
    TestBed.resetTestingModule();
    expect(render({ list, run: { ...noticed, end: null } }).text()).not.toContain('notice');
  });

  it('says that activations may have changed when the run replaced a pack, whether it completed or ended early', () => {
    const replacing = listOf([held('foundation'), held('event-driven')]);
    const replaced = answered('succeeded');
    if (replaced.kind === 'ok') Object.assign(replaced.data.result!, { outcome: 'replaced', notices: { activationsAffected: ['my-project'] } });
    const changed = 'Activations that use event-driven may have changed. See “What this changes for force”.';
    const v = render({ list: replacing, run: runOf(replacing, 4, 'succeeded', replaced, 'completed') });
    expect(v.text()).toContain(changed);
    expect(v.text()).not.toContain('Registering puts');
    TestBed.resetTestingModule();
    // An odd index: the pack that is replaced comes before others.
    const early = render({ list: replacing, run: { ...runOf(replacing, 4, 'succeeded', replaced, 'completed'), end: 'stopped' } });
    expect(early.lead()).toContain(`${changed} Nothing is sent again by itself.`);
    expect(early.text()).not.toContain('Registering puts');
  });

  it('folds what changes for force into one part, last, which is open only when an activation is affected', () => {
    const run = withNotices(runOf(list, 4, 'succeeded', answered('succeeded'), 'completed'));
    const v = render({ list, run });
    const parts = v.el.querySelectorAll('details');
    expect(parts).toHaveLength(1);
    expect(parts[0].querySelector('summary')?.textContent?.trim()).toBe('What this changes for force (5 packs)');
    expect(parts[0].querySelectorAll('app-structured-value')).toHaveLength(5);
    expect(parts[0].open).toBe(false);
    TestBed.resetTestingModule();

    const last = answered('succeeded');
    if (last.kind === 'ok') last.data.result!.notices = { activationsAffected: ['my-project'] };
    const affected = render({ list, run: runOf(list, 0, 'succeeded', last, 'stopped') }).el.querySelector('details');
    expect(affected?.querySelector('summary')?.textContent?.trim()).toBe('What this changes for force (1 pack)');
    expect(affected?.open).toBe(true);
  });

  it("shows Charter's refusal of the request as it came, and puts no word of the page in a badge", () => {
    const v = render({ list, run: runOf(list, 2, 'refused', refused(DIGEST, '5'), 'refused', false) });
    expect(v.heading()).toBe('Stopped at refactoring: 2 of 5 packs registered');
    expect(v.lead()).toBe(`${STAY} ${NOT_SENT} ${FORCE} Asking again helps only once what Charter names below has changed.`);
    expect(v.last()).toEqual(['left as it is', 'succeeded created', 'succeeded created', 'refused reason below', 'not sent', 'not sent']);
    expect(v.badges()).toEqual(['registered', 'succeeded', 'succeeded']);
    expect(v.text()).toContain('Charter refused refactoring: Pack source refused');
    expect(v.text()).toContain('digest_mismatch');
    expect(v.text()).toContain('Charter asked to wait 5 seconds');
    expect(v.buttons()).toEqual(['Show what is still missing', 'Close']);
    expect(v.links()).toContain('testing-v0.4.0.tar.gz');
  });

  it('makes looking at what is still missing the main button only where asking again may help', () => {
    const main = (result: Result<PackRegistrationStatus>) => {
      TestBed.resetTestingModule();
      const button = render({ list, run: runOf(list, 1, 'refused', result, 'refused', false) }).button('Show what is still missing');
      return button.classList.contains('bg-primary');
    };
    expect(main(refused({ ...DIGEST, retryable: true }))).toBe(true);
    expect(main(refused(DIGEST))).toBe(false);
  });

  it('shows the state Charter gives a registration it refused later', () => {
    const v = render({ list, run: runOf(list, 0, 'refused', answered('refused', { problem: DIGEST }), 'refused') });
    expect(v.badges()).toEqual(['registered', 'refused']);
    expect(v.lead()).toContain('This run registered no pack. writing, refactoring, architecture and event-driven were not sent.');
    expect(v.text()).toContain('Charter refused testing: Pack source refused');
  });

  it('ends after the pack in hand when a stop was asked for', () => {
    const v = render({ list, run: runOf(list, 1, 'succeeded', answered('succeeded'), 'stopped'), stopAsked: true });
    expect(v.heading()).toBe('Stopped after writing: 2 of 5 packs registered');
    expect(v.lead()).toBe(`${STAY} refactoring, ${NOT_SENT} ${FORCE} ${GO_ON}`);
    expect(v.buttons()).toEqual(['Show what is still missing', 'Close']);
  });

  const failed = { title: 'Internal error', status: 500, detail: 'Something broke.' };
  const lost: [string, Result<PackRegistrationStatus> | null, boolean, string, string | null][] = [
    ['the request got none', unavailable('charter', 'connection reset.'), false, 'The request for refactoring got no answer: connection reset. Charter may still have accepted it.', null],
    ['the request got 500', refused(failed), false, "Charter's answer does not say whether it accepted refactoring.", "Charter's answer to the request for refactoring: Internal error"],
    ['five status reads got none', unavailable('charter', 'down'), true, 'Charter did not answer 5 status reads in a row; this page stopped following refactoring. Charter may still finish it.', null],
    ['the status read got 500', refused(failed), true, 'The status of refactoring could not be read. Charter may still finish it.', "Charter's answer to the status read for refactoring: Internal error"],
    ['it was followed for ten minutes', answered('running'), true, 'This page stopped following refactoring after ten minutes. Charter may still finish it.', 'Charter last said running'],
    ['following broke off', null, false, 'This page lost track of refactoring. Charter may still finish it.', null],
  ];
  for (const [what, result, accepted, why, charterSaid] of lost) {
    it(`says that there was no answer when ${what}`, () => {
      const v = render({ list, run: runOf(list, 2, 'noAnswer', result, 'noAnswer', accepted) });
      expect(v.heading()).toBe('No answer about refactoring: 2 of 5 packs registered');
      expect(v.lead()).toBe(`${STAY} refactoring may or may not be. ${NOT_SENT} ${FORCE} Show what is still missing to read again what Charter holds.`);
      expect(v.row('refactoring')[3]).toBe('not known');
      expect(v.row('refactoring')[4]).toMatch(/^no answer may or may not be registered/);
      expect(v.text()).toContain(why);
      if (charterSaid) expect(v.text()).toContain(charterSaid);
      expect(v.el.querySelectorAll('app-problem-view')).toHaveLength(result?.kind === 'refused' ? 1 : 0);
      expect(v.buttons()).toEqual(['Show what is still missing', 'Close']);
    });
  }

  const changed = refused({ title: 'Precondition Failed', status: 412 });

  it('does not know what Charter holds of a pack that changed since the list was made', () => {
    const run = (l: typeof list, name: string) => runOf(l, agreed(l).findIndex((p) => p.name === name), 'refused', changed, 'refused', false);
    expect(render({ list, run: run(list, 'writing') }).row('writing')[3]).toBe('not known');
    TestBed.resetTestingModule();
    const replacing = listOf([held('foundation'), held('event-driven')]);
    expect(render({ list: replacing, run: run(replacing, 'event-driven') }).row('event-driven')[3]).toBe('not known');
    TestBed.resetTestingModule();
    expect(render({ list, run: runOf(list, 1, 'refused', refused(DIGEST), 'refused', false) }).row('writing')[3]).toBe('not held');
  });

  it('says beside the pack that a status read goes unanswered', () => {
    const run = runOf(list, 1, 'inHand', answered('running'), null);
    const note = 'Charter did not answer the last status read; still following.';
    const v = render({ list, run: { ...run, packs: run.packs.map((p, i) => (i === 1 ? { ...p, inHand: { ...p.inHand!, note } } : p)) } });
    expect(v.row('writing')[4]).toBe(`running ${note}`);
  });

  const ends: [string, ReturnType<typeof runOf>, string[]][] = [
    ['every pack is registered', runOf(list, 4, 'succeeded', answered('succeeded'), 'completed'), ['table', 'nav', 'Close']],
    ['Charter refused one', runOf(list, 2, 'refused', refused(DIGEST), 'refused', false), ['table', 'refusal', 'Show what is still missing', 'Close']],
    ['there was no answer', runOf(list, 2, 'noAnswer', refused({ title: 'Internal error', status: 500 }), 'noAnswer'), ['table', 'refusal', 'Show what is still missing', 'Close']],
    ['it was stopped', runOf(list, 1, 'succeeded', answered('succeeded'), 'stopped'), ['table', 'Show what is still missing', 'Close']],
  ];
  for (const [when, run, before] of ends) {
    it(`has the next steps before what each registration changes for force, when ${when}`, () => {
      const v = render({ list, run: withNotices(run), unread: { reason: 'r', failed: false } });
      const order = Array.from(v.el.querySelectorAll('table, app-problem-view, nav, button, #reg-list-reason, app-structured-value')).map((e) => {
        if (e.localName === 'button') return e.textContent?.trim();
        return e.id ? 'reading again' : ({ 'app-problem-view': 'refusal', 'app-structured-value': 'notice' }[e.localName] ?? e.localName);
      });
      const steps = before.findIndex((b) => b !== 'table' && b !== 'refusal');
      const registered = run.packs.filter((p) => p.state === 'succeeded');
      expect(order).toEqual([...before.slice(0, steps), 'reading again', ...before.slice(steps), ...registered.map(() => 'notice')]);
    });
  }

  it('is no live region, whatever it shows', () => {
    for (const run of [null, runOf(list, 1, 'inHand', answered('running'), null), runOf(list, 1, 'refused', refused(DIGEST), 'refused', false)]) {
      const v = render({ list, run, unread: { reason: 'r', failed: true } });
      expect(v.el.querySelectorAll('[role="alert"], [aria-live]')).toHaveLength(0);
      expect(Array.from(v.el.querySelectorAll('[role="status"]')).filter((s) => !s.closest('[aria-hidden="true"]'))).toHaveLength(0);
      TestBed.resetTestingModule();
    }
  });

  it('emits what is pressed', () => {
    const pressed: string[] = [];
    const press = (inputs: Record<string, unknown>, label: string, output: 'agree' | 'askAlone' | 'closed' | 'stop' | 'showMissing' | 'reread') => {
      TestBed.configureTestingModule({ providers: [provideRouter([]), provideSpartanHlm()] });
      const fixture = TestBed.createComponent(RegistrationListView);
      for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
      fixture.componentInstance[output].subscribe(() => pressed.push(output));
      fixture.detectChanges();
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!.click();
      TestBed.resetTestingModule();
    };
    press({ list }, 'Register these 5 packs', 'agree');
    press({ list }, 'Ask Charter for event-driven alone', 'askAlone');
    press({ list }, 'Close', 'closed');
    press({ list, run: runOf(list, 1, 'inHand', null, null) }, 'Stop after writing', 'stop');
    press({ list, run: runOf(list, 1, 'refused', refused(DIGEST), 'refused') }, 'Show what is still missing', 'showMissing');
    press({ list: null, unread: { reason: 'r', failed: true } }, 'Read it again', 'reread');
    expect(pressed).toEqual(['agree', 'askAlone', 'closed', 'stop', 'showMissing', 'reread']);
  });
});
