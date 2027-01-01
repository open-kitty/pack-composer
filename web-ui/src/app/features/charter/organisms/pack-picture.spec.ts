import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { Offering, OfferingPack } from '../data-access/charter.models';
import recorded from '../testing/recorded/offering.json';
import { text } from '../testing/text';
import { packColumns, packLines, type LineEnds } from './pack-layout';
import { linkPacks } from './pack-links';
import { PackPicture } from './pack-picture';
import type { Box } from './relation-lines';

const RECORDED = (recorded as Offering).packs;

/** An offering from `pack: needs`. A pack's descriptor carries another id than its name. */
function offering(needs: Record<string, string[]>): OfferingPack[] {
  return Object.entries(needs).map(([packId, others]) => ({
    packId,
    descriptorPackId: `D-${packId}`,
    name: packId,
    version: '1.0.0',
    dependsOn: others.map((other) => ({
      descriptorPackId: `D-${other}`,
      range: `>=1 of ${other}`,
    })),
    registrationState: 'registered',
  }));
}
const columnsOf = (packs: OfferingPack[]) =>
  packColumns(linkPacks(packs)).map((column) => column.map(({ pack }) => pack.packId));

describe('linkPacks', () => {
  it("names both ends of a dependency by the offering's names, with its range, in Charter's order", () => {
    const [base, , app] = linkPacks(offering({ base: [], tool: ['base'], app: ['tool', 'base'] }));
    expect(app.dependsOn).toEqual([
      { name: 'tool', range: '>=1 of tool', held: true },
      { name: 'base', range: '>=1 of base', held: true },
    ]);
    expect(app.neededBy).toEqual([]);
    expect(base.neededBy).toEqual([
      { name: 'tool', range: '>=1 of base', held: true },
      { name: 'app', range: '>=1 of base', held: true },
    ]);
  });

  it('counts no pack as needed by one that needs it only through another', () => {
    const [base] = linkPacks(offering({ base: [], tool: ['base'], app: ['tool'] }));
    expect(base.neededBy.map((end) => end.name)).toEqual(['tool']);
  });

  it('names a pack the offering does not have by the id its descriptor gives it', () => {
    // Its id is the name of another pack here.
    const packs = offering({ base: [], app: [] });
    packs[1].dependsOn = [{ descriptorPackId: 'base' }];
    const [base, app] = linkPacks(packs);
    expect(app.dependsOn).toEqual([{ name: 'base', range: undefined, held: false }]);
    expect(base.neededBy).toEqual([]);
  });
});

describe('packColumns', () => {
  it('puts every recorded pack once, right of all it needs, and leaves no column empty', () => {
    const columns = columnsOf(RECORDED);
    const at = new Map(columns.flatMap((ids, column) => ids.map((id) => [id, column] as const)));
    expect(columns.flat().sort()).toEqual(RECORDED.map((p) => p.packId).sort());
    expect(columns.every((ids) => ids.length > 0)).toBe(true);
    const idOf = new Map(RECORDED.map((p) => [p.descriptorPackId, p.packId]));
    let dependencies = 0;
    for (const pack of RECORDED) {
      const needs = pack.dependsOn.map((d) => at.get(idOf.get(d.descriptorPackId)!)!);
      dependencies += needs.length;
      expect(at.get(pack.packId)).toBe(1 + Math.max(-1, ...needs));
    }
    expect(dependencies).toBe(41);
  });

  it.each<[string, Record<string, string[]>, string[][]]>([
    ['nothing', {}, []],
    ['one pack', { a: [] }, [['a']]],
    ['a pack that needs itself', { a: ['a'], b: ['a'] }, [['a'], ['b']]],
    ['a pack that needs one nobody has', { a: ['gone'], b: ['a', 'gone'] }, [['a'], ['b']]],
    [
      'a circle of two, with packs before and behind it',
      { a: ['b', 'base'], b: ['a'], base: [], c: ['a'] },
      [['b', 'base'], ['a'], ['c']],
    ],
    [
      'a circle of three, whichever comes first',
      { x: ['z'], y: ['x'], z: ['y'], c: ['y', 'z'] },
      [['x', 'y', 'z'], ['c']],
    ],
  ])('places %s', (_, needs, columns) => {
    expect(columnsOf(offering(needs))).toEqual(columns);
  });

  it('ends soon where the ways through the packs are too many to walk', () => {
    // Each needs the two before it. Later the first also needs the last: one large circle.
    const needs = Object.fromEntries(
      Array.from({ length: 200 }, (_, i) => [
        `p${i}`,
        [i - 1, i - 2].filter((n) => n >= 0).map((n) => `p${n}`),
      ]),
    );
    expect(columnsOf(offering(needs))).toHaveLength(200);
    needs['p0'] = ['p199'];
    expect(columnsOf(offering(needs))).toHaveLength(1);
  });
});

