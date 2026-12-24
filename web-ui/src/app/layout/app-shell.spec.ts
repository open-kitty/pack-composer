import { TestBed } from '@angular/core/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { ThemeSelector } from './theme-selector';
import { ThemeService } from './theme.service';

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

describe('ThemeSelector', () => {
  beforeEach(async () => {
    localStorage.clear();
    stubMatchMedia();

    await TestBed.configureTestingModule({
      imports: [ThemeSelector],
      providers: [provideSpartanHlm(), ThemeService],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('offers dark, light, and system choices (FR-003)', () => {
    const fixture = TestBed.createComponent(ThemeSelector);
    fixture.detectChanges();

    const modes = fixture.componentInstance['options'].map(
      (option) => option.mode,
    );
    expect(modes).toEqual(['light', 'dark', 'system']);
  });
});
