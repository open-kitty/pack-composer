import { DestroyRef, Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, exhaustMap, map, switchMap, tap } from 'rxjs';

import { CharterPort } from '../data-access/charter-port';
import type { IndexPack, OfferingPack, Problem, RegistrationPrecondition } from '../data-access/charter.models';
import { ok, unavailable } from '../data-access/result';
import { charterResource, type CharterView } from './charter-view';
import { matchHeld, type HeldMatch, type HeldPack } from './held-match';
import { followRegistration, packIdOf, problemIn, registrationLabel, type RegistrationInHand, type RegistrationRequest } from './registration-follow';
import { actionFor, agreed, holdingsOf, keyOf, registrationList, type AgreedPack, type EntryHoldings, type RegistrationList, type WantedPack } from './registration-list';
import { registrationRun, type RegistrationRun, type RunPackState } from './registration-run';
import { unheldPacks, type UnheldPack } from './unheld-packs';

export type { HeldMatch, HeldPack } from './held-match';
export { keyOf, type EntryHoldings, type ListEntry, type RegistrationList } from './registration-list';
export type { RegistrationRun, RunPack } from './registration-run';
export { registrationLabel, type RegistrationInHand, type RegistrationRequest } from './registration-follow';

/**
 * The precondition a registration of this pack id names, from what the page
 * shows Charter holds: replace only at the revision read, or create only if
 * none is held. Null when the pack is held but its revision could not be read:
 * then nothing is sent. `matchHeld` looks up the same id, so a row of the index
 * says what is sent from it, also where another pack holds the id.
 */
export function preconditionFor(packId: string, held: ReadonlyMap<string, HeldPack>): RegistrationPrecondition | null {
  const h = held.get(packId);
  if (!h) return { ifNoneMatch: '*' };
  return h.revision ? { ifMatch: `"${h.revision}"` } : null;
}

/** A pack of the person's own that Charter refused. */
interface OwnPack {
  readonly name: string;
  readonly problem: Problem;
}

/** A pack of the person's own that can be sent again, as its button will. */
export interface OwnPackToSend {
  readonly name: string;
  /** What was refused was a preview. */
  readonly dryRun: boolean;
  /** Charter holds a pack under its id. */
  readonly replaces: boolean;
}

/** What the page knows of a single registration and Charter does not say. */
interface SentAs extends Pick<RegistrationInHand, 'own'> {
  /** The entry of the index it was asked from, see `keyOf`; an index may give one name to two. */
  readonly key?: string;
}

/** What the list was opened for. Each opening has a value of its own. */
interface ListAsked {
  readonly wanted: readonly WantedPack[];
  /** The refused pack of the person's own, by name. */
  readonly own: string | null;
  /** A wanted pack that is held by now is left as it is. */
  readonly keepHeld: boolean;
  /** It was asked for after a run. */
  readonly again: boolean;
}

type Opened =
  | { readonly kind: 'list'; readonly asked: ListAsked }
  | { readonly kind: 'run'; readonly asked: ListAsked; readonly list: RegistrationList; readonly run: RegistrationRun };

/** The open list as it stands, and whether it came out different since it was first shown. */
interface ListStanding {
  readonly asked: ListAsked;
  readonly list: RegistrationList | null;
  readonly text: string | null;
  readonly changed: boolean;
}

/** Why the list cannot be agreed to: what it is made from is not known, or not known any more. */
export interface UnreadSource {
  readonly reason: string;
  /** Whether reading it failed, so that the person may ask to read it again. */
  readonly failed: boolean;
}

function unreadSource(what: string, view: CharterView<unknown>): UnreadSource | null {
  if (view.refreshing) return { reason: `${what} is being read again.`, failed: false };
  switch (view.status) {
    case 'loading':
      return { reason: `${what} is being read.`, failed: false };
    case 'refused':
      return { reason: `${what} could not be read; it was refused: ${view.problem?.detail || view.problem?.title}`, failed: true };
    case 'unavailable':
      return { reason: `${what} could not be read: ${view.problem?.detail || view.reason}`, failed: true };
    default:
      return null;
  }
}

