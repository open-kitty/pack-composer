import type { Pack } from '../data-access/charter.models';

/** What Charter holds under one pack id, with the revision the page read for it. */
export interface HeldPack {
  /**
   * From GET /packs/{id}, the same read as the revision; from the offering when
   * that read failed. A pack the offering names only as the root of a refused
   * closure then has its id alone.
   */
  readonly pack: Pick<Pack, 'packId'> & Partial<Pick<Pack, 'descriptorPackId' | 'version' | 'registrationState'>>;
  /** The stored revision, from GET /packs/{id}; null when it could not be read. */
  readonly revision: string | null;
  /** Why the revision could not be read: Charter's detail or title, or why it did not answer. */
  readonly unreadable?: string;
  /** Set when Charter refuses the closure that starts from this pack: its detail, else its code. */
  readonly refusedClosure?: string;
}

/**
 * What Charter holds against one index entry. A pack is the same one when id
 * and descriptor id agree; `elsewhere` names the other ids that hold the
 * entry's descriptor id.
 */
export type HeldMatch =
  | { kind: 'same'; held: HeldPack; compared: boolean; elsewhere: readonly string[] }
  | { kind: 'other'; held: HeldPack; elsewhere: readonly string[] }
  | { kind: 'elsewhere'; elsewhere: readonly string[] }
  | { kind: 'none' };

/**
 * Matches a pack the index names, by an entry of its own or in a `depends_on`,
 * against the holdings; when either side lacks a descriptor id, by pack id only.
 * So an entry without a descriptor id is not found under another pack id, even
 * where a dependency gives the id: it may be offered as new, and Charter refuses it.
 */
export function matchHeld(entry: { name: string | null; descriptor_pack_id?: string | null }, held: ReadonlyMap<string, HeldPack>): HeldMatch {
  const identity = entry.descriptor_pack_id;
  const h = entry.name ? held.get(entry.name) : undefined;
  const elsewhere = identity
    ? [...held].filter(([id, other]) => id !== entry.name && other.pack.descriptorPackId === identity).map(([id]) => id)
    : [];
  if (!h) return elsewhere.length ? { kind: 'elsewhere', elsewhere } : { kind: 'none' };
  const compared = !!(identity && h.pack.descriptorPackId);
  return compared && h.pack.descriptorPackId !== identity
    ? { kind: 'other', held: h, elsewhere }
    : { kind: 'same', held: h, compared, elsewhere };
}
