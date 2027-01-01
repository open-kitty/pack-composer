import { Component, computed, input, output } from '@angular/core';

import type { KindGroup } from '../state/relations';
import type { TitlesStatus } from '../state/relations.state';
import { KindIcon } from './kind-icon';
import { NodeRows } from './node-rows';

/** Every node of an activation by kind, narrowed by a part of an id or of a directive's title. */
@Component({
  selector: 'app-node-list',
  imports: [KindIcon, NodeRows],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <p class="text-sm">
      Choose an artefact or a step (action) to see what points at it and what it points at.
    </p>
    <label class="flex max-w-md flex-col gap-1 text-sm">
      Find by id or directive title
      <input
        #field
        type="text"
        autocomplete="off"
        spellcheck="false"
        class="border-input bg-background rounded-md border px-2 py-1.5 font-mono text-sm"
        [value]="find()"
        (input)="findChange.emit(field.value)"
      />
    </label>
    <p role="status" class="text-muted-foreground text-sm [overflow-wrap:anywhere]">
      {{ summary() }}
    </p>
    <div class="gap-x-6 @min-[40rem]:columns-2 @min-[64rem]:columns-3">
      @for (group of matching(); track group.kind) {
        <section class="border-border mb-4 break-inside-avoid rounded-md border">
          <header class="bg-muted flex items-center gap-2 rounded-t-md px-3 py-1.5">
            <app-kind-icon [kind]="group.kind" />
            <h2 [id]="'kind-' + $index" class="min-w-0 font-mono text-sm font-semibold break-words">
              {{ group.kind }}
            </h2>
            &ngsp;<span class="text-muted-foreground ml-auto text-xs">{{
              group.nodes.length
            }}</span>
          </header>
          <app-node-rows
            [nodes]="group.nodes"
            [labelledBy]="'kind-' + $index"
            [what]="(needle() ? 'matching ' : '') + group.kind"
            [opened]="opened().includes(group.kind)"
            (open)="openKind.emit(group.kind)"
          />
        </section>
      }
    </div>
  `,
})
export class NodeList {
  readonly groups = input.required<KindGroup[]>();
  readonly find = input('');
  /** The kinds shown in full. */
  readonly opened = input<readonly string[]>([]);
  readonly titlesStatus = input.required<TitlesStatus>();
  /** Whether Charter says that something is missing in what it lists. */
  readonly incomplete = input(false);
  readonly findChange = output<string>();
  readonly openKind = output<string>();

  protected readonly needle = computed(() => this.find().trim().toLowerCase());

  protected readonly matching = computed(() => {
    const needle = this.needle();
    if (!needle) return this.groups();
    const matches = (words?: string) => words?.toLowerCase().includes(needle) ?? false;
    return this.groups()
      .map(({ kind, nodes }) => ({
        kind,
        nodes: nodes.filter((node) => matches(node.id) || matches(node.title)),
      }))
      .filter((group) => group.nodes.length > 0);
  });

  protected readonly summary = computed(() => {
    const all = count(this.groups());
    if (!this.needle()) return `${all} listed`;
    const found = count(this.matching());
    if (found > 0) return `${found} of ${all} match`;
    const find = this.find().trim();
    return this.incomplete()
      ? `Nothing listed here contains “${find}”. The list is not complete.`
      : nothing(find, this.titlesStatus());
  });
}

function count(groups: KindGroup[]): number {
  return groups.reduce((sum, group) => sum + group.nodes.length, 0);
}

/** That nothing matches, claimed only of what could be looked through. */
function nothing(find: string, titles: TitlesStatus): string {
  switch (titles) {
    case 'reading':
      return `No id contains “${find}”. The titles of directives are still being read.`;
    case 'missing':
      return `No id contains “${find}”. The titles of directives could not be read.`;
    case 'partly':
      return `No id and none of the titles that could be read contains “${find}”.`;
    case 'gaps':
      return `No id and none of the titles known here contains “${find}”. There may be more titles.`;
    default:
      return `No id and no directive title in this activation contains “${find}”.`;
  }
}
