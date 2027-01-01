import { expect, test, type Locator, type Page } from '@playwright/test';
import axe, { type AxeResults } from 'axe-core';

import type { Offering } from '../src/app/features/charter/data-access/charter.models';
import type { EffectiveGraph } from '../src/app/features/charter/data-access/graph.models';
import { FIXTURE_OFFERING_KEY, smallGraph } from '../src/app/features/charter/testing';
import everything from '../src/app/features/charter/testing/recorded/graph-everything.json';
import offering from '../src/app/features/charter/testing/recorded/offering.json';
import { ownFonts } from './own-fonts';

/** What only a browser can tell about the relations of an activation and the picture of the packs. */

const WIDE = { width: 1360, height: 900 };
const NARROW = { width: 320, height: 640 };

const relations = (activation: string, query = '') =>
  `/activations/${activation}/relations${query}`;
const nodeOf = (activation: string, urn: string) =>
  relations(activation, `?node=${encodeURIComponent(urn)}`);
const PICTURE = '/packs?view=picture';
const pictureOf = (pack: string) => `${PICTURE}&pack=${pack}`;

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const field = (page: Page) => page.getByRole('textbox', { name: 'Find by id or directive title' });
const frame = (page: Page) => page.getByRole('region', { name: 'Packs by what they depend on' });
/** Only there with the recorded 19 packs; the fixtures have two of their own. */
const lastPack = (page: Page) => frame(page).getByRole('listitem').nth(18);
const box = (page: Page, pack: string) =>
  frame(page).getByRole('link', { name: new RegExp(`^${pack} `) });

const PACKS = (offering as Offering).packs;
/** Every dependency of the recorded offering as `needed > needs it`. */
const DEPENDENCIES = PACKS.flatMap((pack) =>
  pack.dependsOn.map(({ descriptorPackId }) => {
    const needed = PACKS.find((other) => other.descriptorPackId === descriptorPackId)!;
    return `${needed.packId} > ${pack.packId}`;
  }),
);

test.beforeEach(async ({ page }) => {
  // Fixtures answer everything; a live host behind the development proxy must not.
  await page.route('**/api/charter/**', (route) => route.abort());
  await page.route('**/host/**', (route) => route.abort());
  await page.addInitScript((key) => localStorage.setItem(key, 'recorded'), FIXTURE_OFFERING_KEY);
  await page.setViewportSize(WIDE);
});

/** All this is on screen, nothing is read any more, and the page has the project's theme and its own letters. */
async function expectReady(page: Page, ready: Locator[]): Promise<void> {
  for (const locator of ready) await expect(locator).toBeVisible();
  await expect(page.locator('app-loading-indicator')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-theme', test.info().project.name);
  await ownFonts(page);
}

async function open(page: Page, url: string, ...ready: [Locator, ...Locator[]]): Promise<void> {
  await page.goto(url);
  await expectReady(page, ready);
}

/** Runs axe with its default rules; a line for each element it faults or cannot decide about. */
async function scan(page: Page): Promise<string[]> {
  await page.evaluate(async () => {
    document.querySelectorAll('details').forEach((details) => (details.open = true));
    // Colours halfway through a transition are not the page's colours.
    await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  });
  // As text: a function that names the imported `axe` does not survive compilation.
  const results = await page.evaluate<AxeResults>(`${axe.source}\n;axe.run()`);
  return [...results.violations, ...results.incomplete].flatMap((rule) =>
    rule.nodes.map((node) => `${rule.id}: ${node.target.join(' ')} — ${node.failureSummary}`),
  );
}

/** Links, buttons and fields too small for a finger. The breadcrumb is older and shared with other pages. */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('main :is(a, button, input)')]
      .filter((element) => !element.closest('app-breadcrumb'))
      .map((element) => ({ element, size: element.getBoundingClientRect() }))
      .filter(({ size }) => size.width < 24 || size.height < 24)
      .map(({ element, size }) => `${element.textContent?.trim()}: ${size.width} x ${size.height}`),
  );
}

