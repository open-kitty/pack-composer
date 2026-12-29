import { Component, computed, input } from '@angular/core';

import { ToneBadge } from '../../../ui';
import type { EntryHoldings, ListEntry, RunPack } from '../state/registration.state';
import { problemOf, resultOf } from './registration-list-words';
import { toneOf } from './tones';

/**
 * What Charter holds of one pack of the list, beside the range each other pack
 * asks for, without a verdict. From when the list was made; once a run ended
 * and Charter was read again, from that reading. Until then it is not known
 * where the run may have changed it.
 */
@Component({
  selector: 'app-entry-holdings',
  imports: [ToneBadge],
  host: { class: 'block' },
  template: `
    @let e = entry();
    @let match = holdings().match;
    @if (version(); as v) {
      <span class="font-mono">{{ v }}</span>
    } @else if (!known()) {
      <span class="text-muted-foreground">not known</span>
    } @else {
      @if (match.kind === 'other') {
        <div class="font-medium">another pack holds this id</div>
        @if (match.held.pack.descriptorPackId; as id) {
          <div>its descriptor id <span class="font-mono break-all">{{ id }}</span></div>
        }
      }
      @for (h of holdings().heldAs; track h.packId) {
        <div>
          @if (h.packId !== e.name) {
            held as <span class="font-mono">{{ h.packId }}</span>&ngsp;
          }
          @if (h.held.pack.version) {
            <span class="font-mono">{{ h.held.pack.version }}</span>&ngsp;
          } @else if (h.packId === e.name) {
            held
          }
          @if (h.held.pack.registrationState; as state) {
            <app-tone-badge class="ml-0.5" [label]="state" [tone]="tone(state)" />
          }
        </div>
        @if (h.held.refusedClosure) {
          <div class="break-words">Charter refuses its closure: {{ h.held.refusedClosure }}</div>
        }
      } @empty {
        @if (match.kind === 'none') {
          <span class="text-muted-foreground">not held</span>
        }
      }
      @if (revision(); as r) {
        <div class="text-muted-foreground mt-0.5 font-mono" [title]="r">{{ r.slice(0, 15) }}…</div>
      }
      @if (match.kind === 'same' && !match.compared) {
        <div>matched by id only: a descriptor id is missing</div>
      }
      @if (holdings().heldAs.length || !e.pack) {
        @for (a of e.askedBy; track $index) {
          <div class="text-muted-foreground mt-0.5 font-mono">{{ a.range }} asked by {{ a.name }}</div>
        }
      }
    }
  `,
})
export class EntryHoldingsView {
  readonly entry = input.required<ListEntry>();
  /** How the pack stands in the run; null when it is not sent, or before the run. */
  readonly sent = input<RunPack | null>(null);
  /** What was read of it after the run; null before. */
  readonly now = input<EntryHoldings | null>(null);
  protected readonly tone = toneOf;

  protected readonly holdings = computed<EntryHoldings>(() => this.now() ?? this.entry());
  protected readonly known = computed(() => {
    const sent = this.sent();
    if (this.now() || !sent) return true;
    // A changed pack is not what the list shows any more.
    const changed = sent.state === 'refused' && problemOf(sent)?.status === 412;
    return sent.state !== 'noAnswer' && !changed;
  });
  /** All that is said of a pack the run registered. */
  protected readonly version = computed(() => {
    const sent = this.sent();
    if (sent?.state !== 'succeeded') return null;
    const now = this.now();
    return now ? now.heldAs.find((h) => h.packId === this.entry().name)?.held.pack.version : (resultOf(sent)?.version ?? this.entry().pack?.version);
  });
  /** The revision that a replacement goes by. */
  protected readonly revision = computed(() => {
    const { action } = this.entry();
    if (action.kind !== 'replace') return null;
    const now = this.now();
    if (!now) return action.revision;
    return now.match.kind === 'same' ? now.match.held.revision : null;
  });
}