/** Boxes 160 wide and 50 high, 40 apart sideways and 20 down, each column in the middle. */
function laidOut(columns: unknown[][]): { canvas: Box; boxes: Box[][] } {
  const height = (rows: number) => rows * 70 - 20;
  const bottom = 540 + height(Math.max(...columns.map((c) => c.length)));
  const boxes = columns.map((column, c) => {
    const top = (500 + bottom - height(column.length)) / 2;
    return column.map((_, r) => ({
      left: 300 + c * 200,
      right: 460 + c * 200,
      top: top + r * 70,
      bottom: top + r * 70 + 50,
    }));
  });
  return { canvas: { left: 300, right: 260 + columns.length * 200, top: 500, bottom }, boxes };
}

function drawn(packs: OfferingPack[]) {
  const links = linkPacks(packs);
  const columns = packColumns(links);
  const place = new Map(
    columns.flatMap((c, column) => c.map(({ pack }, row) => [pack.packId, { column, row }])),
  );
  const ends: LineEnds[] = links.flatMap(({ pack, dependsOn }) =>
    dependsOn.map((d) => ({ from: place.get(d.name)!, to: place.get(pack.packId)! })),
  );
  const { canvas, boxes } = laidOut(columns);
  return { canvas, boxes, ends, paths: packLines(canvas, boxes, ends) };
}

/** Points along a path of M, C and H, measured from the corner of the window. */
function pointsOf(path: string, canvas: Box): [number, number][] {
  const points: [number, number][] = [];
  let [x, y] = [0, 0];
  for (const [, letter, numbers] of path.matchAll(/([MCH])([^MCH]+)/g)) {
    const n = numbers.trim().split(/[ ,]+/).map(Number);
    const c = letter === 'C' ? n : letter === 'H' ? [x, y, n[0], y, n[0], y] : [...n, ...n, ...n];
    const [x0, y0] = letter === 'M' ? n : [x, y];
    for (let t = 0; t <= 1; t += 0.02) {
      const at = (a: number, b: number, d: number, e: number) =>
        (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * d + t ** 3 * e;
      points.push([at(x0, c[0], c[2], c[4]) + canvas.left, at(y0, c[1], c[3], c[5]) + canvas.top]);
    }
    [x, y] = c.slice(-2);
  }
  return points;
}

/** Forty packs in few columns, each needing everything two columns and more before it. */
const FORTY = offering(
  Object.fromEntries(
    Array.from({ length: 40 }, (_, i) => [
      `p${i}`,
      Array.from({ length: 40 }, (_, j) => `p${j}`).filter((_, j) => j >> 3 < i >> 3),
    ]),
  ),
);

/** Twenty-four packs that all have to get past a single one. */
const PAST_ONE = offering({
  ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`from${i}`, []])),
  between: ['from0'],
  ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`to${i}`, ['between', `from${i}`]])),
});