/**
 * Registering packs through Charter: Open Packs' index for discovery, the
 * offering for what Charter already holds, and the one thing in hand: a single
 * registration, followed from 202 to its end; a list of packs to agree to; or
 * the run that registers them. Nothing is kept of earlier registrations: that
 * history is Charter's to offer.
 */
@Injectable()
export class RegistrationState {
  private readonly port = inject(CharterPort);
  private readonly requests = new Subject<{ request: RegistrationRequest; precondition: RegistrationPrecondition } & SentAs>();

  private readonly runs = new Subject<{ asked: ListAsked; list: RegistrationList; packs: readonly AgreedPack[] }>();

  readonly index = charterResource({
    params: () => true,
    load: () => this.port.openPacksIndex(),
    isEmpty: (a) => a.index.packs.length === 0,
  });
  /**
   * What Charter holds: the offering, then the stored revision of each pack it
   * lists and of each refused closure's root, which a replacement names in
   * If-Match. One read, so that reading the offering again
   * reads the revisions again, even when the ids are the same.
   */
  private readonly holdings = charterResource({
    params: () => true,
    load: async () => {
      const offering = await this.port.offering();
      if (offering.kind !== 'ok') return offering;
      // A held pack whose closure Charter refuses is not among the packs, only a closure's root.
      const listed = new Map<string, OfferingPack | undefined>(offering.data.packs.map((p) => [p.packId, p]));
      const closures = new Map<string, string | undefined>();
      for (const c of offering.data.refusedClosures ?? []) {
        if (!c.root) continue;
        closures.set(c.root, c.detail || c.code);
        if (!listed.has(c.root)) listed.set(c.root, undefined);
      }
      const held = await Promise.all(
        [...listed].map(async ([packId, offered]): Promise<[string, HeldPack]> => {
          const stored = await this.port.pack(packId);
          const refusedClosure = closures.get(packId);
          const held: HeldPack =
            stored.kind === 'ok'
              ? { pack: stored.data, revision: stored.data.revision, refusedClosure }
              : {
                  pack: offered ?? { packId },
                  revision: null,
                  unreadable: stored.kind === 'refused' ? stored.problem.detail || stored.problem.title : stored.reason,
                  refusedClosure,
                };
          return [packId, held];
        }),
      );
      return ok(new Map(held));
    },
  });
  /** How reading the holdings stands, for the page to say. */
  readonly holdingsView = this.holdings.view;

  /** The single registration in hand. Under a list for a pack of one's own it is that pack's refusal, shown again once the list is closed. */
  readonly inHand = signal<RegistrationInHand | null>(null);
  /** Charter's refusal of a pack of the person's own, while that is the registration in hand. */
  private readonly ownRefused = computed<OwnPack | null>(() => {
    const inHand = this.inHand();
    const problem = inHand?.own && inHand.end === 'refused' ? problemIn(inHand) : null;
    return inHand && problem ? { name: inHand.packId, problem } : null;
  });
  /**
   * What Charter holds, for what is said beside that refusal: known only from a
   * reading made after it. The refusal itself starts one, so once none is under
   * way, it is in.
   */
  private readonly heldSince = computed(() => (this.holdings.view().refreshing ? null : this.held()));
  /** The packs that refusal says are not held and that are not held now, see `unheldPacks`; none while that is not known. */
  readonly unheld = computed<readonly UnheldPack[]>(() => {
    const own = this.ownRefused();
    const held = this.heldSince();
    return own && held ? unheldPacks(own.problem, this.index.view().data?.index.packs ?? null, held) : [];
  });
  /** The refused pack of the person's own once Charter holds every pack that refusal says is not held; null before, and where it names none. */
  readonly ownToSend = computed<OwnPackToSend | null>(() => {
    const own = this.ownRefused();
    const held = this.heldSince();
    if (!own || !held || this.unheld().length || !unheldPacks(own.problem, null, null).length) return null;
    return { name: own.name, dryRun: !!this.inHand()?.dryRun, replaces: held.has(own.name) };
  });
  /** The list or the run in hand; it stands before a single registration. */
  private readonly opened = signal<Opened | null>(null);
  /** What the page shows: one thing at a time. */
  readonly stage = computed<'none' | 'single' | 'list' | 'run'>(() => this.opened()?.kind ?? (this.inHand() ? 'single' : 'none'));

