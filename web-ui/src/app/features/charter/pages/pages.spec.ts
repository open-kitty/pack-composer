import { ApplicationRef, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import { refused, unavailable } from '../data-access/result';
import { FixtureCharterPort } from '../testing';
import { ActivationPage } from './activation.page';
import { NewActivationPage } from './new-activation.page';
import { OfferingPage } from './offering.page';
import { RegistrationPage } from './registration.page';

async function mount<T>(component: Type<T>, port: FixtureCharterPort, inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
  });
  const fixture = TestBed.createComponent(component);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

async function render<T>(component: Type<T>, port: FixtureCharterPort, inputs: Record<string, unknown> = {}) {
  return (await mount(component, port, inputs)).nativeElement as HTMLElement;
}

describe('OfferingPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('lists the packs Charter offers', async () => {
    const el = await render(OfferingPage, new FixtureCharterPort());
    expect(el.textContent).toContain('foundation');
    expect(el.textContent).toContain('python');
  });

  it("shows Charter's refusal, such as a token without the scope", async () => {
    const port = new FixtureCharterPort({
      offering: refused({ title: 'Forbidden', status: 403, code: 'scope_missing', detail: 'The token does not hold offering:read.' }),
    });
    const el = await render(OfferingPage, port);
    expect(el.textContent).toContain('403 scope_missing');
    expect(el.textContent).toContain('offering:read');
  });

  it('says plainly when Charter is unavailable', async () => {
    const el = await render(OfferingPage, new FixtureCharterPort({ offering: unavailable('charter', 'ECONNREFUSED') }));
    expect(el.textContent).toContain('Charter is unavailable');
  });
});

describe('ActivationPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it("shows the effective set with Charter's state, reason and pack", async () => {
    const port = new FixtureCharterPort();
    const el = await render(ActivationPage, port, { activationId: 'my-project' });
    expect(el.textContent).toContain('sha256:fff');
    const rows = Array.from(el.querySelectorAll('app-effective-table tbody tr')).map((r) => r.textContent ?? '');
    expect(rows[0]).toContain('DIRECTIVE_001');
    expect(rows[0]).toContain('selected');
    expect(rows[1]).toContain('locked');
    // Charter pages the effective list (pageInfo): the next page is offered.
    const more = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Load more');
    expect(more).toBeTruthy();
  });
});

describe('ActivationPage filters', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('keeps the chosen state when the activation is read again', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: new FixtureCharterPort() }],
    });
    const fixture = TestBed.createComponent(ActivationPage);
    fixture.componentRef.setInput('activationId', 'my-project');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const stateSelect = () => el.querySelectorAll('select')[1] as HTMLSelectElement;
    stateSelect().value = 'active';
    stateSelect().dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Read again') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(stateSelect().value).toBe('active');
  });
});

describe('ActivationPage, administering', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('selects with the ETag it read, then reads the activation again', async () => {
    const port = new FixtureCharterPort();
    const el = await render(ActivationPage, port, { activationId: 'my-project' });
    const before = port.calls.filter((c) => c.method === 'activation').length;
    const row = Array.from(el.querySelectorAll('app-effective-table tbody tr')).find((r) => r.textContent?.includes('generic-agent'))!;
    (Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Select') as HTMLButtonElement).click();
    await TestBed.inject(ApplicationRef).whenStable();
    const select = port.calls.find((c) => c.method === 'selectArtifact');
    expect(select?.args).toEqual(['my-project', 'agent_profile', 'generic-agent', '"sha256:etag"', undefined]);
    expect(port.calls.filter((c) => c.method === 'activation').length).toBeGreaterThan(before);
  });

  it('reads the activation again when the answer to a write never came', async () => {
    const port = new FixtureCharterPort({ excludeArtifact: unavailable('charter', 'socket hang up') });
    const el = await render(ActivationPage, port, { activationId: 'my-project' });
    const before = port.calls.filter((c) => c.method === 'activation').length;
    const row = Array.from(el.querySelectorAll('app-effective-table tbody tr')).find((r) => r.textContent?.includes('generic-agent'))!;
    (Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Exclude') as HTMLButtonElement).click();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(port.calls.filter((c) => c.method === 'activation').length).toBeGreaterThan(before);
  });

  it('asks the person to read again after a stale revision, and does not retry', async () => {
    const port = new FixtureCharterPort({
      unselectArtifact: refused({ title: 'Precondition Failed', status: 412, detail: 'read it again' }),
    });
    const fixture = TestBed.configureTestingModule({
      providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
    }).createComponent(ActivationPage);
    fixture.componentRef.setInput('activationId', 'my-project');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const row = Array.from(el.querySelectorAll('app-effective-table tbody tr')).find((r) => r.textContent?.includes('DIRECTIVE_001'))!;
    (Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Unselect') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('The activation changed since this page read it');
    expect(port.calls.filter((c) => c.method === 'unselectArtifact')).toHaveLength(1);
  });
});

describe('A refused write that names a delay', () => {
  afterEach(() => TestBed.resetTestingModule());

  const busy = refused({ title: 'Service Unavailable', status: 503, code: 'registration_busy' }, '5');
  const sentence = 'Charter asked to wait 5 seconds before trying again.';
  const buttonIn = (el: Element, name: string) => Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === name)!;
  const writes = (port: FixtureCharterPort, method: string) => port.calls.filter((c) => c.method === method).length;

  it('is said for a registration, and nothing is sent again', async () => {
    const port = new FixtureCharterPort({ registerFromSource: busy });
    const fixture = await mount(RegistrationPage, port);
    const el = fixture.nativeElement as HTMLElement;
    vi.useFakeTimers();
    try {
      buttonIn(el.querySelectorAll('app-index-table tbody tr')[1], 'Register').click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(el.querySelector('app-problem-view')?.textContent).toContain(sentence);
      await vi.advanceTimersByTimeAsync(6000);
      fixture.detectChanges();
      expect(writes(port, 'registerFromSource')).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is said for an activation change, and nothing is sent again', async () => {
    const port = new FixtureCharterPort({ selectArtifact: busy });
    const fixture = await mount(ActivationPage, port, { activationId: 'my-project' });
    const el = fixture.nativeElement as HTMLElement;
    const row = Array.from(el.querySelectorAll('app-effective-table tbody tr')).find((r) => r.textContent?.includes('generic-agent'))!;
    vi.useFakeTimers();
    try {
      buttonIn(row, 'Select').click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(el.querySelector('app-write-outcome app-problem-view')?.textContent).toContain(sentence);
      await vi.advanceTimersByTimeAsync(6000);
      fixture.detectChanges();
      expect(writes(port, 'selectArtifact')).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is said for a new activation, and nothing is sent again', async () => {
    const port = new FixtureCharterPort({ createActivation: busy });
    const fixture = await mount(NewActivationPage, port);
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('app-pack-chooser input[type="checkbox"]') as HTMLInputElement).click();
    fixture.detectChanges();
    vi.useFakeTimers();
    try {
      buttonIn(el, 'Create activation').click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect(el.querySelector('app-problem-view')?.textContent).toContain(sentence);
      await vi.advanceTimersByTimeAsync(6000);
      fixture.detectChanges();
      expect(writes(port, 'createActivation')).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
