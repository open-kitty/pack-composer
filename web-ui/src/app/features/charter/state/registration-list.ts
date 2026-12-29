import type { IndexPack, PackSource, RegistrationPrecondition } from '../data-access/charter.models';
import { matchHeld, type HeldMatch, type HeldPack } from './held-match';
import type { RegistrationRequest } from './registration-follow';

/** What agreeing to the list does with one pack. What is sent and under which precondition is one value. */
export type ListAction =
  | { kind: 'leave' }
  | { kind: 'create'; precondition: { ifNoneMatch: '*' } }
  | { kind: 'replace'; precondition: { ifMatch: string }; revision: string }
  | { kind: 'none' } // held nowhere and in no index
  | { kind: 'taken' } // another pack holds the id it would be registered under
  | { kind: 'blocked'; reason: string }; // the wanted pack is held, its revision could not be read

/**
 * The one place that says whether Charter holds a pack and what is asked for
 * it: only `leave` means that it is held and left alone. It goes by what is
 * held, never by a version. `sendHeld` is for the wanted pack, which is sent
 * although it is held: it replaces the same pack under its own id at the
 * revision shown. Another pack under its id is never replaced, so nothing is
 * sent for it: it could only fail.
 */
export function actionFor(match: HeldMatch, sendHeld: boolean, inIndex: boolean): ListAction {
  const held = match.kind === 'same' || (match.kind !== 'none' && match.elsewhere.length > 0);
  if (held && !sendHeld) return { kind: 'leave' };
  if (!inIndex) return { kind: 'none' };
  if (match.kind === 'other') return { kind: 'taken' };
  if (match.kind !== 'same') return { kind: 'create', precondition: { ifNoneMatch: '*' } };
  const { revision, unreadable } = match.held;
  if (revision) return { kind: 'replace', precondition: { ifMatch: `"${revision}"` }, revision };
  return { kind: 'blocked', reason: `The revision of the held pack could not be read${unreadable ? `: ${unreadable}` : ''}` };
}

/** A pack of the list: an entry of the index, or a pack that is in no index. */
export interface ReachedPack {
  /** Its descriptor id, else its name. */
  readonly key: string;
  readonly descriptorId: string | null;
  readonly name: string | null;
  readonly pack: IndexPack | null;
  /** The packs reached whose index entry names this one, with the range each asks for. */
  readonly askedBy: readonly { name: string; range?: string }[];
}

/** The index's pack a dependency means: by descriptor id; where one of the two gives none, by name. */
function inIndex(index: readonly IndexPack[], id: string | undefined, name: string | undefined): IndexPack | undefined {
  const byId = index.find((p) => !!id && p.descriptor_pack_id === id);
  if (byId) return byId;
  const byName = index.find((p) => p.name === name && !(id && p.descriptor_pack_id));
  // An odd index may list a descriptor id twice: the first entry stands for both.
  return byName?.descriptor_pack_id ? index.find((p) => p.descriptor_pack_id === byName.descriptor_pack_id) : byName;
}

/** What an index entry says the pack builds on, each looked up in the index. */
function asksOf(pack: IndexPack, index: readonly IndexPack[]) {
  return (pack.depends_on ?? []).flatMap(({ descriptor_pack_id: id, name, range }) => {
    const found = inIndex(index, id, name);
    const key = found ? keyOf(found) : id || name;
    return key ? [{ key, found, id, name, range }] : [];
  });
}

/** What a pack of the index is told from others by: its descriptor id, else its name. */
export function keyOf(pack: IndexPack): string {
  return pack.descriptor_pack_id || pack.name;
}

/**
 * The wanted packs and those of the index they build on: `depends_on` followed
 * from pack to pack, until one that is left alone because Charter holds it. No
 * version is compared, and nothing is put in order.
 *
 * Whether the page may do this is an open question to the Architect: Q-6 says
 * "Do not reproduce composition or resolution logic in the frontend", and
 * following `depends_on` from pack to pack is a step the index does not take.
 * If the answer is no, this function goes, the person adds the packs by hand,
 * and the count on the button that opens the list goes with it: how many others
 * are missing is known only from here. Nothing else follows `depends_on`.
 */
