import { expect, test, type Locator, type Page } from '@playwright/test';
import axe, { type AxeResults } from 'axe-core';

import { CHARTER_ROUTES } from '../src/app/features/charter/charter.routes';
import { FIXTURES } from '../src/app/features/charter/testing';
import { gzipped, rawTar } from '../src/app/features/charter/testing/archives';
import { openDraft } from './open-draft';

/** What must be on screen before a judgement: data from the section's own answer, and its controls. */
type Ready<Scope> = (scope: Scope) => Locator[];

interface TabCheck {
  /** Taken before `ready`, inside the panel. */
  first?: (panel: Locator) => Promise<void>;
  ready: Ready<Locator>;
}

interface PageCheck {
  url: string;
  heading: string;
  /** Taken once, before `ready`. */
  first?: (page: Page) => Promise<void>;
  /** Page-level data, checked again with every tab. */
  ready: Ready<Page>;
  /** Every tab the page has, in order. */
  tabs?: Record<string, TabCheck>;
}

const text = (scope: Page | Locator, value: string) => scope.getByText(value, { exact: true });
const link = (scope: Page | Locator, name: string) =>
  scope.getByRole('link', { name, exact: true });
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });
const textbox = (scope: Page | Locator, name: string) =>
  scope.getByRole('textbox', { name, exact: true });
/** A checkbox of the pack chooser, whose name starts with the pack id and goes on with its version. */
const packBox = (scope: Page | Locator, packId: string) =>
  scope.getByRole('checkbox', { name: new RegExp(`^${packId} `) });
/** The Kind filter, only once it offers a kind. */
const kindFilter = (panel: Locator) =>
  panel
    .getByRole('combobox', { name: 'Kind', exact: true })
    .filter({ has: panel.page().locator('option[value="directive"]') });

/** Keyed by the Charter feature's route paths, so a new route there fails the run until it is listed. */
const PAGES: Record<string, PageCheck> = {
  '': {
    url: '/',
    heading: 'Connection',
    // One for each section: the host's answer and the service's.
    ready: (page) => [
      text(page, FIXTURES.host.charterUrl),
      page.locator('dt:text-is("Service") + dd', { hasText: FIXTURES.info.serviceVersion }),
    ],
  },
  packs: {
    url: '/packs',
    heading: 'Offering',
    ready: (page) => [
      link(page.getByRole('table'), 'foundation'),
      link(page.getByRole('table'), 'python'),
    ],
  },
  'packs/:packId': {
    url: '/packs/foundation',
    heading: 'foundation',
    ready: (page) => [page.locator('dt:text-is("Revision") + dd', { hasText: /^sha256:/ })],
    tabs: {
      Artefacts: { ready: (panel) => [link(panel, 'DIRECTIVE_001'), kindFilter(panel)] },
      Presets: { ready: (panel) => [text(panel, FIXTURES.presets.items[0].id)] },
      Document: { ready: (panel) => [text(panel, 'A pack.')] },
    },
  },
  'packs/:packId/:kind/:artifactId': {
    url: '/packs/foundation/directive/DIRECTIVE_001',
    heading: 'Architectural Integrity',
    ready: (page) => [
      text(page, 'Keep boundaries.'),
      text(page, FIXTURES.references.items[1].reference),
    ],
  },
  activations: {
    url: '/activations',
    heading: 'Activations',
    ready: (page) => [link(page, 'my-project')],
  },
  'activations/-/new': {
    url: '/activations/-/new',
    heading: 'New activation',
    // The button is disabled until a pack is chosen, and axe does not judge disabled controls.
    first: (page) => packBox(page, 'foundation').check(),
    ready: (page) => [packBox(page, 'foundation'), button(page, 'Create activation')],
  },
  'activations/:activationId': {
    url: '/activations/my-project',
    heading: 'my-project',
    ready: (page) => [text(page, FIXTURES.effective.governanceFingerprint)],
    tabs: {
      Effective: {
        ready: (panel) => [button(panel, 'Unselect directive DIRECTIVE_001'), kindFilter(panel)],
      },
      Packs: {
        first: (panel) => packBox(panel, 'python').check(),
        ready: (panel) => [
          link(panel, 'foundation'),
          packBox(panel, 'python'),
          button(panel, 'Save packs'),
        ],
      },
      Presets: {
        ready: (panel) => [button(panel, `Apply ${FIXTURES.presets.items[0].id}`)],
      },
      Tensions: {
        ready: (panel) => [
          text(panel, FIXTURES.tensions.tensions[0]['summary'] as string),
          text(panel, FIXTURES.tensions.findings[0]['summary'] as string),
        ],
      },
      Skipped: { ready: (panel) => [text(panel, 'x')] },
      Document: { ready: (panel) => [text(panel, 'DIRECTIVE_001')] },
    },
  },
  'activations/:activationId/:kind/:artifactId': {
    url: '/activations/my-project/directive/DIRECTIVE_001',
    heading: 'Architectural Integrity',
    ready: (page) => [
      text(page, 'Keep boundaries.'),
      text(page, FIXTURES.effective.governanceFingerprint),
    ],
  },
  drafts: {
    url: '/drafts',
    heading: 'Drafts',
    ready: (page) => [page.getByLabel('Pack archive (.tar.gz)', { exact: true })],
  },
  register: {
    url: '/register',
    heading: 'Register packs',
    ready: () => [],
    tabs: {
      'From Open Packs': { ready: (panel) => [button(panel, 'Register rust')] },
      'A pack of your own': {
        ready: (panel) => [textbox(panel, 'Pack id')],
      },
    },
  },
};

