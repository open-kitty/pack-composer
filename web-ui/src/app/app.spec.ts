import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { App } from './app';
import { routes } from './app.routes';
import { DraftState } from './features/charter/state/draft.state';
import { teamRules } from './features/charter/testing';
import { CharterPort } from './features/charter/data-access/charter-port';
import { FIXTURES, FixtureCharterPort } from './features/charter/testing';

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
      providers: [provideRouter(routes, withComponentInputBinding()), provideSpartanHlm(), { provide: CharterPort, useValue: new FixtureCharterPort() }],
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
    expect(links).toEqual(['Connection', 'Offering', 'Activations', 'Drafts', 'Register']);
    expect(el.querySelector('button[aria-label="Theme selector"]')).toBeTruthy();
    expect(el.textContent).toContain(`Charter ${FIXTURES.info.contractVersion}`);
  });

  it('marks the link to the drafts while a draft has unsaved changes', async () => {
    const draft = TestBed.runInInjectionContext(() => new DraftState());
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/packs');
    const link = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).querySelector('nav a[href="/drafts"]')!.textContent!.replace(/\s+/g, ' ').trim();
    };
    await draft.open(new File([await teamRules()], 'team-rules.tar.gz'));
    expect(await link()).toBe('Drafts');
    draft.edit('README.md', 'more');
    expect(await link()).toBe('Drafts (unsaved changes)');
    draft.discard();
    expect(await link()).toBe('Drafts');
  });

  // A screen reader says which page of the top bar is open, as the look of the link shows it.
  it.each([
    ['/', 'Connection'],
    ['/packs', 'Offering'],
    ['/packs/software-dev', 'Offering'],
    ['/activations', 'Activations'],
    ['/activations/my-project', 'Activations'],
    ['/drafts', 'Drafts'],
    ['/drafts/content', 'Drafts'],
    ['/register', 'Register'],
  ])('marks the link of %s as the current page', async (url, current) => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav[aria-label="Primary"] a'));
    const marked = links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent?.trim());
    expect(marked).toEqual([current]);
  });
});