export function followed(wanted: readonly IndexPack[], index: readonly IndexPack[], leftAlone: (pack: IndexPack) => boolean): ReadonlySet<IndexPack> {
  const packs = new Set(wanted);
  // The loop also visits what is added while it runs, each pack once: it ends whatever the index says.
  for (const pack of packs) {
    if (leftAlone(pack)) continue;
    for (const { found } of asksOf(pack, index)) if (found) packs.add(found);
  }
  return packs;
}

/**
 * These packs, each once and in the order of the index, with who asks for each.
 * A pack in no index stands before the first that asks for it; what a pack that
 * is left alone asks for is not looked for.
 */
export function packsReached(packs: ReadonlySet<IndexPack>, index: readonly IndexPack[], leftAlone: (pack: IndexPack) => boolean): readonly ReachedPack[] {
  const asking = [...packs].filter((pack) => !leftAlone(pack));
  const inNoIndex = new Set(asking.flatMap((pack) => asksOf(pack, index).flatMap(({ key, found }) => (found ? [] : [key]))));

  const reached: Omit<ReachedPack, 'askedBy'>[] = [];
  const askedBy = new Map<string, { name: string; range?: string }[]>();
  for (const pack of index.filter((p) => packs.has(p))) {
    for (const { key, id, name, range } of asksOf(pack, index)) {
      if (inNoIndex.delete(key)) reached.push({ key, descriptorId: id || null, name: name || null, pack: null });
      askedBy.set(key, [...(askedBy.get(key) ?? []), { name: pack.name, range }]);
    }
    reached.push({ key: keyOf(pack), descriptorId: pack.descriptor_pack_id || null, name: pack.name, pack });
  }
  return reached.map((r) => ({ ...r, askedBy: askedBy.get(r.key) ?? [] }));
}

/** What Charter holds of one pack of the list. */
export interface EntryHoldings {
  readonly match: HeldMatch;
  /** What Charter holds of this same pack, under each id that holds it. */
  readonly heldAs: readonly { packId: string; held: HeldPack }[];
}

export interface ListEntry extends EntryHoldings {
  /** Descriptor id, else name. */
  readonly key: string;
  readonly descriptorId: string | null;
  /** The index's entry; null when the pack is not in this index. */
  readonly pack: IndexPack | null;
  readonly name: string | null;
  readonly askedBy: ReachedPack['askedBy'];
  readonly wanted: boolean;
  readonly action: ListAction;
  /** Where the archive is; null when the index names no address for archives. */
  readonly url: string | null;
  /** There was no answer about it earlier, and none since. */
  readonly unanswered: boolean;
}

export interface RegistrationList {
  readonly entries: readonly ListEntry[];
  readonly toSend: number;
  /** Packs that are neither held nor wanted, in the index or not. */
  readonly othersMissing: number;
  /** The ids another pack holds that packs of the list would be registered under, each once. */
  readonly takenIds: readonly string[];
  /** Why it cannot be agreed to; never because a held version does not fit. */
  readonly blocked: string | null;
  /** What is sent when the wanted pack is asked for alone, whatever stands in the way of the others; null where it cannot be, or several are wanted. */
  readonly alone: AgreedPack | null;
}

/** An entry of the index, or a descriptor id or name to find one by. */
export type WantedPack = IndexPack | string;

export interface ListInput {
  readonly wanted: readonly WantedPack[];
  readonly index: readonly IndexPack[];
  readonly held: ReadonlyMap<string, HeldPack>;
  readonly assetBaseUrl: string | null;
  /** After a run, or for one's own pack: a wanted pack that is held is left alone. */
  readonly keepHeld?: boolean;
  /** Keys of the packs that there was no answer about. */
  readonly unanswered?: ReadonlySet<string>;
}

/** What Charter holds of the same pack, first under its own name. Another pack under its name is not among it. */
function heldAs(match: HeldMatch, held: ReadonlyMap<string, HeldPack>): ListEntry['heldAs'] {
  const own = match.kind === 'same' ? [{ packId: match.held.pack.packId, held: match.held }] : [];
  const others = match.kind === 'none' ? [] : match.elsewhere;
  return [...own, ...others.flatMap((packId) => (held.has(packId) ? [{ packId, held: held.get(packId)! }] : []))];
}

/** What Charter holds of a pack of the list. */
export function holdingsOf({ name, descriptorId }: Pick<ListEntry, 'name' | 'descriptorId'>, held: ReadonlyMap<string, HeldPack>): EntryHoldings {
  const match = matchHeld({ name, descriptor_pack_id: descriptorId }, held);
  return { match, heldAs: heldAs(match, held) };
}

