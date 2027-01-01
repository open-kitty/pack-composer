import { Injectable, computed, inject, linkedSignal, signal, untracked, type Signal } from '@angular/core';

import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifact, EffectiveArtifactPage } from '../data-access/charter.models';
import type { PresetList } from '../data-access/charter.models';
import { ok, type Result } from '../data-access/result';
import { DestroyRef } from '@angular/core';
import type { Activation, ActivationList, Problem } from '../data-access/charter.models';
import { deleteAtRevision, performIntent, type ActivationIntent, type ActivationOutcome, type WriteOutcome } from './activation-editor';
import { charterResource, failedAlike, type CharterResource, type CharterView } from './charter-view';
import { isReading, mayDiffer } from './may-differ';
import { pagedList } from './paged-list';

/** The activations Charter stores. */
@Injectable()
export class ActivationListState {
  private readonly port = inject(CharterPort);
  readonly activations = charterResource({
    params: () => true,
    load: () => this.port.activations(),
    isEmpty: (l) => l.items.length === 0 && !l.unreadable?.length,
  });
}

/** What Charter's list says of one activation. */
export type ListedActivation = { readonly held: false } | { readonly held: true; readonly revision: string | null };

/** An activation to delete at the revision Charter's list gave for it. */
export interface ListedTarget {
  readonly activationId: string;
  readonly revision: string;
}

/**
 * One activation and the governance in force under it. Every read is
 * Charter's; the filters only choose which of Charter's answers to ask for.
 */
@Injectable()
export class ActivationState {
  private readonly port = inject(CharterPort);
  private readonly destroyRef = inject(DestroyRef);
  private readonly activationId = signal<string | undefined>(undefined);
  readonly kind = signal('');
  readonly state = signal('');