async function expectNoSidewaysScrolling(page: Page): Promise<void> {
  const widths = await page
    .locator('html')
    .evaluate((html) => ({ window: html.clientWidth, content: html.scrollWidth }));
  expect.soft(widths).toEqual({ window: NARROW.width, content: NARROW.width });
}

interface State {
  url: string;
  /** Taken once the page is there. */
  first?: (page: Page) => Promise<void>;
  ready: (page: Page) => Locator[];
}

const STEP = nodeOf('my-project', 'action:software-dev/implement');
const SHOW_ALL = 'Show all 16 of software-dev/implement scope';

const STATES: Record<string, State> = {
  'the list': {
    url: relations('my-project'),
    ready: (page) => [link(page, 'DIRECTIVE_001 Architectural Integrity')],
  },
  'the narrowed list': {
    url: relations('my-project', '?find=integrity'),
    ready: (page) => [text(page, '1 of 29 match')],
  },
  'one node': {
    url: nodeOf('my-project', 'agent_profile:generic-agent'),
    ready: (page) => [
      link(page, 'Open artefact'),
      heading(page, 'generic-agent suggests'),
      text(page, 'State'),
    ],
  },
  'a tension': {
    url: nodeOf('my-project', 'directive:DIRECTIVE_025'),
    ready: (page) => [
      heading(page, 'tension with change-apply-smallest-viable-diff tactic'),
      link(page, 'Open artefact'),
      text(page, 'State'),
    ],
  },
  'a step': {
    url: STEP,
    ready: (page) => [link(page, 'Open its mission type'), button(page, SHOW_ALL)],
  },
  'a long group opened': {
    url: STEP,
    first: (page) => button(page, SHOW_ALL).click(),
    ready: (page) => [link(page, 'testing-select-appropriate-level tactic')],
  },
  'a node the graph does not list': {
    url: relations('my-project', '?artifact=directive/NOT_LISTED'),
    ready: (page) => [link(page, 'Back to the artefact')],
  },
  'no titles': {
    url: relations('titles-refused'),
    ready: (page) => [button(page, 'Read titles again'), link(page, 'DIRECTIVE_001')],
  },
  'some titles missing': {
    url: relations('titles-partly'),
    ready: (page) => [
      button(page, 'Read titles again'),
      link(page, 'DIRECTIVE_001 Architectural Integrity'),
      link(page, 'DIRECTIVE_054'),
    ],
  },
  'answers of two moments': {
    url: nodeOf('moved', 'directive:DIRECTIVE_001'),
    ready: (page) => [
      text(page, 'Charter changed between the answers on this page, so they may not match.'),
      link(page, 'Open artefact'),
    ],
  },
  'an answer that is not complete': {
    url: relations('partial'),
    ready: (page) => [
      page.getByText('Charter says that its answer is not complete'),
      link(page, 'DIRECTIVE_001 Architectural Integrity'),
    ],
  },
  'nothing in force': {
    url: relations('nothing'),
    ready: (page) => [text(page, 'Charter lists nothing in force under this activation.')],
  },
  'a refusal': {
    url: relations('gone'),
    ready: (page) => [page.locator('app-problem-view')],
  },
  'no answer': {
    url: relations('unavailable'),
    ready: (page) => [button(page, 'Try again')],
  },
  'the picture of the packs': {
    url: PICTURE,
    ready: (page) => [lastPack(page)],
  },
  'the picture with a chosen pack': {
    url: pictureOf('planning-analysis'),
    ready: (page) => [
      heading(page, 'planning-analysis'),
      heading(page, 'Needed by (3)'),
      lastPack(page),
    ],
  },
  'the picture with a pack the offering does not list': {
    url: pictureOf('gone'),
    ready: (page) => [heading(page, 'gone is not among the packs listed.'), lastPack(page)],
  },
};