/** The entry that is wanted. One the index does not have any more, since it was read again, is the same entry of the new one, else that of the same pack. */
function wantedEntry(wanted: WantedPack, index: readonly IndexPack[]): IndexPack | undefined {
  if (typeof wanted === 'string') return inIndex(index, wanted, undefined) ?? inIndex(index, undefined, wanted);
  if (index.includes(wanted)) return wanted;
  const text = JSON.stringify(wanted);
  return index.find((p) => JSON.stringify(p) === text) ?? wantedEntry(keyOf(wanted), index);
}

/** Why the list cannot be agreed to while other packs hold these ids; null where there is none. */
function whileTaken(ids: readonly string[]): string | null {
  if (!ids.length) return null;
  return `This list cannot be agreed to while ${ids.length === 1 ? 'another pack holds the id' : 'other packs hold these ids:'} ${ids.join(', ')}.`;
}

/**
 * What would be registered for the wanted packs, in the order of the index,
 * beside what Charter holds. A wanted id that is not in the index is passed over.
 */
export function registrationList({ wanted, index: published, held, assetBaseUrl, keepHeld, unanswered }: ListInput): RegistrationList {
  const wantedPacks = new Set(wanted.flatMap((w) => wantedEntry(w, published) ?? []));
  // Where an odd index lists a wanted pack twice, the wanted entry stands for both.
  const keys = new Set([...wantedPacks].map(keyOf));
  const index = published.filter((p) => wantedPacks.has(p) || !keys.has(keyOf(p)));
  const sendHeld = (pack: IndexPack) => wantedPacks.has(pack) && !keepHeld;
  const leftAlone = (pack: IndexPack) => actionFor(matchHeld(pack, held), sendHeld(pack), true).kind === 'leave';

  const entries = packsReached(followed([...wantedPacks], index, leftAlone), index, leftAlone).map(({ key, descriptorId, name, pack, askedBy }): ListEntry => {
    const holdings = holdingsOf({ name, descriptorId }, held);
    return {
      ...holdings,
      key,
      descriptorId,
      pack,
      name,
      askedBy,
      wanted: !!pack && wantedPacks.has(pack),
      action: actionFor(holdings.match, !!pack && sendHeld(pack), !!pack),
      url: pack && assetBaseUrl ? `${assetBaseUrl}/${pack.asset}` : null,
      unanswered: unanswered?.has(key) ?? false,
    };
  });

  const sent = entries.filter((e) => e.action.kind === 'create' || e.action.kind === 'replace');
  const takenIds = [...new Set(entries.flatMap((e) => (e.action.kind === 'taken' && e.name ? [e.name] : [])))];
  const unread = entries.map((e) => e.action).find((a) => a.kind === 'blocked');
  const other = unread?.reason ?? (sent.some((e) => !e.url) ? 'The index names no address for its archives' : null);
  const wantedEntries = entries.filter((e) => e.wanted);
  return {
    entries,
    toSend: sent.length,
    othersMissing: entries.filter((e) => !e.wanted && e.action.kind !== 'leave').length,
    takenIds,
    blocked: [whileTaken(takenIds), other].filter((reason) => reason).join(' ') || null,
    alone: wantedEntries.length === 1 ? agreedPack(wantedEntries[0]) : null,
  };
}

/** One registration the person agreed to, with everything that is sent for it. */
export interface AgreedPack {
  readonly key: string;
  readonly name: string;
  readonly request: RegistrationRequest;
  readonly precondition: RegistrationPrecondition;
}

/** What is sent for this pack of the list; null where nothing is. */
function agreedPack({ key, pack, url, action }: ListEntry): AgreedPack | null {
  if (!pack || !url || (action.kind !== 'create' && action.kind !== 'replace')) return null;
  const source: PackSource = { kind: 'https_archive', packId: pack.name, url, sha256: pack.sha256 };
  return { key, name: pack.name, request: { via: 'source', source, dryRun: false }, precondition: action.precondition };
}

/** What is sent when the person agrees, in order; nothing when the list cannot be agreed to. */
export function agreed(list: RegistrationList): readonly AgreedPack[] {
  return list.blocked ? [] : list.entries.flatMap((entry) => agreedPack(entry) ?? []);
}
