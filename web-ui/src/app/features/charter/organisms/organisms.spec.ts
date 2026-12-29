import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LoadingIndicator } from '../../../ui';
import { CharterViewFrame } from './charter-view-frame';
import { OfferingTable } from './offering-table';
import { ProblemView } from './problem-view';
import { FIXTURES } from '../testing';

describe('ProblemView', () => {
  it("renders Charter's words, violations by pointer, and nothing of its own", () => {
    const fixture = TestBed.createComponent(ProblemView);
    fixture.componentRef.setInput('problem', {
      title: 'Validation failed',
      status: 422,
      code: 'validation_failed',
      detail: 'The pack breaks its schema.',
      violations: [{ pointer: 'pack.yaml#/schema_version', code: 'unsupported_value', detail: "'1.0' is not supported." }],
    });
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Validation failed');
    expect(text).toContain('422 validation_failed');
    expect(text).toContain('pack.yaml#/schema_version');
    expect(text).toContain("'1.0' is not supported.");
    expect(text).not.toContain('Answered by the local host');
  });

  it("marks the host's own problems as the host's", () => {
    const fixture = TestBed.createComponent(ProblemView);
    fixture.componentRef.setInput('problem', { title: 'Not offered', status: 405, code: 'host_operation_not_offered' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Answered by the local host, not by Charter.');
  });

  const waits = [
    ['5', 'Charter asked to wait 5 seconds before trying again.'],
    ['1', 'Charter asked to wait 1 second before trying again.'],
    ['0', 'Charter asked to wait 0 seconds before trying again.'],
    ['Wed, 21 Oct 2026 07:28:00 GMT', 'Charter asked to wait until Wed, 21 Oct 2026 07:28:00 GMT.'],
    [undefined, null],
  ] as const;
  for (const [retryAfter, sentence] of waits) {
    it(`says ${sentence ?? 'nothing about waiting when there is no delay'}`, () => {
      const fixture = TestBed.createComponent(ProblemView);
      fixture.componentRef.setInput('problem', { title: 'Busy', status: 503 });
      fixture.componentRef.setInput('retryAfter', retryAfter);
      fixture.detectChanges();
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      if (sentence) expect(text).toContain(sentence);
      else expect(text).not.toContain('asked to wait');
    });
  }
});

describe('CharterViewFrame', () => {
  it('says unavailable is not empty', () => {
    const fixture = TestBed.createComponent(CharterViewFrame);
    fixture.componentRef.setInput('view', { status: 'unavailable', source: 'charter', reason: 'down' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('This is not an empty answer');
  });

  it('shows the empty message for an empty answer', () => {
    const fixture = TestBed.createComponent(CharterViewFrame);
    fixture.componentRef.setInput('view', { status: 'empty' });
    fixture.componentRef.setInput('emptyMessage', 'Nothing here.');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('Nothing here.');
  });
});

describe('OfferingTable', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it("keeps Charter's order and names dependencies by the offering's own names", () => {
    const fixture = TestBed.createComponent(OfferingTable);
    fixture.componentRef.setInput('packs', FIXTURES.offering.packs);
    fixture.detectChanges();
    const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
    expect(rows.map((r) => r.querySelectorAll('td')[1].textContent?.trim())).toEqual(['foundation', 'python']);
    expect(rows[1].querySelectorAll('td')[5].textContent).toContain('foundation >=4.0,<5');
    expect(rows[1].textContent).toContain('modified');
  });
});

describe('Views that are silent where the page tells of them itself', () => {
  it('a quiet refusal is no alert, and reads the same', () => {
    const fixture = TestBed.createComponent(ProblemView);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('problem', { title: 'Pack source refused', status: 422 });
    fixture.detectChanges();
    expect(el.getAttribute('role')).toBe('alert');
    const text = el.textContent;
    fixture.componentRef.setInput('quiet', true);
    fixture.detectChanges();
    expect(el.getAttribute('role')).toBeNull();
    expect(el.textContent).toBe(text);
  });

  it('a quiet loading indicator is hidden from assistive technology', () => {
    const fixture = TestBed.createComponent(LoadingIndicator);
    const attributes = () => ['role', 'aria-busy', 'aria-label', 'aria-hidden'].map((a) => (fixture.nativeElement as HTMLElement).getAttribute(a));
    fixture.detectChanges();
    expect(attributes()).toEqual(['status', 'true', 'Loading', null]);
    fixture.componentRef.setInput('quiet', true);
    fixture.detectChanges();
    expect(attributes()).toEqual([null, null, null, 'true']);
  });
});
