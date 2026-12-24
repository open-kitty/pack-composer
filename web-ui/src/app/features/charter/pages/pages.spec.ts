import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import { refused, unavailable } from '../data-access/result';
import { FixtureCharterPort } from '../testing';
import { ActivationPage } from './activation.page';
import { OfferingPage } from './offering.page';

async function render<T>(component: Type<T>, port: FixtureCharterPort, inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
  });
  const fixture = TestBed.createComponent(component);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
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
    expect(port.calls.some((c) => c.method === 'effectiveArtifacts')).toBe(true);
  });
});
