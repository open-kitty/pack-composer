import { expect, test, type Page } from '@playwright/test';

import { ownFonts } from './own-fonts';
import { withViolations } from './refusal-violations';

/** Text at 200% on a narrow window: what does not fit side by side stands below each other (WCAG 2.2, 1.4.10). */

const NEW = '/activations/-/new';
const PAGES = [
  '/',
  '/packs',
  '/packs/foundation',
  '/packs/foundation/directive/DIRECTIVE_001',
  '/register',
  '/activations',
  NEW,
  '/activations/my-project',
  '/activations/my-project/directive/DIRECTIVE_001',
  '/activations/my-project/relations',
  '/activations/my-project/relations?node=action:software-dev/implement',
  '/activations/my-project/relations?node=directive:DIRECTIVE_025',
  '/activations/titles-refused/relations',
  '/activations/moved/relations?node=directive:DIRECTIVE_001',
  '/activations/my-project/relations?artifact=directive/NOT_LISTED',
  '/packs?view=picture&pack=python',
];
/** What a page of the relations must show, so that what is measured is the state its address stands for. */
const SHOWS: Record<string, string> = {
  '/activations/titles-refused/relations': 'Read titles again',
  '/activations/moved/relations?node=directive:DIRECTIVE_001': 'Charter changed between the answers on this page',
  '/activations/my-project/relations?artifact=directive/NOT_LISTED': 'Back to the artefact',
};
const LISTS = ['/', '/packs/foundation', '/activations/my-project', '/activations/my-project/directive/DIRECTIVE_001', '/activations/my-project/relations'];
const WIDTHS = [320, 360, 390, 480, 560, 640, 768, 1024, 1280];
const LONG = 'a_name_of_forty_characters_without_space';

async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('main app-loading-indicator')).toHaveCount(0);
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  await ownFonts(page);
}

const enlarge = (page: Page, percent: number) =>
  page.evaluate((p) => {
    document.documentElement.style.fontSize = `${p}%`;
  }, percent);

/**
 * Text as wide as in a wide font: the page's own cannot always be loaded, a person can choose another, and systems
 * draw the same one with other widths. The letter spacing is the one of WCAG 2.2, 1.4.12.
 */
const widen = (page: Page) => page.addStyleTag({ content: '* { letter-spacing: 0.12em !important; }' });

const openDetails = (page: Page) =>
  page.evaluate(() => {
    for (const d of document.querySelectorAll('details')) d.open = true;
  });

