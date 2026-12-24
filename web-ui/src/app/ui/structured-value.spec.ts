import { TestBed } from '@angular/core/testing';

import { StructuredValue, isBlank, labelOf, toNode } from './structured-value';

describe('structured value', () => {
  it('labels camelCase and snake_case members', () => {
    expect(labelOf('integrityRules')).toBe('Integrity rules');
    expect(labelOf('pack_level')).toBe('Pack level');
  });

  it('skips links and blank members', () => {
    const node = toNode({ title: 'T', _links: { self: { href: '/x' } }, note: null, rules: [], nested: { a: '' } });
    expect(node).toEqual({ type: 'record', entries: [{ key: 'title', label: 'Title', node: { type: 'text', value: 'T', markdown: false } }] });
    expect(isBlank({ _links: {} })).toBe(true);
  });

  it('renders multi-line text as Markdown and short lists inline', () => {
    const fixture = TestBed.createComponent(StructuredValue);
    fixture.componentRef.setInput('value', { content: '# Heading\n\nBody', tags: ['a', 'b'] });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toBe('Heading');
    expect(Array.from(el.querySelectorAll('ul li')).map((li) => li.textContent?.trim())).toEqual(['a', 'b']);
  });
});
