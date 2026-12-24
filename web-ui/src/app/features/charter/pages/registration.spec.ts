import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import { refused } from '../data-access/result';
import { archiveContentType } from '../organisms/registration-form';
import { RegistrationState, registrationLabel } from '../state/registration.state';
import { FixtureCharterPort } from '../testing';
import { RegistrationPage } from './registration.page';

function setup(port: FixtureCharterPort) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
  });
  const fixture = TestBed.createComponent(RegistrationPage);
  return fixture;
}

describe('RegistrationPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('lists the index in its order, beside what Charter holds', async () => {
    const fixture = setup(new FixtureCharterPort());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')).map((r) => r.textContent ?? '');
    expect(rows[0]).toContain('foundation');
    expect(rows[0]).toContain('registered');
    expect(rows[1]).toContain('python');
    expect(rows[1]).toContain('foundation');
  });

  it('asks Charter to fetch the archive the index names, with its digest', async () => {
    const port = new FixtureCharterPort();
    const fixture = setup(port);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')[1];
    (Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Preview') as HTMLButtonElement).click();
    await fixture.whenStable();
    const call = port.calls.find((c) => c.method === 'registerFromSource');
    expect(call?.args).toEqual([
      { kind: 'https_archive', packId: 'python', url: 'https://example.test/download/v0.4.0/python-v0.4.0.tar.gz', sha256: 'b'.repeat(64) },
      true,
    ]);
  });
});

describe('RegistrationState', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('follows a registration from 202 to its end', async () => {
    vi.useFakeTimers();
    try {
      const port = new FixtureCharterPort();
      TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
      const state = TestBed.inject(RegistrationState);
      state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
      await vi.advanceTimersByTimeAsync(0);
      expect(state.inHand()?.following).toBe(true);
      await vi.advanceTimersByTimeAsync(1100);
      const h = state.inHand()!;
      expect(h.following).toBe(false);
      expect(h.result).toMatchObject({ kind: 'ok', data: { state: 'succeeded', result: { outcome: 'created' } } });
      expect(port.calls.filter((c) => c.method === 'offering').length).toBeGreaterThanOrEqual(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops at Charter's refusal of the request, without polling", async () => {
    const port = new FixtureCharterPort({
      registerFromSource: refused({ title: 'Pack source unavailable', status: 503, code: 'pack_source_unavailable' }),
    });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    state.submit({ via: 'source', source: { kind: 'git', packId: 'p', url: 'https://h/r.git', ref: 'refs/tags/v1' }, dryRun: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(state.inHand()).toMatchObject({ following: false, result: { kind: 'refused', problem: { code: 'pack_source_unavailable' } } });
    expect(port.calls.some((c) => c.method === 'registration')).toBe(false);
  });

  it('labels and types requests from what the person gave', () => {
    expect(registrationLabel({ via: 'source', source: { kind: 'filesystem', packId: 'p', path: 'p' }, dryRun: true })).toBe('Preview of p from filesystem p');
    expect(archiveContentType('pack.tar.gz')).toBe('application/gzip');
    expect(archiveContentType('pack.zip')).toBe('application/zip');
    expect(archiveContentType('pack.tar')).toBeNull();
  });
});