  /** The run in hand; null before the person agreed. */
  readonly run = computed(() => {
    const opened = this.opened();
    return opened?.kind === 'run' ? opened.run : null;
  });
  /** Whether a run is going, also between two packs. */
  private readonly running = computed(() => this.run()?.end === null);
  /** Whether the person asked the run to stop after the pack in hand. */
  readonly stopAsked = signal(false);
  /** The name of the pack of one's own that the list or run in hand is for. */
  readonly own = computed(() => this.opened()?.asked.own ?? null);
  /** Whether the open list was asked for after a run. */
  readonly again = computed(() => this.opened()?.asked.again ?? false);
  /** The packs of the index that there was no answer about, by key, and what was asked for each; until one succeeds. */
  private readonly noAnswers = signal<ReadonlyMap<string, RegistrationPrecondition>>(new Map());
  /** Keys of those that are still open: a pack that was to be created is not, once Charter is seen to hold it. */
  private readonly unanswered = computed<ReadonlySet<string>>(() => {
    const held = this.held();
    const packs = this.index.view().data?.index.packs ?? [];
    const open = new Map(this.noAnswers());
    for (const p of packs) {
      const asked = open.get(keyOf(p));
      const holds = held && actionFor(matchHeld(p, held), false, true).kind === 'leave';
      if (asked && 'ifNoneMatch' in asked && holds) open.delete(keyOf(p));
    }
    return new Set(open.keys());
  });

  readonly busy = computed(() => this.running() || (this.inHand()?.following ?? false));
  /** A registration can be sent once what Charter holds is known and not being read again, and none is being followed. */
  readonly canSubmit = computed(() => !this.busy() && this.held() !== null && !this.holdings.view().refreshing);

  /** What Charter holds, by pack id, with the revision read; null while that is not known. */
  readonly held = computed<ReadonlyMap<string, HeldPack> | null>(() => {
    const v = this.holdings.view();
    return v.status === 'ready' ? (v.data ?? null) : null;
  });

  /** How the holdings match each index entry; by the entry itself, since an odd index may give one name to two. Null while either is not known. */
  readonly matches = computed<ReadonlyMap<IndexPack, HeldMatch> | null>(() => {
    const held = this.held();
    const index = this.index.view().data;
    return held && index ? new Map(index.index.packs.map((p) => [p, matchHeld(p, held)])) : null;
  });

  /** The list of each index entry, were it opened now; null while the index or what is held is not known. */
  readonly lists = computed<ReadonlyMap<IndexPack, RegistrationList> | null>(() => {
    const packs = this.index.view().data?.index.packs;
    if (!packs) return null;
    const lists = packs.flatMap((p) => {
      const list = this.listFor([p], false);
      return list ? [[p, list] as const] : [];
    });
    return lists.length ? new Map(lists) : null;
  });

  /** What the open list is made from and is not known now, or is being read again. */
  readonly unread = computed(
    () => unreadSource('The Open Packs index', this.index.view()) ?? unreadSource('What Charter holds', this.holdings.view()),
  );