  readonly activation = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.activation(id),
  });
  readonly packs = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.activationPacks(id),
    isEmpty: (p) => p.packs.length === 0,
  });
  readonly tensions = charterResource({ params: () => this.activationId(), load: (id) => this.port.tensions(id) });
  readonly skipped = charterResource({ params: () => this.activationId(), load: (id) => this.port.skipped(id) });
  /** The unfiltered read, for its summary and the fingerprint it answers. */
  readonly summary = charterResource({
    params: () => this.activationId(),
    load: (id) => this.port.effectiveArtifacts(id),
  });
  readonly kinds = charterResource({ params: () => true, load: () => this.port.kinds() });
  /** The offering, to choose the activation's packs from. */
  readonly offering = charterResource({ params: () => true, load: () => this.port.offering() });

  /** Whether the list has started over since the rest was read. The rest may be older then, whatever a comparison shows. */
  private readonly listStartedOver = signal(false);

  readonly effective = pagedList<{ id: string; kind: string; state: string }, EffectiveArtifact, EffectiveArtifactPage>({
    params: () => {
      const id = this.activationId();
      return id === undefined ? undefined : { id, kind: this.kind(), state: this.state() };
    },
    load: (p, cursor, size) =>
      this.port.effectiveArtifacts(p.id, {
        kind: p.kind || undefined,
        state: p.state || undefined,
        pageCursor: cursor,
        pageSize: size,
      }),
    startedOver: () => this.listStartedOver.set(true),
  });

  readonly activatableKinds = computed(() =>
    (this.kinds.view().data?.kinds ?? []).filter((k) => k.activatable).map((k) => k.artifactKind ?? k.kind),
  );
  /**
   * What the top of the page shows of the summary. When both could not be read
   * for the same reason, this is `ready` without data: the document section
   * gives the reason, and the top points there. Whether it does is known only
   * once both are answered. Until then the top keeps what is still true: facts,
   * marked as refreshing once their own read has failed; its own reason, or the
   * new one; the pointer, while both still fail alike. Otherwise it is loading,
   * so that no reason comes only to go again. Facts whose own read has not
   * failed are not marked: the note would move the whole page.
   */
  readonly facts: Signal<CharterView<EffectiveArtifactPage>> = linkedSignal<
    { id: string | undefined; summary: CharterView<EffectiveArtifactPage>; activation: CharterView<unknown> },
    CharterView<EffectiveArtifactPage>
  >({
    source: () => ({ id: this.activationId(), summary: this.summary.view(), activation: this.activation.view() }),
    computation: ({ id, summary, activation }, previous) => {
      if (summary.status === 'loading') return summary;
      if (summary.status === 'ready') return { ...summary, refreshing: false };
      if (!summary.refreshing && !activation.refreshing && activation.status !== 'loading') {
        return failedAlike(summary, activation) ? { status: 'ready' } : summary;
      }
      // Until both are answered, what was there before, as long as it is true.
      const before: CharterView<EffectiveArtifactPage> = previous && previous.source.id === id ? previous.value : { status: 'loading' };
      if (before.data) return { ...before, refreshing: true };
      if (before.status === 'ready') return failedAlike(summary, activation) ? before : { status: 'loading' };
      return before.status === 'loading' ? before : summary;
    },
  });
  /** What Charter's summary counts, in its order: the states, and more. */
  readonly summaryEntries = computed(() => Object.entries(this.facts().data?.summary ?? {}));
  /**
   * The states to filter by: those Charter's summary names, and the chosen
   * one also when the summary no longer names it or cannot be read, because
   * the list still asks for it.
   */
  readonly stateChoices = computed(() => {
    const named = this.summaryEntries().map(([name]) => name).filter((name) => LIST_STATES.has(name));
    const chosen = this.state();
    return chosen === '' || named.includes(chosen) ? named : [...named, chosen];
  });

  /** The packs of the closure; the same ids read again are the same packs. */
  private readonly closureIds = computed(() => this.packs.view().data?.packs.map((p) => p.packId), {
    equal: (a, b) => a === b || (!!a && !!b && a.length === b.length && a.every((id, i) => id === b[i])),
  });
  /** Why the packs could not be read, if so; such a view holds no data. */
  private readonly packsFailure = computed(() => {
    const view = this.packs.view();
    return view.status === 'refused' || view.status === 'unavailable' ? (view as CharterView<never>) : null;
  });
  private readonly presetsOfPacks = charterResource({
    params: () => this.closureIds(),
    load: (packIds) => this.loadPresets(packIds),
    isEmpty: (groups) => groups.every((g) => g.result.kind === 'ok' && g.result.data.items.length === 0),
  });
  /**
   * The presets of each pack of the activation's closure, as Charter lists them.
   * Without the packs there are none to ask for: then it is what kept the packs
   * from being read, and reading again starts with the packs.
   */
  readonly presets = {
    view: computed(() => this.packsFailure() ?? this.presetsOfPacks.view()),
    reload: () => (this.packsFailure() ? this.packs : this.presetsOfPacks).reload(),
  };

  /** The intention in flight for each activation the page has shown. */
  private readonly inFlight = signal<ReadonlyMap<string, string>>(new Map());
  /** The answers that came while another activation was shown. */
  private readonly untold = new Map<string, ActivationOutcome>();
  /** The intention in flight for this activation, if any; the page offers no other write to it meanwhile. */
  readonly busy = computed(() => this.inFlight().get(this.activationId() ?? '') ?? null);
  /** How the last write to this activation ended. */
  readonly outcome = signal<ActivationOutcome | null>(null);
  /** How often the activation and the list had been reloaded when that was told. */
  private readonly toldAt = signal({ activation: 0, list: 0 });
  /** The stale answer told when the person came back to its activation, if that is the one told. */
  private readonly toldOnReturn = signal<ActivationOutcome | null>(null);
  /**
   * The outcome as the page tells it. A stale answer told on return says, once
   * the read on return has brought the activation (or Charter's list), that it
   * was read since; it then keeps saying so. While that read is under way, or
   * when it fails, the answer asks to read again as any other.
   */
  readonly notice = linkedSignal<{ outcome: ActivationOutcome | null; since: 'activation' | 'list' | null }, ActivationOutcome | null>({
    source: () => ({ outcome: this.outcome(), since: this.readOnReturn() }),
    computation: ({ outcome, since }, previous) => {
      const kept = previous?.source.outcome === outcome ? previous.value?.readSince : undefined;
      const readSince = kept ?? since;
      return outcome && readSince ? { ...outcome, readSince } : outcome;
    },
  }).asReadonly();
  /** What the read on return brought for a stale answer told then: nothing is asked for again in between. */
  private readonly readOnReturn = computed<'activation' | 'list' | null>(() => {
    const outcome = this.toldOnReturn();
    if (!outcome || outcome !== this.outcome()) return null;
    const { activation, list } = this.toldAt();
    if (this.activation.reloads() !== activation || this.list.reloads() !== list) return null;
    const read = this.activation.view();
    if (read.status === 'loading' || read.refreshing) return null;
    if (read.data) return 'activation';
    const listed = this.list.view();
    return outcome.fromList && listed.status !== 'loading' && !listed.refreshing && listed.data ? 'list' : null;
  });

  /**
   * Whether the list and what a person goes by beside it may be of different
   * revisions: the summary above it, and the document whose tag a write names.
   */
  readonly revisions = mayDiffer(this.activationId, () => {
    const summary = this.summary.view();
    const activation = this.activation.view();
    // What a write changed is read again after its answer.
    if (this.busy() !== null || [summary, activation, this.effective.view()].some(isReading)) return 'reading';
    const page = this.effective.firstPage()?.data;
    if (!page) return 'unknown';
    if (this.listStartedOver()) return 'differ';
    if (summary.data && (summary.data.revision !== page.revision || summary.data.governanceFingerprint !== page.governanceFingerprint)) return 'differ';
    if (activation.data && activation.data.revision !== page.revision) return 'differ';
    return summary.data && activation.data ? 'same' : 'unknown';
  });

  /** The tag the next write names: the one the activation was last read with. */
  readonly etag = computed(() => this.activation.view().etag ?? null);
  /** What the page showed when the last write was answered, if that write may have changed it. */
  private readonly outdated = signal<Activation | ActivationList | undefined>(undefined);
  /** Not while Charter is asked, nor while the page still shows what the write was made from: the next one would name an old revision. */
  private readonly free = computed(() => {
    const shown = [this.activation.view(), this.list.view()];
    return this.busy() === null && !shown.some((v) => v.refreshing && v.data && v.data === this.outdated());
  });
  readonly canWrite = computed(() => this.etag() !== null && this.free());

  /** The packs the stored document builds on, in its order. */
  readonly rootPackIds = linkedSignal<{ id?: string; read?: string[] }, string[]>({
    source: () => ({ id: this.activationId(), read: this.activation.view().data?.config.packs.map((p) => p.packId) }),
    // While the same activation cannot be read, those last read: a failed read does not start a choice of packs again.
    computation: ({ id, read }, previous) => read ?? (previous?.source.id === id ? previous?.value : undefined) ?? [],
    equal: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]),
  }).asReadonly();

  /** What the stored document selects and excludes, by `kind/id`. */
  readonly selectedKeys = computed(() => keysOf(this.activation.view().data?.config.selected));
  readonly excludedKeys = computed(() => keysOf(this.activation.view().data?.config.deactivated));

  /**
   * The activation, while Charter refuses to serve it. A signal of its own, so
   * that reading the activation again does not start the list from loading.
   */
  readonly unreadId = computed(() => {
    const problem = this.activation.view().problem;
    return this.activation.view().status === 'refused' && problem && isUnserved(problem) ? this.activationId() : undefined;
  });
  /** Charter's list, which reads no pack and so still gives the revision. Asked for only then. */
  readonly list = charterResource({ params: () => this.unreadId(), load: () => this.port.activations() });
  readonly listed = computed<ListedActivation | null>(() => {
    const id = this.unreadId();
    const list = this.list.view().data;
    return id !== undefined && list ? findListed(list, id) : null;
  });
  /** What can be deleted although it was not read; null when nothing can. */
  readonly listedTarget = computed<ListedTarget | null>(() => {
    const id = this.unreadId();
    const listed = this.listed();
    return id !== undefined && listed?.held && listed.revision !== null ? { activationId: id, revision: listed.revision } : null;
  });
  readonly canDelete = computed(() => this.canWrite() || (this.listedTarget() !== null && this.free()));

  /**
   * Whether the outcome is a stale write and what that was made from has been
   * read again: asked for after the outcome was told, and answered. After a
   * delete at the revision of Charter's list, the list counts as well. One
   * told on return as read since asks for nothing, so no read takes it away.
   */
  readonly staleReread = computed(() => {
    const outcome = this.notice();
    if (outcome?.kind !== 'refused' || !outcome.stale || outcome.readSince) return false;
    const { activation, list } = this.toldAt();
    if (readSince(this.activation, activation)) return true;
    return !!outcome.fromList && !this.activation.view().refreshing && readSince(this.list, list);
  });

  /** Shows an activation, with the answer that came for it while another one was shown. */
  select(activationId: string): void {
    if (activationId !== this.activationId()) {
      this.tell(this.untold.get(activationId) ?? null, true);
      this.untold.delete(activationId);
      this.listStartedOver.set(false);
    }
    this.activationId.set(activationId);
  }

  /**
   * Submits one intention to Charter with the revision last read, then reads
   * again what it may have changed. A stale revision (412) is reported, not
   * retried. Null when nothing was sent, or the page shows the activation no more.
   */
  async perform(intent: ActivationIntent): Promise<WriteOutcome | null> {
    const id = this.activationId();
    const etag = this.etag();
    const config = this.activation.view().data?.config;
    if (!id || !etag || !config || !this.free()) return null;
    const label = intent.type;
    this.setInFlight(id, label);
    try {
      const outcome = await performIntent(this.port, id, etag, config, intent);
      if (this.keepIfLeft(id, outcome)) return null;
      this.tell(outcome);
      if (mayHaveChanged(outcome)) this.readAfterWrite(this.activation.view().data);
      return outcome;
    } finally {
      this.setInFlight(id, null);
    }
  }

  /**
   * Deletes the activation at the revision of Charter's list that the person
   * was shown. Two activations can have the same revision, so a target that is
   * not the unread activation in hand is not deleted.
   */
  async deleteListed(target: ListedTarget): Promise<ActivationOutcome | null> {
    if (target.activationId !== this.unreadId() || !this.free()) return null;
    this.setInFlight(target.activationId, 'delete');
    try {
      const outcome = await deleteAtRevision(this.port, target.activationId, target.revision);
      if (this.keepIfLeft(target.activationId, outcome)) return null;
      this.tell(outcome);
      if (mayHaveChanged(outcome)) this.readAfterWrite(this.list.view().data);
      return outcome;
    } finally {
      this.setInFlight(target.activationId, null);
    }
  }

  private tell(outcome: ActivationOutcome | null, onReturn = false): void {
    this.toldAt.set(untracked(() => ({ activation: this.activation.reloads(), list: this.list.reloads() })));
    this.toldOnReturn.set(onReturn && outcome?.kind === 'refused' && outcome.stale ? outcome : null);
    this.outcome.set(outcome);
  }

  private readAfterWrite(from: Activation | ActivationList | undefined): void {
    this.outdated.set(from);
    this.reloadActivation();
  }

  private setInFlight(activationId: string, label: string | null): void {
    this.inFlight.update((before) => {
      const after = new Map(before);
      if (label === null) after.delete(activationId);
      else after.set(activationId, label);
      return after;
    });
  }

  /**
   * Whether the page no longer shows the activation that an answer is about.
   * While the page is there, the answer is kept until it shows that activation again.
   */
  private keepIfLeft(activationId: string, outcome: ActivationOutcome): boolean {
    if (this.destroyRef.destroyed) return true;
    if (activationId === this.activationId()) return false;
    this.untold.set(activationId, outcome);
    return true;
  }

  private async loadPresets(packIds: string[]): Promise<Result<{ packId: string; result: Result<PresetList> }[]>> {
    const groups = await Promise.all(packIds.map(async (packId) => ({ packId, result: await this.port.packPresets(packId) })));
    return ok(groups);
  }

  /** Reads the activation and the packs on offer again, when the person asks for it. */
  reloadAll(): void {
    this.reloadActivation();
    this.offering.reload();
  }

  /** Reads again what a write to the activation may have changed. */
  private reloadActivation(): void {
    this.listStartedOver.set(false);
    this.activation.reload();
    this.list.reload();
    this.packs.reload();
    this.tensions.reload();
    this.skipped.reload();
    this.summary.reload();
    this.presets.reload();
    if (!this.kinds.view().data) this.kinds.reload();
    this.effective.reload();
  }
}

