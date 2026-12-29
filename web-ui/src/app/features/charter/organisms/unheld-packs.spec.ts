import { TestBed } from '@angular/core/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { EVENT_DRIVEN_INDEX, LOST_ID } from '../testing';
import { UnheldPacksView } from './unheld-packs';

const PACKS = EVENT_DRIVEN_INDEX.index.packs;
const listed = (name: string) => {
  const pack = PACKS.find((p) => p.name === name)!;
  return { id: pack.descriptor_pack_id!, pack };
};
const LOST = { id: LOST_ID, pack: null };
const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

function show(inputs: Record<string, unknown>) {
  TestBed.configureTestingModule({ providers: [provideSpartanHlm()] });
  const fixture = TestBed.createComponent(UnheldPacksView);
  for (const [name, value] of Object.entries({ own: 'acme', tag: 'v0.4.0', ...inputs })) fixture.componentRef.setInput(name, value);
  const asked: string[] = [];
  fixture.componentInstance.showNeeds.subscribe(() => asked.push('needs'));
  fixture.componentInstance.reread.subscribe(() => asked.push('reread'));
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    el,
    asked,
    rows: () => Array.from(el.querySelectorAll('tbody tr')).map((r) => Array.from(r.children).map(text)),
    buttons: () => Array.from(el.querySelectorAll('button')),
  };
}

describe('UnheldPacksView', () => {
  it('names each pack as the index does, and says what to do about one that is not in it', () => {
    const v = show({ packs: [listed('testing'), LOST] });
    expect(text(v.el.querySelector('h3'))).toBe('Which packs these are');
    expect(Array.from(v.el.querySelectorAll('thead th')).map(text)).toEqual(['Descriptor id', 'In Open Packs v0.4.0']);
    expect(v.rows()).toEqual([
      [listed('testing').id, 'testing 4.0.0'],
      [LOST_ID, 'Not in Open Packs v0.4.0. Only the pack whose pack.yaml has this pack_id will do. Ask whoever wrote the pack that builds on it for this one, and register it under “A pack of your own”; acme comes after it.'],
    ]);
  });

  it('offers what the one listed pack needs', () => {
    const v = show({ packs: [listed('testing'), LOST] });
    expect(v.buttons().map(text)).toEqual(['Show what testing needs']);
    expect(text(v.el)).toContain('Charter has not said which version of it is asked for.');
    v.buttons()[0].click();
    expect(v.asked).toEqual(['needs']);
  });

  it('offers what several listed packs need', () => {
    const v = show({ packs: [listed('testing'), LOST, listed('writing')] });
    expect(v.buttons().map(text)).toEqual(['Show what these 2 packs need']);
    expect(text(v.el)).toContain('Charter has not said which versions of them are asked for.');
  });

  it('offers no list when none is in the index', () => {
    const v = show({ packs: [LOST] });
    expect(text(v.el.querySelector('h3'))).toBe('Which pack this is');
    expect(v.buttons()).toEqual([]);
    expect(text(v.el)).not.toContain('Charter has not said');
  });

  it('never says "not in" while the index is not read, and offers to read it again', () => {
    const reason = 'The Open Packs index could not be read: down';
    const v = show({ packs: [{ ...listed('testing'), pack: null }, LOST], tag: null, unread: { reason, failed: true } });
    expect(v.rows()).toEqual([
      [listed('testing').id, 'not known'],
      [LOST_ID, 'not known'],
    ]);
    expect(text(v.el)).toContain(`This page cannot tell whether Open Packs lists these packs. ${reason}`);
    expect(text(v.el)).not.toMatch(/not in/i);
    expect(v.buttons().map(text)).toEqual(['Read it again']);
    v.buttons()[0].click();
    expect(v.asked).toEqual(['reread']);
  });

  it('has nothing to press while the index is being read', () => {
    const v = show({ packs: [LOST], tag: null, unread: { reason: 'The Open Packs index is being read.', failed: false } });
    expect(text(v.el)).toContain('This page cannot tell whether Open Packs lists this pack. The Open Packs index is being read.');
    expect(v.buttons()).toEqual([]);
  });
});