/** The page is in the theme of the project that runs the check. */
async function expectTheme(page: Page, timeout?: number): Promise<void> {
  const theme = test.info().project.name;
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', theme, { timeout });
  if (theme === 'dark') {
    await expect(html).toContainClass('dark', { timeout });
  } else {
    await expect(html).not.toContainClass('dark', { timeout });
  }
}

/** The page is in the project's theme, shows its data with controls enabled, and no other state. */
async function expectReady(page: Page, locators: Locator[], timeout?: number): Promise<void> {
  await expectTheme(page, timeout);

  for (const locator of locators) {
    await expect(locator).toBeVisible({ timeout });
    await expect(locator).toBeEnabled({ timeout });
  }

  // One at a time, so that a failure names the state that is on screen.
  for (const state of [
    page.locator('app-loading-indicator'),
    page.locator('app-empty-state'),
    page.locator('app-problem-view'),
    page.locator('app-error-state'),
    page.getByText('Reading Charter again'),
  ]) {
    await expect(state.filter({ visible: true })).toHaveCount(0, { timeout });
  }
}

/** Colours halfway through a transition are not the page's colours. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // An endless animation, such as a spinner, never finishes.
    const running = () =>
      document
        .getAnimations()
        .filter(
          (a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity,
        );
    // Asked again after each wait, since one animation can replace another.
    for (let now = running(); now.length; now = running()) {
      await Promise.allSettled(now.map((a) => a.finished));
    }
  });
}

/** A refusal is on screen, with these, in the project's theme. */
async function expectRefusal(page: Page, locators: Locator[]): Promise<void> {
  await expectTheme(page);
  await expect(page.locator('app-problem-view')).toBeVisible();
  for (const locator of locators) {
    await expect(locator).toBeVisible();
  }
  await expect(page.locator('app-loading-indicator').filter({ visible: true })).toHaveCount(0);
}

/** Runs axe with its default rules; a line for each element it faults or cannot decide about. */
async function scan(page: Page): Promise<string[]> {
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await settle(page);
  // As text: a function that names the imported `axe` does not survive compilation.
  const results = await page.evaluate<AxeResults>(`${axe.source}\n;axe.run(document)`);
  return [...results.violations, ...results.incomplete].flatMap((rule) =>
    rule.nodes.map((node) => {
      const why = [...node.any, ...node.all, ...node.none].map((check) => check.message).join('; ');
      return `${rule.id}: ${node.target.join(' ')} — ${why}`;
    }),
  );
}

