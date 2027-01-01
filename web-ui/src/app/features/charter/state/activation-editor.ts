import type { CharterPort } from '../data-access/charter-port';
import type { ActivationChange, ActivationConfig, Problem } from '../data-access/charter.models';
import type { Result } from '../data-access/result';

/** What the person asks to do to an activation. Charter decides whether it happens. */
export type ActivationIntent =
  | { type: 'select'; kind: string; artifactId: string }
  | { type: 'unselect'; kind: string; artifactId: string }
  | { type: 'exclude'; kind: string; artifactId: string }
  | { type: 'reactivate'; kind: string; artifactId: string }
  | { type: 'applyPreset'; presetId: string; force: boolean; replace: boolean }
  | { type: 'setPacks'; packIds: string[] }
  | { type: 'delete' };

/** How a write ended, for the person to read. */
export type WriteOutcome =
  | { kind: 'changed'; label: string; change: ActivationChange | null; deleted: boolean }
  | { kind: 'refused'; label: string; problem: Problem; stale: boolean; retryAfter?: string }
  | { kind: 'unavailable'; label: string; reason: string };

/**
 * A write to an activation. `fromList`: it named the revision Charter's list gave, not that of a read of the activation.
 * `readSince`: a stale answer that came while another activation was shown, told on return after the page read the
 * activation, or Charter's list, again.
 */
export type ActivationOutcome = WriteOutcome & { readonly fromList?: true; readonly readSince?: 'activation' | 'list' };

interface IntentEntry<I extends ActivationIntent> {
  label: (intent: I) => string;
  run: (port: CharterPort, activationId: string, ifMatch: string, intent: I, config: ActivationConfig) => Promise<Result<unknown>>;
}

type IntentTable = { [T in ActivationIntent['type']]: IntentEntry<Extract<ActivationIntent, { type: T }>> };

/**
 * The intent table: each intention maps to exactly one Charter operation. The
 * write names the revision the page read (If-Match). After any outcome the
 * page re-reads what it shows; a stale revision is never retried.
 */
export const ACTIVATION_INTENTS: IntentTable = {
  select: {
    label: (i) => `Select ${i.kind} ${i.artifactId}`,
    run: (port, id, etag, i) => port.selectArtifact(id, i.kind, i.artifactId, etag),
  },
  unselect: {
    label: (i) => `Unselect ${i.kind} ${i.artifactId}`,
    run: (port, id, etag, i) => port.unselectArtifact(id, i.kind, i.artifactId, etag),
  },
  exclude: {
    label: (i) => `Exclude ${i.kind} ${i.artifactId}`,
    run: (port, id, etag, i) => port.excludeArtifact(id, i.kind, i.artifactId, etag),
  },
  reactivate: {
    label: (i) => `Reactivate ${i.kind} ${i.artifactId}`,
    run: (port, id, etag, i) => port.reactivateArtifact(id, i.kind, i.artifactId, etag),
  },
  applyPreset: {
    label: (i) => `Apply preset ${i.presetId}${i.replace ? ' (replace)' : ''}${i.force ? ' (force)' : ''}`,
    run: (port, id, etag, i) =>
      port.applyPreset(id, i.presetId, etag, { ...(i.force ? { force: true } : {}), ...(i.replace ? { replace: true } : {}) }),
  },
  setPacks: {
    label: (i) => `Build on ${i.packIds.join(', ') || 'no pack'}`,
    run: (port, id, etag, i, config) => port.replaceActivation(id, withPacks(config, i.packIds), etag),
  },
  delete: {
    label: () => 'Delete the activation',
    run: (port, id, etag) => port.deleteActivation(id, etag),
  },
};

/**
 * The stored document with its packs set to those chosen, in the order
 * chosen; a pack kept keeps what the document said of it. Everything else in
 * the document is sent back as Charter answered it.
 */
export function withPacks(config: ActivationConfig, packIds: string[]): ActivationConfig {
  const existing = new Map(config.packs.map((p) => [p.packId, p]));
  return { ...config, packs: packIds.map((packId) => existing.get(packId) ?? { packId }) };
}

/** Runs one intention and says how it ended. Never throws. */
export async function performIntent(
  port: CharterPort,
  activationId: string,
  ifMatch: string,
  config: ActivationConfig,
  intent: ActivationIntent,
): Promise<WriteOutcome> {
  const entry = ACTIVATION_INTENTS[intent.type] as IntentEntry<ActivationIntent>;
  return outcomeOf(await entry.run(port, activationId, ifMatch, intent, config), entry.label(intent), intent.type === 'delete');
}

/**
 * Deletes an activation at the revision Charter's list gives, for one Charter
 * refuses to read. Charter reads no packs for a delete that names a revision.
 */
export async function deleteAtRevision(port: CharterPort, activationId: string, revision: string): Promise<ActivationOutcome> {
  const intent = { type: 'delete' } as const;
  const result = await port.deleteActivation(activationId, `"${revision}"`);
  return { ...outcomeOf(result, ACTIVATION_INTENTS.delete.label(intent), true), fromList: true };
}

function outcomeOf(result: Result<unknown>, label: string, deleted: boolean): WriteOutcome {
  switch (result.kind) {
    case 'ok': {
      const data = result.data as Partial<ActivationChange> | null;
      const change = data && Array.isArray(data.applied) ? (data as ActivationChange) : null;
      return { kind: 'changed', label, change, deleted };
    }
    case 'refused':
      return { kind: 'refused', label, problem: result.problem, stale: result.status === 412, retryAfter: result.retryAfter };
    case 'unavailable':
      return { kind: 'unavailable', label, reason: result.reason };
  }
}