  /**
   * The open list, made anew from every reading. It first appears once nothing
   * is being read, so that a list asked for after a run shows what is held now,
   * and then stays on screen while that is read again.
   */
  private readonly standing = linkedSignal<{ opened: Opened | null; made: RegistrationList | null; reading: boolean }, ListStanding | null>({
    source: () => {
      const opened = this.opened();
      const made = opened?.kind === 'list' ? this.listFor(opened.asked.wanted, opened.asked.keepHeld) : null;
      return { opened, made, reading: this.unread() !== null };
    },
    computation: ({ opened, made, reading }, previous) => {
      if (opened?.kind !== 'list') return null;
      const { asked } = opened;
      const before = previous?.value?.asked === asked ? previous.value : null;
      const text = before?.text ?? null;
      const changed = before?.changed ?? false;
      if (!made || (reading && !text)) return { asked, list: null, text, changed };
      // Compared as text: the list is made anew from every reading, so the object is never the same, and a list is plain data.
      const now = JSON.stringify(made);
      return { asked, list: made, text: now, changed: changed || (text !== null && text !== now) };
    },
  });
  /** The list in hand: as it stands now, or, in a run, as it stood when the person agreed. Null while it cannot be made. */
  readonly list = computed(() => {
    const opened = this.opened();
    return opened?.kind === 'run' ? opened.list : (this.standing()?.list ?? null);
  });
  /** What Charter holds of each pack of an ended run, by key, as read after it; null until that is known. */
  readonly holdsNow = computed<ReadonlyMap<string, EntryHoldings> | null>(() => {
    const opened = this.opened();
    const held = this.held();
    // The reading starts with the end of the run: once none is under way, it is in.
    if (opened?.kind !== 'run' || !opened.run.end || !held || this.holdings.view().refreshing) return null;
    return new Map(opened.list.entries.map((e) => [e.key, holdingsOf(e, held)]));
  });
  /** Whether the open list came out different since it was first shown. */
  readonly listChanged = computed(() => this.standing()?.changed ?? false);

