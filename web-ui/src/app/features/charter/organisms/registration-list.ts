import { Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';

import { LoadingIndicator, StructuredValue, ToneBadge, isBlank } from '../../../ui';
import type { EntryHoldings, ListEntry, RegistrationList, RegistrationRun, RunPack, UnreadSource } from '../state/registration.state';
import { EntryHoldingsView } from './entry-holdings';
import { ProblemView } from './problem-view';
import {
  FORCE_NOTICES,
  NOTHING_IN_FORCE,
  NOT_IN_FORCE,
  affectsActivation,
  agreeLabel,
  askingAgainMayHelp,
  counted,
  forceSentence,
  heldElsewhere,
  namesOf,
  listHeading,
  listLead,
  noAnswerReason,
  nothingLeft,
  packInHand,
  problemOf,
  registeredPacks,
  removalHelp,
  replacement,
  resultOf,
  runHeading,
  runLead,
  stillToSend,
  stopping,
  wantedNames,
} from './registration-list-words';
import { toneOf } from './tones';

/** One pack of the list, with its position among the packs that are sent and how it stands in the run. */
interface Row {
  readonly entry: ListEntry;
  /** From 1; null for a pack that is not sent. */
  readonly position: number | null;
  readonly sent: RunPack | null;
  readonly current: boolean;
}

/**
 * The packs that would be registered, beside what the index asks for and what
 * Charter holds, for the person to agree to; then, in the same table, how each
 * of them stands in the run and how the run ended. Charter's words are in
 * badges or in its problem as they came; the rest are the page's own. Nothing
 * here is announced: the page says how a run goes in one place.
 */
@Component({
  selector: 'app-registration-list',
  imports: [EntryHoldingsView, HlmButtonImports, HlmTableImports, LoadingIndicator, ProblemView, RouterLink, StructuredValue, ToneBadge],
  // The font would draw "==" and ">=" as one sign; ranges are shown as published.
  host: { class: 'block [font-variant-ligatures:none]' },
  template: `
    @let l = list();
    @let r = run();
    @let reason = cannotAgree();
    @let noAlone = unread() || !l?.alone;
    <section class="border-border flex flex-col gap-4 rounded-md border p-4" aria-labelledby="reg-list-heading">
      <div class="flex flex-col gap-1">
        <h2 #heading id="reg-list-heading" tabindex="-1" class="scroll-mt-20 text-base font-semibold">{{ title() }}</h2>
        @if (lead(); as text) {
          <p class="text-muted-foreground max-w-4xl text-sm">{{ text }}</p>
        }
        @if (changed()) {
          <p class="text-sm">The list changed while it was open: this is the list as it is now.</p>
        }
      </div>

      @if (l) {
        <div hlmTableContainer role="group" aria-label="Table of the packs" tabindex="0">
          <table hlmTable>
            <caption class="sr-only">{{ title() }}</caption>
            <thead hlmTHead>
              <tr hlmTr>
                <th hlmTh scope="col" class="w-8">#</th>
                <th hlmTh scope="col">Pack</th>
                <th hlmTh scope="col">Builds on, says the index</th>
                <th hlmTh scope="col">Charter holds</th>
                <th hlmTh scope="col">{{ r ? 'How it stands' : 'If you agree' }}</th>
              </tr>
            </thead>
            <tbody hlmTBody>
              @for (row of rows(); track row.entry.key) {
                @let e = row.entry;
                <tr hlmTr [class.bg-muted]="row.current">
                  <td hlmTd class="text-muted-foreground align-top font-mono text-xs">{{ row.position ?? '–' }}</td>
                  <th scope="row" class="p-2 text-start align-top text-xs font-normal">
                    @if (e.pack; as p) {
                      <span class="font-mono text-sm font-medium">{{ p.name }}</span>&ngsp;
                      <span class="ml-0.5 font-mono">{{ p.version }}</span>
                      @if (e.action.kind !== 'leave') {
                        @if (e.url && !going()) {
                          <div><a class="font-mono underline underline-offset-4" [href]="e.url" rel="noopener noreferrer" target="_blank">{{ p.asset }}</a></div>
                        } @else {
                          <div class="font-mono">{{ p.asset }}</div>
                        }
                        <div class="text-muted-foreground font-mono" [title]="'sha256 ' + p.sha256">sha256 {{ p.sha256.slice(0, 12) }}…</div>
                      }
                    } @else {
                      <span class="font-mono text-sm font-medium break-all">{{ e.name ?? e.key }}</span>
                      @if (e.name && e.name !== e.key) {
                        <div class="font-mono break-all">{{ e.key }}</div>
                      }
                      <div>not in this index</div>
                    }
                  </th>
                  <td hlmTd class="align-top font-mono text-xs whitespace-normal">
                    @if (!e.pack) {
                      <span class="text-muted-foreground font-sans">not known</span>
                    } @else {
                      @for (d of e.pack.depends_on ?? []; track $index) {
                        <div>{{ d.name ?? d.descriptor_pack_id }} {{ d.range }}</div>
                      } @empty {
                        <span class="text-muted-foreground font-sans">nothing</span>
                      }
                    }
                  </td>
                  <td hlmTd class="align-top text-xs whitespace-normal">
                    <app-entry-holdings [entry]="e" [sent]="row.sent" [now]="holdsNow()?.get(e.key) ?? null" />
                  </td>
                  <td hlmTd class="align-top text-sm whitespace-normal">
                    @if (row.sent; as s) {
                      @let state = stateOf(s);
                      @switch (s.state) {
                        @case ('notSentYet') {
                          <span class="text-muted-foreground">not sent yet</span>
                        }
                        @case ('notSent') {
                          <span class="text-muted-foreground">not sent</span>
                        }
                        @case ('inHand') {
                          <span class="inline-flex items-center gap-2">
                            @if (state) {
                              <app-tone-badge [label]="state" [tone]="tone(state)" />
                            } @else {
                              sent to Charter
                            }
                            <app-loading-indicator [quiet]="true" [showLabel]="false" />
                          </span>
                          @if (s.inHand?.note; as note) {
                            <div class="mt-1 text-xs">{{ note }}</div>
                          }
                        }
                        @case ('succeeded') {
                          <app-tone-badge [label]="state ?? ''" [tone]="tone(state)" />&ngsp;
                          <span class="text-muted-foreground ml-0.5 text-xs">{{ resultOf(s)?.outcome }}</span>
                        }
                        @case ('refused') {
                          @if (state) {
                            <app-tone-badge [label]="state" [tone]="tone(state)" />&ngsp;
                          } @else {
                            <span class="text-destructive font-medium">refused</span>&ngsp;
                          }
                          <span class="text-muted-foreground ml-0.5 text-xs">reason below</span>
                        }
                        @case ('noAnswer') {
                          <span class="font-medium">no answer</span>&ngsp;
                          <span class="text-muted-foreground ml-0.5 text-xs">may or may not be registered</span>
                          @if (state) {
                            <div class="mt-1 text-xs">Charter last said <app-tone-badge [label]="state" [tone]="tone(state)" /></div>
                          }
                        }
                      }
                    } @else {
                      @switch (e.action.kind) {
                        @case ('leave') {
                          <span class="text-muted-foreground">left as it is</span>
                        }
                        @case ('create') {
                          would be registered new
                        }
                        @case ('taken') {
                          <span class="text-muted-foreground">not sent</span>
                          <div class="mt-1 max-w-md text-xs">Another pack holds this id, and is not replaced from here.</div>
                        }
                        @case ('replace') {
                          would replace the held one
                        }
                        @case ('blocked') {
                          cannot be sent
                          <div class="mt-1 max-w-md text-xs">{{ e.action.reason }}</div>
                        }
                        @case ('none') {
                          <span class="text-muted-foreground">not sent: this index has no archive of it</span>
                        }
                      }
                      @if (elsewhere(e); as ids) {
                        <div class="mt-1 max-w-md text-xs">Charter holds this pack as {{ ids }} and refuses it under a second id.</div>
                      }
                      @if (e.unanswered && row.position) {
                        <div class="mt-1 max-w-md text-xs">There was no answer about it earlier: Charter may still be finishing it.</div>
                      }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (r) {
          @if (r.end === 'noAnswer') {
            <p class="border-border rounded-md border p-3 text-sm">{{ noAnswer(inHand()!) }}</p>
          }
          @if (problem(); as p) {
            <app-problem-view [problem]="p.problem" [context]="p.context" [retryAfter]="p.retryAfter" [quiet]="true" />
          }
        } @else if (!left()) {
          <ul class="text-muted-foreground list-disc space-y-0.5 pl-5 text-sm">
            <li>Charter is asked for one pack at a time, and decides on each. The first one that does not succeed ends it.</li>
            <li>A pack that is registered stays registered, also when a later one is refused. {{ notInForce }}</li>
            <li>Leaving this page ends it: nothing more is sent. Charter finishes the pack it has already accepted.</li>
            @if (holdsOthers()) {
              <li>
                Held packs{{ replaced() ? ' other than ' + replaced()!.name : '' }} are left as they are, whatever range is asked. If Charter refuses because of
                one, asking again gives the same list while it is held.
              </li>
            }
            @if (replaced()?.action?.kind === 'replace') {
              <li>
                {{ replaced()!.name }} is replaced only if it is still at the revision shown here. Activations that use it may
                change{{ modified() ? ', and changes made to it in Charter are lost: it reads “modified”.' : '.' }}
              </li>
            }
            @if (alone(); as name) {
              <li id="reg-list-alone">Alone, {{ name }} is refused if Charter misses a pack it builds on.</li>
            }
          </ul>
        }
      }

      @if (unread(); as u) {
        <div class="flex flex-wrap items-center gap-2">
          <p id="reg-list-reason" class="text-sm">{{ u.reason }}</p>
          @if (u.failed) {
            <button hlmBtn size="sm" variant="outline" type="button" (click)="reread.emit()">Read it again</button>
          }
        </div>
      } @else if (reason) {
        <div class="flex flex-col gap-1 text-sm">
          <p id="reg-list-reason">{{ reason }}</p>
          @if (removal(); as help) {
            <p id="reg-list-removal">{{ help }}</p>
          }
        </div>
      }

      <div class="flex flex-wrap items-center gap-2">
        @if (going()) {
          @if (stopAsked()) {
            <p class="text-sm">{{ stopText() }}</p>
          } @else {
            <button hlmBtn size="sm" variant="outline" type="button" (click)="stop.emit()">Stop after {{ inHand()!.agreed.name }}</button>
          }
        } @else {
          @if (r?.end === 'completed') {
            <nav aria-label="Next" class="mr-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              @for (p of wantedPacks(); track p) {
                <a class="underline underline-offset-4" [routerLink]="['/packs', p]">Browse {{ p }}</a>
              }
              <a class="underline underline-offset-4" routerLink="/activations/new">Create an activation with {{ wantedPacks().length === 1 ? 'it' : 'them' }}</a>
              <span class="text-muted-foreground">{{ force() }}</span>
            </nav>
          } @else if (r) {
            <button hlmBtn size="sm" [variant]="mayHelp() ? 'default' : 'outline'" type="button" (click)="showMissing.emit()">Show what is still missing</button>
          } @else if (l && !left()) {
            <button hlmBtn size="sm" type="button" [disabled]="!!reason" [attr.aria-describedby]="reason ? describedBy() : null" (click)="agree.emit()">{{ agreeText() }}</button>
            @if (alone(); as name) {
              <button hlmBtn size="sm" variant="outline" type="button" [disabled]="!!noAlone" [attr.aria-describedby]="noAlone ? describedBy() + ' reg-list-alone' : 'reg-list-alone'" (click)="askAlone.emit()">Ask Charter for {{ name }} alone</button>
            }
          }
          <button hlmBtn size="sm" variant="ghost" type="button" (click)="closed.emit()">Close</button>
        }
      </div>

      <!-- Charter gives one for nearly every pack, mostly the same: folded, and last, so that the next steps stay beside the table. -->
      @if (r?.end && notices().length) {
        <details [open]="affected()">
          <summary class="focus-visible:ring-ring cursor-pointer rounded-sm text-sm font-medium outline-none focus-visible:ring-2">{{ noticesTitle }} ({{ counted(notices().length) }})</summary>
          <div class="mt-3 flex flex-col gap-4">
            @for (n of notices(); track n.name) {
              <div>
                <h3 class="mb-1 text-sm font-medium">What {{ n.name }} changes for force</h3>
                <app-structured-value [value]="n.notices" />
              </div>
            }
          </div>
        </details>
      }
    </section>
  `,
})
export class RegistrationListView {
  /** The list; in a run, as it was agreed to. Null while it cannot be made: `unread` then says why. */
  readonly list = input.required<RegistrationList | null>();
  /** The run of this list; null before the person agreed. */
  readonly run = input<RegistrationRun | null>(null);
  /** Whether the run was asked to stop after the pack in hand. */
  readonly stopAsked = input(false);
  /** What the list is made from and is not known now. */
  readonly unread = input<UnreadSource | null>(null);
  /** Whether the list came out different while it was open. */
  readonly changed = input(false);
  /** Whether the list was asked for after a run. */
  readonly again = input(false);
  /** The refused pack of the person's own that the list was opened for. */
  readonly own = input<string | null>(null);
  /** How to send that pack again, once Charter holds what its refusal named. */
  readonly toSend = input<string | null>(null);
  /** What Charter holds of each pack, by key, as read after the run ended; null before. */
  readonly holdsNow = input<ReadonlyMap<string, EntryHoldings> | null>(null);

  readonly agree = output<void>();
  readonly askAlone = output<void>();
  readonly closed = output<void>();
  readonly stop = output<void>();
  readonly showMissing = output<void>();
  readonly reread = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly tone = toneOf;
  protected readonly resultOf = resultOf;
  protected readonly elsewhere = (entry: ListEntry) => namesOf(heldElsewhere(entry));
  protected readonly notInForce = NOT_IN_FORCE;
  protected readonly noAnswer = noAnswerReason;
  protected readonly noticesTitle = FORCE_NOTICES;
  protected readonly counted = counted;

  /** The run is not at its end yet: nothing here may lead away from the page. */
  protected readonly going = computed(() => this.run()?.end === null);
  protected readonly inHand = computed(() => {
    const run = this.run();
    return run && packInHand(run);
  });
  protected readonly rows = computed<Row[]>(() => {
    const run = this.run();
    let sent = 0;
    return (this.list()?.entries ?? []).map((entry) => {
      const sends = entry.action.kind === 'create' || entry.action.kind === 'replace';
      const pack = run?.packs.find((p) => p.agreed.key === entry.key) ?? null;
      return { entry, position: sends ? ++sent : null, sent: pack, current: pack?.state === 'inHand' };
    });
  });

  protected readonly title = computed(() => {
    const [list, run] = [this.list(), this.run()];
    if (run) return runHeading(run);
    return list ? listHeading(list) : 'The packs to register';
  });
  protected readonly lead = computed(() => {
    const [list, run] = [this.list(), this.run()];
    if (!list) return null;
    return run ? runLead(list, run, this.stopAsked(), this.own(), this.toSend()) : listLead(list, this.again(), this.own(), this.toSend());
  });

  protected readonly left = computed(() => {
    const list = this.list();
    return !!list && nothingLeft(list);
  });
  protected readonly cannotAgree = computed(() => (this.run() ? null : (this.unread()?.reason ?? this.list()?.blocked ?? null)));
  protected readonly removal = computed(() => {
    const list = this.list();
    return list && removalHelp(list);
  });
  /** The ids of what says why a button is disabled. */
  protected readonly describedBy = computed(() => (this.removal() && !this.unread() ? 'reg-list-reason reg-list-removal' : 'reg-list-reason'));
  protected readonly agreeText = computed(() => {
    const list = this.list();
    return list && agreeLabel(list);
  });
  protected readonly stopText = computed(() => {
    const run = this.run();
    return run && stopping(run);
  });
  /** The one wanted pack, where asking for it alone is not the same as agreeing. Not for a pack of the person's own: that would take the place of its refusal. */
  protected readonly alone = computed(() => {
    const list = this.own() ? null : this.list();
    const names = list ? wantedNames(list) : [];
    return list && stillToSend(list) > 1 && names.length === 1 ? names[0] : null;
  });
  protected readonly holdsOthers = computed(() => !!this.list()?.entries.some((e) => e.action.kind === 'leave'));
  protected readonly replaced = computed(() => {
    const list = this.list();
    return list && replacement(list);
  });
  protected readonly modified = computed(() => {
    const match = this.replaced()?.match;
    return match?.kind === 'same' && match.held.pack.registrationState === 'modified';
  });
  protected readonly wantedPacks = computed(() => {
    const list = this.list();
    return list ? wantedNames(list) : [];
  });

  /** Charter's problem about the pack in hand, once the run ended with one. */
  protected readonly problem = computed(() => {
    const pack = this.inHand();
    const problem = pack && problemOf(pack);
    if (!problem) return null;
    const { name } = pack.agreed;
    const what = pack.inHand?.accepted ? 'status read' : 'request';
    const result = pack.inHand?.result;
    return {
      problem,
      context: pack.state === 'noAnswer' ? `Charter's answer to the ${what} for ${name}` : `Charter refused ${name}`,
      retryAfter: result?.kind === 'refused' ? result.retryAfter : undefined,
    };
  });
  /** What Charter says each registration changes for force, for the packs where it says anything. */
  protected readonly notices = computed(() =>
    (this.run()?.packs ?? []).map((p) => ({ name: p.agreed.name, notices: resultOf(p)?.notices })).filter((n) => !isBlank(n.notices)),
  );

  protected readonly affected = computed(() => this.notices().some((n) => affectsActivation(n.notices)));

  /** Whether asking for the same packs again may help. */
  protected readonly mayHelp = computed(() => {
    const [list, run] = [this.list(), this.run()];
    return !!list && !!run && askingAgainMayHelp(list, run);
  });
  /** What the run did to what is in force. */
  protected readonly force = computed(() => {
    const run = this.run();
    return run && forceSentence(registeredPacks(run), NOTHING_IN_FORCE);
  });

  /** Charter's word for the state of a registration, while it gives one. */
  protected stateOf({ inHand }: RunPack): string | null {
    return inHand?.result?.kind === 'ok' ? inHand.result.data.state : null;
  }

  focusHeading(options: FocusOptions): void {
    this.heading().nativeElement.focus(options);
  }
}