/** The widths at which the page is wider than the window, with what it needs. */
async function tooWide(page: Page, where: string): Promise<string[]> {
  const found: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const needs = await page.evaluate(() => document.documentElement.scrollWidth);
    if (needs > width) found.push(`${where} at ${width}: ${needs}`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  return found;
}

/** The controls that end outside the page's margin at 320 px, unless they are in a part that scrolls. */
async function pastMargin(page: Page): Promise<string[]> {
  await page.setViewportSize({ width: 320, height: 800 });
  const found = await page.locator('main').evaluate((main) => {
    const margin = main.getBoundingClientRect().right - parseFloat(getComputedStyle(main).paddingRight);
    const scrolls = (e: Element | null): boolean =>
      e !== null && e !== main && (['auto', 'scroll'].includes(getComputedStyle(e).overflowX) || scrolls(e.parentElement));
    return [...main.querySelectorAll('a, button, select')]
      .filter((e) => e.getBoundingClientRect().right > margin + 0.5 && !scrolls(e))
      .map((e) => `${(e.textContent ?? '').trim()} ends at ${e.getBoundingClientRect().right}, the margin is at ${margin}`);
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  return found;
}

/** Words broken onto another line: names and codes may break, controls and sentences may not. */
const brokenWords = (page: Page, where = 'main button') =>
  page.evaluate((selector) => {
    const broken: string[] = [];
    for (const part of document.querySelectorAll(selector)) {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        for (const word of node.data.matchAll(/[\p{L}]+/gu)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) broken.push(word[0]);
        }
      }
    }
    return broken;
  }, where);

for (const [font, url] of PAGES.flatMap((url) => [['', url], [' in a wide font', url]])) {
  test(`with text at 200%${font} nothing widens ${url}`, async ({ page }) => {
    await open(page, url);
    if (SHOWS[url]) await expect(page.getByText(SHOWS[url])).toBeVisible();
    if (font) await widen(page);
    await enlarge(page, 200);
    const tabs = page.getByRole('tab');
    const found: string[] = [];
    for (let i = 0; i < Math.max(1, await tabs.count()); i++) {
      let name = 'the page';
      if (await tabs.count()) {
        name = (await tabs.nth(i).innerText()).trim();
        await tabs.nth(i).click();
        // The panel of the tab before is visible too, until the click has taken effect.
        await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
      }
      await openDetails(page);
      found.push(...(await tooWide(page, name)), ...(await pastMargin(page)));
    }
    expect(found).toEqual([]);
  });
}

/** What only shows after an action: where, what to do, and what is then on screen. */
const STATES: Record<string, { url: string; act: (page: Page) => Promise<void>; shows: RegExp }> = {
  'a chosen pack': {
    url: NEW,
    act: (page) => page.getByRole('checkbox', { name: /^foundation / }).check(),
    shows: /1 pack\(s\) chosen/,
  },
  'a change that is done': {
    url: '/activations/my-project',
    act: (page) => page.getByRole('button', { name: 'Unselect directive DIRECTIVE_001' }).click(),
    shows: /: done$/,
  },
  'a change that is refused': {
    url: '/activations/my-project',
    act: (page) => page.getByRole('button', { name: 'Exclude agent_profile generic-agent' }).click(),
    shows: /was refused: Conflict$/,
  },
  'a pack registered from the index': {
    url: '/register',
    act: (page) => page.getByRole('button', { name: 'Register rust' }).click(),
    shows: /^Registration of rust/,
  },
};

for (const [name, state] of Object.entries(STATES)) {
  test(`with text at 200% ${name} does not widen the page`, async ({ page }) => {
    await open(page, state.url);
    await state.act(page);
    await expect(page.getByText(state.shows).first()).toBeVisible();
    await openDetails(page);
    await enlarge(page, 200);
    expect(await tooWide(page, name)).toEqual([]);
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await brokenWords(page)).toEqual([]);
  });
}

test('a refusal with violations can be read and does not widen the page', async ({ page }) => {
  const violation = {
    pointer: '/directives/0/integrityRules/2/validationCriteria',
    code: 'artifact_reference_unresolved',
    detail: 'The directive names a tactic which no pack holds.',
  };
  await withViolations(page, violation);
  const refused = STATES['a change that is refused'];
  await open(page, refused.url);
  await refused.act(page);
  await expect(page.getByRole('cell', { name: violation.code })).toBeVisible();
  for (const percent of [100, 200]) {
    await enlarge(page, percent);
    expect(await tooWide(page, `at ${percent}%`)).toEqual([]);
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await brokenWords(page, 'main td:last-child'), `the detail at ${percent}% and ${width}`).toEqual([]);
    }
  }
  await enlarge(page, 100);
  expect(await brokenWords(page, 'main table'), 'the table at 100% and 1024').toEqual([]);
  // Below 56rem the values stand below each other, each under its name; on a wide page the three stand side by side.
  const cells = () =>
    page.getByRole('alert').locator('td').evaluateAll((all) =>
      all.map((cell) => {
        const value = document.createRange();
        value.selectNodeContents(cell);
        const { top } = cell.getBoundingClientRect();
        // The value's own text starts a line below the top of its cell when the name stands above it.
        return { top, named: value.getClientRects()[0].top - top >= 16, name: getComputedStyle(cell, '::before').content };
      }),
    );
  await page.setViewportSize({ width: 390, height: 800 });
  const narrow = await cells();
  expect(narrow.map((c) => c.named)).toEqual([true, true, true]);
  ['Pointer', 'Code', 'Detail'].forEach((name, i) => expect(narrow[i].name, 'the name above the value').toContain(name));
  expect(new Set(narrow.map((c) => c.top)).size, 'below each other').toBe(3);
  await page.setViewportSize({ width: 1024, height: 800 });
  const wide = await cells();
  expect(wide.map((c) => c.named)).toEqual([false, false, false]);
  expect(new Set(wide.map((c) => c.top)).size, 'side by side').toBe(1);
});

