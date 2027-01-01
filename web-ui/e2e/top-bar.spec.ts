import { expect, test, type Page } from '@playwright/test';

import { PINNED_CONTRACT_VERSION } from '../src/app/features/charter/data-access/charter.models';
import { openDraft } from './open-draft';
import { ownFonts } from './own-fonts';

/**
 * The bar at the top on narrow windows and with enlarged text. The unit tests cannot see this:
 * their document has no layout.
 */

const HEIGHT = 640;
/** Up to 600 the bar has several rows. From 768, at the normal text size, it has one and stays. */
const WIDTHS = [320, 390, 600, 768, 1280];
const TEXT_SIZES = [100, 200];
/**
 * Every word the status can say. The fixtures know one answer; for the layout only the length counts. Beside the
 * version expected stands the longest that a release in use answers.
 */
const STATUSES = [PINNED_CONTRACT_VERSION, '0.2.0-rc.10', 'connected', 'connecting', 'refused', 'unavailable'].map(
  (word) => `Charter ${word}`,
);
/** Everything in the bar, in the order the keyboard and a screen reader go through it. */
const ITEMS = [
  'Pack Composer',
  'Connection',
  'Offering',
  'Activations',
  'Drafts',
  'Register',
  'status',
  'theme',
];

interface Box {
  name: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

async function open(page: Page, url: string, width: number, heading: string): Promise<void> {
  await page.setViewportSize({ width, height: HEIGHT });
  await page.goto(url);
  // A button changes its size over time, and would be measured on the way.
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  await ownFonts(page);
  await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
  await expect(page.getByRole('banner').locator('app-tone-badge')).toHaveText(
    `Charter ${PINNED_CONTRACT_VERSION}`,
  );
}

/** The bar and all that can be used in it, measured after setting the text size and the status. */
function measure(page: Page, textSize = 100, status = STATUSES[0]) {
  return page.evaluate(
    ({ textSize, status, names }) => {
      const root = document.documentElement;
      root.style.fontSize = `${textSize}%`;
      const header = document.querySelector('header')!;
      const badge = header.querySelector('app-tone-badge span')!;
      badge.textContent = status;
      const box = (element: Element, name: string) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { name, left, right, top, bottom };
      };
      return {
        window: root.clientWidth,
        page: root.scrollWidth,
        bar: box(header, 'bar'),
        badge: box(badge, 'badge'),
        items: [...header.querySelectorAll('a, button')].map((item, i) =>
          box(item, names[i]),
        ) as Box[],
      };
    },
    { textSize, status, names: ITEMS },
  );
}

for (const [url, heading] of [
  ['/', 'Connection'],
  ['/packs', 'Offering'],
  ['/activations', 'Activations'],
  ['/drafts', 'Drafts'],
  ['/register', 'Register packs'],
]) {
  test(`${heading} does not scroll sideways on a narrow window`, async ({ page }) => {
    for (const width of [320, 390, 600]) {
      await open(page, url, width, heading);
      for (const status of STATUSES) {
        const { page: needed } = await measure(page, 100, status);
        expect.soft(needed, `${width} px, "${status}"`).toBe(width);
      }
    }
  });
}

test('everything in the bar is inside the window, and nothing lies on anything else', async ({
  page,
}) => {
  await open(page, '/activations', 1280, 'Activations');
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    for (const textSize of TEXT_SIZES) {
      for (const status of STATUSES) {
        const { window, bar, badge, items } = await measure(page, textSize, status);
        const at = `${width} px, text ${textSize}%, "${status}"`;
        expect(items).toHaveLength(ITEMS.length);
        const outside = [...items, badge].filter(
          (b) => b.left < 0 || b.right > window || b.top < bar.top || b.bottom > bar.bottom,
        );
        expect
          .soft(
            outside.map((b) => b.name),
            `outside at ${at}`,
          )
          .toEqual([]);
        const covered = items.flatMap((a, i) =>
          items
            .slice(i + 1)
            .filter(
              (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            )
            .map((b) => `${a.name} / ${b.name}`),
        );
        expect.soft(covered, `on each other at ${at}`).toEqual([]);
      }
    }
  }
});

test('the keyboard goes through the bar in the order on screen', async ({ page }) => {
  await open(page, '/activations', 1280, 'Activations');
  const items = page.getByRole('banner').locator('a, button');
  for (const width of WIDTHS) {
    await open(page, '/activations', width, 'Activations');
    for (let i = 0; i < ITEMS.length; i++) {
      await page.keyboard.press('Tab');
      await expect(items.nth(i), `${ITEMS[i]} at ${width} px`).toBeFocused();
    }
    const { items: boxes } = await measure(page);
    for (const [i, next] of boxes.slice(1).entries()) {
      const before = boxes[i];
      const follows = next.top >= before.bottom || next.left >= before.right;
      expect(follows, `${next.name} comes after ${before.name} at ${width} px`).toBe(true);
    }
    await expect(page.getByRole('link', { name: 'Activations', exact: true })).toHaveClass(
      /\bbg-muted\b/,
    );
  }
});

