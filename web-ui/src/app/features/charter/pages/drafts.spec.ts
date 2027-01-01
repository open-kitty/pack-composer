import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CHARTER_ROUTES } from '../charter.routes';
import { CharterPort } from '../data-access/charter-port';
import { DraftState } from '../state/draft.state';
import { FixtureCharterPort, gzipped, rawTar, teamRules } from '../testing';

@Component({ template: '<h1>Elsewhere</h1>' })
class Elsewhere {}

const NAMES = 'styleguides/names.styleguide.yaml';

describe('the drafts area', () => {
  let harness: RouterTestingHarness;
  let port: FixtureCharterPort;
  const el = () => harness.routeNativeElement as HTMLElement;
  const text = () => el().textContent!.replace(/\s+/g, ' ');
  const button = (name: string, within: ParentNode = document) =>
    Array.from(within.querySelectorAll('button')).find((b) => b.textContent!.trim() === name) as HTMLButtonElement;
  const field = () => el().querySelector('textarea') as HTMLTextAreaElement;

  /** Until something is so; packing and unpacking end when they end. */
  async function until(met: () => unknown): Promise<void> {
    await vi.waitFor(async () => {
      await harness.fixture.whenStable();
      harness.detectChanges();
      if (!met()) throw new Error(`Not so yet. The page says: ${text()}`);
    });
  }

  const focused = () => document.activeElement!.textContent!.trim();

  function choose(file: File): void {
    const input = el().querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    const emptied = vi.fn();
    Object.defineProperty(input, 'value', { set: emptied, configurable: true });
    input.dispatchEvent(new Event('change'));
    // A browser reports no change when the same file is chosen again, unless the field was emptied.
    expect(emptied).toHaveBeenCalledWith('');
  }

  async function open(changes: Record<string, string> = {}): Promise<void> {
    await harness.navigateByUrl('/drafts');
    choose(new File([await teamRules(changes)], 'team-rules-v1.0.0.tar.gz'));
    await until(() => field());
  }

  function type(change: (text: string) => string): void {
    field().value = change(field().value);
    field().dispatchEvent(new Event('input'));
    harness.detectChanges();
  }

  beforeEach(async () => {
    port = new FixtureCharterPort();
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'elsewhere', component: Elsewhere }, ...CHARTER_ROUTES], withComponentInputBinding()),
        provideSpartanHlm(),
        { provide: CharterPort, useValue: port },
      ],
    });
    harness = await RouterTestingHarness.create();
    document.body.appendChild(harness.fixture.nativeElement);
  });
  afterEach(async () => {
    // The test bed leaves the state of a route alive, and with it what it listens to in the window all tests share.
    await harness.navigateByUrl('/drafts');
    harness.routeDebugElement!.injector.get(DraftState).discard();
    TestBed.tick();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('opens an archive, lists every file, and shows pack.yaml', async () => {
    await open();
    const links = Array.from(el().querySelectorAll('nav a')).map((a) => a.textContent!.trim());
    expect(links).toEqual(['README.md', 'pack-manifest.yaml', 'pack.yaml', 'logo.bin', 'scan.py', 'fragment.yaml', 'names.styleguide.yaml']);
    expect(el().querySelectorAll('select option').length).toBe(7);
    expect(field().value).toContain('name: team-rules');
    expect(text()).toContain('Draft of team-rules-v1.0.0.tar.gz Only in this browser tab. Nothing is changed yet.');
    expect(document.activeElement).toBe(el().querySelector('h1'));
    expect(port.calls).toEqual([]);
  });

  it('counts what changed, and marks it in the list', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    expect(text()).toContain('1 file changed since you opened it.');
    const words = Object.fromEntries(Array.from(el().querySelectorAll('nav a')).map((a) => a.textContent!.trim().split(/\s+/)));
    expect(words).toMatchObject({ 'pack.yaml': 'changed', 'pack-manifest.yaml': 'left' });
    expect(words['README.md']).toBeUndefined();
  });

  it('gives each file a field of its own, so that undo brings back no text of another', async () => {
    await open();
    const first = field();
    await harness.navigateByUrl('/drafts/content?file=README.md');
    expect(field().value).toContain('# Team rules');
    expect(field()).not.toBe(first);
  });

  it('shows the file the address names, and moves the focus to its name', async () => {
    await open();
    (Array.from(el().querySelectorAll('nav a')).find((a) => a.textContent!.includes('names')) as HTMLElement).dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );
    await until(() => field()?.value.includes('Kept as it is'));
    expect(TestBed.inject(Router).url).toBe(`/drafts/content?file=${encodeURIComponent(NAMES)}`);
    expect(focused()).toBe(NAMES);
  });

  it('leads from the link of the shown file to its text, past the rest of the list', async () => {
    await open();
    await harness.navigateByUrl('/drafts/content?file=README.md');
    const link = el().querySelector('nav a[aria-current]') as HTMLElement;
    link.focus();
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    // The link reads the same as the name above the text.
    await until(() => document.activeElement !== link && focused() === 'README.md');
  });

  it('goes to a file chosen in the selection field only when asked, and to its name', async () => {
    await open();
    const select = el().querySelector('select') as HTMLSelectElement;
    const at = TestBed.inject(Router).url;
    select.value = 'README.md';
    select.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe(at);
    button('Show').click();
    await until(() => field()?.value.includes('# Team rules'));
    expect(focused()).toBe('README.md');
    button('Show').focus();
    button('Show').click();
    await until(() => focused() === 'README.md');
  });

  it('keeps the draft while the person is on another page', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    await harness.navigateByUrl('/elsewhere');
    expect(text()).toContain('Elsewhere');
    await harness.navigateByUrl('/drafts/content');
    expect(field().value).toContain('1.1.0');
    await harness.navigateByUrl('/drafts');
    expect(text()).toContain('1 file changed since you opened it.');
    expect(text()).toContain('Go on with this draft');
  });

  it('says what it handed over, what is missing in it, and what comes next', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    button('Save as a file').click();
    await until(() => text().includes('was handed to the browser'));
    expect(text()).toMatch(/team-rules-v1\.0\.0-draft\.tar\.gz was handed to the browser at \d\d:\d\d:\d\d/);
    expect(text()).toContain('pack-manifest.yaml is not in it.');
    expect(text()).toContain("It lists checksums of the pack's files, and they no longer fit.");
    expect(text()).toContain('Dates, owners and permissions of the files are not in it, only whether a file can be executed.');
    expect(text()).toContain('This page does not have Charter check the draft; "Preview" there does, without registering anything.');
    expect(text()).toMatch(/1 file changed since you opened it\. You have not said that you have the file of \d\d:\d\d:\d\d\. (?!Later)/);
    expect(el().querySelector('[role=status]')!.textContent).toContain('was handed to the browser');
    type((t) => t + '# more\n');
    expect(text()).toContain('pack-manifest.yaml is not in it.');
    expect(text()).toContain('Until you say that you have it, the changes in it count as not saved. What you change from now on is not in it.');
  });

  it('takes the word of the person that they have the file, and says from when it is', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    button('Save as a file').click();
    await until(() => button('I have the file'));
    button('I have the file').focus();
    button('I have the file').click();
    await until(() => !button('Hide this'));
    expect(text()).toMatch(/You have all of it in the file of \d\d:\d\d:\d\d\./);
    expect(el().querySelector('[role=status]')!.textContent).toMatch(/^Noted: you have team-rules-v1\.0\.0-draft\.tar\.gz of \d\d:\d\d:\d\d\.$/);
    expect(document.activeElement).toBe(el().querySelector('h1'));
    type((t) => t + '# more\n');
    expect(text()).toMatch(/1 file changed since the file of \d\d:\d\d:\d\d that you have, 1 since you opened it\./);
    button('Save as a file').click();
    await until(() => button('I have the file'));
    button('Hide this').focus();
    button('Hide this').click();
    await until(() => !button('Hide this'));
    expect(document.activeElement).toBe(el().querySelector('h1'));
    expect(text()).toMatch(/1 file changed since the file of \d\d:\d\d:\d\d that you have, 1 since you opened it\./);
  });

  it('says of what changed after a save that it is not in the file, before anything is lost', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    await harness.navigateByUrl('/drafts');
    button('Save as a file').click();
    await until(() => button('I have the file'));
    await harness.navigateByUrl('/drafts/content');
    type((t) => t + '# more\n');
    const doubt = /You have not said that you have the file of \d\d:\d\d:\d\d\. Later changes in 1 file are not in it\./;
    expect(text()).toMatch(doubt);
    const loss = /1 file changed and not saved\. The browser was handed a file at \d\d:\d\d:\d\d, but you have not said that you have it\. Later changes in 1 file are not in it\. That change will be gone\./;
    button('Discard…').click();
    await until(() => button('Keep it'));
    expect(document.body.textContent).toMatch(loss);
    button('Keep it').click();
    await until(() => !button('Keep it'));
    await harness.navigateByUrl('/drafts');
    choose(new File([await teamRules()], 'other.tar.gz'));
    await until(() => button('Keep it'));
    expect(document.body.textContent).toMatch(loss);
    button('Keep it').click();
    await until(() => !button('Keep it'));
    button('I have the file').click();
    await until(() => !button('I have the file'));
    expect(text()).toMatch(/1 file changed since the file of \d\d:\d\d:\d\d that you have/);
  });

  it('doubts a second file beside one the person has, also when it is as the pack was opened', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    button('Save as a file').click();
    await until(() => button('I have the file'));
    button('I have the file').click();
    await until(() => !button('Hide this'));
    type((t) => t.replace('1.1.0', '1.0.0'));
    button('Save as a file').click();
    await until(() => button('I have the file'));
    expect(text()).toMatch(/1 file changed since the file of \d\d:\d\d:\d\d that you have, 0 since you opened it\. You have not said that you have the file of \d\d:\d\d:\d\d\. (?!Later)/);
    type((t) => t + '# more\n');
    expect(text()).toMatch(/1 since you opened it\. You have not said that you have the file of \d\d:\d\d:\d\d\. Later changes in 1 file are not in it\./);
  });

  it('says before a draft is discarded that nobody knows whether the browser kept the file', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    button('Save as a file').click();
    await until(() => button('I have the file'));
    button('Discard…').click();
    await until(() => button('Keep it'));
    expect(document.body.textContent).toMatch(/1 file changed and not saved\. The browser was handed a file at \d\d:\d\d:\d\d, but you have not said that you have it\. That change will be gone\./);
    button('Keep it').click();
    await until(() => !button('Keep it'));
    button('I have the file').click();
    await until(() => !button('Hide this'));
    button('Discard…').click();
    await until(() => button('Keep it'));
    expect(document.body.textContent).toMatch(/You said that you have all of it in the file of \d\d:\d\d:\d\d\./);
  });

  it('offers no word on an earlier file once a save has failed', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    button('Save as a file').click();
    await until(() => button('I have the file'));
    vi.stubGlobal('CompressionStream', undefined);
    button('Save as a file').click();
    await until(() => text().includes('was not saved'));
    expect(button('I have the file')).toBeUndefined();
  });

  it('announces each save anew, and nothing that is over', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 1, 9, 5, 7) });
    try {
      await open();
      const said = () => Array.from(el().querySelectorAll('[role=status]')).map((s) => s.textContent!.trim());
      const save = async (at: string) => {
        button('Save as a file').click();
        await until(() => said().join().includes(at));
        expect(said()).toEqual([`team-rules-v1.0.0-draft.tar.gz was handed to the browser at ${at}.`]);
      };
      await save('09:05:07');
      vi.setSystemTime(new Date(2026, 0, 1, 9, 5, 8));
      await save('09:05:08');
      await harness.navigateByUrl('/drafts');
      button('Hide this').click();
      await harness.navigateByUrl('/drafts/content');
      expect(text()).not.toContain('Hide this');
      await harness.navigateByUrl('/drafts');
      expect(said()).toEqual(['']);
      expect(text()).not.toContain('Hide this');
      choose(new File(['no archive'], 'notes.txt'));
      await until(() => button('Discard and open'));
      button('Discard and open').click();
      await until(() => text().includes('notes.txt was not opened'));
      expect(said()).toEqual(['notes.txt was not opened.']);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['/drafts/content', '/drafts'])('shows and announces on %s each time a save failed, and that the draft is still here', async (page) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 1, 9, 5, 7) });
    try {
      await open();
      type((t) => t.replace('1.0.0', '1.1.0'));
      await harness.navigateByUrl(page);
      vi.stubGlobal('CompressionStream', undefined);
      for (const second of [7, 8]) {
        vi.setSystemTime(new Date(2026, 0, 1, 9, 5, second));
        button('Save as a file').click();
        await until(() => text().includes(`The draft was not saved at 09:05:0${second}`));
        expect(text()).toContain('The browser could not make the file. The draft is still here, in this browser tab only.');
        expect(el().querySelector('[role=status]')!.textContent).toBe(`The draft was not saved at 09:05:0${second}. The browser could not make the file.`);
      }
      expect(text()).toContain('1 file changed since you opened it.');
      vi.unstubAllGlobals();
      button('Save as a file').click();
      await until(() => text().includes('was handed to the browser'));
      expect(text()).not.toContain('was not saved');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not say that the manifest is missing when it is not', async () => {
    await open();
    button('Save as a file').click();
    await until(() => text().includes('was handed to the browser'));
    expect(text()).not.toContain('pack-manifest.yaml is not in it');
    // No change is in it, so there is nothing to say of it, also not once something is changed.
    expect(button('I have the file')).toBeUndefined();
    type((t) => t + '# more\n');
    expect(button('I have the file')).toBeUndefined();
    expect(text()).toContain('1 file changed since you opened it.');
  });

  it('shows the manifest without letting it be changed, and a file that is not text by its size', async () => {
    await open();
    await harness.navigateByUrl('/drafts/content?file=pack-manifest.yaml');
    expect(field().readOnly).toBe(true);
    expect(text()).toContain('is not written by hand');
    await harness.navigateByUrl('/drafts/content?file=assets/logo.bin');
    expect(field()).toBeNull();
    expect(text()).toContain('This file is not text. It has 2 bytes and stays as it is.');
    await harness.navigateByUrl('/drafts/content?file=gone.yaml');
    expect(text()).toContain('The draft has no file gone.yaml.');
  });

  it('names what is wrong with an archive, opens none of it, and moves the focus there', async () => {
    await harness.navigateByUrl('/drafts');
    const bad = Array.from({ length: 12 }, (_, i) => ({ name: `p/link-${i}`, type: '2' }));
    choose(new File([await gzipped(rawTar({ name: 'p/pack.yaml' }, ...bad))], 'bad.tar.gz'));
    await until(() => text().includes('was not opened'));
    expect(text()).toContain('p/link-0: It is a link.');
    expect(text()).toContain('p/link-9: It is a link.');
    expect(text()).not.toContain('p/link-10');
    expect(text()).toContain('And 2 more.');
    expect(focused()).toMatch(/^bad\.tar\.gz was not opened/);
    await harness.navigateByUrl('/elsewhere');
    await harness.navigateByUrl('/drafts');
    expect(text()).not.toContain('was not opened');
    await harness.navigateByUrl('/drafts/content');
    expect(text()).toContain('There is no draft in this tab');
    expect(document.activeElement).toBe(el().querySelector('h1'));
  });

  it('leaves the person where they went while an archive was read, and says later that it was refused', async () => {
    await harness.navigateByUrl('/drafts');
    let give!: (bytes: ArrayBuffer) => void;
    const slow = (name: string) => Object.assign(new File(['x'], name), { arrayBuffer: () => new Promise<ArrayBuffer>((r) => (give = r)) });
    const state = harness.routeDebugElement!.injector.get(DraftState);
    const read = async () => {
      await vi.waitFor(() => expect(state.busy()).toBeNull());
      await harness.fixture.whenStable();
    };
    choose(slow('good.tar.gz'));
    await harness.navigateByUrl('/elsewhere');
    give((await teamRules()).buffer);
    await read();
    expect(TestBed.inject(Router).url).toBe('/elsewhere');
    await harness.navigateByUrl('/drafts');
    expect(text()).toContain('Draft of good.tar.gz');

    choose(slow('bad.tar.gz'));
    await until(() => button('Discard and open'));
    button('Discard and open').click();
    await harness.navigateByUrl('/elsewhere');
    give(new ArrayBuffer(3));
    await read();
    await harness.navigateByUrl('/drafts');
    expect(text()).toContain('bad.tar.gz was not opened');
  });

  it('says on the page of the draft, too, that another archive was not opened, and why on the first page', async () => {
    await open();
    await harness.navigateByUrl('/drafts');
    let give!: (bytes: ArrayBuffer) => void;
    choose(Object.assign(new File(['x'], 'other.tar.gz'), { arrayBuffer: () => new Promise<ArrayBuffer>((r) => (give = r)) }));
    await until(() => button('Discard and open'));
    button('Discard and open').click();
    await harness.navigateByUrl('/drafts/content');
    type((t) => t.replace('1.0.0', '1.1.0'));
    give((await teamRules()).buffer);
    await until(() => text().includes('other.tar.gz was not opened, and this draft stays.'));
    expect(field().value).toContain('1.1.0');
    await harness.navigateByUrl('/drafts');
    expect(text()).toContain('nothing was replaced');
    expect(focused()).toMatch(/^other\.tar\.gz was not opened/);
  });

  it('says when another draft takes the place of the one the person looks at', async () => {
    await open();
    await harness.navigateByUrl('/drafts');
    let give!: (bytes: ArrayBuffer) => void;
    choose(Object.assign(new File(['x'], 'other.tar.gz'), { arrayBuffer: () => new Promise<ArrayBuffer>((r) => (give = r)) }));
    await until(() => button('Discard and open'));
    button('Discard and open').click();
    await harness.navigateByUrl('/drafts/content');
    const old = field();
    old.focus();
    give((await teamRules()).buffer);
    await until(() => text().includes('Draft of other.tar.gz'));
    expect(document.activeElement).toBe(el().querySelector('h1'));
    expect(el().querySelector('[role=status]')!.textContent).toBe('other.tar.gz is open.');
    // Or undo would bring the text of the other draft back.
    expect(field()).not.toBe(old);
  });

  it('asks before another archive takes the place of the draft', async () => {
    await open();
    type((t) => t.replace('1.0.0', '1.1.0'));
    await harness.navigateByUrl('/drafts');
    const other = new File([await teamRules({ 'pack.yaml': 'name: other\n' })], 'other.tar.gz');
    choose(other);
    await until(() => button('Keep it'));
    expect(document.body.textContent).toContain('To open other.tar.gz, the draft that is open has to go. 1 file changed and not saved. That change will be gone.');
    button('Keep it').click();
    await until(() => !button('Keep it'));
    expect(text()).toContain('Draft of team-rules-v1.0.0.tar.gz');
    choose(other);
    await until(() => button('Discard and open'));
    button('Discard and open').click();
    await until(() => field()?.value.includes('name: other'));
    expect(text()).toContain('Draft of other.tar.gz');
  });

  it('discards only after asking, and then has no draft', async () => {
    await open();
    button('Discard…').click();
    await until(() => button('Discard'));
    expect(document.body.textContent).toContain('You have changed nothing in it.');
    button('Discard').click();
    await until(() => text().includes('Open a pack from a file'));
    expect(TestBed.inject(Router).url).toBe('/drafts');
    expect(document.activeElement).toBe(el().querySelector('h1'));
    await harness.navigateByUrl('/drafts/content');
    expect(text()).toContain('There is no draft in this tab');
  });

  it('says when an archive has no pack.yaml at its top, and which folders are not kept', async () => {
    await harness.navigateByUrl('/drafts');
    choose(new File([await gzipped(rawTar({ name: 'a/b/pack.yaml', text: 'x' }, { name: 'a/none/', type: '5' }, { name: '._a' }))], 'deep.tar.gz'));
    await until(() => field());
    expect(text()).toContain('There is no pack.yaml at the top of this archive');
    expect(text()).toContain('folders without one are not in a saved file: none');
    expect(text()).not.toContain('more');
    expect(text()).toContain('no part of the pack and not in a saved file: ._a');
  });
});
