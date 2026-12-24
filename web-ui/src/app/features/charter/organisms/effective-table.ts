import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmTableImports } from '@spartan-ng/helm/table';

import { ToneBadge } from '../../../ui';
import type { EffectiveArtifact } from '../data-access/charter.models';
import { toneOf } from './tones';

export type ArtifactIntent = { type: 'select' | 'unselect' | 'exclude' | 'reactivate'; kind: string; artifactId: string };

/**
 * The artefacts of an activation and what Charter says of each: whether it is
 * in force (state), why (reason), the pack it comes from, whether it is
 * required, its policy and its enforcement. Provenance is Charter's.
 *
 * When editable, each row offers to select or unselect, and to exclude or
 * reactivate, by what the stored document lists; whether the write is allowed
 * is Charter's to say.
 */
@Component({
  selector: 'app-effective-table',
  imports: [HlmTableImports, RouterLink, ToneBadge],
  host: { class: 'block' },
  template: `
    <div hlmTableContainer>
      <table hlmTable>
        <caption class="sr-only">Effective artefacts of activation {{ activationId() }}</caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col">Kind</th>
            <th hlmTh scope="col">Artefact</th>
            <th hlmTh scope="col">Pack</th>
            <th hlmTh scope="col">State</th>
            <th hlmTh scope="col">Reason</th>
            <th hlmTh scope="col">Required</th>
            <th hlmTh scope="col">Policy</th>
            <th hlmTh scope="col">Enforcement</th>
            @if (editable()) {
              <th hlmTh scope="col"><span class="sr-only">Actions</span></th>
            }
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (a of items(); track a.kind + '/' + a.artifactId) {
            <tr hlmTr>
              <td hlmTd class="font-mono text-xs">{{ a.kind }}</td>
              <td hlmTd>
                <a
                  [routerLink]="['/activations', activationId(), a.kind, a.artifactId]"
                  class="font-mono text-sm underline-offset-4 hover:underline"
                >{{ a.artifactId }}</a>
              </td>
              <td hlmTd>
                <a [routerLink]="['/packs', a.packId]" class="font-mono text-xs underline-offset-4 hover:underline">{{ a.packId }}</a>
              </td>
              <td hlmTd><app-tone-badge [label]="a.state" [tone]="tone(a.state)" /></td>
              <td hlmTd class="font-mono text-xs">{{ a.reason ?? '' }}</td>
              <td hlmTd class="text-xs">{{ a.required ? 'required' : '' }}</td>
              <td hlmTd class="font-mono text-xs">{{ a.policy ?? '' }}</td>
              <td hlmTd class="font-mono text-xs">{{ a.enforcement ?? '' }}</td>
              @if (editable()) {
                @let key = a.kind + '/' + a.artifactId;
                <td hlmTd class="whitespace-nowrap text-right">
                  @if (selected().has(key)) {
                    <button type="button" [class]="actionClass" [disabled]="disabled()" [attr.aria-label]="'Unselect ' + a.kind + ' ' + a.artifactId" (click)="intent.emit({ type: 'unselect', kind: a.kind, artifactId: a.artifactId })">Unselect</button>
                  } @else {
                    <button type="button" [class]="actionClass" [disabled]="disabled()" [attr.aria-label]="'Select ' + a.kind + ' ' + a.artifactId" (click)="intent.emit({ type: 'select', kind: a.kind, artifactId: a.artifactId })">Select</button>
                  }
                  @if (excluded().has(key)) {
                    <button type="button" [class]="actionClass" [disabled]="disabled()" [attr.aria-label]="'Reactivate ' + a.kind + ' ' + a.artifactId" (click)="intent.emit({ type: 'reactivate', kind: a.kind, artifactId: a.artifactId })">Reactivate</button>
                  } @else {
                    <button type="button" [class]="actionClass" [disabled]="disabled()" [attr.aria-label]="'Exclude ' + a.kind + ' ' + a.artifactId" (click)="intent.emit({ type: 'exclude', kind: a.kind, artifactId: a.artifactId })">Exclude</button>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class EffectiveTable {
  readonly activationId = input.required<string>();
  readonly items = input.required<EffectiveArtifact[]>();
  readonly editable = input(false);
  readonly disabled = input(false);
  /** `kind/id` of what the stored document selects. */
  readonly selected = input<ReadonlySet<string>>(new Set());
  /** `kind/id` of what the stored document excludes. */
  readonly excluded = input<ReadonlySet<string>>(new Set());
  readonly intent = output<ArtifactIntent>();
  protected tone = toneOf;
  protected readonly actionClass =
    'border-border hover:bg-muted focus-visible:ring-ring ml-1 rounded-md border px-2 py-0.5 text-xs outline-none focus-visible:ring-2 disabled:opacity-50';
}