for (const [name, state] of Object.entries(STATES)) {
  test(`${name}: no accessibility error, no small target, no sideways scrolling`, async ({
    page,
  }) => {
    await page.goto(state.url);
    await state.first?.(page);
    await expectReady(page, state.ready(page));

    // Soft, so that one run names all that is wrong.
    expect.soft(await scan(page)).toEqual([]);
    expect.soft(await smallTargets(page)).toEqual([]);

    await page.setViewportSize(NARROW);
    expect.soft(await scan(page)).toEqual([]);
    expect.soft(await smallTargets(page)).toEqual([]);
    await expectNoSidewaysScrolling(page);
  });
}

/** The lowest contrast these elements have with what lies behind them; axe judges letters only. */
function contrast(page: Page, selector: string, property: string): Promise<number> {
  return page.evaluate(
    ([selector, property]) => {
      const canvas = document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true })!;
      const luminance = () => {
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
          const part = value / 255;
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const paint = (colour: string) => {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
        return luminance();
      };
      const ratios = [...document.querySelectorAll(selector)].map((element) => {
        const behind: Element[] = [];
        for (let at = element.parentElement; at; at = at.parentElement) behind.unshift(at);
        canvas.clearRect(0, 0, 1, 1);
        const back = behind.map((at) => paint(getComputedStyle(at).backgroundColor)).at(-1)!;
        const front = paint(getComputedStyle(element).getPropertyValue(property));
        return (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
      });
      if (!ratios.length) throw new Error(`nothing matches ${selector}`);
      return Math.min(...ratios);
    },
    [selector, property],
  );
}

test('lines and shapes stand out from what lies behind them', async ({ page }) => {
  const expectClear = async (selector: string, property: string) =>
    expect.soft(await contrast(page, selector, property), selector).toBeGreaterThanOrEqual(3);

  await open(page, relations('my-project'), field(page));
  await expectClear('app-node-list input', 'border-top-color');
  await expectClear('app-node-list app-kind-icon path', 'stroke');

  // Something points at it, and it points at something.
  await open(page, nodeOf('my-project', 'directive:DIRECTIVE_025'), link(page, 'Open artefact'));
  await expect(page.locator('[data-curve]')).not.toHaveCount(0);
  await expectClear('[data-gap] > path', 'stroke');
  await expectClear('[data-gap] marker path', 'fill');
  await expectClear('app-node-relations app-kind-icon path', 'stroke');
  await expectClear('[data-card]', 'border-top-color');

  await open(page, PICTURE, lastPack(page));
  await expectClear('[data-line=plain]', 'stroke');
  await expectClear('[role=region] li > *', 'border-top-color');

  // The faint lines are left out: they step back, and what they say stands with their own packs.
  await open(page, pictureOf('planning-analysis'), lastPack(page));
  await expectClear('[data-line=strong]', 'stroke');
  await expectClear('#pack-arrow path', 'fill');
  await expectClear('[role=region] li > *', 'border-top-color');
});

interface Line {
  /** `the box it leaves > the box it reaches`. */
  joins: string;
  dashed: boolean;
  /** What it runs over, box or text. */
  over: string[];
}

/** The lines as they are on screen, each with the boxes that it comes `near` to at its ends. */
function drawnLines(page: Page, lines: string, boxes: string, near: number): Promise<Line[]> {
  return page.evaluate(
    ({ lines, boxes, near }) => {
      const words = (element: Element | null) => element?.textContent?.trim().replace(/\s+/g, ' ');
      const standing = [...document.querySelectorAll(boxes)].map((element) => ({
        name: words(element.querySelector('h2, h3, span')) ?? '',
        at: element.getBoundingClientRect(),
      }));
      const things = [...standing];
      const texts = document.createTreeWalker(
        document.querySelector('main')!,
        NodeFilter.SHOW_TEXT,
      );
      while (texts.nextNode()) {
        const range = document.createRange();
        range.selectNode(texts.currentNode);
        if (texts.currentNode.parentElement!.closest('.sr-only')) continue;
        for (const at of range.getClientRects()) things.push({ name: `“${range}”`, at });
      }
      return [...document.querySelectorAll<SVGPathElement>(lines)].map((path) => {
        const length = path.getTotalLength();
        const toWindow = path.getScreenCTM()!;
        const point = (along: number) => path.getPointAtLength(along).matrixTransform(toWindow);
        const joined = (side: 'left' | 'right', { x, y }: DOMPoint) =>
          standing.find(({ at }) => Math.abs(at[side] - x) <= near && y > at.top && y < at.bottom)
            ?.name ?? 'nothing';
        const over = new Set<string>();
        for (let along = 0; along <= length; along += 2) {
          const { x, y } = point(along);
          for (const { name, at } of things) {
            // The edge itself is where a line begins and ends.
            if (x > at.left + 1 && x < at.right - 1 && y > at.top + 1 && y < at.bottom - 1)
              over.add(name);
          }
        }
        return {
          joins: `${joined('right', point(0))} > ${joined('left', point(length))}`,
          dashed: getComputedStyle(path).strokeDasharray !== 'none',
          over: [...over],
        };
      });
    },
    { lines, boxes, near },
  );
}