describe('packLines', () => {
  it.each<[string, OfferingPack[]]>([
    ['the recorded offering', RECORDED],
    ['forty packs', FORTY],
    ['many past one', PAST_ONE],
    [
      'a circle, and a pack that needs itself',
      offering({ a: ['b', 'base'], b: ['a'], base: ['base'], c: ['a'] }),
    ],
  ])('run from pack to pack through the gaps, never behind a box: %s', (_, packs) => {
    const { canvas, boxes, ends, paths } = drawn(packs);
    expect(paths).toHaveLength(ends.length);
    expect(ends.length).toBeGreaterThan(0);
    paths.forEach((path, i) => {
      const points = pointsOf(path, canvas);
      const from = boxes[ends[i].from.column][ends[i].from.row];
      const to = boxes[ends[i].to.column][ends[i].to.row];
      expect(points[0]).toEqual([from.right, (from.top + from.bottom) / 2]);
      const [x, y] = points.at(-1)!;
      expect(Math.abs(x - to.left)).toBeLessThan(2);
      expect(Math.abs(y - (to.top + to.bottom) / 2)).toBeLessThan(2);
      const behind = points.filter(([px, py]) =>
        boxes
          .flat()
          .some((b) => px > b.left + 1 && px < b.right - 1 && py > b.top && py < b.bottom),
      );
      expect(behind, path).toEqual([]);
      // Room for it is kept left and right of the canvas, not above and below.
      expect(points.every(([, py]) => py >= canvas.top && py <= canvas.bottom)).toBe(true);
      expect(points.every(([px]) => px > canvas.left - 16 && px < canvas.right + 16)).toBe(true);
    });
  });

  it('keep apart where several pass between the same two boxes', () => {
    const { paths } = drawn(offering({ a: [], b: ['a'], c: ['b', 'a'], d: ['c', 'b', 'a'] }));
    const levels = paths.flatMap((path) => [...path.matchAll(/(\S+)H/g)].map((m) => m[1]));
    expect(levels).toHaveLength(4);
    expect(new Set(paths).size).toBe(paths.length);
    // Two lines cross the column of c; both must be seen.
    const last = paths.slice(-2).map((path) => [...path.matchAll(/(\S+)H/g)].at(-1)![1]);
    expect(last[0]).not.toBe(last[1]);
  });

  it('take the lane nearest to the middle between where they last ran and where they end', () => {
    const { canvas, boxes } = laidOut(Array.from({ length: 4 }, () => [1, 2, 3, 4, 5]));
    const down = { from: { column: 0, row: 0 }, to: { column: 3, row: 3 } };
    const [path] = packLines(canvas, boxes, [down]);
    // It goes down three rows, so it passes below the second box and then below the third.
    const passes = [...path.matchAll(/(\S+)H/g)].map((m) => Number(m[1]) + canvas.top);
    expect(passes).toHaveLength(2);
    passes.forEach((y, i) => {
      const [above, below] = [boxes[i + 1][i + 1], boxes[i + 1][i + 2]];
      expect(y).toBeGreaterThan(above.bottom);
      expect(y).toBeLessThan(below.top);
    });
  });

  it('do not cross where the higher one can run above the other', () => {
    const { canvas, boxes } = laidOut([
      [1, 2],
      [1, 2],
      [1, 2],
    ]);
    const straight = (row: number) => ({ from: { column: 0, row }, to: { column: 2, row } });
    const [lower, upper] = packLines(canvas, boxes, [straight(1), straight(0)]).map((path) =>
      Number(/(\S+)H/.exec(path)![1]),
    );
    expect(upper).toBeLessThan(lower);
  });

  it('are none while nothing is laid out', () => {
    const nowhere = { left: 0, right: 0, top: 0, bottom: 0 };
    const ends = [{ from: { column: 0, row: 0 }, to: { column: 1, row: 0 } }];
    expect(packLines(nowhere, [[nowhere], [nowhere]], ends)).toEqual([]);
  });
});

async function render(packs: OfferingPack[], chosen?: string) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(PackPicture);
  const set = (name: string, value: unknown) => fixture.componentRef.setInput(name, value);
  set('packs', packs);
  set('chosen', chosen);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const frame = () => el.querySelector<HTMLElement>('[role=region]')!;
  return {
    el,
    fixture,
    frame,
    set,
    box: (id: string) =>
      [...frame().querySelectorAll<HTMLElement>('li > *')].find(
        (b) => text(b).split(' ')[0] === id,
      )!,
    panel: () => el.querySelector('section'),
    /** The entries of a list in the panel, found the way a screen reader names it. */
    list: (name: string) => {
      const heading = [...el.querySelectorAll('section h3')].find((h) => text(h) === name);
      if (!heading) throw new Error(`no "${name}" in: ${text(el)}`);
      const list = el.querySelector(`[aria-labelledby="${heading.id}"]`);
      return list ? [...list.querySelectorAll('li')] : null;
    },
  };
}

