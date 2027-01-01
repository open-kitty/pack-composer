import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { KindGroup } from '../state/relations';
import type { TitlesStatus } from '../state/relations.state';
import { text } from '../testing/text';
import { NodeList } from './node-list';

function group(kind: string, ids: string[], title?: (id: string) => string): KindGroup {
  return {
    kind,
    nodes: ids.map((id) => ({
      urn: `${kind}:${id}`,
      kind,
      id,
      ...(title && { title: title(id) }),
    })),
  };
}

const ids = (stem: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${stem}-${i}`);

const GROUPS: KindGroup[] = [
  group('tactic', [...ids('test', 19), ...ids('other', 5)]),
  group('directive', ['DIRECTIVE_001'], () => 'Architectural Integrity'),
  group('styleguide', ids('style', 15)),
];

/** The list, kept by a page that does what the list asks for. */
async function render(
  inputs: Partial<{ find: string; titlesStatus: TitlesStatus; incomplete: boolean }> = {},
) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(NodeList);
  const set = (name: string, value: unknown) => fixture.componentRef.setInput(name, value);
  set('groups', GROUPS);
  set('titlesStatus', inputs.titlesStatus ?? 'complete');
  set('find', inputs.find ?? '');
  set('incomplete', inputs.incomplete ?? false);
  const opened: string[] = [];
  fixture.componentInstance.findChange.subscribe((find) => set('find', find));
  fixture.componentInstance.openKind.subscribe((kind) => {
    opened.push(kind);
    set('opened', [...opened]);
  });
  await fixture.whenStable();

  const el = fixture.nativeElement as HTMLElement;
  const section = (kind: string) =>
    [...el.querySelectorAll('section')].find((s) => text(s.querySelector('h2')).startsWith(kind))!;
  return {
    el,
    opened,
    set,
    settled: () => fixture.whenStable(),
    status: () => text(el.querySelector('[role=status]')),
    section,
    rows: (kind: string) => [...(section(kind)?.querySelectorAll('li') ?? [])].map(text),
    showAll: (kind: string) => section(kind)?.querySelector('button') ?? null,
    type: async (value: string) => {
      const field = el.querySelector('input')!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    },
  };
}

describe('NodeList', () => {
  it("shows every kind in Charter's order, with its word and number, as a list of links", async () => {
    const { el, section } = await render();
    expect([...el.querySelectorAll('header')].map(text)).toEqual([
      'tactic 24',
      'directive 1',
      'styleguide 15',
    ]);
    const list = section('directive').querySelector('ul')!;
    const heading = document.getElementById(list.getAttribute('aria-labelledby')!);
    expect(heading).toBe(section('directive').querySelector('h2'));
    expect(list.querySelector('a')?.getAttribute('href')).toContain(
      '?node=directive:DIRECTIVE_001',
    );
  });

  it("shows a directive's title below its id, inside the link", async () => {
    const { section } = await render();
    expect(text(section('directive').querySelector('a'))).toBe(
      'DIRECTIVE_001 Architectural Integrity',
    );
  });

  it('gives a kind it does not know the plain shape, and its word', async () => {
    const { set, settled, section } = await render();
    set('groups', [
      group('directive', ['a']),
      group('playbook', ['b']),
      group('constructor', ['c']),
    ]);
    await settled();
    const [known, unknown, awkward] = ['directive', 'playbook', 'constructor'].map((kind) =>
      section(kind).querySelector('header path')!.getAttribute('d'),
    );
    expect(unknown).toMatch(/^M/);
    expect(awkward).toBe(unknown);
    expect(known).not.toBe(unknown);
  });

  it('cuts a kind above 15 to 12, and leaves one of 15 whole', async () => {
    const { rows, showAll } = await render();
    expect(rows('tactic')).toEqual(ids('test', 12));
    expect(text(showAll('tactic'))).toBe('Show all 24 tactic');
    expect(rows('styleguide')).toHaveLength(15);
    expect(showAll('styleguide')).toBeNull();
  });

  it('opens a kind, and gives the focus to the first row that was hidden', async () => {
    const { rows, showAll, opened, settled } = await render();
    showAll('tactic')!.focus();
    showAll('tactic')!.click();
    await settled();
    expect(opened).toEqual(['tactic']);
    expect(rows('tactic')).toHaveLength(24);
    expect(showAll('tactic')).toBeNull();
    expect(text(document.activeElement)).toBe('test-12');
  });

  it('counts matches while it is narrowed, and leaves a cut kind cut', async () => {
    const { el, type, rows, showAll, status } = await render();
    expect(status()).toBe('40 listed');
    await type('TEST');
    expect(status()).toBe('19 of 40 match');
    expect([...el.querySelectorAll('header')].map(text)).toEqual(['tactic 19']);
    expect(rows('tactic')).toHaveLength(12);
    expect(text(showAll('tactic'))).toBe('Show all 19 matching tactic');
  });

  it('does not look for the spaces around a text', async () => {
    const { type, status } = await render();
    await type('  test-1 ');
    expect(status()).toBe('10 of 40 match');
    await type(' zzz ');
    expect(status()).toContain('contains “zzz”.');
    await type('  ');
    expect(status()).toBe('40 listed');
  });

  it('finds a directive by its title, in any case, and also once the title comes late', async () => {
    const { type, rows, set, status, settled } = await render();
    set('groups', [GROUPS[0], group('directive', ['DIRECTIVE_001'])]);
    await type('archITECTural');
    expect(status()).toContain('No id');
    set('groups', GROUPS);
    await settled();
    expect(status()).toBe('1 of 40 match');
    expect(rows('directive')).toEqual(['DIRECTIVE_001 Architectural Integrity']);
  });

  it.each<[TitlesStatus, string]>([
    ['complete', 'No id and no directive title in this activation contains “zzz”.'],
    ['none', 'No id and no directive title in this activation contains “zzz”.'],
    ['reading', 'No id contains “zzz”. The titles of directives are still being read.'],
    ['missing', 'No id contains “zzz”. The titles of directives could not be read.'],
    ['partly', 'No id and none of the titles that could be read contains “zzz”.'],
    ['gaps', 'No id and none of the titles known here contains “zzz”. There may be more titles.'],
  ])(
    'says what it looked through when nothing matches and titles are %s',
    async (titles, words) => {
      const { status } = await render({ find: 'zzz', titlesStatus: titles });
      expect(status()).toBe(words);
    },
  );

  it.each<TitlesStatus>(['complete', 'none', 'reading', 'missing', 'partly', 'gaps'])(
    'claims nothing of the activation when the list is not complete and titles are %s',
    async (titlesStatus) => {
      const { status } = await render({ find: 'zzz', titlesStatus, incomplete: true });
      expect(status()).toBe('Nothing listed here contains “zzz”. The list is not complete.');
    },
  );
});
