import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';

import { MarkdownContent } from './markdown-content';

/** Turns a member name (camelCase or snake_case) into a label: `integrityRules` → `Integrity rules`. */
export function labelOf(key: string): string {
  const words = key
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Whether a value carries nothing to show. */
export function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.every(isBlank);
  if (typeof value === 'object') return Object.entries(value).every(([k, v]) => k === '_links' || isBlank(v));
  return false;
}

type Node =
  | { type: 'text'; value: string; markdown: boolean }
  | { type: 'scalar'; value: string }
  | { type: 'list'; items: Node[]; inline: boolean }
  | { type: 'record'; entries: { key: string; label: string; node: Node }[] };

const MAX_DEPTH = 8;

/** Builds a render tree from any JSON value; skips `_links` and blank members. */
export function toNode(value: unknown, depth = 0): Node {
  if (typeof value === 'string') {
    const markdown = value.includes('\n') || /[*_`#]|\]\(/.test(value);
    return { type: 'text', value, markdown };
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return { type: 'scalar', value: String(value) };
  }
  if (Array.isArray(value)) {
    const shown = value.filter((v) => !isBlank(v));
    const inline = shown.every((v) => typeof v !== 'object' && !(typeof v === 'string' && v.length > 60));
    return { type: 'list', items: shown.map((v) => toNode(v, depth + 1)), inline };
  }
  if (value && typeof value === 'object') {
    if (depth >= MAX_DEPTH) return { type: 'scalar', value: JSON.stringify(value) };
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([k, v]) => k !== '_links' && !isBlank(v))
      .map(([k, v]) => ({ key: k, label: labelOf(k), node: toNode(v, depth + 1) }));
    return { type: 'record', entries };
  }
  return { type: 'scalar', value: '' };
}

/**
 * Renders any JSON value Charter answers, as it comes: records as definition
 * lists, lists as lists, longer text as sanitised Markdown. It interprets
 * nothing; it is the fallback presentation for every artefact kind.
 */
@Component({
  selector: 'app-structured-value',
  imports: [MarkdownContent, NgTemplateOutlet],
  host: { class: 'block' },
  template: `
    <ng-template #render let-node>
      @switch (node.type) {
        @case ('text') {
          @if (node.markdown) {
            <app-markdown-content class="text-sm" [markdown]="node.value" />
          } @else {
            <span class="text-sm">{{ node.value }}</span>
          }
        }
        @case ('scalar') {
          <code class="bg-muted rounded px-1 py-0.5 font-mono text-xs">{{ node.value }}</code>
        }
        @case ('list') {
          @if (node.inline) {
            <ul class="flex flex-wrap gap-1.5" role="list">
              @for (item of node.items; track $index) {
                <li class="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{{ item.value }}</li>
              }
            </ul>
          } @else {
            <ol class="flex flex-col gap-2" role="list">
              @for (item of node.items; track $index) {
                <li class="border-border rounded-md border p-2">
                  <ng-container *ngTemplateOutlet="render; context: { $implicit: item }" />
                </li>
              }
            </ol>
          }
        }
        @case ('record') {
          <dl class="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[minmax(8rem,max-content)_1fr]">
            @for (entry of node.entries; track entry.key) {
              <dt class="text-muted-foreground text-sm font-medium">{{ entry.label }}</dt>
              <dd class="min-w-0">
                <ng-container *ngTemplateOutlet="render; context: { $implicit: entry.node }" />
              </dd>
            }
          </dl>
        }
      }
    </ng-template>
    <ng-container *ngTemplateOutlet="render; context: { $implicit: node() }" />
  `,
})
export class StructuredValue {
  readonly value = input<unknown>(null);
  protected readonly node = computed(() => toNode(this.value()));
}
