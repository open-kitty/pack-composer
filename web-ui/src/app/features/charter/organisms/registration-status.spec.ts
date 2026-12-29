import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { PackRegistrationResult } from '../data-access/charter.models';
import { NOTICES, answered } from '../testing';
import { RegistrationStatusView } from './registration-status';

describe('RegistrationStatusView, on what is in force', () => {
  afterEach(() => TestBed.resetTestingModule());

  /** The last sentence beside the next steps, once a registration succeeded with this. */
  function saidOf(result: Partial<PackRegistrationResult>) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const answer = answered('succeeded');
    if (answer.kind === 'ok') Object.assign(answer.data.result!, { packId: 'acme', ...result });
    const fixture = TestBed.createComponent(RegistrationStatusView);
    fixture.componentRef.setInput('inHand', { label: 'l', dryRun: false, packId: 'acme', result: answer, following: false, end: 'succeeded' });
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('nav span')?.textContent?.trim();
  }

  it('says that nothing is, for a pack that is new', () => {
    expect(saidOf({ outcome: 'created', notices: NOTICES })).toBe('Registering puts nothing in force; an activation does.');
  });

  it('says that activations may have changed, for a pack that was replaced', () => {
    expect(saidOf({ outcome: 'replaced' })).toBe('Activations that use acme may have changed.');
    TestBed.resetTestingModule();
    expect(saidOf({ outcome: 'replaced', notices: NOTICES })).toBe('Activations that use acme may have changed. See “What this changes for force”.');
  });
});
