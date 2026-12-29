import type { PackRegistrationStatus } from '../data-access/charter.models';
import { refused, unavailable, type Result } from '../data-access/result';
import type { HeldPack } from '../state/held-match';
import { agreed, type RegistrationList } from '../state/registration-list';
import type { RegistrationRun } from '../state/registration-run';
import { DIGEST, EVENT_DRIVEN_INDEX, NOTICES, answered, held, listOf, runOf } from '../testing';
import { agreeLabel, askingAgainMayHelp, forceSentence, listHeading, listLead, removalHelp, runAnnouncement, runHeading, runLead, sendAgain, showNeedsLabel, showNeedsNote } from './registration-list-words';

/*
 * Every text in full, so that it can be read as the person reads it: the
 * heading and what stands below it, then what a screen reader says.
 */

const PACKS = EVENT_DRIVEN_INDEX.index.packs;
const idOf = (name: string) => PACKS.find((p) => p.name === name)!.descriptor_pack_id!;
const wanting = (...names: string[]) => names.map(idOf);
/** The index, but that `testing` also builds on these packs, which are in no index. */
const lacking = (...names: string[]) =>
  PACKS.map((p) => (p.name === 'testing' ? { ...p, depends_on: [...p.depends_on!, ...names.map((name) => ({ name, descriptor_pack_id: `D-${name}`, range: '>=1' }))] } : p));

const ORDER = 'These are the packs the index names, in the order it publishes them.';
const REFUSES = 'Charter refuses a pack while a pack it builds on is not held.';
const NEW_LIST = 'The list is made from what Charter holds now. Nothing of it has been sent yet.';

describe('the sentence on what is in force', () => {
  const affected = { activationsAffected: ['my-project'] };
  const none = { activationsAffected: [], locksAdded: [] };
  const cases: [string, Parameters<typeof forceSentence>[0], string][] = [
    ['nothing was registered', [], 'as drawn'],
    ['packs were created', [{ name: 'a', replaced: false, notices: NOTICES }, { name: 'b', replaced: false }], 'as drawn'],
    ['a pack was replaced', [{ name: 'a', replaced: false, notices: NOTICES }, { name: 'b', replaced: true, notices: none }], 'Activations that use b may have changed.'],
    ['a pack was replaced and there are notices about it', [{ name: 'b', replaced: true, notices: NOTICES }], 'Activations that use b may have changed. See “What this changes for force”.'],
    ['a notice names an activation', [{ name: 'a', replaced: false, notices: affected }, { name: 'b', replaced: true }], 'Activations that use a and b may have changed. See “What this changes for force”.'],
  ];
  for (const [when, registered, sentence] of cases) {
    it(`when ${when}`, () => expect(forceSentence(registered, 'as drawn')).toBe(sentence));
  }
});