/** Asked again until it holds: a line is drawn once the boxes are measured, and again when they change. */
const expectLines = (drawn: () => Promise<Line[]>) => expect.poll(drawn, { timeout: 5_000 });

/** The lines a node must have: one for each relation word and direction in the graph. */
function linesOf(graph: EffectiveGraph, urn: string, card: string): Line[] {
  const id = urn.slice(urn.indexOf(':') + 1);
  const joins = graph.edges
    .filter((edge) => edge.relation !== 'tension')
    .flatMap(({ source, relation, target }) => [
      ...(target === urn ? [`${relation} ${id} > ${card}`] : []),
      ...(source === urn ? [`${card} > ${id} ${relation}`] : []),
    ]);
  return [...new Set(joins)]
    .sort()
    .map((joins) => ({ joins, dashed: joins.includes('suggests'), over: [] }));
}
const sorted = (lines: Line[]) => lines.sort((a, b) => (a.joins < b.joins ? -1 : 1));

test.describe('in one theme, since neither place nor keys depend on it:', () => {
  test.skip(({ colorScheme }) => colorScheme === 'dark');

  for (const { graph, activation, urn, card, count } of [
    {
      graph: smallGraph('my-project'),
      activation: 'my-project',
      urn: 'agent_profile:generic-agent',
      card: 'generic-agent',
      count: 3,
    },
    {
      graph: everything as EffectiveGraph,
      activation: 'everything',
      urn: 'directive:DIRECTIVE_034',
      card: 'Test-First Development',
      count: 5,
    },
  ]) {
    test(`a line joins ${urn} with each group of its relations, over no text`, async ({ page }) => {
      const expected = linesOf(graph, urn, card);
      expect(expected).toHaveLength(count);
      expect(expected.some((line) => line.dashed)).toBe(true);

      await open(page, nodeOf(activation, urn), heading(page, card));
      const boxes = '[data-card], [data-group]';
      // A curve ends at the comb that gathers the rows, not at the group itself.
      await expectLines(async () =>
        sorted(await drawnLines(page, '[data-curve]', boxes, 24)),
      ).toEqual(expected);
      const combs = await drawnLines(page, '[data-gap] > path:not([data-curve])', boxes, 24);
      expect(combs.map((comb) => comb.over)).toEqual(expected.map(() => []));
    });
  }

  test('a line joins each pack with each pack that needs it, over no other', async ({ page }) => {
    const lines = (look = '') => drawnLines(page, `[data-line${look}]`, '[role=region] li > *', 2);
    const expected = (joins: string[]) =>
      joins.sort().map((joins) => ({ joins, dashed: false, over: [] }));
    expect(DEPENDENCIES).toHaveLength(41);

    await open(page, PICTURE, lastPack(page));
    await expectLines(async () => sorted(await lines())).toEqual(expected(DEPENDENCIES));
    // The boxes move with the window, and the lines with them.
    await page.setViewportSize({ width: 1100, height: 900 });
    await expectLines(async () => sorted(await lines())).toEqual(expected(DEPENDENCIES));

    const own = DEPENDENCIES.filter((joins) => joins.split(' > ').includes('planning-analysis'));
    expect(own).toHaveLength(5);
    await box(page, 'planning-analysis').click();
    await expectLines(async () => sorted(await lines('=strong'))).toEqual(expected(own));
    expect(await lines('=faint')).toHaveLength(36);
  });

  for (const [what, kind, id, neighbour] of [
    [
      'longest id',
      'anti_pattern',
      'self-constructed-oracle-an-injection-proof-that-never-injects',
      'styleguide:test-desiderata-and-boundaries',
    ],
    [
      'longest id without a hyphen to break at',
      'directive',
      'USE_MUTATION_TESTING_TO_VALIDATE_TEST_QUALITY',
      'procedure:mutation-testing-review',
    ],
  ]) {
    test(`the ${what} fits into a narrow window`, async ({ page }) => {
      await page.setViewportSize(NARROW);
      const row = page.getByRole('link', { name: new RegExp(`^${id}`) });
      await open(page, relations('everything', `?find=${id}`), row);
      await expectNoSidewaysScrolling(page);
      const chosen = nodeOf('everything', `${kind}:${id}`);
      await open(page, chosen, heading(page, `Relations of ${id}`), link(page, 'All in force'));
      await expectNoSidewaysScrolling(page);
      await open(page, nodeOf('everything', neighbour), row);
      await expectNoSidewaysScrolling(page);
    });
  }

  test('on a narrow window the frame shows the chosen pack, and the page stays', async ({
    page,
  }) => {
    await page.setViewportSize(NARROW);
    await open(page, pictureOf('java'), lastPack(page));
    const chosen = frame(page).locator('[aria-current]');
    const inFrame = () =>
      chosen.evaluate((box) => {
        const [b, f] = [box, box.closest('[role=region]')!].map((e) => e.getBoundingClientRect());
        // Off the edge, so that its border is seen; not to the last fraction of a pixel.
        return b.left >= f.left + 15 && b.right <= f.right - 15;
      });
    await expect(chosen).toContainText('java');
    await expect.poll(inFrame).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(0);

    // By the links in the words above, to the first column and back to a later one.
    for (const pack of ['foundation', 'java']) {
      await link(page, pack).click();
      await expect(chosen).toContainText(pack);
      await expect.poll(inFrame).toBe(true);
    }
    // What the person scrolled stays when the lines are drawn anew for another width.
    await frame(page).evaluate((f) => (f.scrollLeft = 0));
    for (const size of [WIDE, NARROW]) {
      await page.setViewportSize(size);
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 100))),
      );
    }
    expect(await frame(page).evaluate((f) => f.scrollLeft)).toBe(0);
    expect(await inFrame()).toBe(false);

    // With letters twice as large a box is wider than the frame: its beginning is shown.
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    await link(page, 'foundation').click();
    await link(page, 'java').click();
    await expect(chosen).toContainText('java');
    const start = () =>
      chosen.evaluate(
        (box) =>
          box.getBoundingClientRect().left -
          box.closest('[role=region]')!.getBoundingClientRect().left,
      );
    await expect.poll(start).toBeGreaterThanOrEqual(0);
    expect(await start()).toBeLessThan(NARROW.width / 2);
  });

  test('the first page loads neither the relations nor the picture', async ({ page }) => {
    // By itself the browser notes only the first 250 things a page loads.
    await page.addInitScript(() => performance.setResourceTimingBufferSize(5_000));
    // The page fetches again what it has loaded, once it is at rest. The texts of its own answers
    // would not do: they are lost when the next page opens while a late script still arrives.
    const loaded = async () => {
      await page.waitForLoadState('networkidle');
      const code = await page.evaluate(async () => {
        const scripts = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => /\.js(\?|$)/.test(name));
        const texts = scripts.map(async (script) => {
          const answer = await fetch(script);
          if (!answer.ok) throw new Error(`${answer.status} ${script}`);
          return answer.text();
        });
        return (await Promise.all(texts)).join();
      });
      // The look sees what every page loads, so an empty answer means none of the views.
      expect(code).toContain('"app-shell"');
      return ['app-node-list', 'app-node-relations', 'app-pack-picture'].filter((view) =>
        code.includes(`"${view}"`),
      );
    };
    await open(page, '/', page.getByRole('heading', { level: 1 }));
    expect(await loaded()).toEqual([]);
    // The same look finds each of them once it is opened.
    await open(page, relations('my-project'), field(page));
    expect(await loaded()).toEqual(['app-node-list', 'app-node-relations']);
    await open(page, PICTURE, lastPack(page));
    expect(await loaded()).toContain('app-pack-picture');
  });

  test('among 762 nodes the relations of a chosen one are drawn within a second', async ({
    page,
  }) => {
    await open(page, relations('everything', '?find=DIRECTIVE_030'), text(page, '1 of 762 match'));
    const row = page.getByRole('link', { name: /^DIRECTIVE_030/ });
    const took = await row.evaluate(async (link: HTMLElement) => {
      const start = performance.now();
      link.click();
      while (!document.querySelector('[data-curve]')) await new Promise(requestAnimationFrame);
      return Math.round(performance.now() - start);
    });
    await expect(page.locator('h1')).toHaveText('Relations of DIRECTIVE_030');
    // Above a second something is wrong, not just the machine slow.
    expect(took).toBeLessThan(1_000);
  });

  test("the current one of List and Picture stands out in a person's own colours", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, PICTURE, lastPack(page));
    // The browser takes away shadows and replaces every background but the system's own colours.
    const [current, around] = await link(page, 'Picture').evaluate((element) =>
      [element, element.parentElement!].map((at) => getComputedStyle(at).backgroundColor),
    );
    expect(current).not.toBe(around);
  });

  test('every relation is followed by keys alone, and the focus lands on what is new', async ({
    page,
  }) => {
    // Low, so that the pages have to scroll.
    await page.setViewportSize({ width: 1360, height: 500 });
    await open(page, '/activations/my-project', link(page, 'Relations'));
    await tabTo(page, link(page, 'Relations'));
    await page.keyboard.press('Enter');
    await expectLanded(page, 'Relations');

    await tabTo(page, field(page));
    await page.keyboard.type('implement');
    await expect(text(page, '1 of 29 match')).toBeVisible();
    await tabTo(page, link(page, 'software-dev/implement'));
    await page.keyboard.press('Enter');
    await expectLanded(page, 'Relations of software-dev/implement');

    await tabTo(page, button(page, SHOW_ALL));
    await page.keyboard.press('Enter');
    // The first row that was hidden: the button is gone.
    await expect(link(page, 'stopping-conditions tactic')).toBeFocused();
    expect(await hiddenFocus(page)).toBeNull();

    await tabTo(page, link(page, 'software-dev mission_type'), 'Shift+Tab');
    const before = await page.locator('h1').elementHandle();
    await page.keyboard.press('Enter');
    await expectLanded(page, 'Relations of software-dev');
    await page.goBack();
    await expectLanded(page, 'Relations of software-dev/implement');
    // The heading had the focus already. Only a new element is read out again.
    expect(await before!.evaluate((h1) => h1.isConnected)).toBe(false);

    await page.goBack();
    await expectLanded(page, 'Relations');
    await expect(field(page)).toHaveValue('implement');
    await tabTo(page, field(page));
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('integrity');
    await tabTo(page, link(page, 'DIRECTIVE_001 Architectural Integrity'));
    await page.keyboard.press('Enter');
    await expectLanded(page, 'Relations of DIRECTIVE_001');

    await tabTo(page, link(page, 'Open artefact'));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/activations/my-project/directive/DIRECTIVE_001');
    await tabTo(page, link(page, 'Relations'));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/artifact=directive/);
    await expectLanded(page, 'Relations of DIRECTIVE_001');
  });

  test('packs are chosen by keys alone, and the focus lands on the chosen one', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1360, height: 500 });
    await open(page, '/packs', link(page, 'Picture'));
    await tabTo(page, link(page, 'Picture'));
    await page.keyboard.press('Enter');
    await expect(frame(page)).toBeVisible();
    await expect(link(page, 'Picture')).toBeFocused();

    await tabTo(page, box(page, 'quality-assurance'));
    await page.keyboard.press('Enter');
    await expectLanded(page, 'quality-assurance');
    await tabTo(page, link(page, 'planning-analysis'));
    const before = await heading(page, 'quality-assurance').elementHandle();
    await page.keyboard.press('Enter');
    await expectLanded(page, 'planning-analysis');
    expect(await before!.evaluate((h2) => h2.isConnected)).toBe(false);
    await page.goBack();
    await expectLanded(page, 'quality-assurance');
    await page.goBack();
    await expectLanded(page, 'Offering');
  });

  test('the frame of the picture is scrolled by the arrow keys', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page, PICTURE, lastPack(page));
    await link(page, 'Picture').focus();
    await tabTo(page, frame(page));
    const scrolled = () => frame(page).evaluate((f) => f.scrollLeft);
    expect(await scrolled()).toBe(0);
    await page.keyboard.press('ArrowRight');
    await expect.poll(scrolled).toBeGreaterThan(0);
  });

  const DIRECTIVE = nodeOf('java-project', 'directive:DIRECTIVE_034');
  const openArtefact = (page: Page) => link(page, 'Open artefact');
  for (const [name, url, width, ready] of [
    ['the list', relations('java-project'), 1360, field],
    ['one node', DIRECTIVE, 1360, openArtefact],
    ['one node on a narrow window', DIRECTIVE, 390, openArtefact],
    ['the picture', pictureOf('foundation'), 1360, lastPack],
    ['the picture on a narrow window', pictureOf('foundation'), 390, lastPack],
  ] as const) {
    test(`the focus is never hidden, forwards and backwards: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 500 });
      await open(page, url, ready(page));
      await page.locator('h1').focus();
      const forwards = await walk(page, 'Tab');
      const backwards = await walk(page, 'Shift+Tab');
      expect(forwards.length).toBeGreaterThan(15);
      expect(backwards.length).toBeGreaterThanOrEqual(forwards.length);
      expect([...forwards, ...backwards].filter((hidden) => hidden !== null)).toEqual([]);
    });
  }
});

/**
 * Null when the element with the focus is wholly in the free part of the window,
 * or fills more than that; else where it is. The application's header covers the
 * top while it is there: in a narrow window it scrolls away.
 */
function hiddenFocus(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const focused = document.activeElement!;
    const header = document.querySelector('header')!;
    if (header.contains(focused)) return null;
    const { left, right, top, bottom, height } = focused.getBoundingClientRect();
    const [from, to] = [Math.max(0, header.getBoundingClientRect().bottom), innerHeight];
    const inHeight = height > to - from ? top < to && bottom > from : top >= from && bottom <= to;
    const inWidth = left >= 0 && right <= document.documentElement.clientWidth;
    const words = focused.textContent?.trim().replace(/\s+/g, ' ').slice(0, 60);
    return inHeight && inWidth
      ? null
      : `${focused.tagName} ${words}: ${left}-${right} by ${top}-${bottom}, free from ${from} to ${to}`;
  });
}

/** Presses the key until this has the focus; every stop on the way is in view. */
async function tabTo(page: Page, target: Locator, key = 'Tab'): Promise<void> {
  await expect(target).toBeVisible();
  for (let stop = 0; stop < 80; stop++) {
    await page.keyboard.press(key);
    expect(await hiddenFocus(page)).toBeNull();
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error(`${key} does not reach ${target}`);
}

/** Presses the key until the focus leaves the page; what `hiddenFocus` says at each stop. */
async function walk(page: Page, key: string): Promise<(string | null)[]> {
  const stops: (string | null)[] = [];
  for (;;) {
    await page.keyboard.press(key);
    if (!(await page.evaluate(() => !!document.activeElement?.closest('main')))) return stops;
    stops.push(await hiddenFocus(page));
  }
}

/** The heading of this name has the focus and is in view. */
async function expectLanded(page: Page, name: string): Promise<void> {
  await expect(heading(page, name).and(page.locator('h1, #chosen-pack'))).toBeFocused();
  expect(await hiddenFocus(page)).toBeNull();
}