  constructor() {
    // A stream is warranted here: a new request cancels following the previous one.
    this.requests
      .pipe(
        switchMap(({ request, precondition, own, key }) =>
          followRegistration(this.port, request, precondition).pipe(map((inHand) => ({ inHand: { ...inHand, own }, precondition, key }))),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(({ inHand, precondition, key }) => {
        this.inHand.set(inHand);
        // Sent from the form, it goes by the name it was sent under.
        const listed = this.index.view().data?.index.packs.find((p) => (key ? keyOf(p) === key : p.name === inHand.packId));
        if (listed && inHand.end && !inHand.dryRun) this.noteAnswer(inHand.end, keyOf(listed), precondition);
        // Without an answer Charter may hold the pack by now.
        const mayBeStored = !inHand.dryRun && (inHand.end === 'succeeded' || inHand.end === 'noAnswer');
        // A pack that Charter says is missing may still read as held here.
        const own = this.ownRefused();
        const misses = !!own && unheldPacks(own.problem, null, null).length > 0;
        if (mayBeStored || inHand.stale || misses) this.holdings.reload();
      });
    // A run has a stream of its own: no single registration can cancel it. Leaving the page ends it.
    this.runs
      .pipe(
        exhaustMap(({ asked, list, packs }) =>
          registrationRun(
            packs,
            (request, precondition) => followRegistration(this.port, request, precondition),
            () => this.stopAsked(),
          ).pipe(tap((run) => this.opened.set({ kind: 'run', asked, list, run }))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((run) => {
        if (!run.end) return;
        for (const { agreed, state } of run.packs) this.noteAnswer(state, agreed.key, agreed.precondition);
        this.holdings.reload();
      });
  }

  /**
   * Notes that there was no answer about this pack, or that it succeeded. A
   * refusal changes nothing: it says nothing about an earlier request.
   */
  private noteAnswer(state: RunPackState, key: string, asked: RegistrationPrecondition): void {
    this.noAnswers.update((before) => {
      const noted = new Map(before);
      if (state === 'noAnswer') noted.set(key, asked);
      if (state === 'succeeded') noted.delete(key);
      return noted;
    });
  }

  /** The list for these packs from what the page knows now; null while the index or what is held is not known. */
  private listFor(wanted: readonly WantedPack[], keepHeld: boolean): RegistrationList | null {
    const answer = this.index.view().data;
    const held = this.held();
    if (!answer || !held) return null;
    return registrationList({ wanted, index: answer.index.packs, held, assetBaseUrl: answer.assetBaseUrl, keepHeld, unanswered: this.unanswered() });
  }

  /**
   * Opens the list for these packs of the index, by the entry itself or by
   * descriptor id, else name; it takes the place of an open one. For a pack of the person's own
   * (`own`) they are the packs its refusal names, and that refusal is shown
   * again when the list or its run is closed. Nothing is sent.
   */
  openList(wanted: readonly WantedPack[], own?: string): void {
    if (this.busy()) return;
    if (!own) this.inHand.set(null);
    this.opened.set({ kind: 'list', asked: { wanted, own: own ?? null, keepHeld: !!own, again: false } });
  }

  /** Opens the list for the packs that the refused pack of the person's own misses and the index has. */
  openUnheld(): void {
    const own = this.ownRefused();
    const wanted = this.unheld().flatMap((u) => u.pack ?? []);
    if (own && wanted.length) this.openList(wanted, own.name);
  }

  /** Closes the list, or the run once it ended. */
  closeList(): void {
    if (!this.running()) this.opened.set(null);
  }

  /** Starts the run that registers the packs of the open list, exactly as it stands at this moment. */
  agree(): void {
    const asked = this.standing()?.asked;
    const list = this.list();
    if (!asked || !list || !this.canSubmit()) return;
    const packs = agreed(list);
    if (!packs.length) return;
    this.stopAsked.set(false);
    this.runs.next({ asked, list, packs });
  }

  /**
   * Asks Charter for the wanted pack of the open list alone, as the list would
   * have, also while another pack keeps the list from being agreed to. Not from
   * a list for a pack of the person's own: that pack's refusal is the
   * registration in hand, and this one would take its place.
   */
  askAlone(): void {
    const list = this.list();
    if (this.stage() !== 'list' || this.own() || !list || !this.canSubmit()) return;
    const { alone } = list;
    if (!alone) return;
    this.opened.set(null);
    this.send(alone.request, alone.precondition, { key: alone.key });
  }

  /** Lets the run end after the pack in hand. */
  stop(): void {
    if (this.running()) this.stopAsked.set(true);
  }

  /**
   * Opens the list again after a run, made from what Charter holds now. A
   * wanted pack that is held is replaced only if that was agreed to and has
   * not been done.
   */
  showMissing(): void {
    const opened = this.opened();
    if (opened?.kind !== 'run' || !opened.run.end) return;
    const { asked, list, run } = opened;
    const replaces = list.entries.some(
      (e) => e.action.kind === 'replace' && run.packs.some((p) => p.agreed.key === e.key && p.state !== 'succeeded'),
    );
    this.opened.set({ kind: 'list', asked: { ...asked, keepHeld: !replaces, again: true } });
    if (!this.holdings.view().refreshing) this.holdings.reload();
  }

  /**
   * Sends a registration with the precondition what the page shows implies:
   * a held pack is replaced only at the revision read; any other is created
   * only if Charter still holds none under its id. `as`: whether it comes from
   * the form for a pack of the person's own, or from which entry of the index.
   */
  submit(request: RegistrationRequest, as: SentAs = {}): void {
    // The revisions shown are about to change: nothing is sent on them.
    if (this.running() || this.holdings.view().refreshing) return;
    this.opened.set(null);
    const base = { label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request) };
    const held = this.held();
    const precondition = held ? preconditionFor(base.packId, held) : null;
    if (precondition === null) {
      this.inHand.set({
        ...base,
        following: false,
        unsent: true,
        result: unavailable('charter', 'What Charter holds under this id could not be read, so a registration could replace it unseen. Nothing was sent. Check what the page shows now, then try again.'),
      });
      this.holdings.reload();
      return;
    }
    this.send(request, precondition, as);
  }

  private send(request: RegistrationRequest, precondition: RegistrationPrecondition, as: SentAs): void {
    this.inHand.set({ label: registrationLabel(request), dryRun: request.dryRun, packId: packIdOf(request), result: null, following: true });
    this.requests.next({ request, precondition, ...as });
  }

  /** Reads what Charter holds again, at the person's request: after a stale refusal or a missing answer, or when it could not be read. */
  reread(): void {
    this.holdings.reload();
  }

  /** Reads again what the list is made from and could not be read. */
  rereadUnread(): void {
    if (unreadSource('', this.index.view())?.failed) this.index.reload();
    if (unreadSource('', this.holdings.view())?.failed) this.holdings.reload();
  }
}
