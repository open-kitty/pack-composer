import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifact } from '../data-access/charter.models';
import { ActivationPage } from '../pages/activation.page';
import { FixtureCharterPort } from '../testing';
import { EffectiveTable, type ArtifactIntent } from './effective-table';

/** Items as Charter answers them: with the links to read them, or without `_links` when it serves no read. */
const DIRECTIVE: EffectiveArtifact = {
  kind: 'directive', artifactId: 'DIRECTIVE_001', packId: 'foundation', state: 'active', required: false, policy: 'open', reason: 'selected',
  _links: {
    meta: { href: '/api/v1/activations/my-project/artifacts/directive/DIRECTIVE_001/meta' },
    artifact: { href: '/api/v1/packs/foundation/artifacts/directive/DIRECTIVE_001' },
  },
};
const ANTI_PATTERN: EffectiveArtifact = {
  kind: 'anti_pattern', artifactId: 'anemic-domain-model', packId: 'architecture', state: 'inactive', required: false, policy: 'open', reason: 'not_selected',
};

function render(items: EffectiveArtifact[], inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(EffectiveTable);
  for (const [k, v] of Object.entries({ activationId: 'my-project', items, ...inputs })) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return fixture;
}

function rowsOf(el: HTMLElement): HTMLTableRowElement[] {
  return Array.from(el.querySelectorAll<HTMLTableRowElement>('tbody tr'));
}

/** What stands in the row for the artefact's name: the element that holds exactly that text. */
function nameIn(row: HTMLElement, artifactId: string): HTMLElement {
  const name = Array.from(row.querySelectorAll<HTMLElement>('td *')).find((e) => e.textContent?.trim() === artifactId);
  if (!name) throw new Error(`The row does not name ${artifactId}`);
  return name;
}

function linksIn(row: HTMLElement) {
  return Array.from(row.querySelectorAll('a')).map((a) => ({ text: a.textContent?.trim(), href: a.getAttribute('href') }));
}

describe('EffectiveTable, the name of an item', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('is plain text when Charter gives the item no links', () => {
    const [row] = rowsOf(render([ANTI_PATTERN]).nativeElement);
    expect(row.textContent).toContain('anemic-domain-model');
    expect(linksIn(row)).toEqual([{ text: 'architecture', href: '/packs/architecture' }]);
  });

  // No kind of today's Charter answers so: it links how the item stands beside the read in the pack, or nothing.
  it('is plain text when the links hold only the read in the pack', () => {
    const { artifact } = DIRECTIVE._links!;
    const [row] = rowsOf(render([{ ...DIRECTIVE, _links: { artifact } }]).nativeElement);
    expect(row.textContent).toContain('DIRECTIVE_001');
    expect(linksIn(row)).toEqual([{ text: 'foundation', href: '/packs/foundation' }]);
  });

  it('has nothing of a control when it is no link', () => {
    const [row] = rowsOf(render([ANTI_PATTERN]).nativeElement);
    const name = nameIn(row, 'anemic-domain-model');
    expect(['href', 'role', 'tabindex'].filter((a) => name.hasAttribute(a))).toEqual([]);
    expect(name.classList).not.toContain('hover:underline');
  });

  it('is underlined at rest when it is a link, and only then', () => {
    const [readable, plain] = rowsOf(render([DIRECTIVE, ANTI_PATTERN]).nativeElement);
    expect(nameIn(readable, 'DIRECTIVE_001').classList).toContain('underline');
    expect(nameIn(plain, 'anemic-domain-model').classList).not.toContain('underline');
  });

  it("leads to Pack Composer's own page, not to Charter's address", () => {
    const [row] = rowsOf(render([DIRECTIVE]).nativeElement);
    expect(linksIn(row)[0]).toEqual({ text: 'DIRECTIVE_001', href: '/activations/my-project/directive/DIRECTIVE_001' });
  });

  it('is a link for an anti-pattern too, once Charter links the read of it, also without how it stands', () => {
    const _links = { 'effective-artifact': { href: '/api/v1/activations/my-project/artifacts/anti_pattern/anemic-domain-model' } };
    const [row] = rowsOf(render([{ ...ANTI_PATTERN, _links }]).nativeElement);
    expect(linksIn(row)[0]).toEqual({ text: 'anemic-domain-model', href: '/activations/my-project/anti_pattern/anemic-domain-model' });
  });
});

describe('EffectiveTable, the actions on an item that is no link', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  const listed = new Set(['anti_pattern/anemic-domain-model']);
  const cases: { label: string; type: ArtifactIntent['type']; inputs: Record<string, unknown> }[] = [
    { label: 'Select', type: 'select', inputs: {} },
    { label: 'Unselect', type: 'unselect', inputs: { selected: listed } },
    { label: 'Exclude', type: 'exclude', inputs: {} },
    { label: 'Reactivate', type: 'reactivate', inputs: { excluded: listed } },
  ];
  for (const { label, type, inputs } of cases) {
    it(`${label} sends its intention with the kind and the id`, () => {
      const fixture = render([ANTI_PATTERN], { editable: true, ...inputs });
      const sent: ArtifactIntent[] = [];
      fixture.componentInstance.intent.subscribe((i) => sent.push(i));
      const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
      buttons.find((b) => b.textContent?.trim() === label)!.click();
      expect(sent).toEqual([{ type, kind: 'anti_pattern', artifactId: 'anemic-domain-model' }]);
    });
  }
});

describe('ActivationPage, the list of what is in force', () => {
  it('links exactly the items whose answer carries the link to read them', async () => {
    const port = new FixtureCharterPort();
    const answer = await port.effectiveArtifacts('my-project');
    if (answer.kind !== 'ok') throw new Error('The fixture port refuses the list');
    const items = answer.data.items;

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
    });
    const fixture = TestBed.createComponent(ActivationPage);
    fixture.componentRef.setInput('activationId', 'my-project');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const rows = rowsOf((fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('app-effective-table')!);
    const linked = items.filter((_, i) => linksIn(rows[i]).some((l) => l.text === items[i].artifactId));
    expect(rows).toHaveLength(items.length);
    expect(items.map((i) => i.artifactId)).toEqual(['DIRECTIVE_001', 'generic-agent', 'anemic-domain-model']);
    expect(linked.map((i) => i.artifactId)).toEqual(['DIRECTIVE_001', 'generic-agent']);
  });
});
