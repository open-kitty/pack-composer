import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CharterPort } from '../data-access/charter-port';
import { ok } from '../data-access/result';
import { FixtureCharterPort } from '../testing';
import { EffectiveArtifactState, type EffectiveKey } from './activation.state';

const KEY: EffectiveKey = { activationId: 'my-project', kind: 'directive', artifactId: 'same-id' };

async function open() {
  const port = new FixtureCharterPort();
  // One pack holds every artefact, so that only the key can tell two bodies apart.
  port.effectiveArtifact = async (activationId, kind, artifactId) => {
    port.calls.push({ method: 'effectiveArtifact', args: [activationId, kind, artifactId] });
    const moment = { revision: 'r', governanceFingerprint: 'g' };
    return ok({ activationId, kind, artifactId, packId: 'p', state: 'active', ...moment });
  };
  TestBed.configureTestingModule({
    providers: [EffectiveArtifactState, { provide: CharterPort, useValue: port }],
  });
  const state = TestBed.inject(EffectiveArtifactState);
  /** What is read for this key. */
  const select = async (key: EffectiveKey) => {
    port.calls.length = 0;
    state.select(key);
    await TestBed.inject(ApplicationRef).whenStable();
    return port.calls.map(({ method, args }) => [method, ...args]);
  };
  return { state, select };
}

describe('EffectiveArtifactState', () => {
  it.each<[string, Partial<EffectiveKey>]>([
    ['activation', { activationId: 'java-project' }],
    ['kind', { kind: 'tactic' }],
    ['id', { artifactId: 'other-id' }],
  ])('reads artefact and body of a key with another %s', async (_, other) => {
    const { state, select } = await open();
    await select(KEY);
    const key = { ...KEY, ...other };
    const calls = await select(key);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual(['effectiveArtifact', key.activationId, key.kind, key.artifactId]);
    expect(calls[1].slice(-2)).toEqual([key.kind, key.artifactId]);
    expect(state.effective.view().data).toMatchObject(key);
  });

  it('reads nothing for an equal key', async () => {
    const { select } = await open();
    expect(await select(KEY)).toHaveLength(2);
    expect(await select({ ...KEY })).toEqual([]);
  });
});
