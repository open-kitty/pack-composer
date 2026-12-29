import { refused } from '../data-access/result';
import { FixtureCharterPort, FIXTURES } from '../testing';
import { performIntent, withPacks } from './activation-editor';

describe('activation intents', () => {
  it('maps an intention to one Charter write naming the revision read', async () => {
    const port = new FixtureCharterPort();
    const outcome = await performIntent(port, 'a', '"sha256:etag"', FIXTURES.activation.config, {
      type: 'select',
      kind: 'directive',
      artifactId: 'DIRECTIVE_010',
    });
    expect(port.calls).toEqual([{ method: 'selectArtifact', args: ['a', 'directive', 'DIRECTIVE_010', '"sha256:etag"', undefined] }]);
    expect(outcome).toMatchObject({ kind: 'changed', change: { applied: [{ change: 'added' }] } });
  });

  it('reports a stale revision as stale, and makes no second call', async () => {
    const port = new FixtureCharterPort({
      excludeArtifact: refused({ title: 'Precondition Failed', status: 412, detail: 'read it again' }),
    });
    const outcome = await performIntent(port, 'a', '"old"', FIXTURES.activation.config, { type: 'exclude', kind: 'tactic', artifactId: 't' });
    expect(outcome).toMatchObject({ kind: 'refused', stale: true });
    expect(port.calls).toHaveLength(1);
  });

  it("carries Charter's scope refusal as it came", async () => {
    const problem = { title: 'Forbidden', status: 403, code: 'scope_missing', detail: 'needs activation:compose' };
    const port = new FixtureCharterPort({ unselectArtifact: refused(problem) });
    const outcome = await performIntent(port, 'a', '"e"', FIXTURES.activation.config, { type: 'unselect', kind: 'directive', artifactId: 'D' });
    expect(outcome).toEqual({ kind: 'refused', label: 'Unselect directive D', problem, stale: false });
  });

  it('carries how long Charter asked to wait', async () => {
    const port = new FixtureCharterPort({ selectArtifact: refused({ title: 'Busy', status: 503 }, '5') });
    const outcome = await performIntent(port, 'a', '"e"', FIXTURES.activation.config, { type: 'select', kind: 'directive', artifactId: 'D' });
    expect(outcome).toMatchObject({ kind: 'refused', retryAfter: '5' });
  });

  it('sends only the options chosen with a preset', async () => {
    const port = new FixtureCharterPort();
    await performIntent(port, 'a', '"e"', FIXTURES.activation.config, { type: 'applyPreset', presetId: 'minimal', force: false, replace: true });
    expect(port.calls[0]).toEqual({ method: 'applyPreset', args: ['a', 'minimal', '"e"', { replace: true }] });
  });

  it('changes the packs and keeps the rest of the document', () => {
    const config = { schemaVersion: 2, packs: [{ packId: 'a', pin: 'x' }, { packId: 'b' }], selected: { directive: ['D'] } };
    expect(withPacks(config, ['b', 'c'])).toEqual({ schemaVersion: 2, packs: [{ packId: 'b' }, { packId: 'c' }], selected: { directive: ['D'] } });
    expect(withPacks(config, ['a']).packs).toEqual([{ packId: 'a', pin: 'x' }]);
  });
});