/** Goes through the page with Tab and back, and names every focused element that the bar covers. */
async function underTheBar(page: Page): Promise<string[]> {
  const found = new Set<string>();
  let looked = 0;
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press(key);
      const focus = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element?.closest('main')) return null;
        const bar = document.querySelector('header')!.getBoundingClientRect().bottom;
        const name = element.getAttribute('aria-label') ?? element.textContent.trim().slice(0, 40);
        const { top, bottom, height } = element.getBoundingClientRect();
        // What is higher than the room below the bar, such as a long table, cannot be below it as a whole.
        const higher = height > innerHeight - Math.max(0, bar);
        return { name, covered: higher ? bottom <= bar : top < bar };
      });
      if (!focus) continue;
      looked++;
      if (focus.covered) found.add(`${key}: ${focus.name}`);
    }
  }
  expect(looked, 'focused elements of the page').toBeGreaterThan(0);
  return [...found];
}

/** Pages and low windows where the bar covered the focus before it scrolled away. */
for (const [url, heading, width, height] of [
  ['/', 'Connection', 390, 500],
  ['/activations/my-project', 'my-project', 390, 500],
  ['/activations/my-project', 'my-project', 320, 256],
  ['/register', 'Register packs', 320, 256],
] as const) {
  test(`${heading}: the bar leaves with the page and covers no focus at ${width} x ${height}`, async ({
    page,
  }) => {
    await open(page, url, width, heading);
    await page.setViewportSize({ width, height });
    expect.soft(await underTheBar(page)).toEqual([]);

    const end = await page.evaluate(() => {
      scrollTo(0, document.documentElement.scrollHeight);
      return { scrolled: scrollY, bar: document.querySelector('header')!.getBoundingClientRect() };
    });
    expect(end.scrolled).toBeGreaterThan(0);
    expect(end.bar.top, 'the bar has moved with the page').toBe(-end.scrolled);
  });
}

/** Where the bar stays, the page keeps room for it. */
for (const [width, height, textSize] of [
  [768, 300, 100],
  [1280, 300, 100],
  [1600, 600, 200],
]) {
  test(`the bar that stays covers no focus at ${width} x ${height}, text ${textSize}%`, async ({
    page,
  }) => {
    for (const [url, heading] of [
      ['/activations/my-project', 'my-project'],
      ['/packs/foundation', 'foundation'],
      ['/register', 'Register packs'],
    ]) {
      await open(page, url, width, heading);
      await page.setViewportSize({ width, height });
      await measure(page, textSize);
      await expect(page.getByRole('banner')).toHaveCSS('position', 'sticky');
      expect.soft(await underTheBar(page), url).toEqual([]);

      // Jumping to an element leaves it below the bar as well.
      const jump = await page.evaluate(() => {
        const target = document.querySelector('[role=tablist]')!;
        document.querySelector('main')!.style.paddingBottom = '200vh';
        target.scrollIntoView();
        return {
          top: target.getBoundingClientRect().top,
          bar: document.querySelector('header')!.getBoundingClientRect().bottom,
        };
      });
      expect.soft(jump.top, `${url}: the tabs, jumped to`).toBeGreaterThanOrEqual(jump.bar);
    }
  });
}

test('on a wide window the bar is one row and stays', async ({ page }) => {
  for (const width of [768, 1280]) {
    await open(page, '/activations/my-project', width, 'my-project');
    await page.setViewportSize({ width, height: 256 });
    await page.evaluate(() => scrollTo(0, 200));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(200);
    // A status longer than any known one breaks inside; the bar stays as high as the room kept for it.
    const { bar: usual, items } = await measure(page);
    expect(usual.bottom, `one row at ${width} px`).toBeLessThan(70);
    const heights = (all: Box[]) => all.map(({ name, top, bottom }) => `${name} ${bottom - top}`);
    for (const status of STATUSES.slice(1)) {
      const now = await measure(page, 100, status);
      expect.soft(heights(now.items), `nothing breaks inside at ${width} px, "${status}"`).toEqual(heights(items));
    }
    // `usual` measured the first status.
    for (const status of [...STATUSES.slice(1), 'Charter 0.2.0-rc.10-SNAPSHOT.20261229']) {
      const { bar } = await measure(page, 100, status);
      expect.soft([bar.top, bar.bottom], `${width} px, "${status}"`).toEqual([0, usual.bottom]);
    }
  }
});

test('the mark of a draft with unsaved changes moves nothing in the bar', async ({ page }) => {
  await openDraft(page);
  const field = page.getByRole('textbox');
  const text = await field.inputValue();
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  await ownFonts(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    const { items: without } = await measure(page);
    await field.fill('changed');
    await expect(page.getByRole('link', { name: 'Drafts (unsaved changes)', exact: true })).toBeVisible();
    expect.soft((await measure(page)).items, `${width} px`).toEqual(without);
    await field.fill(text);
    await expect(page.getByRole('link', { name: 'Drafts', exact: true })).toBeVisible();
  }
});

test('the bar stays from 768 px beside a scrollbar that takes room', async ({
  playwright,
  baseURL,
}) => {
  // The browser of the other tests draws no scrollbar.
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  try {
    const page = await browser.newPage({ baseURL });
    await open(page, '/activations/my-project', 768, 'my-project');
    await page.setViewportSize({ width: 768, height: 256 });
    const { window } = await measure(page);
    expect(window, 'the scrollbar takes room').toBeLessThan(768);
    await page.evaluate(() => scrollTo(0, 200));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(200);
    const { bar: usual } = await measure(page);
    expect(usual.bottom, 'one row').toBeLessThan(70);
    // `usual` measured the first status.
    for (const status of STATUSES.slice(1)) {
      const { bar } = await measure(page, 100, status);
      expect.soft([bar.top, bar.bottom], status).toEqual([0, usual.bottom]);
    }
  } finally {
    await browser.close();
  }
});
