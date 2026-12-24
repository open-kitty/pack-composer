import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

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