test('at the normal text size "Dismiss" stays beside what was done', async ({ page }) => {
  const done = STATES['a change that is done'];
  await open(page, done.url);
  await page.setViewportSize({ width: 320, height: 800 });
  await done.act(page);
  const heading = (await page.getByRole('heading', { name: done.shows }).boundingBox())!;
  const dismiss = (await page.getByRole('button', { name: 'Dismiss' }).boundingBox())!;
  expect(dismiss.x).toBeGreaterThanOrEqual(heading.x + heading.width);
  expect(dismiss.y).toBeLessThan(heading.y + heading.height);
});

test('with text at 200% the words on the card of a node stay inside it', async ({ page }) => {
  for (const [node, wide] of [
    ['action:software-dev/implement', false],
    ['action:software-dev/implement', true],
    ['agent_profile:generic-agent', false],
    ['agent_profile:generic-agent', true],
  ] as const) {
    await open(page, `/activations/my-project/relations?node=${node}`);
    await expect(page.locator('app-node-card').getByRole('link', { name: /^Open / })).toBeVisible();
    if (wide) await widen(page);
    await enlarge(page, 200);
    await page.setViewportSize({ width: 320, height: 800 });
    const outside = await page.locator('app-node-card').evaluate((card) => {
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      const found: string[] = [];
      while (walker.nextNode()) {
        const text = walker.currentNode as Text;
        if (!text.data.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        const words = range.getBoundingClientRect();
        const box = text.parentElement!.closest('a, app-node-card')!.getBoundingClientRect();
        if (words.left < box.left || words.right > box.right) found.push(text.data.trim());
      }
      return found;
    });
    expect(outside, `${node}${wide ? ' in a wide font' : ''}`).toEqual([]);
  }
});

for (const url of LISTS) {
  test(`the facts of ${url} have two columns, and one where two do not fit`, async ({ page }) => {
    await open(page, url);
    const columns = () =>
      page.locator('main dl').first().evaluate((dl) => {
        const name = dl.querySelector('dt')!.getBoundingClientRect();
        const value = dl.querySelector('dd')!.getBoundingClientRect();
        return value.top >= name.bottom - 1 ? 1 : 2;
      });
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await columns(), `at 100% and ${width}`).toBe(2);
    }
    await enlarge(page, 200);
    expect(await columns(), 'at 200% and 1280').toBe(2);
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await columns(), 'at 200% and 320').toBe(1);
  });
}

for (const url of ['/', `/packs/${LONG}`, NEW, `/activations/${LONG}`]) {
  test(`a long name does not widen ${url}`, async ({ page }) => {
    await open(page, url);
    const changed = await page.evaluate((long) => {
      let n = 0;
      for (const e of document.querySelectorAll('main h1.font-mono, main dd.font-mono, main fieldset .font-mono:not(.text-xs)')) {
        e.textContent = long;
        n++;
      }
      return n;
    }, LONG);
    expect(changed).toBeGreaterThan(0);
    const found = await tooWide(page, 'at 100%');
    await enlarge(page, 200);
    found.push(...(await tooWide(page, 'at 200%')));
    expect(found).toEqual([]);
  });
}

// Words of Charter on the relations and in the picture that are short today.
for (const [url, words] of [
  ['/activations/my-project/relations?node=action:software-dev/implement', /^(tactic|directive)$/],
  ['/packs?view=picture&pack=python', /^\S*\d+\.\d.*$/],
] as const) {
  test(`a long word of Charter does not widen ${url}`, async ({ page }) => {
    await open(page, url);
    const main = page.getByRole('main');
    const shown = main.getByText(words);
    await expect(shown.first()).toBeVisible();
    await shown.evaluateAll((all, long) => all.forEach((e) => (e.textContent = long)), LONG);
    const found = await tooWide(page, 'at 100%');
    await enlarge(page, 200);
    found.push(...(await tooWide(page, 'at 200%')));
    expect(found).toEqual([]);
  });
}
