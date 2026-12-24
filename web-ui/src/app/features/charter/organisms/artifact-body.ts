import { Component, computed, input } from '@angular/core';

import { StructuredValue, labelOf } from '../../../ui';
import type { ArtifactEnvelope } from '../data-access/charter.models';
import { MissionTypeDefinition } from './mission-type-definition';

const ENVELOPE_MEMBERS = new Set(['kind', 'id', 'packId', '_links', 'governance']);

/** The member of an envelope that holds the kind's own body, such as `directive` or `agentProfile`. */
export function bodyMemberOf(envelope: ArtifactEnvelope): string | null {
  const members = Object.keys(envelope).filter((k) => !ENVELOPE_MEMBERS.has(k));
  return members.length === 1 ? members[0] : null;
}

/**
 * An artefact's body, rendered from what Charter answered. A mission type's
 * steps and lifecycle are laid out in the order Charter gives them; every
 * other member is shown as it comes.
 */
@Component({
  selector: 'app-artifact-body',
  imports: [StructuredValue, MissionTypeDefinition],
  host: { class: 'flex flex-col gap-6' },
  template: `
    @if (kind() === 'mission_type' && body(); as mt) {
      <app-mission-type-definition [definition]="mt" />
    }
    @if (rest(); as rest) {
      <section aria-labelledby="artifact-body-heading">
        <h2 id="artifact-body-heading" class="mb-3 text-sm font-semibold">{{ bodyLabel() }}</h2>
        <app-structured-value [value]="rest" />
      </section>
    }
    @if (governance()?.length) {
      <section aria-labelledby="artifact-governance-heading">
        <h2 id="artifact-governance-heading" class="mb-3 text-sm font-semibold">Governance it links to</h2>
        <app-structured-value [value]="governance()" />
      </section>
    }
  `,
})
export class ArtifactBody {
  readonly envelope = input.required<ArtifactEnvelope>();

  protected readonly kind = computed(() => this.envelope().kind);
  private readonly member = computed(() => bodyMemberOf(this.envelope()));
  protected readonly bodyLabel = computed(() => labelOf(this.member() ?? 'content'));
  protected readonly body = computed<Record<string, unknown> | null>(() => {
    const m = this.member();
    const value = m ? this.envelope()[m] : null;
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  });
  /** The body without what the mission type layout already shows. */
  protected readonly rest = computed(() => {
    const body = this.body();
    if (!body) {
      const { kind, id, packId, _links, governance, ...others } = this.envelope();
      void kind; void id; void packId; void _links; void governance;
      return Object.keys(others).length ? others : null;
    }
    if (this.kind() !== 'mission_type') return body;
    const { steps, lifecycle, ...others } = body;
    void steps; void lifecycle;
    return others;
  });
  protected readonly governance = computed(() => {
    const g = this.envelope()['governance'];
    return Array.isArray(g) ? g : null;
  });
}