describe('the words of a list', () => {
  const unanswered = (...names: string[]) => new Set(wanting(...names));
  const other = (name: string) => held(name, { descriptorPackId: `D-OTHER-${name}` });
  const lists: [string, RegistrationList, boolean, string, string, string?][] = [
    // when, the list, whether it comes after a run, heading, text, button (none with nothing left)
    ['others are missing', listOf([held('foundation')]), false,
      'event-driven builds on packs Charter does not hold', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register these 5 packs'],
    ['one other is missing', listOf(['foundation', 'testing', 'writing', 'refactoring'].map((n) => held(n))), false,
      'event-driven builds on a pack Charter does not hold', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register these 2 packs'],
    ['others are missing for a held pack', listOf([held('foundation'), held('event-driven')]), false,
      'event-driven builds on packs Charter does not hold', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register 4 packs and replace event-driven'],
    ['only the pack itself is left', listOf([held('architecture')]), true,
      'event-driven is still to be registered', `${ORDER} ${NEW_LIST}`, 'Register event-driven'],
    ['only its replacement is left', listOf([held('architecture'), held('event-driven')]), true,
      'event-driven is still to be replaced', `${ORDER} ${NEW_LIST}`, 'Replace event-driven'],
    ['its replacement got no answer', listOf([held('architecture'), held('event-driven')], { unanswered: unanswered('event-driven') }), true,
      'It is not known whether event-driven was replaced', `${ORDER} ${NEW_LIST}`, 'Replace event-driven'],
    ['another pack got no answer', listOf([held('architecture'), held('event-driven')], { unanswered: unanswered('testing') }), true,
      'event-driven is still to be replaced', `${ORDER} ${NEW_LIST}`, 'Replace event-driven'],
    ['nothing is left', listOf([held('event-driven')], { keepHeld: true }), true,
      'Nothing is left to send', 'Charter holds event-driven. There is nothing to agree to.'],
    ['several are wanted and nothing else is missing', listOf([], { wanted: wanting('foundation', 'testing'), keepHeld: true }), false,
      'foundation and testing are still to be registered', `${ORDER} Nothing has been sent yet.`, 'Register these 2 packs'],
    ['several are wanted and others are missing', listOf([], { wanted: wanting('foundation', 'refactoring'), keepHeld: true }), false,
      '3 packs are still to be registered', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register these 3 packs'],
    ['several are wanted, and one of them is held', listOf([held('foundation')], { wanted: wanting('foundation', 'refactoring'), keepHeld: true }), false,
      'refactoring builds on a pack Charter does not hold', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register these 2 packs'],
    ['several were wanted and nothing is left', listOf([held('foundation'), held('testing')], { wanted: wanting('foundation', 'testing'), keepHeld: true }), true,
      'Nothing is left to send', 'Charter holds foundation and testing. There is nothing to agree to.'],

    // Another pack holds an id: the button is disabled, and still says what the list is for.
    ['another pack holds the id of one it builds on', listOf([held('foundation'), other('writing')]), false,
      'event-driven builds on packs Charter does not hold', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register these 5 packs'],
    ['other packs hold the ids of all it builds on', listOf([held('foundation'), ...['testing', 'writing', 'refactoring', 'architecture'].map(other)]), true,
      'event-driven builds on packs Charter does not hold', `${REFUSES} ${ORDER} ${NEW_LIST}`, 'Register these 5 packs'],
    ['another pack holds the id of the only one left', listOf([held('architecture'), other('event-driven')]), true,
      'event-driven is still to be registered', `${ORDER} ${NEW_LIST}`, 'Register event-driven'],
    ['another pack holds the id of one that a held pack builds on now', listOf([held('foundation'), held('event-driven'), other('writing')]), false,
      'event-driven builds on packs Charter does not hold', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register 4 packs and replace event-driven'],
    ['several are wanted, others are missing, and another pack holds an id', listOf([other('foundation')], { wanted: wanting('foundation', 'refactoring'), keepHeld: true }), false,
      '3 packs are still to be registered', `${REFUSES} ${ORDER} Nothing has been sent yet.`, 'Register these 3 packs'],
    ['several are wanted and other packs hold both ids', listOf([other('foundation'), other('testing')], { wanted: wanting('foundation', 'testing'), keepHeld: true }), false,
      'foundation and testing are still to be registered', `${ORDER} Nothing has been sent yet.`, 'Register these 2 packs'],
  ];
  for (const [when, list, again, heading, lead, button] of lists) {
    it(`when ${when}`, () => {
      expect(listHeading(list)).toBe(heading);
      expect(listLead(list, again)).toBe(lead);
      if (button) expect(agreeLabel(list)).toBe(button);
    });
  }

  it('says what can be done where another pack holds an id, and only there', () => {
    const how = "can be removed through Charter's API, not here, if Charter allows it. The README says how, under \"Registering packs\".";
    expect(removalHelp(listOf([other('writing')]))).toBe(`The other pack ${how}`);
    expect(removalHelp(listOf([other('writing'), other('event-driven')]))).toBe(`The other packs ${how}`);
    expect(removalHelp(listOf())).toBeNull();
    expect(removalHelp(listOf([held('event-driven', {}, { revision: null })]))).toBeNull();
  });
});

describe('the words of a run', () => {
  const F: [string, HeldPack] = held('foundation');
  const LEAVING = 'Leaving this page ends it; Charter finishes the pack it has accepted. The index table still shows what was held before; it is read again at the end.';
  const FORCE = 'Registering puts a new pack in force nowhere; an activation does. Nothing is sent again by itself.';
  const GO_ON = 'To go on, look at what is still missing and agree again.';
  const CHANGED = 'Asking again helps only once what Charter names below has changed.';
  const MISSED = 'A pack that writing builds on was not held. Look at what is still missing, and agree again if the list would register it.';
  const CONFLICT = 'Look at what is still missing: a pack that Charter holds under another id by now is left out of the list. Otherwise asking again helps only once what Charter names below has changed.';
  const READ = 'Show what is still missing to read again what Charter holds.';
  const LAST_THREE = 'refactoring, architecture and event-driven were not sent.';

  const all = listOf();
  const five = listOf([F]);
  const replacing = listOf([F, held('event-driven')]);
  const one = listOf([held('architecture')]);
  const two = listOf([], { wanted: wanting('foundation', 'testing') });
  const changed = refused({ title: 'Precondition Failed', status: 412 });
  const faults = (...codes: string[]) => answered('refused', { problem: { title: 'Several faults', status: 422, violations: codes.map((code) => ({ pointer: '', code, detail: 'd' })) } });
  const refusedWith = (code: string) => refused({ title: 'Refused', status: 422, code });

  /** The run of this list in which this pack ended, or is in hand with, this answer. */
  const run = (list: RegistrationList, name: string, state: 'inHand' | 'succeeded' | 'refused' | 'noAnswer', result: Result<PackRegistrationStatus> | null = null, stop = false, accepted = result?.kind === 'ok') => {
    const packs = agreed(list);
    const at = packs.findIndex((p) => p.name === name);
    const end = state === 'inHand' ? null : state !== 'succeeded' ? state : at === packs.length - 1 ? 'completed' : 'stopped';
    return { list, run: runOf(list, at, state, state === 'succeeded' ? answered('succeeded') : result, end, accepted), stop };
  };

  const runs: [string, { list: RegistrationList; run: RegistrationRun; stop: boolean }, string, string, string][] = [
    // when, the run, heading, text, what is said
    ['the first pack is in hand', run(five, 'testing', 'inHand'),
      'Registering 5 packs: 1 of 5, testing', `The next pack is sent when Charter says this one succeeded. ${LEAVING}`,
      'Registering 5 packs, one after the other, starting with testing.'],
    ['a later pack is in hand', run(five, 'writing', 'inHand'),
      'Registering 5 packs: 2 of 5, writing', `The next pack is sent when Charter says this one succeeded. ${LEAVING}`,
      'testing is registered, 1 of 5.'],
    ['the last pack is in hand', run(five, 'event-driven', 'inHand'),
      'Registering 5 packs: 5 of 5, event-driven', LEAVING,
      'architecture is registered, 4 of 5.'],
    ['a stop was asked for', run(five, 'writing', 'inHand', null, true),
      'Registering 5 packs: 2 of 5, writing', LEAVING,
      'Stopping after writing: no other pack is sent.'],
    ['it stopped as asked', run(five, 'writing', 'succeeded', null, true),
      'Stopped after writing: 2 of 5 packs registered', `testing and writing stay registered; nothing is removed here. ${LAST_THREE} ${FORCE} ${GO_ON}`,
      `writing is registered, 2 of 5. Stopped as you asked. 2 of 5 packs registered, 3 not sent. ${GO_ON}`],

    ['every pack is registered', run(five, 'event-driven', 'succeeded'),
      'All 5 packs are registered', 'Charter holds event-driven and every pack the index says it builds on.',
      'event-driven is registered, 5 of 5. All 5 packs are registered. Browse event-driven, or create an activation with it.'],
    ['the only pack is registered', run(one, 'event-driven', 'succeeded'),
      'event-driven is registered', 'Charter holds event-driven and every pack the index says it builds on.',
      'event-driven is registered. Browse event-driven, or create an activation with it.'],
    ['every pack is registered, for several wanted', run(two, 'testing', 'succeeded'),
      'Both packs are registered', 'Charter holds foundation and testing and every pack the index says they build on.',
      'testing is registered, 2 of 2. Both packs are registered. Browse foundation and testing, or create an activation with them.'],
    ['every pack is registered, but one it builds on is in no index', run(listOf([F], { index: lacking('lost') }), 'event-driven', 'succeeded'),
      'All 5 packs are registered', 'Charter holds event-driven.',
      'event-driven is registered, 5 of 5. All 5 packs are registered. Browse event-driven, or create an activation with it.'],

    ['the first pack got no answer', run(all, 'foundation', 'noAnswer', unavailable('charter', 'connection reset')),
      'No answer about foundation', `foundation may or may not be registered. testing, writing, ${LAST_THREE} ${FORCE} ${READ}`,
      `No answer about foundation, 1 of 6. The request for foundation got no answer: connection reset. Charter may still have accepted it. 5 not sent. ${READ}`],
    ['the only pack got no answer', run(one, 'event-driven', 'noAnswer', unavailable('charter', 'connection reset')),
      'No answer about event-driven', `event-driven may or may not be registered. ${FORCE} ${READ}`,
      `No answer about event-driven, 1 of 1. The request for event-driven got no answer: connection reset. Charter may still have accepted it. ${READ}`],
    ['a later pack got no answer', run(five, 'writing', 'noAnswer', unavailable('charter', 'connection reset')),
      'No answer about writing: 1 of 5 packs registered', `testing stays registered; nothing is removed here. writing may or may not be. ${LAST_THREE} ${FORCE} ${READ}`,
      `No answer about writing, 2 of 5. The request for writing got no answer: connection reset. Charter may still have accepted it. 1 of 5 packs registered, 3 not sent. ${READ}`],

    ['the first pack was refused', run(five, 'testing', 'refused', refused(DIGEST)),
      'Stopped at testing: 0 of 5 packs registered', `This run registered no pack. writing, ${LAST_THREE} ${FORCE} ${CHANGED}`,
      `Charter refused testing, 1 of 5: Pack source refused. 0 of 5 packs registered, 4 not sent. ${CHANGED}`],
    ['a later pack was refused', run(five, 'writing', 'refused', refused(DIGEST)),
      'Stopped at writing: 1 of 5 packs registered', `testing stays registered; nothing is removed here. ${LAST_THREE} ${FORCE} ${CHANGED}`,
      `Charter refused writing, 2 of 5: Pack source refused. 1 of 5 packs registered, 3 not sent. ${CHANGED}`],
    ['the pack is held by now', run(all, 'foundation', 'refused', changed),
      'Stopped at foundation: 0 of 6 packs registered', `This run registered no pack. testing, writing, ${LAST_THREE} ${FORCE} A pack was registered as foundation after the list was made, and was not replaced. ${GO_ON}`,
      `Charter refused foundation, 1 of 6: Precondition Failed. 0 of 6 packs registered, 5 not sent. A pack was registered as foundation after the list was made, and was not replaced. ${GO_ON}`],
    ['the pack to replace changed', run(replacing, 'event-driven', 'refused', changed),
      'Stopped at event-driven: 4 of 5 packs registered', `testing, writing, refactoring and architecture stay registered; nothing is removed here. ${FORCE} event-driven was changed or removed in Charter after the list was made, and was not replaced. ${GO_ON}`,
      `Charter refused event-driven, 5 of 5: Precondition Failed. 4 of 5 packs registered. event-driven was changed or removed in Charter after the list was made, and was not replaced. ${GO_ON}`],
    ...(['pack_dependency_out_of_range', null] as const).map((own): [string, ReturnType<typeof run>, string, string, string] => {
      const title = own ? 'Refused' : 'Several faults';
      const next = 'Charter holds a pack that does not fit, and a list leaves it as it is: asking again helps only once that pack has changed or was removed. The README says what can be done, under "Registering packs".';
      return [`a held pack is out of range, ${own ? 'as the problem itself' : 'among several faults'}`,
        run(five, 'testing', 'refused', own ? refusedWith(own) : faults('manifest_invalid', 'pack_dependency_out_of_range')),
        'Stopped at testing: 0 of 5 packs registered', `This run registered no pack. writing, ${LAST_THREE} ${FORCE} ${next}`,
        `Charter refused testing, 1 of 5: ${title}. 0 of 5 packs registered, 4 not sent. ${next}`];
    }),
    ['a pack in no index is missing', run(listOf([F], { index: lacking('lost') }), 'testing', 'refused', refusedWith('pack_dependency_unknown')),
      'Stopped at testing: 0 of 5 packs registered', `This run registered no pack. writing, ${LAST_THREE} ${FORCE} testing builds on lost, which is not in this index; asking again does not add it.`,
      'Charter refused testing, 1 of 5: Refused. 0 of 5 packs registered, 4 not sent. testing builds on lost, which is not in this index; asking again does not add it.'],
    ['several packs in no index are missing', run(listOf([F], { index: lacking('lost', 'gone') }), 'testing', 'refused', faults('pack_dependency_unknown')),
      'Stopped at testing: 0 of 5 packs registered', `This run registered no pack. writing, ${LAST_THREE} ${FORCE} testing builds on lost and gone, which are not in this index; asking again does not add them.`,
      'Charter refused testing, 1 of 5: Several faults. 0 of 5 packs registered, 4 not sent. testing builds on lost and gone, which are not in this index; asking again does not add them.'],
    ...(['pack_dependency_unknown', 'pack_parent_unresolved'] as const).map((code): [string, ReturnType<typeof run>, string, string, string] =>
      [`a pack it builds on was removed meanwhile (${code})`, run(listOf([F], { index: lacking('lost') }), 'writing', 'refused', refusedWith(code)),
        'Stopped at writing: 1 of 5 packs registered', `testing stays registered; nothing is removed here. ${LAST_THREE} ${FORCE} ${MISSED}`,
        `Charter refused writing, 2 of 5: Refused. 1 of 5 packs registered, 3 not sent. ${MISSED}`]),
    ['Charter holds it under another id by now', run(five, 'writing', 'refused', refusedWith('registration_conflict')),
      'Stopped at writing: 1 of 5 packs registered', `testing stays registered; nothing is removed here. ${LAST_THREE} ${FORCE} ${CONFLICT}`,
      `Charter refused writing, 2 of 5: Refused. 1 of 5 packs registered, 3 not sent. ${CONFLICT}`],
  ];
  for (const [when, { list, run: r, stop }, heading, lead, said] of runs) {
    it(`when ${when}`, () => {
      expect(runHeading(r)).toBe(heading);
      expect(runLead(list, r, stop)).toBe(lead);
      expect(runAnnouncement(list, r, stop)).toBe(said);
    });
  }

  const again: [string, ReturnType<typeof run>, boolean][] = [
    ['it was stopped', run(five, 'writing', 'succeeded', null, true), true],
    ['there was no answer', run(five, 'writing', 'noAnswer', unavailable('charter', 'down')), true],
    ['the pack changed since the list was made', run(five, 'writing', 'refused', changed), true],
    ['Charter says that it may be retried', run(five, 'writing', 'refused', refused({ ...DIGEST, retryable: true })), true],
    ['Charter was not able to take it', run(five, 'writing', 'refused', refused({ title: 'Unavailable', status: 503 })), true],
    ["the archive's host did not answer", run(five, 'writing', 'refused', answered('refused', { problem: { title: 'Bad Gateway', status: 502 } })), true],
    ['Charter took too long over it', run(five, 'writing', 'refused', answered('refused', { problem: { title: 'Timed out', status: 504, code: 'registration_timed_out' } })), true],
    ['a pack it builds on was removed meanwhile', run(five, 'writing', 'refused', refusedWith('pack_dependency_unknown')), true],
    ['several were, or its parent too', run(five, 'writing', 'refused', faults('pack_dependency_unknown', 'pack_parent_unresolved')), true],
    ['Charter holds it under another id by now', run(five, 'writing', 'refused', refusedWith('registration_conflict')), true],
    ['only its parent is missing, which the index does not name', run(five, 'writing', 'refused', refusedWith('pack_parent_unresolved')), false],
    ['there are other faults beside a missing pack', run(five, 'writing', 'refused', faults('pack_dependency_unknown', 'manifest_invalid')), false],
    ['Charter refused it', run(five, 'writing', 'refused', refused(DIGEST)), false],
    ['this kind of source is switched off', run(five, 'writing', 'refused', refused({ title: 'Off', status: 503, code: 'pack_source_unavailable' })), false],
    ['Charter cannot read a pack it holds', run(five, 'writing', 'refused', answered('refused', { problem: { title: 'Pack unreadable', status: 500, code: 'pack_unreadable' } })), false],
    ['Charter says that it is not to be retried', run(five, 'writing', 'refused', answered('refused', { problem: { ...DIGEST, retryable: false } })), false],
    ['a held pack is out of range', run(five, 'writing', 'refused', refusedWith('pack_dependency_out_of_range')), false],
    ['a held pack is out of range and another is missing', run(five, 'writing', 'refused', faults('pack_dependency_out_of_range', 'pack_dependency_unknown')), false],
    ['a pack in no index is missing', run(listOf([F], { index: lacking('lost') }), 'testing', 'refused', refusedWith('pack_dependency_unknown')), false],
  ];
  for (const [when, { list, run: r }, helps] of again) {
    it(`${helps ? 'advises' : 'does not advise'} to ask again when ${when}`, () => {
      expect(askingAgainMayHelp(list, r)).toBe(helps);
      const says = runLead(list, r, false);
      expect((helps ? [CHANGED] : [GO_ON, READ]).filter((advice) => says.includes(advice))).toEqual([]);
    });
  }

  it('when a pack that may have been replaced got no answer', () => {
    const { list, run: r } = run(replacing, 'event-driven', 'noAnswer', unavailable('charter', 'connection reset'));
    expect(runLead(list, r, false)).toContain('event-driven may or may not be. Activations that use event-driven may have changed. Nothing is sent again by itself.');
  });

  it('when following broke off after Charter accepted the pack', () => {
    const { list, run: r } = run(five, 'writing', 'noAnswer', answered('running'));
    const broken = { ...r, packs: r.packs.map((p) => (p.state === 'noAnswer' ? { ...p, inHand: { ...p.inHand!, end: undefined } } : p)) };
    expect(runAnnouncement(list, broken, false)).toBe(
      `No answer about writing, 2 of 5. This page lost track of writing. Charter may still finish it. 1 of 5 packs registered, 3 not sent. ${READ}`,
    );
  });
});

describe("the words of a list for a pack of one's own", () => {
  const NOT_SENT = 'acme was not sent. Its form is still filled in: send it once the missing packs are held.';
  const LEAVING = 'Leaving this page ends it; Charter finishes the pack it has accepted. The index table still shows what was held before; it is read again at the end.';
  const FORCE = 'Registering puts a new pack in force nowhere; an activation does. Nothing is sent again by itself.';
  const own = (names: string[], holds: [string, HeldPack][] = []) => listOf(holds, { wanted: wanting(...names), keepHeld: true });
  const one = own(['testing']);
  const several = own(['testing', 'writing']);

  it('says what Charter has not said, and what the index offers', () => {
    expect(listLead(one, false, 'acme')).toBe(
      `${REFUSES} ${ORDER} acme itself is not among them. Charter has not said which version of testing is asked for; the index offers 4.0.0. Nothing has been sent yet.`,
    );
    expect(listLead(several, false, 'acme')).toBe(
      `${REFUSES} ${ORDER} acme itself is not among them. Charter has not said which versions of testing and writing are asked for; the index offers testing 4.0.0 and writing 4.0.0. Nothing has been sent yet.`,
    );
    expect(listLead(several, true, 'acme')).toBe(
      `${REFUSES} ${ORDER} acme itself is not among them. Charter has not said which versions of testing and writing are asked for; the index offers testing 4.0.0 and writing 4.0.0. ${NEW_LIST}`,
    );
  });

  it('says that it was not sent when nothing is left', () => {
    expect(listLead(own(['testing', 'writing'], [held('testing'), held('writing')]), true, 'acme')).toBe(`Charter holds testing and writing. There is nothing to agree to. ${NOT_SENT}`);
  });

  it('does not point below for a table that is on the other tab', () => {
    expect(runLead(one, runOf(one, 1, 'inHand', null, null), false, 'acme')).toBe(LEAVING);
  });

  const F = 'foundation is registered, 1 of 3.';
  const ends: [string, RegistrationList, RegistrationRun, string, string][] = [
    ['every pack is registered, for one', one, runOf(one, 1, 'succeeded', answered('succeeded'), 'completed'),
      'Charter holds testing and every pack the index says it builds on.',
      'testing is registered, 2 of 2. Both packs are registered. Browse testing, or create an activation with it.'],
    ['every pack is registered, for several', several, runOf(several, 2, 'succeeded', answered('succeeded'), 'completed'),
      'Charter holds testing and writing and every pack the index says they build on.',
      'writing is registered, 3 of 3. All 3 packs are registered. Browse testing and writing, or create an activation with them.'],
    ['Charter refused one', several, runOf(several, 1, 'refused', refused(DIGEST), 'refused'),
      `foundation stays registered; nothing is removed here. writing was not sent. ${FORCE} Asking again helps only once what Charter names below has changed.`,
      'Charter refused testing, 2 of 3: Pack source refused. 1 of 3 packs registered, 1 not sent. Asking again helps only once what Charter names below has changed.'],
    ['there was no answer', several, runOf(several, 1, 'noAnswer', unavailable('charter', 'down'), 'noAnswer', false),
      `foundation stays registered; nothing is removed here. testing may or may not be. writing was not sent. ${FORCE} Show what is still missing to read again what Charter holds.`,
      'No answer about testing, 2 of 3. The request for testing got no answer: down. Charter may still have accepted it. 1 of 3 packs registered, 1 not sent. Show what is still missing to read again what Charter holds.'],
    ['it was stopped', several, runOf(several, 0, 'succeeded', answered('succeeded'), 'stopped'),
      `foundation stays registered; nothing is removed here. testing and writing were not sent. ${FORCE} To go on, look at what is still missing and agree again.`,
      `${F} Stopped as you asked. 1 of 3 packs registered, 2 not sent. To go on, look at what is still missing and agree again.`],
  ];
  for (const [when, list, run, lead, said] of ends) {
    it(`ends by saying that it was not sent, when ${when}`, () => {
      expect(runLead(list, run, false, 'acme')).toBe(`${lead} ${NOT_SENT}`);
      expect(runAnnouncement(list, run, false, 'acme')).toBe(`${said} ${NOT_SENT}`);
    });
  }

  it('says that it can be sent again, and how, once all its refusal named is held', () => {
    const again = 'acme was not sent. Its form is still filled in. Charter now holds the packs its refusal named. Press Register to send acme again.';
    const resend = sendAgain({ name: 'acme', dryRun: false, replaces: false });
    expect(runLead(one, runOf(one, 1, 'succeeded', answered('succeeded'), 'completed'), false, 'acme', resend)).toBe(`Charter holds testing and every pack the index says it builds on. ${again}`);
    expect(listLead(own(['testing'], [held('testing')]), true, 'acme', resend)).toBe(`Charter holds testing. There is nothing to agree to. ${again}`);
    expect(sendAgain({ name: 'acme', dryRun: false, replaces: true })).toBe('Press Replace held pack to send acme again.');
    expect(sendAgain({ name: 'acme', dryRun: true, replaces: true })).toBe('Press Preview (dry run) to try acme again.');
  });

  it('does not say what a wanted pack that was held before builds on', () => {
    const list = own(['testing', 'writing'], [held('testing')]);
    expect(runLead(list, runOf(list, 1, 'succeeded', answered('succeeded'), 'completed'), false, 'acme')).toBe(`Charter holds testing and writing. ${NOT_SENT}`);
  });

  it('labels the help below its refusal', () => {
    expect(showNeedsLabel(['testing'])).toBe('Show what testing needs');
    expect(showNeedsLabel(['testing', 'writing'])).toBe('Show what these 2 packs need');
    expect(showNeedsNote('acme', 1)).toBe('Charter has not said which version of it is asked for. Nothing is sent yet, and your form stays filled in: send acme again once the missing packs are held.');
    expect(showNeedsNote('acme', 2)).toBe('Charter has not said which versions of them are asked for. Nothing is sent yet, and your form stays filled in: send acme again once the missing packs are held.');
  });
});
