import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { App } from './app';
import { routes } from './app.routes';
import { CharterPort } from './features/charter/data-access/charter-port';
import { FixtureCharterPort } from './features/charter/testing';

function stubMatchMedia(matches = false): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList =>
      ({
        matches,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => true,
      }) as MediaQueryList,
  });
}

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    stubMatchMedia();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideSpartanHlm(), { provide: CharterPort, useValue: new FixtureCharterPort() }],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('renders the shell with its navigation and the connection page', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Pack Composer');
    const links = Array.from(el.querySelectorAll('nav[aria-label="Primary"] a')).map((a) => a.textContent?.trim());
    expect(links).toEqual(['Connection', 'Offering', 'Activations', 'Register']);
    expect(el.querySelector('button[aria-label="Theme selector"]')).toBeTruthy();
    expect(el.textContent).toContain('Charter 0.2.0-rc.10');
  });
});