/**
 * The states the list can be asked for: `EffectiveArtifactState` in Charter's
 * contract (charter API 0.3.0). They stand here because no read answers
 * them as data, and the summary counts more than states.
 */
const LIST_STATES = new Set(['active', 'inactive', 'excluded']);

/**
 * The kinds whose body is read under the activation (charter API 0.3.0). For
 * an agent profile and a mission type it can differ there from the pack's. A
 * skill, a glossary and a routing catalog are answered as their pack declares
 * them; only the skill is read here.
 */
const EFFECTIVE_BODY_KINDS = new Set(['agent_profile', 'skill', 'mission_type']);

/**
 * Whether a write may have changed the activation, so the page reads it again:
 * a change, an answer that never came (Charter may have committed it), or a
 * server-side failure (a storage 500 may follow a committed change). A stale
 * revision or another refusal wrote nothing; there the person decides.
 */
export function mayHaveChanged(outcome: WriteOutcome): boolean {
  if (outcome.kind === 'changed') return !outcome.deleted;
  if (outcome.kind === 'unavailable') return true;
  return outcome.problem.status >= 500;
}

/**
 * Whether Charter's refusal of the read says that it could not serve the
 * activation, for example because its packs do not compose. The other refusals
 * (such as 401, 403, 404 and 503) do not say that. The status tells them apart;
 * the codes are many, and Charter's.
 */
