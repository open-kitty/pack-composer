import { TestBed } from '@angular/core/testing';

import type { IndexPack } from '../data-access/charter.models';
import { IndexTable } from './index-table';

/** The cells of the only row, for a pack of the index with these dependencies and this name. */
function cellsOf(depends_on: IndexPack['depends_on'], name = 'event-driven') {
  const pack: IndexPack = { name, asset: `${name}-v0.4.0.tar.gz`, sha256: 'a'.repeat(64), version: '4.2.0', depends_on };
  const fixture = TestBed.createComponent(IndexTable);
  fixture.componentRef.setInput('packs', [pack]);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelectorAll('tbody td');
}

describe('IndexTable', () => {
  /** The lines of "Depends on": one block per dependency. */
  const lines = (depends_on: IndexPack['depends_on']) =>
    Array.from(cellsOf(depends_on)[3].querySelectorAll('div')).map((d) => d.textContent?.replace(/\s+/g, ' ').trim());

  it('shows each pack it depends on with its range as published, one per line', () => {
    expect(
      lines([
        { name: 'architecture', range: '>=4.0,<5', descriptor_pack_id: 'D-A' },
        { name: 'foundation', range: '==4.0.0', descriptor_pack_id: 'D-F' },
      ]),
    ).toEqual(['architecture >=4.0,<5', 'foundation ==4.0.0']);
  });

  it('shows what the index gives when a name or a range is missing', () => {
    expect(lines([{ descriptor_pack_id: 'D-A', range: '>=4.0,<5' }, { name: 'foundation' }])).toEqual(['D-A >=4.0,<5', 'foundation']);
  });

  // Nothing is drawn here: that "==" and ">=" then look as they are written is checked in a browser.
  it('turns off the ligatures of the font', () => {
    expect((TestBed.createComponent(IndexTable).nativeElement as HTMLElement).classList).toContain('[font-variant-ligatures:none]');
  });

  // There is no layout here: whether the table then fits its container is measured in a browser.
  it('lets "Depends on" and "Archive" wrap in a row as long as the index has them', () => {
    const six = ['foundation', 'writing', 'testing', 'refactoring', 'architecture', 'planning-analysis'];
    const cells = cellsOf(six.map((name) => ({ name, range: '>=4.0,<5' })), 'spec-kitty-internal');
    for (const [cell, text] of [[cells[3], 'planning-analysis'], [cells[5], 'spec-kitty-internal-v0.4.0.tar.gz']] as const) {
      expect(cell.textContent).toContain(text);
      expect(cell.classList).toContain('whitespace-normal');
      expect(cell.classList).not.toContain('whitespace-nowrap');
    }
  });
});
