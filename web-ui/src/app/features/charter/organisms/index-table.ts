import { Component, input, output } from '@angular/core';
import { HlmTableImports } from '@spartan-ng/helm/table';

import { ToneBadge } from '../../../ui';
import type { IndexPack } from '../data-access/charter.models';
import type { HeldPack } from '../state/registration.state';
import { toneOf } from './tones';

export interface IndexPackIntent {
  pack: IndexPack;
  dryRun: boolean;
}

/**
 * The packs Open Packs publishes in a release, as its registration index lists
 * them: each after the packs it depends on. Beside each, what Charter holds
 * under that id, if anything. Registering asks Charter to fetch the archive
 * the index names, checked against its digest; a held pack is replaced only
 * at the revision shown.
 */
@Component({
  selector: 'app-index-table',
  imports: [HlmTableImports, ToneBadge],
  host: { class: 'block' },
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
          @for (p of packs(); track p.name; let i = $index) {
            @let h = held()?.get(p.name);
            <tr hlmTr>
              <td hlmTd class="text-muted-foreground font-mono text-xs">{{ i + 1 }}</td>
              <td hlmTd>
                <span class="font-mono text-sm font-medium">{{ p.name }}</span>
                @if (p.level) {
                  <span class="text-muted-foreground ml-1 text-xs">{{ p.level }}</span>
                }
              </td>
              <td hlmTd class="font-mono text-xs">{{ p.version }}</td>
              <td hlmTd class="text-xs">
                @for (d of p.depends_on ?? []; track $index) {
                  <span class="mr-2 inline-block font-mono">{{ d.name ?? d.descriptor_pack_id }}</span>
                } @empty {
                  <span class="text-muted-foreground">—</span>
                }
              </td>
              <td hlmTd class="text-xs">
                @if (h) {
                  <span class="font-mono">{{ h.pack.version }}</span>
                  <app-tone-badge class="ml-1" [label]="h.pack.registrationState" [tone]="tone(h.pack.registrationState)" />
                  @if (h.revision) {
                    <div class="text-muted-foreground font-mono" [title]="h.revision">{{ h.revision.slice(0, 15) }}…</div>
                  }
                } @else if (held() === null) {
                  <span class="text-muted-foreground">reading Charter…</span>
                } @else {
                  <span class="text-muted-foreground">not held</span>
                }
              </td>
              <td hlmTd class="text-xs">
                @if (assetBaseUrl()) {
                  <a class="font-mono underline-offset-4 hover:underline" [href]="assetBaseUrl() + '/' + p.asset" rel="noopener noreferrer" target="_blank">{{ p.asset }}</a>
                } @else {
                  <span class="font-mono">{{ p.asset }}</span>
                }
                <div class="text-muted-foreground font-mono break-all" [title]="'sha256 ' + p.sha256">sha256 {{ p.sha256.slice(0, 12) }}…</div>
              </td>
              <td hlmTd class="whitespace-nowrap text-right">
                <button type="button" [class]="actionClass" [disabled]="disabled() || !assetBaseUrl()" [attr.aria-label]="'Preview ' + p.name" (click)="intent.emit({ pack: p, dryRun: true })">Preview</button>
                <button type="button" [class]="actionClass" [disabled]="disabled() || !assetBaseUrl()" [attr.aria-label]="(h ? 'Replace held ' : 'Register ') + p.name" (click)="intent.emit({ pack: p, dryRun: false })">{{ h ? 'Replace' : 'Register' }}</button>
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
  /** What Charter holds, by pack id; null while it is not known. */
  readonly held = input<ReadonlyMap<string, HeldPack> | null>(null);
  readonly disabled = input(false);
  readonly intent = output<IndexPackIntent>();
  protected tone = toneOf;
  protected readonly actionClass =
    'border-border hover:bg-muted focus-visible:ring-ring ml-1 rounded-md border px-2 py-0.5 text-xs outline-none focus-visible:ring-2 disabled:opacity-50';
}