function isUnserved(problem: Problem): boolean {
  return problem.status === 500 || problem.status === 422;
}

/** Whether a read that was asked for after that many calls of `reload()` has brought data. */
function readSince(resource: CharterResource<unknown>, reloads: number): boolean {
  const view = resource.view();
  return resource.reloads() > reloads && !view.refreshing && view.data !== undefined;
}

function findListed(list: ActivationList, activationId: string): ListedActivation {
  const item = list.items.find((i) => i.activationId === activationId);
  if (item) return { held: true, revision: item.revision || null };
  return list.unreadable?.includes(activationId) ? { held: true, revision: null } : { held: false };
}

function keysOf(map: Record<string, string[]> | undefined): ReadonlySet<string> {
  const keys = new Set<string>();
  for (const [kind, ids] of Object.entries(map ?? {})) for (const id of ids ?? []) keys.add(`${kind}/${id}`);
  return keys;
}

export interface EffectiveKey {
  activationId: string;
  kind: string;
  artifactId: string;
}

function sameKey(a: EffectiveKey | undefined, b: EffectiveKey | undefined): boolean {
  return a?.activationId === b?.activationId && a?.kind === b?.kind && a?.artifactId === b?.artifactId;
}

/** One artefact under an activation: Charter's effective answer, and the pack's body of it. */
@Injectable()
export class EffectiveArtifactState {
  private readonly port = inject(CharterPort);
  // Both keys are compared by value, so that only another artefact, or another
  // pack, is a new read; anything else keeps the answer that is shown.
  private readonly key = signal<EffectiveKey | undefined>(undefined, { equal: sameKey });

  readonly effective = charterResource({
    params: () => this.key(),
    load: (k) => this.port.effectiveArtifact(k.activationId, k.kind, k.artifactId),
  });
  private readonly bodyKey = computed(
    () => {
      const k = this.key();
      const packId = this.effective.view().data?.packId;
      return k && packId ? { ...k, packId } : undefined;
    },
    { equal: (a, b) => sameKey(a, b) && a?.packId === b?.packId },
  );
  /**
   * The body: as in force under the activation for the kinds Charter answers
   * one for, otherwise from the pack Charter names as holding the winner.
   */
  readonly body = charterResource({
    params: () => this.bodyKey(),
    load: (p) =>
      EFFECTIVE_BODY_KINDS.has(p.kind)
        ? this.port.effectiveBody(p.activationId, p.kind, p.artifactId)
        : this.port.packArtifact(p.packId, p.kind, p.artifactId),
  });

  /** Without a key there is nothing to read, and the answer before is gone. */
  select(key: EffectiveKey | undefined): void {
    this.key.set(key);
  }

  /** Reads the artefact and its body once more; what is shown stays until the answers are in. */
  readAgain(): void {
    this.effective.reload();
    this.body.reload();
  }
}
