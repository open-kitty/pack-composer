import { isBlank } from '../../../ui';
import type { PackRegistrationResult, Problem } from '../data-access/charter.models';
import type { ListEntry, OwnPackToSend, RegistrationList, RegistrationRun, RunPack } from '../state/registration.state';

/*
 * What the page says about a list and its run: pure functions, so that the
 * heading, the text below it and the announcement cannot tell different stories.
 * `own` is the name of the refused pack of the person's own a list was opened for,
 * `toSend` how to send it again (`sendAgain`), once it can be.
 */

/** "a", "a and b", "a, b and c". */
export function namesOf(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The sentence on what registering does not do, before a run and after one that ended early. */
export const NOT_IN_FORCE = 'Registering puts a new pack in force nowhere; an activation does.';
/** The same beside the next steps. */
export const NOTHING_IN_FORCE = 'Registering puts nothing in force; an activation does.';

/** What stands above Charter's notices on what a registration changes for force. */
export const FORCE_NOTICES = 'What this changes for force';

/** Whether these notices name an activation whose in-force set changed. */
export function affectsActivation(notices: Readonly<Record<string, unknown>> | undefined): boolean {
  const affected = notices?.['activationsAffected'];
  return Array.isArray(affected) && affected.length > 0;
}

/** A pack that was registered, or may have been, as far as it matters for what is in force. */
export interface RegisteredPack {
  readonly name: string;
  readonly replaced: boolean;
  readonly notices?: Readonly<Record<string, unknown>>;
}

/**
 * What registering these packs did to what is in force: `otherwise`, unless one
 * replaced a held pack or Charter names an activation that is affected.
 */
export function forceSentence(packs: readonly RegisteredPack[], otherwise: string): string {
  const changed = packs.filter((p) => p.replaced || affectsActivation(p.notices));
  if (!changed.length) return otherwise;
  const see = changed.some((p) => !isBlank(p.notices)) ? ` See “${FORCE_NOTICES}”.` : '';
  return `Activations that use ${namesOf(changed.map((p) => p.name))} may have changed.${see}`;
}

/** The packs a run registered, or may have; a replacement without an answer may have been done. */
export function registeredPacks(run: RegistrationRun): RegisteredPack[] {
  return run.packs.flatMap((pack) => {
    const { name, precondition } = pack.agreed;
    if (pack.state === 'noAnswer') return [{ name, replaced: 'ifMatch' in precondition }];
    const result = resultOf(pack);
    return pack.state === 'succeeded' ? [{ name, replaced: result?.outcome === 'replaced', notices: result?.notices }] : [];
  });
}

function itOrThem(names: readonly string[]): string {
  return names.length === 1 ? 'it' : 'them';
}

export function counted(n: number): string {
  return `${n} ${n === 1 ? 'pack' : 'packs'}`;
}

/** The packs the list was opened for. */
export function wantedNames(list: RegistrationList): string[] {
  return list.entries.filter((e) => e.wanted).map((e) => e.name ?? e.key);
}

/** The other ids under which Charter holds a pack that is to be registered new; it refuses a descriptor id under a second one. */
export function heldElsewhere(entry: ListEntry): readonly string[] {
  const { action, match } = entry;
  return (action.kind === 'create' || action.kind === 'taken') && match.kind !== 'none' ? match.elsewhere : [];
}

/** What the person can do where another pack's hold on an id keeps the list from being agreed to. */
export function removalHelp(list: RegistrationList): string | null {
  const taken = list.takenIds.length;
  if (!taken) return null;
  return `The other ${taken === 1 ? 'pack' : 'packs'} can be removed through Charter's API, not here, if Charter allows it. The README says how, under "Registering packs".`;
}

/** How many packs the list is there to send, also those that cannot be sent while another pack holds their id. */
export function stillToSend(list: RegistrationList): number {
  return list.toSend + list.entries.filter((e) => e.action.kind === 'taken').length;
}

/** The entry that takes the place of a held pack, if there is one: only ever a wanted pack. */
export function replacement(list: RegistrationList): ListEntry | undefined {
  return list.entries.find((e) => e.action.kind === 'replace' || e.action.kind === 'blocked');
}

/** Whether all that was wanted is held, so that there is nothing to agree to. */
export function nothingLeft(list: RegistrationList): boolean {
  return list.toSend === 0 && !list.blocked;
}

export function listHeading(list: RegistrationList): string {
  if (nothingLeft(list)) return 'Nothing is left to send';
  // Only what would be sent: another wanted pack may be held by now.
  const wanted = list.entries.filter((e) => e.wanted && e.action.kind !== 'leave');
  const names = wanted.map((e) => e.name ?? e.key);
  if (list.othersMissing) {
    // Not each of several wanted packs need be the one that builds on a missing one.
    if (names.length > 1) return `${counted(stillToSend(list))} are still to be registered`;
    return `${names[0]} builds on ${list.othersMissing === 1 ? 'a pack' : 'packs'} Charter does not hold`;
  }
  const replaced = replacement(list);
  if (replaced?.unanswered) return `It is not known whether ${replaced.name} was replaced`;
  return `${namesOf(names)} ${names.length > 1 ? 'are' : 'is'} still to be ${replaced ? 'replaced' : 'registered'}`;
}

/** What a list for a pack of the person's own cannot say: Charter's refusal names no version. Who asks is not said: it may be another pack that the own one builds on. */
function versionNotSaid(list: RegistrationList, own: string): string {
  const wanted = list.entries.filter((e) => e.wanted);
  const offers = wanted.length === 1 ? wanted[0].pack?.version : namesOf(wanted.map((e) => `${e.name} ${e.pack?.version}`));
  return `${own} itself is not among them. Charter has not said which ${wanted.length === 1 ? 'version' : 'versions'} of ${namesOf(wantedNames(list))} ${wanted.length === 1 ? 'is' : 'are'} asked for; the index offers ${offers}.`;
}

/** Which button of its form sends the refused pack of the person's own again. */
export function sendAgain({ name, dryRun, replaces }: OwnPackToSend): string {
  if (dryRun) return `Press Preview (dry run) to try ${name} again.`;
  return `Press ${replaces ? 'Replace held pack' : 'Register'} to send ${name} again.`;
}

/**
 * How a pack of the person's own stands when the list or run for it is done:
 * nothing but its own button sends it. `again` says which, once Charter holds
 * every pack its refusal named.
 */
function ownNotSent(own: string | null, again: string | null = null): string[] {
  if (!own) return [];
  const stands = `${own} was not sent. Its form is still filled in`;
  return [again ? `${stands}. Charter now holds the packs its refusal named. ${again}` : `${stands}: send it once the missing packs are held.`];
}

export function listLead(list: RegistrationList, again: boolean, own: string | null = null, toSend: string | null = null): string {
  if (nothingLeft(list)) {
    return [`Charter holds ${namesOf(wantedNames(list))}. There is nothing to agree to.`, ...ownNotSent(own, toSend)].join(' ');
  }
  return [
    ...(list.othersMissing ? ['Charter refuses a pack while a pack it builds on is not held.'] : []),
    'These are the packs the index names, in the order it publishes them.',
    ...(own ? [versionNotSaid(list, own)] : []),
    again ? 'The list is made from what Charter holds now. Nothing of it has been sent yet.' : 'Nothing has been sent yet.',
  ].join(' ');
}

/** The words of the button that agrees to the list; it says the same while it is disabled. */
export function agreeLabel(list: RegistrationList): string {
  const replaced = replacement(list)?.name;
  const created = list.entries.filter((e) => e.action.kind === 'create' || e.action.kind === 'taken');
  if (replaced) return created.length ? `Register ${counted(created.length)} and replace ${replaced}` : `Replace ${replaced}`;
  return created.length === 1 ? `Register ${created[0].name}` : `Register these ${created.length} packs`;
}

/** The pack sent last. */
export function packInHand(run: RegistrationRun): RunPack {
  return run.packs[run.at];
}

/** Charter's problem about a pack of a run: its answer to a request, or in the status of the registration. */
export function problemOf({ inHand }: RunPack): Problem | null {
  const result = inHand?.result;
  if (result?.kind === 'refused') return result.problem;
  return (result?.kind === 'ok' && result.data.problem) || null;
}

/** What Charter registered for a pack of a run, once it succeeded. */
export function resultOf(pack: RunPack | null): PackRegistrationResult | undefined {
  const result = pack?.inHand?.result;
  return result?.kind === 'ok' ? result.data.result : undefined;
}

const namesIn = (run: RegistrationRun, state: RunPack['state']) => run.packs.filter((p) => p.state === state).map((p) => p.agreed.name);

/** "2 of 5 packs registered"; null where that would be "0" although the pack in hand may be registered. */
function registeredCount(run: RegistrationRun): string | null {
  const registered = namesIn(run, 'succeeded').length;
  return registered || run.end !== 'noAnswer' ? `${registered} of ${counted(run.packs.length)} registered` : null;
}

function allRegistered(run: RegistrationRun): string {
  if (run.packs.length === 1) return `${run.packs[0].agreed.name} is registered`;
  return run.packs.length === 2 ? 'Both packs are registered' : `All ${run.packs.length} packs are registered`;
}

export function runHeading(run: RegistrationRun): string {
  const { name } = packInHand(run).agreed;
  const count = registeredCount(run);
  switch (run.end) {
    case null:
      return `Registering ${counted(run.packs.length)}: ${run.at + 1} of ${run.packs.length}, ${name}`;
    case 'completed':
      return allRegistered(run);
    case 'refused':
      return `Stopped at ${name}: ${count}`;
    case 'noAnswer':
      return `No answer about ${name}${count ? `: ${count}` : ''}`;
    case 'stopped':
      return `Stopped after ${name}: ${count}`;
  }
}

/** Why there is no answer about the pack in hand, as far as the page knows. */
export function noAnswerReason({ agreed: { name }, inHand }: RunPack): string {
  const result = inHand?.result;
  if (!inHand?.end || !result) return `This page lost track of ${name}. Charter may still finish it.`;
  if (!inHand.accepted) {
    return result.kind === 'unavailable'
      ? `The request for ${name} got no answer: ${result.reason.replace(/\.$/, '')}. Charter may still have accepted it.`
      : `Charter's answer does not say whether it accepted ${name}.`;
  }
  switch (result.kind) {
    case 'unavailable':
      return `Charter did not answer 5 status reads in a row; this page stopped following ${name}. Charter may still finish it.`;
    case 'refused':
      return `The status of ${name} could not be read. Charter may still finish it.`;
    default:
      return `This page stopped following ${name} after ten minutes. Charter may still finish it.`;
  }
}

/** What comes next after a run that ended early. */
interface NextStep {
  readonly says: string;
  /** Whether asking for the same packs again may fare better without anybody doing something else first. */
  readonly mayHelp: boolean;
}

/** Charter's codes for a pack that is not held; the index names what a pack depends on, not its parent. */
const MISSING = ['pack_dependency_unknown', 'pack_parent_unresolved'];
/** With these a 5xx stands for something that stays until somebody changes it: a kind of source that is off, a stored pack that cannot be read. */
const LASTING = ['pack_source_unavailable', 'pack_unreadable'];

/** What the person can do after a run that ended early. Each sentence has to hold whatever happened in Charter since the list was made. */
function nextStep(list: RegistrationList, run: RegistrationRun): NextStep {
  if (run.end === 'noAnswer') return { says: 'Show what is still missing to read again what Charter holds.', mayHelp: true };
  const goOn = 'To go on, look at what is still missing and agree again.';
  const pack = packInHand(run);
  const problem = problemOf(pack);
  const { name, precondition } = pack.agreed;
  if (run.end !== 'refused' || !problem) return { says: goOn, mayHelp: true };

  if (problem.status === 412) {
    const what = 'ifMatch' in precondition ? `${name} was changed or removed in Charter` : `A pack was registered as ${name}`;
    return { says: `${what} after the list was made, and was not replaced. ${goOn}`, mayHelp: true };
  }
  if (problem.retryable || (problem.status >= 500 && !LASTING.includes(problem.code ?? ''))) return { says: goOn, mayHelp: true };

  const faults = (problem.violations?.length ? problem.violations : [problem]).map((f) => f.code ?? '');
  if (faults.includes('pack_dependency_out_of_range')) {
    return {
      says: 'Charter holds a pack that does not fit, and a list leaves it as it is: asking again helps only once that pack has changed or was removed. The README says what can be done, under "Registering packs".',
      mayHelp: false,
    };
  }
  const inNoIndex = list.entries.filter((e) => e.action.kind === 'none' && e.askedBy.some((a) => a.name === name)).map((e) => e.name ?? e.key);
  if (faults.includes('pack_dependency_unknown') && inNoIndex.length) {
    return {
      says: `${name} builds on ${namesOf(inNoIndex)}, which ${inNoIndex.length === 1 ? 'is' : 'are'} not in this index; asking again does not add ${itOrThem(inNoIndex)}.`,
      mayHelp: false,
    };
  }
  if (faults.every((code) => MISSING.includes(code))) {
    return {
      says: `A pack that ${name} builds on was not held. Look at what is still missing, and agree again if the list would register it.`,
      mayHelp: faults.includes('pack_dependency_unknown'),
    };
  }
  if (problem.code === 'registration_conflict') {
    return {
      says: 'Look at what is still missing: a pack that Charter holds under another id by now is left out of the list. Otherwise asking again helps only once what Charter names below has changed.',
      mayHelp: true,
    };
  }
  return { says: 'Asking again helps only once what Charter names below has changed.', mayHelp: false };
}

/** Whether the same list can fare better when it is agreed to again; false where Charter refused for a reason that asking does not change. */
export function askingAgainMayHelp(list: RegistrationList, run: RegistrationRun): boolean {
  return nextStep(list, run).mayHelp;
}

export function runLead(list: RegistrationList, run: RegistrationRun, stopAsked: boolean, own: string | null = null, toSend: string | null = null): string {
  if (run.end === null) {
    const next = !stopAsked && run.at + 1 < run.packs.length ? 'The next pack is sent when Charter says this one succeeded. ' : '';
    return `${next}Leaving this page ends it; Charter finishes the pack it has accepted. The index table still shows what was held before; it is read again at the end.`;
  }
  if (run.end === 'completed') {
    const wanted = wantedNames(list);
    // Of a wanted pack that was held before, the list does not say what it builds on.
    const others = list.entries.some((e) => e.action.kind === 'none' || (e.wanted && e.action.kind === 'leave')) ? '' : ` and every pack the index says ${wanted.length === 1 ? 'it builds' : 'they build'} on`;
    return [`Charter holds ${namesOf(wanted)}${others}.`, ...ownNotSent(own, toSend)].join(' ');
  }
  const registered = namesIn(run, 'succeeded');
  const notSent = namesIn(run, 'notSent');
  const unknown = namesIn(run, 'noAnswer');
  return [
    ...(registered.length ? [`${namesOf(registered)} ${registered.length === 1 ? 'stays' : 'stay'} registered; nothing is removed here.`] : []),
    ...unknown.map((name) => `${name} may or may not be${registered.length ? '' : ' registered'}.`),
    ...(registered.length || unknown.length ? [] : ['This run registered no pack.']),
    ...(notSent.length ? [`${namesOf(notSent)} ${notSent.length === 1 ? 'was' : 'were'} not sent.`] : []),
    `${forceSentence(registeredPacks(run), NOT_IN_FORCE)} Nothing is sent again by itself.`,
    nextStep(list, run).says,
    ...ownNotSent(own, toSend),
  ].join(' ');
}

/** The run in one sentence at a time, for a screen reader: at its start, after each pack, when a stop is asked for, and at its end. */
export function runAnnouncement(list: RegistrationList, run: RegistrationRun, stopAsked: boolean, own: string | null = null): string {
  const total = run.packs.length;
  const pack = packInHand(run);
  const { name } = pack.agreed;
  const place = `${run.at + 1} of ${total}`;
  if (run.end === null) {
    if (stopAsked) return stopping(run);
    return run.at === 0 ? `Registering ${counted(total)}, one after the other, starting with ${name}.` : `${run.packs[run.at - 1].agreed.name} is registered, ${run.at} of ${total}.`;
  }
  if (run.end === 'completed') {
    const wanted = wantedNames(list);
    return [`${total > 1 ? `${name} is registered, ${place}. ` : ''}${allRegistered(run)}. Browse ${namesOf(wanted)}, or create an activation with ${itOrThem(wanted)}.`, ...ownNotSent(own)].join(' ');
  }
  const why = {
    refused: `Charter refused ${name}, ${place}: ${problemOf(pack)?.title ?? 'no reason given'}.`,
    noAnswer: `No answer about ${name}, ${place}. ${noAnswerReason(pack)}`,
    stopped: `${name} is registered, ${place}. Stopped as you asked.`,
  }[run.end];
  const notSent = namesIn(run, 'notSent').length;
  const counts = [registeredCount(run), notSent ? `${notSent} not sent` : null].filter((c) => c);
  return [why, ...(counts.length ? [`${counts.join(', ')}.`] : []), nextStep(list, run).says, ...ownNotSent(own)].join(' ');
}

export function stopping(run: RegistrationRun): string {
  return `Stopping after ${packInHand(run).agreed.name}: no other pack is sent.`;
}

/** The words of the button below a refusal that opens the list for these packs. */
export function showNeedsLabel(names: readonly string[]): string {
  return names.length === 1 ? `Show what ${names[0]} needs` : `Show what these ${names.length} packs need`;
}

/** What stands beside that button, for the pack of the person's own that was refused. */
export function showNeedsNote(own: string, count: number): string {
  const which = count === 1 ? 'version of it is' : 'versions of them are';
  return `Charter has not said which ${which} asked for. Nothing is sent yet, and your form stays filled in: send ${own} again once the missing packs are held.`;
}
