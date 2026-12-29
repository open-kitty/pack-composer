import { Component, input, output } from '@angular/core';
import { HlmTableImports } from '@spartan-ng/helm/table';

import { ToneBadge } from '../../../ui';
import type { IndexPack } from '../data-access/charter.models';
import type { HeldMatch, RegistrationList } from '../state/registration.state';
import { replacement } from './registration-list-words';
import { toneOf } from './tones';

export interface IndexPackIntent {
  pack: IndexPack;
  dryRun: boolean;
}

/** The person wants the list of what this pack builds on; `opener` is the button they pressed. */
export interface OpenListIntent {
  pack: IndexPack;
  opener: HTMLElement;
}

/**
 * The packs Open Packs publishes in a release, as its registration index lists
 * them: each after the packs it depends on. Beside each, what Charter holds
 * under that id and of that identity, if anything. Registering asks Charter to
 * fetch the archive the index names, checked against its digest; a held pack
 * is replaced only at the revision shown. Where another pack holds the id, the
 * row says so and offers no replacement, because it would be none; Preview
 * still asks Charter. Where packs it builds on are not held, the row's button
 * opens the list of them instead, and sends nothing.
 */
@Component({
  selector: 'app-index-table',
  imports: [HlmTableImports, ToneBadge],
  // The font would draw "==" and ">=" as one sign; ranges are shown as published.
  host: { class: 'block [font-variant-ligatures:none]' },
  template: `
    <div hlmTableContainer>
      <table hlmTable>
        <caption class="sr-only">Packs in the Open Packs registration index {{ tag() }}</caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col">#</th>
            <th hlmTh scope="col">Pack</th>
            <th hlmTh scope="col">Version</th>
            <th hlmTh scope="col">Depends on</th>
            <th hlmTh scope="col">Charter holds</th>
            <th hlmTh scope="col">Archive</th>
            <th hlmTh scope="col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (p of packs(); track $index; let i = $index) {
            @let m = matches()?.get(p);
            <tr hlmTr>
              <td hlmTd class="text-muted-foreground font-mono text-xs">{{ i + 1 }}</td>
              <td hlmTd>
                <span class="font-mono text-sm font-medium">{{ p.name }}</span>
                @if (p.level) {
                  <span class="text-muted-foreground ml-1 text-xs">{{ p.level }}</span>
                }
              </td>
              <td hlmTd class="font-mono text-xs">{{ p.version }}</td>
              <td hlmTd class="text-xs whitespace-normal">
                @for (d of p.depends_on ?? []; track $index) {
                  <div class="font-mono">
                    {{ d.name ?? d.descriptor_pack_id }}
                    @if (d.range) {
                      <span class="text-muted-foreground">{{ d.range }}</span>
                    }
                  </div>
                } @empty {
                  <span class="text-muted-foreground">—</span>
                }
              </td>
              <td hlmTd class="min-w-56 text-xs whitespace-normal">
                @if (!m) {
                  <span class="text-muted-foreground">{{ reading() ? 'reading Charter…' : 'not known' }}</span>
                } @else if (m.kind === 'none') {
                  <span class="text-muted-foreground">not held</span>
                } @else if (m.kind === 'elsewhere') {
                  held as <span class="font-mono">{{ m.elsewhere.join(', ') }}</span>
                } @else {
                  @if (m.kind === 'other') {
                    <div class="font-medium">another pack holds this id</div>
                  }
                  @if (m.held.pack.version) {
                    <span class="font-mono">{{ m.held.pack.version }}</span>
                  } @else {
                    <span>held</span>
                  }
                  @if (m.held.pack.registrationState; as state) {
                    <app-tone-badge class="ml-1" [label]="state" [tone]="tone(state)" />
                  }
                  @if (m.held.revision) {
                    <div class="text-muted-foreground font-mono" [title]="m.held.revision">{{ m.held.revision.slice(0, 15) }}…</div>
                  } @else {
                    <div class="text-muted-foreground break-words">revision could not be read: {{ m.held.unreadable }}</div>
                  }
                  @if (m.held.refusedClosure) {
                    <div class="break-words">Charter refuses its closure: {{ m.held.refusedClosure }}</div>
                  }
                  @if (m.kind === 'other') {
                    <div>held descriptor id <span class="font-mono break-all">{{ m.held.pack.descriptorPackId }}</span></div>
                    <div>index descriptor id <span class="font-mono break-all">{{ p.descriptor_pack_id }}</span></div>
                    @if (m.elsewhere.length) {
                      <div>this pack is held as <span class="font-mono">{{ m.elsewhere.join(', ') }}</span></div>
                    }
                    <div class="mt-1" [id]="'index-other-' + i">
                      No replacement is offered here.
                      @if (m.held.revision && assetBaseUrl()) {
                        Preview asks Charter how it would answer a replacement.
                      }
                      The other pack can be removed through Charter's API, not here, if Charter allows it.
                    </div>
                  } @else {
                    @if (!m.compared) {
                      <div>matched by id only: a descriptor id is missing</div>
                    }
                    @if (m.elsewhere.length) {
                      <div>also held as <span class="font-mono">{{ m.elsewhere.join(', ') }}</span></div>
                    }
                  }
                }
              </td>
              <td hlmTd class="text-xs whitespace-normal">
                @if (assetBaseUrl()) {
                  <a class="font-mono underline-offset-4 hover:underline" [href]="assetBaseUrl() + '/' + p.asset" rel="noopener noreferrer" target="_blank">{{ p.asset }}</a>
                } @else {
                  <span class="font-mono">{{ p.asset }}</span>
                }
                <div class="text-muted-foreground font-mono break-all" [title]="'sha256 ' + p.sha256">sha256 {{ p.sha256.slice(0, 12) }}…</div>
              </td>
              <td hlmTd class="whitespace-nowrap text-right">
                <button type="button" [class]="actionClass" [disabled]="disabled() || !assetBaseUrl()" [attr.aria-label]="'Preview ' + p.name" [attr.aria-describedby]="m?.kind === 'other' ? 'index-other-' + i : null" (click)="intent.emit({ pack: p, dryRun: true })">Preview</button>
                @if (m?.kind !== 'other') {
                  @if (withOthers(p); as label) {
                    <button #opener type="button" [class]="actionClass" [disabled]="disabled()" [attr.aria-label]="label + ' ' + p.name" (click)="openList.emit({ pack: p, opener })">{{ label }}</button>
                  } @else {
                    <button type="button" [class]="actionClass" [disabled]="disabled() || !assetBaseUrl()" [attr.aria-label]="(m?.kind === 'same' ? 'Replace held ' : 'Register ') + p.name" (click)="intent.emit({ pack: p, dryRun: false })">{{ m?.kind === 'same' ? 'Replace' : 'Register' }}</button>
                  }
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class IndexTable {
  readonly packs = input.required<IndexPack[]>();
  readonly tag = input('');
  readonly assetBaseUrl = input<string | null>(null);
  /** How what Charter holds matches each pack; null while it is not known. */
  readonly matches = input<ReadonlyMap<IndexPack, HeldMatch> | null>(null);
  /** The list each pack would be registered with; null while it is not known. */
  readonly lists = input<ReadonlyMap<IndexPack, RegistrationList> | null>(null);
  /** Whether what Charter holds is being read. */
  readonly reading = input(false);
  readonly disabled = input(false);
  readonly intent = output<IndexPackIntent>();
  readonly openList = output<OpenListIntent>();
  protected tone = toneOf;
  protected readonly actionClass =
    'scroll-mt-20 border-border hover:bg-muted focus-visible:ring-ring ml-1 rounded-md border px-2 py-0.5 text-xs outline-none focus-visible:ring-2 disabled:opacity-50';

  /** The words of a row's button where others are registered with the pack; null where nothing else is missing. */
  protected withOthers(pack: IndexPack): string | null {
    const list = this.lists()?.get(pack);
    if (!list?.othersMissing) return null;
    return `${replacement(list) ? 'Replace' : 'Register'} with ${list.othersMissing} ${list.othersMissing === 1 ? 'other' : 'others'}…`;
  }
}