async function selectTab(page: Page, name: string): Promise<Locator> {
  const tab = page.getByRole('tab', { name, exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  return page.getByRole('tabpanel', { name, exact: true });
}

/** Puts other answers behind the page that is shown, for its next reads: ones the fixtures do not hold. */
const answerWith = (page: Page, element: string, answers: Record<string, object>) =>
  page.evaluate(
    ([selector, byName]) => {
      const ng = (window as never)['ng'] as { getComponent(e: Element): { state: { port: Record<string, unknown> } } };
      const { port } = ng.getComponent(document.querySelector(selector)!).state;
      for (const [name, answer] of Object.entries(byName)) port[name] = () => Promise.resolve(answer);
    },
    [element, answers] as const,
  );

const ARTEFACT = { kind: 'directive', id: 'DIRECTIVE_001', title: 'Architectural Integrity' };

test.beforeEach(async ({ page }) => {
  // Fixtures answer everything; a live host behind the development proxy must not.
  await page.route('**/api/charter/**', (route) => route.abort());
  await page.route('**/host/**', (route) => route.abort());
});

test('every route of the explorer is checked, and nothing else', () => {
  expect(Object.keys(PAGES).sort(), 'list every route in PAGES').toEqual(
    CHARTER_ROUTES.map((route) => route.path).sort(),
  );
});

for (const [path, check] of Object.entries(PAGES)) {
  test(`no accessibility error on /${path}`, async ({ page }) => {
    await page.goto(check.url);
    await expect(page).toHaveURL(check.url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(check.heading);
    await check.first?.(page);
    await expectReady(page, check.ready(page));

    const tabs = Object.entries(check.tabs ?? {});
    await expect(page.getByRole('tab'), 'list every tab in PAGES').toHaveText(
      tabs.map(([name]) => name),
    );
    if (!tabs.length) {
      expect(await scan(page)).toEqual([]);
    }
    for (const [name, tab] of tabs) {
      const panel = await selectTab(page, name);
      await tab.first?.(panel);
      await expectReady(page, [...check.ready(page), ...tab.ready(panel)]);
      // Soft, so that one run names the errors of every tab.
      expect.soft(await scan(page), `${name} tab`).toEqual([]);
    }
  });
}

test('no accessibility error after a successful change to an activation', async ({ page }) => {
  const check = PAGES['activations/:activationId'];
  await page.goto(check.url);
  const panel = page.getByRole('tabpanel', { name: 'Effective', exact: true });
  await button(panel, 'Unselect directive DIRECTIVE_001').click();
  await expect(page.getByRole('heading', { name: /: done$/ })).toBeVisible();
  await expectReady(page, [...check.ready(page), ...check.tabs!['Effective'].ready(panel)]);

  expect(await scan(page)).toEqual([]);
});

/** Completes each source of the form for a pack of your own, by the label it is chosen with. */
const SOURCES: Record<string, (panel: Locator) => Promise<void>> = {
  'Upload an archive': (panel) =>
    // Through the page: Playwright's own file upload needs Node's types.
    panel.getByLabel('Archive (.tar.gz or .zip)', { exact: true }).evaluate((input: HTMLInputElement) => {
      const chosen = new DataTransfer();
      chosen.items.add(new File(['zip'], 'my-pack.zip'));
      input.files = chosen.files;
      input.dispatchEvent(new Event('change'));
    }),
  'Git repository': async (panel) => {
    await textbox(panel, 'Repository URL').fill('https://example.test/my-pack.git');
    await textbox(panel, 'Ref').fill('refs/tags/v1.0.0');
  },
  'https archive': (panel) => textbox(panel, 'Archive URL').fill('https://example.test/my-pack.tar.gz'),
  "Charter's filesystem root": (panel) => textbox(panel, "Path under Charter's filesystem root").fill('my-pack'),
};

// Its buttons are disabled until a source is complete, and axe does not judge disabled controls.
for (const [source, fill] of Object.entries(SOURCES)) {
  test(`no accessibility error in the filled form for a pack of your own: ${source}`, async ({ page }) => {
    await page.goto(PAGES['register'].url);
    const panel = await selectTab(page, 'A pack of your own');
    await panel.getByRole('radio', { name: source, exact: true }).check();
    await textbox(panel, 'Pack id').fill('my-pack');
    await fill(panel);
    await expectReady(page, [button(panel, 'Register')]);

    expect(await scan(page)).toEqual([]);
  });
}

test('no accessibility error in the notice that a registration replaces a held pack', async ({ page }) => {
  await page.goto(PAGES['register'].url);
  const panel = await selectTab(page, 'A pack of your own');
  await panel.getByRole('radio', { name: 'https archive', exact: true }).check();
  await textbox(panel, 'Pack id').fill(FIXTURES.offering.packs[0].packId);
  await SOURCES['https archive'](panel);
  await expectReady(page, [
    panel.getByText('Registering replaces it whole'),
    button(panel, 'Replace held pack'),
  ]);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error in a draft, changed and saved', async ({ page }) => {
  await openDraft(page);
  const field = page.getByRole('textbox', { name: /pack\.yaml/ });
  await field.fill((await field.inputValue()).replace('1.0.0', '1.1.0'));
  await button(page, 'Save as a file').click();
  await expectReady(page, [field, button(page, 'I have the file'), button(page, 'Hide this')]);
  expect(await scan(page)).toEqual([]);
  // Here the list of files gives way to a selection field.
  await page.setViewportSize({ width: 320, height: 720 });
  await expectReady(page, [page.getByRole('combobox', { name: 'File', exact: true }), button(page, 'Show')]);
  expect(await scan(page)).toEqual([]);
  await button(page, 'I have the file').click();
  await expectReady(page, [page.getByText(/You have all of it in the file of/)]);
  expect(await scan(page)).toEqual([]);
});

test('no accessibility error in what a draft says of files it does not change or keep', async ({ page }) => {
  await openDraft(page);
  for (const [file, said] of [
    ['pack-manifest.yaml', /It lists the checksums/],
    ['logo.bin', /This file is not text/],
  ] as const) {
    await page.getByRole('navigation', { name: 'Files of the draft' }).getByRole('link', { name: file }).click();
    await expectReady(page, [page.getByText(said)]);
    expect.soft(await scan(page), file).toEqual([]);
  }
  const oneFolderTooDeep = rawTar({ name: 'packs/team-rules/pack.yaml', text: 'name: team-rules\n' }, { name: 'packs/templates/', type: '5' }, { name: '._packs' });
  await openDraft(page, new Blob([await gzipped(oneFolderTooDeep)]));
  await expectReady(page, [page.getByText(/There is no pack\.yaml at the top/), page.getByText(/A draft holds files/), page.getByText(/macOS put this beside/)]);
  expect(await scan(page)).toEqual([]);
});

test('no accessibility error when a draft is not saved, and when another archive is refused beside it', async ({ page }) => {
  await openDraft(page);
  await page.evaluate(() => Object.assign(window, { CompressionStream: undefined }));
  await button(page, 'Save as a file').click();
  await expectReady(page, [page.getByRole('heading', { name: /^The draft was not saved at/ })]);
  expect.soft(await scan(page), 'not saved').toEqual([]);

  await page.getByRole('link', { name: 'Drafts', exact: true }).click();
  // The reading waits until the person is back at the draft.
  await page.getByLabel('Pack archive (.tar.gz)', { exact: true }).evaluate((input: HTMLInputElement) => {
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function () {
      await new Promise<void>((goOn) => addEventListener('go on', () => goOn(), { once: true }));
      return read.call(this);
    };
    const files = new DataTransfer();
    files.items.add(new File(['no archive'], 'notes.txt'));
    input.files = files.files;
    input.dispatchEvent(new Event('change'));
  });
  await button(page, 'Discard and open').click();
  await page.getByRole('link', { name: 'Go on with this draft' }).click();
  await expect(page.getByRole('textbox')).toBeVisible();
  await page.evaluate(() => dispatchEvent(new Event('go on')));
  await expectReady(page, [page.getByText(/^notes\.txt was not opened, and this draft stays/)]);
  expect(await scan(page)).toEqual([]);
});

test('no accessibility error with an archive that is not opened', async ({ page }) => {
  await openDraft(page, new Blob(['no archive']));
  await expectReady(page, [page.getByRole('group', { name: 'team-rules.tar.gz was not opened' })]);
  expect(await scan(page)).toEqual([]);
});

test('no accessibility error with a refused write on an activation', async ({ page }) => {
  const check = PAGES['activations/:activationId'];
  await page.goto(check.url);
  const panel = page.getByRole('tabpanel', { name: 'Effective', exact: true });
  await button(panel, 'Exclude agent_profile generic-agent').click();
  await expectRefusal(page, [
    ...check.ready(page),
    ...check.tabs!['Effective'].ready(panel),
    text(page, 'Required or locked by'),
  ]);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error with a refused create of an activation', async ({ page }) => {
  await page.goto(PAGES['activations/-/new'].url);
  await page.getByRole('textbox', { name: /^Id/ }).fill(FIXTURES.activation.activationId);
  await packBox(page, 'foundation').check();
  await button(page, 'Create activation').click();
  await expectRefusal(page, [button(page, 'Create activation')]);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error on a refused page', async ({ page }) => {
  await page.goto('/activations/my-project/directive/NOT_HELD');
  await expectRefusal(page, [link(page.getByRole('navigation', { name: 'Breadcrumb' }), 'my-project')]);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error where the top of an activation says why its facts are missing', async ({ page }) => {
  const check = PAGES['activations/:activationId'];
  await page.goto(check.url);
  await expectReady(page, check.ready(page));
  await answerWith(page, 'app-activation-page', {
    effectiveArtifacts: { kind: 'refused', status: 503, problem: { title: 'Unavailable', status: 503 } },
  });
  await button(page.locator('main header'), 'Read again').click();
  // Not `expectRefusal`: the list below is refused by the same read, so two problem views are shown.
  const head = page.locator('main header');
  await expect(head.locator('app-problem-view')).toBeVisible();
  await expect(button(head, 'Read these again')).toBeVisible();
  await expect(page.locator('app-loading-indicator').filter({ visible: true })).toHaveCount(0);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error in the result of a finished registration', async ({ page }) => {
  await page.goto(PAGES['register'].url);
  const register = button(page, 'Register rust');
  await register.click();
  await expectReady(page, [
    text(page, 'succeeded'),
    page.getByRole('heading', { name: 'What this changes for force', exact: true }),
    text(page, 'Diagnostics (1)'),
    link(page, 'Browse rust'),
    register,
  ]);

  expect(await scan(page)).toEqual([]);
});

test("no accessibility error in a mission type's steps and lifecycle", async ({ page }) => {
  await page.goto('/packs/foundation/mission_type/software-dev');
  await expectReady(page, [
    page.getByRole('heading', { level: 1, name: 'Software development', exact: true }),
    text(page, 'specify'),
    text(page, '· 1 guard(s)'),
    page.getByRole('heading', { name: 'Lifecycle', exact: true }),
    text(page, 'done'),
    text(page, FIXTURES.references.items[1].reference),
  ]);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error in the note that a list and its page may not match', async ({ page }) => {
  const check = PAGES['packs/:packId'];
  await page.goto(check.url);
  const panel = page.getByRole('tabpanel', { name: 'Artefacts', exact: true });
  await expectReady(page, [...check.ready(page), ...check.tabs!['Artefacts'].ready(panel)]);
  // The list comes with another fingerprint, and the pack read to compare with it has another revision.
  await answerWith(page, 'app-pack-page', {
    packArtifacts: { kind: 'ok', status: 200, fingerprint: 'sha256:later', data: { items: [ARTEFACT] } },
    pack: { kind: 'ok', status: 200, fingerprint: 'sha256:later', data: { revision: 'sha256:other' } },
  });
  await kindFilter(panel).selectOption('directive');
  await expectReady(page, [panel.getByText('This pack may have changed'), button(panel, 'Read again')]);

  expect(await scan(page)).toEqual([]);
});

test('no accessibility error below a list that has a next page', async ({ page }) => {
  const check = PAGES['packs/:packId'];
  await page.goto(check.url);
  const panel = page.getByRole('tabpanel', { name: 'Artefacts', exact: true });
  await expectReady(page, [...check.ready(page), ...check.tabs!['Artefacts'].ready(panel)]);
  await answerWith(page, 'app-pack-page', {
    packArtifacts: {
      kind: 'ok',
      status: 200,
      data: { items: [ARTEFACT], page: { hasNextPage: true, nextPageCursor: 'c1', pageSize: 1 } },
    },
  });
  await kindFilter(panel).selectOption('directive');
  await expectReady(page, [link(panel, 'DIRECTIVE_001'), button(panel, 'Load more')]);

  expect(await scan(page)).toEqual([]);
});

test('the check reports low contrast and a missing name', async ({ page }) => {
  const check = PAGES['packs/:packId'];
  await page.goto(check.url);
  const panel = await selectTab(page, 'Presets');
  await expectReady(page, [...check.ready(page), ...check.tabs!['Presets'].ready(panel)]);
  await panel.evaluate((element) =>
    element.insertAdjacentHTML(
      'beforeend',
      // Fixed colours, so the contrast fails in both themes.
      '<p id="seeded-contrast" style="color: #888; background: #777">Hard to read</p>' +
        '<button id="seeded-button" type="button"></button>',
    ),
  );

  expect((await scan(page)).sort()).toEqual([
    expect.stringMatching(/^button-name: #seeded-button /),
    expect.stringMatching(/^color-contrast: #seeded-contrast /),
  ]);
});

test('a refused page is not accepted as ready', async ({ page }) => {
  await page.goto('/activations/my-project/directive/NOT_HELD');
  await expect(page.locator('app-problem-view')).toBeVisible();
  // On screen on the refused page too, so only the refusal can be what fails.
  const breadcrumb = link(page.getByRole('navigation', { name: 'Breadcrumb' }), 'my-project');

  await expect(expectReady(page, [breadcrumb], 1_000)).rejects.toThrow('app-problem-view');
});
