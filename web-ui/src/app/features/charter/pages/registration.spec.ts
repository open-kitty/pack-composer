import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import { ok, refused, unavailable } from '../data-access/result';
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
    expect(rows[1]).toContain('rust');
    expect(rows[1]).toContain('not held');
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
      { kind: 'https_archive', packId: 'rust', url: 'https://example.test/download/v0.4.0/rust-v0.4.0.tar.gz', sha256: 'b'.repeat(64) },
      true,
      { ifNoneMatch: '*' },
    ]);
  });

  it('replaces a held pack only at the revision it shows', async () => {
    const port = new FixtureCharterPort();
    const fixture = setup(port);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')[0];
    const replace = Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Replace') as HTMLButtonElement;
    replace.click();
    await fixture.whenStable();
    expect(port.calls.find((c) => c.method === 'registerFromSource')?.args[2]).toEqual({ ifMatch: '"sha256:p"' });
  });

  it('a native submit event reaching the form sends nothing and throws nothing', async () => {
    const port = new FixtureCharterPort();
    const errors: unknown[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (e: unknown) => errors.push(e) } }] });
    const fixture = setup(port);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('app-registration-form input:not([type])') as HTMLInputElement;
    input.value = 'mine';
    input.dispatchEvent(new Event('input'));
    // Pressing Enter in a form fires a native submit that bubbles; it once reached an output named submit.
    input.dispatchEvent(new Event('submit', { bubbles: true }));
    await fixture.whenStable();
    expect(errors).toEqual([]);
    expect(port.calls.some((c) => c.method.startsWith('register'))).toBe(false);
  });
});

describe('RegistrationState', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('follows a registration from 202 to its end', async () => {
    vi.useFakeTimers();
    try {
      // One status read goes unanswered; following carries on to the end.
      let reads = 0;
      const port = new FixtureCharterPort();
      const answer = port.registration.bind(port);
      port.registration = (id: string) => (++reads === 1 ? Promise.resolve(unavailable('charter', 'blip')) : answer(id));
      TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
      const state = TestBed.inject(RegistrationState);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
      const offeringReads = () => port.calls.filter((c) => c.method === 'offering').length;
      const before = offeringReads();
      state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
      await vi.advanceTimersByTimeAsync(0);
      expect(state.inHand()?.following).toBe(true);
      await vi.advanceTimersByTimeAsync(1100);
      expect(state.inHand()).toMatchObject({ following: true, note: expect.stringContaining('still following') });
      await vi.advanceTimersByTimeAsync(1100);
      const h = state.inHand()!;
      expect(h.following).toBe(false);
      expect(h.result).toMatchObject({ kind: 'ok', data: { state: 'succeeded', result: { outcome: 'created' } } });
      // What Charter holds is read again after a real registration.
      expect(offeringReads()).toBeGreaterThan(before);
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
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    state.submit({ via: 'source', source: { kind: 'git', packId: 'p', url: 'https://h/r.git', ref: 'refs/tags/v1' }, dryRun: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(state.inHand()).toMatchObject({ following: false, result: { kind: 'refused', problem: { code: 'pack_source_unavailable' } } });
    expect(port.calls.some((c) => c.method === 'registration')).toBe(false);
  });

  it("reports Charter's stale refusal and reads what it holds again", async () => {
    const port = new FixtureCharterPort({
      registerFromArchive: refused({ title: 'Precondition Failed', status: 412, detail: 'not at that revision' }),
    });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    // Let the offering and the held revisions be read first.
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    const before = port.calls.filter((c) => c.method === 'offering').length;
    state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
    await new Promise((r) => setTimeout(r, 0));
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
    expect(state.inHand()).toMatchObject({ stale: true, following: false });
    expect(port.calls.find((c) => c.method === 'registerFromArchive')?.args[4]).toEqual({ ifMatch: '"sha256:p"' });
    expect(port.calls.filter((c) => c.method === 'offering').length).toBeGreaterThan(before);
    expect(port.calls.filter((c) => c.method === 'registerFromArchive')).toHaveLength(1);
  });

  it('sends nothing when a held pack\'s revision could not be read', async () => {
    const port = new FixtureCharterPort({ pack: refused({ title: 'Internal error', status: 500, code: 'internal_error' }) });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
    expect(state.inHand()).toMatchObject({ following: false, result: { kind: 'unavailable' } });
    expect(port.calls.some((c) => c.method === 'registerFromArchive')).toBe(false);
  });

  it('labels and types requests from what the person gave', () => {
    expect(registrationLabel({ via: 'source', source: { kind: 'filesystem', packId: 'p', path: 'p' }, dryRun: true })).toBe('Preview of p from filesystem p');
    expect(archiveContentType('pack.tar.gz')).toBe('application/gzip');
    expect(archiveContentType('pack.zip')).toBe('application/zip');
    expect(archiveContentType('pack.tar')).toBeNull();
  });
});