/** Gives boxes a size, which the test's document does not. */
function layOut() {
  let sized = () => {};
  const released = vi.fn();
  const size = { width: 0 };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        sized = callback;
      }
      observe = vi.fn();
      disconnect = released;
    },
  );
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 0, right: size.width, top: 0, bottom: 10 }) as DOMRect,
  );
  return { size, released, resize: () => sized() };
}

describe('PackPicture', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the packs as links in lists by column, in a frame with a name for the keyboard', async () => {
    const { frame, panel } = await render(offering({ app: ['base'], base: [], tool: ['base'] }));
    expect(panel()).toBeNull();
    expect(frame().tabIndex).toBe(0);
    expect(frame().getAttribute('aria-label')).toBe('Packs by what they depend on');
    const lists = [...frame().querySelectorAll('ul')];
    expect(lists.map((ul) => ul.getAttribute('aria-label'))).toEqual([
      'Column 1 of 2',
      'Column 2 of 2',
    ]);
    expect(lists.map((ul) => [...ul.querySelectorAll('a')].map(text))).toEqual([
      ['base 1.0.0'],
      ['app 1.0.0', 'tool 1.0.0'],
    ]);
    expect(lists[0].querySelector('a')!.getAttribute('href')).toContain('?view=picture&pack=base');
  });

  it('marks the chosen pack, which is no link then, and says what the others are to it', async () => {
    const packs = offering({ base: [], tool: ['base'], app: ['tool'], other: ['base'] });
    const { box } = await render(packs, 'tool');
    expect(box('tool').getAttribute('aria-current')).toBe('true');
    expect(box('tool').matches('a')).toBe(false);
    expect(['base', 'tool', 'app', 'other'].map((id) => text(box(id)))).toEqual([
      'base 1.0.0, needed',
      'tool 1.0.0',
      'app 1.0.0, needs it',
      'other 1.0.0',
    ]);
    expect(box('app').matches('a')).toBe(true);
    expect(box('app').hasAttribute('aria-current')).toBe(false);
  });

  it('names what the chosen pack depends on and what needs it, above and outside the frame', async () => {
    const packs = offering({ base: [], tool: ['base', 'gone'], app: ['tool'] });
    const { el, panel, frame, list } = await render(packs, 'tool');
    expect(text(panel()!.querySelector('h2'))).toBe('tool');
    expect(text(panel())).toContain('1.0.0');
    const open = [...panel()!.querySelectorAll('a')].find((a) => text(a) === 'Open pack');
    expect(open?.getAttribute('href')).toBe('/packs/tool');
    expect(list('Depends on (2)')!.map(text)).toEqual([
      'base >=1 of base',
      // The offering has no such pack: its name leads nowhere.
      'D-gone >=1 of gone',
    ]);
    expect(
      list('Depends on (2)')!.map((li) => li.querySelector('a')?.getAttribute('href')),
    ).toEqual(['/?view=picture&pack=base', undefined]);
    expect(list('Needed by (1)')!.map(text)).toEqual(['app >=1 of tool']);
    expect(frame().contains(panel())).toBe(false);
    expect(panel()!.compareDocumentPosition(frame())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(el.querySelectorAll('h1')).toHaveLength(0);
  });

  it('says of an empty side what was looked at, and no more', async () => {
    const { panel, list } = await render(offering({ alone: [] }), 'alone');
    expect(list('Depends on (0)')).toBeNull();
    expect(list('Needed by (0)')).toBeNull();
    expect(text(panel())).toMatch(
      /Depends on \(0\) ?The pack declares no dependency\. ?Needed by \(0\) ?No listed pack declares a dependency on it\./,
    );
  });

  it('holds for a circle and for a pack that needs itself', async () => {
    const { box, list } = await render(offering({ a: ['b', 'a'], b: ['a'] }), 'a');
    expect(text(box('b'))).toBe('b 1.0.0, needed, needs it');
    expect(text(box('a'))).toBe('a 1.0.0');
    expect(list('Depends on (2)')!.map(text)).toEqual(['b >=1 of b', 'a >=1 of a itself']);
    expect(list('Needed by (2)')!.map(text)).toEqual(['a >=1 of a itself', 'b >=1 of a']);
    expect(list('Needed by (2)')![0].querySelector('a')).toBeNull();
  });

  it('says that a pack the address names is not listed, and shows the picture', async () => {
    const { panel, box, frame } = await render(offering({ base: [], app: ['base'] }), 'gone');
    expect(text(panel()!.querySelector('h2'))).toBe('gone is not among the packs listed.');
    expect(panel()!.querySelectorAll('a, h3')).toHaveLength(0);
    expect(text(box('app'))).toBe('app 1.0.0');
    expect(frame().querySelector('[aria-current]')).toBeNull();
  });

  it('gives each chosen pack a heading of its own', async () => {
    const warned = vi.spyOn(console, 'warn').mockReturnValue();
    const { panel, set, fixture } = await render(offering({ base: [], app: ['base'] }), 'app');
    const before = panel()!.querySelector('h2');
    expect(fixture.componentInstance.heading()?.nativeElement).toBe(before);
    set('chosen', 'base');
    await fixture.whenStable();
    const now = panel()!.querySelector('h2');
    expect(now).not.toBe(before);
    expect(fixture.componentInstance.heading()?.nativeElement).toBe(now);
    // Angular warns of elements made anew, unless it is told that this is meant.
    expect(warned).not.toHaveBeenCalled();
  });

  it('draws a line for each dependency between packs of the offering, as decoration', async () => {
    const { size, released, resize } = layOut();
    const packs = offering({ base: [], tool: ['base', 'gone'], app: ['tool', 'base'] });
    const { el, set, fixture } = await render(packs);
    const lines = () => [...el.querySelectorAll('svg path[data-line]')];
    expect(lines()).toHaveLength(0);
    size.width = 100;
    resize();
    await fixture.whenStable();
    expect(lines()).toHaveLength(3);
    expect(lines().every((l) => l.closest('svg')!.getAttribute('aria-hidden') === 'true')).toBe(
      true,
    );
    expect(lines().map((l) => l.getAttribute('data-line'))).toEqual(['plain', 'plain', 'plain']);
    expect(lines().some((l) => l.hasAttribute('marker-end'))).toBe(false);

    set('chosen', 'tool');
    await fixture.whenStable();
    // The strong ones are drawn last, so that no other lies over them.
    expect(lines().map((l) => l.getAttribute('data-line'))).toEqual(['faint', 'strong', 'strong']);
    expect(lines().map((l) => l.hasAttribute('marker-end'))).toEqual([false, true, true]);

    const before = released.mock.calls.length;
    fixture.destroy();
    expect(released.mock.calls.length).toBe(before + 1);
  });

  it('moves nothing when a box gets the focus below a pointer', async () => {
    const { box } = await render(offering({ base: [], app: ['base'] }));
    const app = box('app');
    app.scrollIntoView = vi.fn();
    vi.spyOn(app, 'matches').mockReturnValue(false);
    app.focus();
    // Moved now, the pointer would let go beside the box, and that is no click.
    expect(document.activeElement).toBe(app);
    expect(app.scrollIntoView).not.toHaveBeenCalled();
  });

  it('writes what Charter gives as text, and into no id', async () => {
    const awkward = '"]<b>x</b>';
    const { el, box } = await render(offering({ [awkward]: [], app: [awkward] }), 'app');
    expect(text(el)).toContain(`${awkward} 1.0.0, needed`);
    expect(el.querySelector('b')).toBeNull();
    expect(box('app').getAttribute('aria-current')).toBe('true');
    expect([...el.querySelectorAll('[id]')].some((named) => named.id.includes('x'))).toBe(false);
  });
});
