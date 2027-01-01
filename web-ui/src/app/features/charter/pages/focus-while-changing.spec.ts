import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import type { CharterPort as Port } from '../data-access/charter-port';
import { CharterPort } from '../data-access/charter-port';
import type { EffectiveArtifact } from '../data-access/charter.models';
import { ok, refused, unavailable, type Result } from '../data-access/result';
import { FIXTURES, FixtureCharterPort } from '../testing';
import { ActivationPage } from './activation.page';
import { NewActivationPage } from './new-activation.page';

const LOCKED = refused({ title: 'Artifact locked', status: 409 });
const NOT_CURRENT = refused({ title: 'Precondition Failed', status: 412 });
const NO_ANSWER = unavailable('charter', 'socket hang up');
const CHANGED = ok({ revision: 'sha256:bbb', applied: [], cleared: [], skipped: {}, warnings: [] });

const WRITES = ['selectArtifact', 'unselectArtifact', 'excludeArtifact', 'reactivateArtifact', 'applyPreset', 'replaceActivation', 'deleteActivation', 'createActivation'] as const;

/** jsdom leaves the focus on a disabled button; a browser does not. So these ask for `disabled` too. */
describe('The focus while an activation is changed', () => {
  let port: FixtureCharterPort;
  let harness: RouterTestingHarness;
  /** What was sent, and how to answer it. */
  let sent: string[];
  let answer: (result: Result<unknown>) => Promise<void>;
  /** Where the focus went, by the name of each element. */
  let path: string[];

  /** What Charter holds; the page reads it from here. */
  let rows: string[];
  /** Rows that Charter gives no page of their own, as it does for some kinds. */
  let unlinked: string[];
  let selected: string[];
  let excluded: string[];
  let packs: string[];
  let activation: Result<never> | null;
  /** Holds back the reads of the activation, when set. */
  let reading: Promise<void> | undefined;

  const page = () => harness.fixture.nativeElement as HTMLElement;
  const nameOf = (e: Element | null) => e?.getAttribute('aria-label') ?? e?.textContent?.trim() ?? '';
  const button = (name: string, root: ParentNode = page()) => Array.from(root.querySelectorAll('button')).find((b) => nameOf(b) === name)!;
  const focused = () => (document.activeElement === document.body ? 'nothing' : nameOf(document.activeElement));
  /** What a browser and assistive technology go by. */
  const says = (b: HTMLButtonElement) => ({ disabled: b.disabled, ariaDisabled: b.getAttribute('aria-disabled') });
  const HELD = { disabled: false, ariaDisabled: 'true' };
  const FREE = { disabled: false, ariaDisabled: null };

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }
  async function press(b: HTMLButtonElement): Promise<void> {
    b.focus();
    b.click();
    await settle();
  }

  async function open(url: string, more?: () => void): Promise<void> {
    port = new FixtureCharterPort({ packPresets: ok({ items: [{ id: 'starter' }] }) } as never);
    vi.spyOn(port, 'activation').mockImplementation(async () => {
      await reading;
      return (
        activation ??
          ok({ ...FIXTURES.activation, config: { schemaVersion: 2, packs: packs.map((packId) => ({ packId })), selected: { directive: selected }, deactivated: { directive: excluded } } }, 200, '"etag"')
      );
    });
    vi.spyOn(port, 'effectiveArtifacts').mockImplementation(() =>
      Promise.resolve(
        ok({
          ...FIXTURES.effective,
          pageInfo: undefined,
          items: rows.map((artifactId) => ({ kind: 'directive', artifactId, packId: 'foundation', state: 'active', _links: unlinked.includes(artifactId) ? {} : { 'effective-artifact': { href: artifactId } } }) as EffectiveArtifact),
        }),
      ),
    );
    for (const write of WRITES) {
      vi.spyOn(port, write as keyof Port & 'applyPreset').mockImplementation(() => {
        sent.push(write);
        return new Promise((resolve) => {
          answer = async (result) => {
            resolve(result as never);
            await settle();
          };
        });
      });
    }
    more?.();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'activations/-/new', component: NewActivationPage },
            { path: 'activations/:activationId', component: ActivationPage },
          ],
          withComponentInputBinding(),
        ),
        provideSpartanHlm(),
        { provide: CharterPort, useValue: port },
      ],
    });
    harness = await RouterTestingHarness.create();
    document.body.append(harness.fixture.nativeElement);
    await harness.navigateByUrl(url);
    await settle();
  }
  async function openTab(name: string): Promise<void> {
    button(name).click();
    await settle();
  }

  const track = (e: FocusEvent) => path.push(nameOf(e.target as Element));
  beforeEach(() => {
    [sent, path] = [[], []];
    [rows, selected, excluded, packs, activation] = [['a', 'b', 'c'], [], [], ['foundation'], null];
    reading = undefined;
    unlinked = [];
    document.addEventListener('focusin', track);
  });
  afterEach(() => {
    document.removeEventListener('focusin', track);
    harness.fixture.nativeElement.remove();
  });

  /** Every button that changes an activation: how to get to it, and what is sent. */
  const buttons: { name: string; url?: string; before?: () => Promise<void> | void; ready?: () => Promise<void>; write: (typeof WRITES)[number] }[] = [
    { name: 'Select directive b', write: 'selectArtifact' },
    { name: 'Unselect directive b', before: () => void (selected = ['b']), write: 'unselectArtifact' },
    { name: 'Exclude directive b', write: 'excludeArtifact' },
    { name: 'Reactivate directive b', before: () => void (excluded = ['b']), write: 'reactivateArtifact' },
    { name: 'Apply starter', ready: () => openTab('Presets'), write: 'applyPreset' },
    { name: 'Save packs', ready: () => choose('Packs'), write: 'replaceActivation' },
    { name: 'Create activation', url: '/activations/-/new', ready: () => choose(), write: 'createActivation' },
  ];
  /** Ticks the second pack. */
  async function choose(tab?: string): Promise<void> {
    if (tab) await openTab(tab);
    page().querySelectorAll<HTMLInputElement>('app-pack-chooser input')[1].click();
    await settle();
  }

  for (const { name, url = '/activations/one', before, ready, write } of buttons) {
    describe(`on "${name}"`, () => {
      beforeEach(async () => {
        await before?.();
        await open(url);
        await ready?.();
        await press(button(name));
      });

      it('stays until the answer is in, and a second press sends nothing', async () => {
        expect(says(button(name))).toEqual(HELD);
        expect(focused()).toBe(name);
        button(name).click();
        await settle();
        expect(sent).toEqual([write]);
      });

      // The buttons in the list are told by one input, so one of them is enough.
      if (/^(Select|Unselect|Reactivate) /.test(name)) return;
      for (const [how, result] of [['refused', LOCKED], ['not answered', NO_ANSWER]] as const) {
        it(`is there to press again when the change is ${how}`, async () => {
          await answer(result);
          expect(focused()).toBe(name);
          expect(says(button(name))).toEqual(FREE);
          expect(path.filter((n) => n === name)).toHaveLength(1);
        });
      }
    });
  }

  for (const [from, to, change] of [
    ['Exclude', 'Reactivate', () => (excluded = ['b'])],
    ['Reactivate', 'Exclude', () => (excluded = [])],
    ['Select', 'Unselect', () => (selected = ['b'])],
    ['Unselect', 'Select', () => (selected = [])],
  ] as const) {
    it(`is on "${to}" once "${from}" is done, without a move`, async () => {
      if (from === 'Reactivate') excluded = ['b'];
      if (from === 'Unselect') selected = ['b'];
      await open('/activations/one');
      await press(button(`${from} directive b`));
      change();
      await answer(CHANGED);
      expect(button(`${from} directive b`)).toBeUndefined();
      expect(focused()).toBe(`${to} directive b`);
      expect(says(button(`${to} directive b`))).toEqual(FREE);
      expect(path).toEqual([`${from} directive b`]);
      // It does what it says now.
      button(`${to} directive b`).click();
      expect(sent).toEqual([`${from.toLowerCase()}Artifact`, `${to.toLowerCase()}Artifact`]);
    });
  }

  it('can be pressed again only once the activation is read again', async () => {
    await open('/activations/one');
    await press(button('Exclude directive b'));
    let read!: () => void;
    reading = new Promise((resolve) => (read = resolve));
    excluded = ['b'];
    void answer(CHANGED);
    await vi.waitFor(() => expect(page().textContent).toContain(': done'));
    expect(says(button('Exclude directive b'))).toEqual(HELD);
    button('Exclude directive b').click();
    expect(sent).toEqual(['excludeArtifact']);
    read();
    await settle();
    expect(says(button('Reactivate directive b'))).toEqual(FREE);
    expect(focused()).toBe('Reactivate directive b');
  });

  it('can be pressed while the person reads again, also after a change', async () => {
    await open('/activations/one');
    await press(button('Exclude directive b'));
    excluded = ['b'];
    await answer(CHANGED);
    let read!: () => void;
    reading = new Promise((resolve) => (read = resolve));
    button('Read again').click();
    harness.detectChanges();
    await vi.waitFor(() => expect(page().textContent).toContain('Reading Charter again…'));
    expect(says(button('Reactivate directive b'))).toEqual(FREE);
    read();
    await settle();
  });

  it('can delete again only once the list is read again that gave the revision', async () => {
    activation = refused({ title: 'Pack unreadable', status: 500 });
    let read: (() => void) | undefined;
    await open('/activations/one', () => {
      const list = ok({ items: [{ activationId: 'one', revision: 'sha256:aaa' }], unreadable: [] });
      vi.spyOn(port, 'activations').mockImplementation(async () => {
        await reading;
        return list;
      });
    });
    const dialog = () => document.querySelector('hlm-alert-dialog-content');
    await press(button('Delete'));
    button('Delete', dialog()!).click();
    await settle();
    await vi.waitFor(() => expect(dialog()).toBeNull());
    reading = new Promise((resolve) => (read = resolve));
    void answer(NO_ANSWER);
    await vi.waitFor(() => expect(page().textContent).toContain('it is not known whether the write happened'));
    expect(says(button('Delete'))).toEqual(HELD);
    read!();
    await settle();
    expect(says(button('Delete'))).toEqual(FREE);
    expect(sent).toEqual(['deleteActivation']);
  });

  it('stays on "Save packs" when there is nothing left to save, and saves nothing then', async () => {
    await open('/activations/one');
    await choose('Packs');
    await press(button('Save packs'));
    packs = ['foundation', 'python'];
    await answer(ok({ activationId: 'one' }));
    expect(says(button('Save packs'))).toEqual(HELD);
    button('Save packs').click();
    expect(sent).toEqual(['replaceActivation']);
  });

  it('comes back to "Delete" when its confirmation closes, and opens no second one', async () => {
    const dialog = () => document.querySelector('hlm-alert-dialog-content');
    await open('/activations/one');
    await press(button('Delete'));
    button('Delete', dialog()!).click();
    await settle();
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(sent).toEqual(['deleteActivation']);
    expect(says(button('Delete'))).toEqual(HELD);
    expect(focused()).toBe('Delete');
    button('Delete').click();
    await settle();
    expect(dialog()).toBeNull();
    await answer(NOT_CURRENT);
    expect(focused()).toBe('Delete');
    expect(says(button('Delete'))).toEqual(FREE);
  });

  describe('in a list that shows one state only', () => {
    async function exclude(id: string, left: string[]): Promise<void> {
      await open('/activations/one');
      await press(button(`Exclude directive ${id}`));
      rows = left;
      excluded = [id];
    }

    it('goes to the artefact that took the place of the row', async () => {
      await exclude('b', ['a', 'c']);
      await answer(CHANGED);
      expect(focused()).toBe('c');
      expect(document.activeElement?.tagName).toBe('A');
      expect(path).toEqual(['Exclude directive b', 'c']);
    });

    it('goes to the new last row when the last one left', async () => {
      await exclude('c', ['a', 'b']);
      await answer(CHANGED);
      expect(path).toEqual(['Exclude directive c', 'b']);
      expect(focused()).toBe('b');
    });

    it('stays in the row that took the place when that artefact has no page', async () => {
      unlinked = ['c'];
      await exclude('b', ['a', 'c']);
      await answer(CHANGED);
      const row = document.activeElement?.closest('tr');
      expect(row).toBe(page().querySelector('tbody tr:last-child'));
      expect(document.activeElement?.tagName).toBe('A');
      expect(path).toHaveLength(2);
    });

    it('goes to the section when no row is left, once', async () => {
      await exclude('b', []);
      await answer(CHANGED);
      expect(focused()).toBe('Effective');
      expect(path).toEqual(['Exclude directive b', 'Effective']);
    });

    it('is not followed by a key that is still held down', async () => {
      await exclude('b', ['a', 'c']);
      await answer(CHANGED);
      for (const shiftKey of [false, true]) {
        const enter = new KeyboardEvent('keydown', { key: 'Enter', shiftKey, repeat: true, cancelable: true, bubbles: true });
        expect(document.activeElement!.dispatchEvent(enter)).toBe(false);
      }
    });

    it('stays where the person moved it meanwhile', async () => {
      await exclude('b', ['a', 'c']);
      const there = page().querySelector<HTMLElement>('a[href="/activations/one/directive/a"]')!;
      there.focus();
      await answer(CHANGED);
      expect(document.activeElement).toBe(there);
      expect(path).toEqual(['Exclude directive b', 'a']);
    });
  });

  it('stays on the button when its row moves', async () => {
    await open('/activations/one');
    await press(button('Exclude directive a'));
    rows = ['b', 'c', 'a'];
    excluded = ['a'];
    await answer(CHANGED);
    expect(page().querySelector('tbody tr:last-child')!.contains(document.activeElement)).toBe(true);
    expect(focused()).toBe('Reactivate directive a');
  });

  it('stays in the row when the activation cannot be read again and the buttons go', async () => {
    await open('/activations/one');
    await press(button('Exclude directive b'));
    activation = NO_ANSWER;
    await answer(NO_ANSWER);
    expect(button('Exclude directive b')).toBeUndefined();
    expect(focused()).toBe('b');
    expect(path).toEqual(['Exclude directive b', 'b']);
  });

  describe('on a button of the notice that says how it ended', () => {
    async function openNotice(result: Result<unknown>, tab = 'Effective'): Promise<void> {
      await open('/activations/one');
      await press(button('Exclude directive b'));
      await answer(result);
      await openTab(tab);
      path = [];
    }

    for (const [name, how, result] of [
      ['Dismiss', 'done', CHANGED],
      ['Dismiss', 'refused', LOCKED],
      ['Dismiss', 'not known', NO_ANSWER],
      ['Read it again', 'stale', NOT_CURRENT],
    ] as const) {
      it(`goes to the chosen tab when "${name}" closes it (${how})`, async () => {
        await openNotice(result, 'Packs');
        expect(button(name)).toBeDefined();
        // What is said of an unknown outcome is an alert; the button that closes it is not part of it.
        if (how === 'not known') expect(button(name).closest('[role=alert]')).toBeNull();
        await press(button(name));
        expect(page().querySelector('app-write-outcome')).toBeNull();
        expect(path).toEqual([name, 'Packs']);
        expect(focused()).toBe('Packs');
        expect(document.activeElement?.getAttribute('aria-selected')).toBe('true');
      });
    }

    it('goes to "Dismiss" when "Read it again" goes because the read on return has brought the activation', async () => {
      await open('/activations/one');
      await press(button('Exclude directive b'));
      await harness.navigateByUrl('/activations/two');
      await answer(NOT_CURRENT);
      let release!: () => void;
      reading = new Promise((resolve) => (release = resolve));
      // The read on return is held, so the page is drawn without waiting for it.
      void harness.navigateByUrl('/activations/one');
      for (let i = 0; i < 4; i++) {
        await new Promise((resolve) => setTimeout(resolve));
        harness.detectChanges();
      }
      expect(button('Read it again')).toBeDefined();
      const notice = page().querySelector('app-write-outcome')!;
      const alert = notice.querySelector('[role=alert]')!;
      button('Read it again', notice).focus();
      path = [];
      release();
      await settle();
      expect(button('Read it again', notice)).toBeUndefined();
      expect(path).toEqual(['Dismiss']);
      expect(focused()).toBe('Dismiss');
      // The alert that was there says what changed, so it is heard.
      expect(notice.querySelector('[role=alert]')).toBe(alert);
      expect(alert.textContent).toContain('The page has read it again; decide on what it shows now.');
    });

    it('goes to the chosen tab when what was not known is dismissed while Charter is still away', async () => {
      await open('/activations/one');
      await press(button('Exclude directive b'));
      activation = NO_ANSWER;
      await answer(NO_ANSWER);
      await openTab('Document');
      expect(button('Dismiss')).toBeDefined();
      await press(button('Dismiss'));
      expect(page().textContent).not.toContain('it is not known whether the write happened');
      expect(page().textContent).toContain('Charter is unavailable');
      expect(focused()).toBe('Document');
    });

    it('is not given to the tab when nothing had it', async () => {
      await openNotice(LOCKED);
      (document.activeElement as HTMLElement).blur();
      button('Dismiss').click();
      await settle();
      expect(path).toEqual([]);
      expect(focused()).toBe('nothing');
    });

    it('is left alone when it was elsewhere', async () => {
      await openNotice(LOCKED);
      const there = button('Read again');
      there.focus();
      button('Dismiss').click();
      await settle();
      expect(document.activeElement).toBe(there);
    });
  });
});
