import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { CharterPort } from '../data-access/charter-port';
import { ok, refused, unavailable } from '../data-access/result';
import { archiveContentType } from '../organisms/registration-form';
import { RegistrationState, registrationLabel } from '../state/registration.state';
import { FIXTURES, FixtureCharterPort } from '../testing';
import { RegistrationPage } from './registration.page';

function setup(port: FixtureCharterPort) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideSpartanHlm(), { provide: CharterPort, useValue: port }],
  });
  const fixture = TestBed.createComponent(RegistrationPage);
  return fixture;
}

/** A port whose offering holds packs under these ids, each with this descriptor id. */
function holding(held: Record<string, string>, answers: ConstructorParameters<typeof FixtureCharterPort>[0] = {}) {
  const packs = Object.entries(held).map(([packId, descriptorPackId]) => ({ ...FIXTURES.offering.packs[0], packId, descriptorPackId }));
  return new FixtureCharterPort({ offering: ok({ packs }), ...answers });
}

/** The page's first index row (foundation, descriptor id D-F), rendered. */
async function firstRow(port: FixtureCharterPort) {
  const fixture = setup(port);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const row = (fixture.nativeElement as HTMLElement).querySelector('app-index-table tbody tr')!;
  const buttons = Array.from(row.querySelectorAll('button'));
  const click = async (name: string) => {
    buttons.find((b) => b.textContent?.trim() === name)!.click();
    await fixture.whenStable();
    return port.calls.find((c) => c.method === 'registerFromSource')?.args;
  };
  const page = async () => {
    await settle();
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  };
  const cell = row.querySelectorAll('td')[4] as HTMLElement;
  /** What a screen reader adds to the row's Preview button. */
  const previewIsDescribedAs = () => {
    const id = buttons[0].getAttribute('aria-describedby');
    return id && fixture.nativeElement.querySelector(`[id="${id}"]`)?.textContent.replace(/\s+/g, ' ').trim();
  };
  return { cell, previewIsDescribedAs, disabled: buttons.map((b) => b.disabled), text: row.textContent ?? '', labels: buttons.map((b) => b.getAttribute('aria-label')), click, page };
}

/** Lets reads and answers that are already due arrive. */
async function settle() {
  for (let i = 0; i < 4; i++) {
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

/** The state on its own, over a port whose held packs are at `held.revision`, read once. */
function stateAt(port: FixtureCharterPort) {
  const held = { revision: 'sha256:p' };
  const read = port.pack.bind(port);
  port.pack = async (id: string) => {
    const r = await read(id);
    return r.kind === 'ok' ? ok({ ...r.data, revision: held.revision }) : r;
  };
  TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
  return { state: TestBed.inject(RegistrationState), held };
}

const UPLOAD = { via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false } as const;
const reads = (port: FixtureCharterPort, method: string) => port.calls.filter((c) => c.method === method).length;

const NO_REPLACEMENT = 'No replacement is offered here.';
const ASKS_CHARTER = 'Preview asks Charter how it would answer a replacement.';
/** Charter's answer to a registration over a pack with another descriptor id. */
const ANOTHER_PACK_REFUSED = {
  kind: 'ok',
  status: 202,
  data: {
    registrationId: 'R1',
    state: 'refused',
    packId: 'foundation',
    acceptedAt: 't',
    problem: {
      title: 'Validation failed',
      status: 422,
      code: 'validation_failed',
      detail: 'The pack foundation is stored with pack_id D-X; a replace keeps the pack_id, and the upload declares D-F.',
    },
  },
} as const;
const REMOVAL = "The other pack can be removed through Charter's API, not here, if Charter allows it.";

describe('RegistrationPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('lists the index in its order, beside what Charter holds', async () => {
    const fixture = setup(new FixtureCharterPort());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')).map((r) => r.textContent ?? '');
    expect(rows[0]).toContain('foundation');
    expect(rows[0]).toContain('registered');
    expect(rows[1]).toContain('rust');
    expect(rows[1]).toContain('not held');
  });

  it('asks Charter to fetch the archive the index names, with its digest', async () => {
    const port = new FixtureCharterPort();
    const fixture = setup(port);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')[1];
    (Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Preview') as HTMLButtonElement).click();
    await fixture.whenStable();
    const call = port.calls.find((c) => c.method === 'registerFromSource');
    expect(call?.args).toEqual([
      { kind: 'https_archive', packId: 'rust', url: 'https://example.test/download/v0.4.0/rust-v0.4.0.tar.gz', sha256: 'b'.repeat(64) },
      true,
      { ifNoneMatch: '*' },
    ]);
  });

  it('replaces a held pack only at the revision it shows', async () => {
    const port = new FixtureCharterPort();
    const fixture = setup(port);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')[0];
    const replace = Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Replace') as HTMLButtonElement;
    replace.click();
    await fixture.whenStable();
    expect(port.calls.find((c) => c.method === 'registerFromSource')?.args[2]).toEqual({ ifMatch: '"sha256:p"' });
  });

  it('says nothing of what Charter holds, and sends nothing, when the offering is refused', async () => {
    const fixture = setup(new FixtureCharterPort({ offering: refused({ title: 'Pack unreadable', status: 500, code: 'pack_unreadable' }) }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const table = (fixture.nativeElement as HTMLElement).querySelector('app-index-table') as HTMLElement;
    expect(table.textContent).not.toContain('not held');
    expect(Array.from(table.querySelectorAll('button')).every((b) => b.disabled)).toBe(true);
  });

  it('a native submit event reaching the form sends nothing and throws nothing', async () => {
    const port = new FixtureCharterPort();
    const errors: unknown[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (e: unknown) => errors.push(e) } }] });
    const fixture = setup(port);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('app-registration-form input:not([type])') as HTMLInputElement;
    input.value = 'mine';
    input.dispatchEvent(new Event('input'));
    // Pressing Enter in a form fires a native submit that bubbles; it once reached an output named submit.
    input.dispatchEvent(new Event('submit', { bubbles: true }));
    await fixture.whenStable();
    expect(errors).toEqual([]);
    expect(port.calls.some((c) => c.method.startsWith('register'))).toBe(false);
  });

  it('shows the same pack as held, and offers to replace it', async () => {
    const row = await firstRow(holding({ foundation: 'D-F' }));
    expect(row.text).toContain('4.0.0');
    expect(row.text).toContain('registered');
    expect(row.text).toContain('sha256:p');
    expect(row.text).not.toContain('another pack');
    expect(row.text).not.toContain('matched by id only');
    expect(row.text).not.toContain('held as');
    expect(row.labels).toEqual(['Preview foundation', 'Replace held foundation']);
  });

  it('says another pack holds the id, offers no replacement, and says what can be done', async () => {
    const row = await firstRow(holding({ foundation: 'D-X' }));
    expect(row.text).toContain('another pack holds this id');
    expect(row.text).toContain('4.0.0');
    expect(row.text).toContain('registered');
    expect(row.text).toContain('sha256:p');
    expect(row.text).toContain('held descriptor id D-X');
    expect(row.text).toContain('index descriptor id D-F');
    expect(row.text).not.toContain('held as');
    expect(row.labels).toEqual(['Preview foundation']);
    expect(row.previewIsDescribedAs()).toBe(`${NO_REPLACEMENT} ${ASKS_CHARTER} ${REMOVAL}`);
    expect(row.cell.textContent).toContain(NO_REPLACEMENT);
  });

  it('says none of that on a row that offers to register or replace', async () => {
    for (const held of [{ foundation: 'D-F' }, { mine: 'D-F' }, {}] as Record<string, string>[]) {
      const row = await firstRow(holding(held));
      expect(row.labels).toHaveLength(2);
      expect(row.text).not.toContain(NO_REPLACEMENT);
      expect(row.previewIsDescribedAs()).toBeNull();
      TestBed.resetTestingModule();
    }
  });

  it('does not say that Preview asks Charter where the index names no address for archives', async () => {
    const answer = await new FixtureCharterPort().openPacksIndex();
    if (answer.kind !== 'ok') throw new Error('fixture index');
    const row = await firstRow(holding({ foundation: 'D-X' }, { openPacksIndex: ok({ ...answer.data, assetBaseUrl: null }) }));
    expect(row.previewIsDescribedAs()).toBe(`${NO_REPLACEMENT} ${REMOVAL}`);
    expect(row.disabled).toEqual([true]);
  });

  it('keeps the register button, disabled, while what Charter holds is not known', async () => {
    const row = await firstRow(new FixtureCharterPort({ offering: unavailable('charter', 'blip') }));
    expect(row.labels).toEqual(['Preview foundation', 'Register foundation']);
    expect(row.disabled).toEqual([true, true]);
  });

  it('describes Preview by the words of its own row', async () => {
    const fixture = setup(holding({ foundation: 'D-X', rust: 'D-Y' }));
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const rows = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('app-index-table tbody tr'));
    const ids = rows.map((r) => r.querySelector('button')!.getAttribute('aria-describedby'));
    expect(new Set(ids).size).toBe(2);
    rows.forEach((r, i) => expect(r.querySelector(`[id="${ids[i]}"]`)?.textContent).toContain(NO_REPLACEMENT));
  });

  it('offers to register once the other pack is gone', async () => {
    const port = holding({ foundation: 'D-X' });
    const fixture = setup(port);
    const labels = () => Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('app-index-table tbody tr:first-child button')).map((b) => b.getAttribute('aria-label'));
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    expect(labels()).toEqual(['Preview foundation']);
    port.offering = async () => ok({ packs: [] });
    fixture.debugElement.injector.get(RegistrationState).reread();
    await settle();
    fixture.detectChanges();
    expect(labels()).toEqual(['Preview foundation', 'Register foundation']);
    expect(fixture.nativeElement.querySelector('app-index-table tbody tr').textContent).toContain('not held');
  });

  it('lets what Charter holds wrap, so long descriptor ids do not widen the table', async () => {
    const fixture = setup(holding({ foundation: 'D-X' }));
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const cell = (fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr:first-child td')[4];
    expect(cell.textContent).toContain('another pack holds this id');
    expect(cell.classList).toContain('whitespace-normal');
    expect(cell.classList).not.toContain('whitespace-nowrap');
    expect(cell.classList).toContain('min-w-56');
  });

  it('previews at the held revision of the pack id, whatever the descriptor id', async () => {
    const row = await firstRow(holding({ foundation: 'D-X' }));
    expect((await row.click('Preview'))?.slice(1)).toEqual([true, { ifMatch: '"sha256:p"' }]);
  });

  it("shows Charter's refusal to preview over another pack as it came", async () => {
    const row = await firstRow(holding({ foundation: 'D-X' }, { registerFromSource: ANOTHER_PACK_REFUSED }));
    await row.click('Preview');
    expect(await row.page()).toContain(ANOTHER_PACK_REFUSED.data.problem.detail);
  });

  it('says both when another pack holds the id and this pack is held under another', async () => {
    const row = await firstRow(holding({ foundation: 'D-X', mine: 'D-F' }));
    expect(row.text).toContain('another pack holds this id');
    expect(row.text).toContain('this pack is held as mine');
    expect(row.labels).toEqual(['Preview foundation']);
  });

  it('names the other id that holds the same pack too', async () => {
    const row = await firstRow(holding({ foundation: 'D-F', mine: 'D-F' }));
    expect(row.text).toContain('also held as mine');
    expect(row.labels).toEqual(['Preview foundation', 'Replace held foundation']);
  });

  it('names the id the pack is held under, and only ever creates from that row', async () => {
    const row = await firstRow(holding({ mine: 'D-F' }));
    expect(row.text).toContain('held as mine');
    expect(row.text).not.toContain('not held');
    expect(row.labels).toEqual(['Preview foundation', 'Register foundation']);
    expect((await row.click('Register'))?.slice(1)).toEqual([false, { ifNoneMatch: '*' }]);
  });

  it('names every id the pack is held under', async () => {
    const row = await firstRow(holding({ mine: 'D-F', yours: 'D-F' }));
    expect(row.text).toContain('held as mine, yours');
  });

  it('says a pack Charter does not hold is not held', async () => {
    const row = await firstRow(holding({ mine: 'D-X' }));
    expect(row.text).toContain('not held');
    expect(row.labels).toEqual(['Preview foundation', 'Register foundation']);
  });

  it('takes identity, version and revision from one read, when the pack changed after the offering', async () => {
    const stored = { packId: 'foundation', descriptorPackId: 'D-X', name: 'foundation', version: '5.0.0', revision: 'sha256:x', registrationState: 'registered' };
    const row = await firstRow(holding({ foundation: 'D-F' }, { pack: ok(stored) }));
    expect(row.text).toContain('another pack holds this id');
    expect(row.text).toContain('5.0.0');
    expect(row.text).toContain('held descriptor id D-X');
  });

  it('says why nothing was sent when a held revision could not be read', async () => {
    const row = await firstRow(holding({ foundation: 'D-F' }, { pack: refused({ title: 'Internal error', status: 500 }) }));
    await row.click('Replace');
    const page = await row.page();
    expect(page).toContain('could not be read, so a registration could replace it unseen. Nothing was sent. Check what the page shows now, then try again.');
    expect(page).not.toContain('Charter could not be reached');
  });

  it('says it is not known how a registration stands when a sent one gets no answer', async () => {
    const row = await firstRow(holding({ foundation: 'D-F' }, { registerFromSource: unavailable('charter', 'blip') }));
    await row.click('Replace');
    expect(await row.page()).toContain('Charter has not said how this ended. The pack may be registered all the same: check what Charter holds before trying again.');
  });

  // Refused so: a replacement of a pack that was changed or removed, and a new pack where one was registered.
  for (const [held, press] of [[{ foundation: 'D-F' }, 'Replace'], [{}, 'Register']] as const) {
    it(`says of a stale refusal of "${press}" that what is held under the id changed`, async () => {
      const row = await firstRow(holding(held, { registerFromSource: refused({ title: 'Precondition Failed', status: 412 }) }));
      await row.click(press);
      const says = await row.page();
      expect(says).toContain('What Charter holds under this id changed since this page read it. Nothing was registered.');
      expect(says).not.toContain("Charter's copy of this pack");
    });
  }

  it('reads what Charter holds once more from the "Read it again" of a stale refusal', async () => {
    const port = holding({ foundation: 'D-F' }, { registerFromSource: refused({ title: 'Precondition Failed', status: 412 }) });
    const fixture = setup(port);
    const el = fixture.nativeElement as HTMLElement;
    const update = async () => {
      await settle();
      fixture.detectChanges();
    };
    fixture.detectChanges();
    await update();
    el.querySelector<HTMLButtonElement>('[aria-label="Replace held foundation"]')!.click();
    await update();
    const before = reads(port, 'offering');
    el.querySelector<HTMLButtonElement>('app-registration-status button')!.click();
    await update();
    expect(reads(port, 'offering')).toBe(before + 1);
  });

  for (const [press, offered] of [['Replace held foundation', 1], ['Preview foundation', 0]] as const) {
    it(`${offered ? 'offers' : 'does not offer'} to read what Charter holds again when "${press}" got no answer`, async () => {
      const port = holding({ foundation: 'D-F' }, { registerFromSource: unavailable('charter', 'blip') });
      const fixture = setup(port);
      document.body.append(fixture.nativeElement);
      const el = fixture.nativeElement as HTMLElement;
      const update = async () => {
        await settle();
        fixture.detectChanges();
      };
      fixture.detectChanges();
      await update();
      el.querySelector<HTMLButtonElement>(`[aria-label="${press}"]`)!.click();
      await update();
      const status = el.querySelector('app-registration-status')!;
      expect(status.textContent).toContain('Charter has not said how this ended.');
      const buttons = Array.from(status.querySelectorAll('button'));
      expect(buttons.map((b) => b.textContent?.trim())).toEqual(Array(offered).fill('Read it again'));
      const before = reads(port, 'offering');
      for (const button of buttons) {
        // Said aloud is the sentence, not the button.
        expect(button.closest('[role="alert"]')).toBeNull();
        button.focus();
        button.click();
        await update();
        expect(reads(port, 'offering')).toBe(before + 1);
        expect(document.activeElement).toBe(button);
      }
    });
  }

  describe('with one name twice in the index, sends for each row what that row says', () => {
    const entry = (id: string) => ({ name: 'twin', asset: `${id}.tar.gz`, sha256: id.repeat(32), descriptor_pack_id: id, version: '1.0.0', depends_on: [] });
    const openPacksIndex = ok({ source: { kind: 'url', location: 'l' }, assetBaseUrl: 'https://example.test', index: { schema_version: 1, tag: 'v1', packs: [entry('D1'), entry('D2')] } });
    const SAME = 'Replace held twin';
    /** No button but Preview. */
    const NO_WRITE = null;
    const AT = { ifMatch: '"sha256:p"' };
    const NEW = { ifNoneMatch: '*' };
    const cases: [string, Record<string, string>, [string, string | null, object][]][] = [
      ['the first is held', { twin: 'D1' }, [['4.0.0', SAME, AT], ['another pack holds this id', NO_WRITE, AT]]],
      ['the second is held', { twin: 'D2' }, [['another pack holds this id', NO_WRITE, AT], ['4.0.0', SAME, AT]]],
      ['the first is held under another id', { mine: 'D1' }, [['held as mine', 'Register twin', NEW], ['not held', 'Register twin', NEW]]],
      ['a third pack holds the name', { twin: 'D3' }, [['another pack holds this id', NO_WRITE, AT], ['another pack holds this id', NO_WRITE, AT]]],
    ];
    for (const [when, held, rows] of cases) {
      for (const [i, [holds, label, precondition]] of rows.entries()) {
        it(`row ${i + 1}, when ${when}`, async () => {
          // Refused at once, so that the next press may follow.
          const port = holding(held, { openPacksIndex, registerFromSource: refused({ title: 'No', status: 422 }) });
          const fixture = setup(port);
          fixture.detectChanges();
          await settle();
          fixture.detectChanges();
          const row = (fixture.nativeElement as HTMLElement).querySelectorAll('app-index-table tbody tr')[i];
          expect(row.querySelectorAll('td')[4].textContent).toContain(holds);
          const [preview, write] = Array.from(row.querySelectorAll('button'));
          expect(write?.getAttribute('aria-label') ?? NO_WRITE).toBe(label);
          for (const [button, dryRun] of [[preview, true], ...(write ? [[write, false] as const] : [])] as const) {
            port.calls.length = 0;
            button.click();
            await settle();
            const [source, dry, sent] = port.calls.find((c) => c.method === 'registerFromSource')!.args;
            expect([(source as { sha256: string }).sha256, dry, sent]).toEqual([entry(`D${i + 1}`).sha256, dryRun, precondition]);
            fixture.detectChanges();
          }
        });
      }
    }

    it('notes a missing answer about the row that was pressed', async () => {
      const port = holding({}, { openPacksIndex, registerFromSource: unavailable('charter', 'blip') });
      const fixture = setup(port);
      const update = async () => {
        await settle();
        fixture.detectChanges();
      };
      fixture.detectChanges();
      await update();
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('[aria-label="Register twin"]')[1].click();
      await update();
      const state = fixture.debugElement.injector.get(RegistrationState);
      const noted = ['D1', 'D2'].map((id) => {
        state.openList([id]);
        return state.list()?.entries.map((e) => [e.key, e.unanswered]);
      });
      expect(noted).toEqual([[['D1', false]], [['D2', true]]]);
    });
  });

  it('says when the identity could not be compared', async () => {
    const answer = await new FixtureCharterPort().openPacksIndex();
    if (answer.kind !== 'ok') throw new Error('fixture index');
    const packs = answer.data.index.packs.map(({ descriptor_pack_id: _, ...p }) => p);
    const row = await firstRow(holding({ foundation: 'D-X' }, { openPacksIndex: ok({ ...answer.data, index: { ...answer.data.index, packs } }) }));
    expect(row.text).toContain('matched by id only: a descriptor id is missing');
    expect(row.labels).toEqual(['Preview foundation', 'Replace held foundation']);
  });

  it('says the identity could not be compared when the held pack names no descriptor id', async () => {
    const row = await firstRow(holding({ foundation: undefined as unknown as string }));
    expect(row.text).not.toContain('another pack');
    expect(row.text).toContain('matched by id only: a descriptor id is missing');
    expect(row.labels).toEqual(['Preview foundation', 'Replace held foundation']);
  });

  it('shows the held descriptor id when a pack of your own would replace one', async () => {
    const fixture = setup(new FixtureCharterPort());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector('app-registration-form')!;
    const input = form.querySelector('input:not([type])') as HTMLInputElement;
    input.value = 'foundation';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const notice = form.textContent!.replace(/\s+/g, ' ');
    expect(notice).toContain('Registering replaces it whole, if Charter accepts your pack, and only if it is still at revision sha256:p');
    expect(notice).toContain('The held pack has descriptor id D-F (pack_id in its pack.yaml). If your pack has a different one, it is not the same pack.');
  });

  it('says nothing of a descriptor id the held pack does not name', async () => {
    const fixture = setup(holding({ foundation: undefined as unknown as string }));
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector('app-registration-form')!;
    const input = form.querySelector('input:not([type])') as HTMLInputElement;
    input.value = 'foundation';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(form.textContent).toContain('Registering replaces it whole');
    expect(form.textContent).not.toContain('has descriptor id');
    expect(form.textContent).not.toContain('it is not the same pack');
  });

  const unreadable = [
    ['the same pack', 'D-F', refused({ title: 'Internal error', status: 500, detail: 'pack.yaml cannot be read' }), 'pack.yaml cannot be read'],
    ['another pack', 'D-X', refused({ title: 'Internal error', status: 500 }), 'Internal error'],
    ['an unanswered read', 'D-F', unavailable('charter', 'Charter did not answer in time.'), 'Charter did not answer in time.'],
  ] as const;
  for (const [what, descriptor, answer, why] of unreadable) {
    it(`says in the row why a revision could not be read: ${what}`, async () => {
      const row = await firstRow(holding({ foundation: descriptor }, { pack: answer }));
      expect(row.text).toContain(`revision could not be read: ${why}`);
    });
  }

  it('does not say that Preview asks Charter where the revision of another pack could not be read', async () => {
    const row = await firstRow(holding({ foundation: 'D-X' }, { pack: refused({ title: 'Internal error', status: 500 }) }));
    expect(row.labels).toEqual(['Preview foundation']);
    expect(row.previewIsDescribedAs()).toBe(`${NO_REPLACEMENT} ${REMOVAL}`);
  });

  it('says a pack of your own would not be sent when the held revision could not be read', async () => {
    const fixture = setup(holding({ foundation: 'D-F' }, { pack: refused({ title: 'Internal error', status: 500 }) }));
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector('app-registration-form')!;
    const input = form.querySelector('input:not([type])') as HTMLInputElement;
    input.value = 'foundation';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(form.textContent).toContain('Its revision could not be read, so nothing would be sent.');
    expect(form.textContent).not.toContain('still at revision');
  });

  it('keeps the rows, and sends nothing, while what Charter holds is read again', async () => {
    const port = new FixtureCharterPort();
    const fixture = setup(port);
    fixture.detectChanges();
    await settle();
    const state = fixture.debugElement.injector.get(RegistrationState);
    const read = port.pack.bind(port);
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    port.pack = async (id: string) => {
      const r = await read(id);
      await gate;
      return r;
    };
    state.reread();
    await settle();
    const row = (fixture.nativeElement as HTMLElement).querySelector('app-index-table tbody tr')!;
    expect(row.textContent).toContain('sha256:p');
    expect(state.canSubmit()).toBe(false);
    const before = [reads(port, 'offering'), reads(port, 'pack')];
    state.submit(UPLOAD);
    await settle();
    expect(state.inHand()).toBeNull();
    expect(reads(port, 'registerFromArchive')).toBe(0);
    expect([reads(port, 'offering'), reads(port, 'pack')]).toEqual(before);
    release();
    await settle();
    expect(state.canSubmit()).toBe(true);
  });
});

describe('RegistrationPage, on what Charter holds', () => {
  afterEach(() => TestBed.resetTestingModule());

  const AGAIN = 'Reading what Charter holds again…';
  const problem = { title: 'Pack unreadable', status: 500, code: 'pack_unreadable', detail: 'pack.yaml of foundation cannot be read' };
  const failures = [
    ['refused', refused(problem)],
    ['unavailable', unavailable('charter', problem.detail, problem)],
  ] as const;

  /** A port whose offering answers what `next.answer` holds (null: the fixture's), after `next.gate`. */
  function scripted(first: Awaited<ReturnType<CharterPort['offering']>> | null) {
    const port = new FixtureCharterPort();
    const read = port.offering.bind(port);
    const next = { answer: first, gate: Promise.resolve() };
    port.offering = async () => {
      const answer = next.answer;
      await next.gate;
      return answer ?? read();
    };
    return { port, next };
  }

  /** Holds the next answers back until the returned function is called. */
  function hold(next: { gate: Promise<void> }) {
    let release = () => {};
    next.gate = new Promise<void>((r) => (release = r));
    return release;
  }

  async function page(port: FixtureCharterPort) {
    const fixture = setup(port);
    const el = fixture.nativeElement as HTMLElement;
    const update = async () => {
      await settle();
      fixture.detectChanges();
    };
    fixture.detectChanges();
    await update();
    return {
      update,
      el,
      heading: () => el.querySelector('h1'),
      state: fixture.debugElement.injector.get(RegistrationState),
      text: () => el.textContent ?? '',
      rowButtons: () => Array.from(el.querySelectorAll<HTMLButtonElement>('app-index-table tbody button')),
      again: () => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Read it again'),
      statusLines: () => Array.from(el.querySelectorAll('[role="status"]')).filter((s) => s.textContent?.trim() === AGAIN).length,
    };
  }

  it('shows the reason when Charter is unavailable and names no detail', async () => {
    const p = await page(scripted(unavailable('charter', 'Charter answered 500 without a problem body.')).port);
    expect(p.text()).toContain('Charter answered 500 without a problem body.');
  });

  it("shows a host failure's detail once", async () => {
    const detail = 'The host has no token for Charter.';
    const p = await page(scripted(unavailable('host', detail, { title: 'Token missing', status: 503, detail })).port);
    expect(p.text().split(detail).length - 1).toBe(1);
  });

  it('says it is reading, only while it is', async () => {
    const { port, next } = scripted(null);
    const release = hold(next);
    const p = await page(port);
    expect(p.text()).toContain('Reading what Charter holds…');
    expect(p.text()).toContain('reading Charter…');
    release();
    await p.update();
    expect(p.text()).not.toContain('Reading what Charter holds');
    expect(p.text()).not.toContain('reading Charter…');
  });

  it('skips no heading level before the tabs when the holdings are refused', async () => {
    const fixture = setup(scripted(refused(problem)).port);
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const tabs = el.querySelector('hlm-tabs')!;
    const levels = Array.from(el.querySelectorAll('h1, h2, h3, h4, h5, h6'))
      .filter((h) => h.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING)
      .map((h) => Number(h.tagName[1]));
    expect(levels.length).toBeGreaterThan(1);
    expect(levels.filter((level, i) => i > 0 && level > levels[i - 1] + 1)).toEqual([]);
  });

  /** A page whose first read is refused, with "Read it again" focused and clicked; the answer is held back. */
  async function readingAgain(answer: (typeof failures)[number][1], then: (typeof failures)[number][1] | null = null) {
    const { port, next } = scripted(answer);
    const p = await page(port);
    next.answer = then;
    const release = hold(next);
    p.again()!.focus();
    p.again()!.click();
    await p.update();
    return { p, next, release };
  }

  for (const [what, answer] of failures) {
    it(`focuses the heading when "Read it again" succeeds after a ${what} read`, async () => {
      const { p, release } = await readingAgain(answer);
      release();
      await p.update();
      expect(document.activeElement).toBe(p.heading());
      expect(p.heading()?.getAttribute('tabindex')).toBe('-1');
    });
  }

  it('focuses the heading when the read fails another way and takes the button with it', async () => {
    const { p, release } = await readingAgain(refused(problem), unavailable('charter', problem.detail, problem));
    release();
    await p.update();
    expect(p.again()).toBeDefined();
    expect(document.activeElement).toBe(p.heading());
  });

  it('keeps focus on the button when the read fails the same way', async () => {
    const { p, release } = await readingAgain(refused(problem), refused(problem));
    const button = p.again();
    release();
    await p.update();
    expect(document.activeElement).toBe(button);
  });

  it('moves focus without scrolling the page', async () => {
    const { p, release } = await readingAgain(refused(problem));
    const focus = vi.spyOn(p.heading()!, 'focus');
    release();
    await p.update();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('leaves focus where the person put it while the holdings were read again', async () => {
    const { p, release } = await readingAgain(refused(problem));
    const tab = p.el.querySelector<HTMLButtonElement>('hlm-tabs button')!;
    tab.focus();
    release();
    await p.update();
    expect(document.activeElement).toBe(tab);
  });

  it('leaves focus alone on the first load and on a re-read its button did not start', async () => {
    const { port, next } = scripted(refused(problem));
    const p = await page(port);
    expect(document.activeElement).toBe(document.body);
    next.answer = null;
    p.state.reread();
    await p.update();
    expect(p.rowButtons().every((b) => !b.disabled)).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves focus alone on a later re-read after its button read in vain', async () => {
    const { port, next } = scripted(refused(problem));
    const p = await page(port);
    p.again()!.focus();
    p.again()!.click();
    await p.update();
    next.answer = null;
    p.state.reread();
    await p.update();
    expect(p.rowButtons().every((b) => !b.disabled)).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });

  for (const [what, answer] of failures) {
    it(`shows why when the first read is ${what}, and reads again on request`, async () => {
      const { port, next } = scripted(answer);
      const p = await page(port);
      expect(p.text()).toContain(problem.detail);
      expect(p.text()).toContain('not known');
      expect(p.text()).not.toContain('reading Charter');
      expect(p.text()).not.toContain('Reading what Charter holds');
      expect(p.rowButtons().every((b) => b.disabled)).toBe(true);
      expect(p.again()).toBeDefined();

      next.answer = null;
      const release = hold(next);
      p.again()!.click();
      await p.update();
      expect(p.statusLines()).toBe(1);
      expect(p.text()).toContain('reading Charter…');
      release();
      await p.update();
      expect(p.text()).not.toContain(problem.detail);
      expect(p.statusLines()).toBe(0);
      expect(p.rowButtons().every((b) => !b.disabled)).toBe(true);
    });

    it(`shows why when a later read is ${what}`, async () => {
      const { port, next } = scripted(null);
      const p = await page(port);
      next.answer = answer;
      const release = hold(next);
      p.state.reread();
      await p.update();
      expect(p.statusLines()).toBe(1);
      expect(p.text()).not.toContain('Reading Charter again…');
      release();
      await p.update();
      expect(p.statusLines()).toBe(0);
      expect(p.text()).toContain(problem.detail);
      expect(p.text()).toContain('not known');
      expect(p.again()).toBeDefined();
    });
  }
});

describe('RegistrationPage, on a pack whose closure Charter refuses', () => {
  afterEach(() => TestBed.resetTestingModule());

  const why = 'python depends on a pack Charter lacks.';
  const line = `Charter refuses its closure: ${why}`;
  const stored = { packId: 'foundation', descriptorPackId: 'D-F', name: 'foundation', version: '4.0.0', revision: 'sha256:x', registrationState: 'registered' };
  const unread = refused({ title: 'Internal error', status: 500 });

  /** A port whose offering lists no pack, only a refused closure starting from `root`. */
  function refusedRoot(root: string | undefined, answers: ConstructorParameters<typeof FixtureCharterPort>[0] = {}, detail: string | undefined = why) {
    const closure = { root, code: 'dependency_unsatisfied', detail };
    return new FixtureCharterPort({ offering: ok({ packs: [], refusedClosures: [closure] }), ...answers });
  }

  async function form(port: FixtureCharterPort) {
    const fixture = setup(port);
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const el = (fixture.nativeElement as HTMLElement).querySelector('app-registration-form')!;
    const input = el.querySelector('input:not([type])') as HTMLInputElement;
    input.value = 'foundation';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    return el.textContent!.replace(/\s+/g, ' ');
  }

  it('shows it as held, and replaces it at its revision', async () => {
    const row = await firstRow(refusedRoot('foundation', { pack: ok(stored) }));
    expect(row.cell.textContent).toContain(line);
    expect(row.cell.textContent).toContain('4.0.0');
    expect(row.cell.textContent).toContain('registered');
    expect(row.cell.textContent).not.toContain('not held');
    expect(row.labels).toEqual(['Preview foundation', 'Replace held foundation']);
    expect((await row.click('Replace'))?.slice(1)).toEqual([false, { ifMatch: '"sha256:x"' }]);
  });

  it('says so too when another pack holds the id', async () => {
    const row = await firstRow(refusedRoot('foundation', { pack: ok({ ...stored, descriptorPackId: 'D-X' }) }));
    expect(row.cell.textContent).toContain('another pack holds this id');
    expect(row.cell.textContent).toContain(line);
    expect(row.labels).toEqual(['Preview foundation']);
    expect((await row.click('Preview'))?.slice(1)).toEqual([true, { ifMatch: '"sha256:x"' }]);
  });

  it('names a refused root that holds the pack under another id', async () => {
    const row = await firstRow(refusedRoot('mine', { pack: ok({ ...stored, packId: 'mine' }) }));
    expect(row.cell.textContent).toContain('held as mine');
    expect(row.cell.textContent).not.toContain('not held');
  });

  it('claims only that it is held, and sends nothing, when its pack cannot be read', async () => {
    const port = refusedRoot('foundation', { pack: unread });
    const row = await firstRow(port);
    expect(row.cell.textContent).toContain('held');
    expect(row.cell.textContent).not.toContain('not held');
    expect(row.cell.textContent).toContain('revision could not be read: Internal error');
    expect(row.cell.textContent).toContain(line);
    expect(row.cell.textContent).not.toContain('4.0.0');
    expect(row.cell.querySelector('app-tone-badge')).toBeNull();
    expect(row.labels).toEqual(['Preview foundation', 'Replace held foundation']);
    await row.click('Replace');
    expect(await row.page()).toContain('Nothing was sent.');
    expect(reads(port, 'registerFromSource')).toBe(0);
  });

  it('gives the code when the closure has no detail', async () => {
    const row = await firstRow(refusedRoot('foundation', { pack: ok(stored) }, ''));
    expect(row.cell.textContent).toContain('Charter refuses its closure: dependency_unsatisfied');
  });

  it('says it in the notice of a pack of your own', async () => {
    const text = await form(refusedRoot('foundation', { pack: ok(stored) }));
    expect(text).toContain('Charter holds foundation 4.0.0 (registered).');
    expect(text).toContain(line);
    expect(text).toContain('only if it is still at revision sha256:x');
  });

  it('names only the id in the notice when the pack cannot be read', async () => {
    const text = await form(refusedRoot('foundation', { pack: unread }));
    expect(text).toContain('Charter holds foundation.');
    expect(text).toContain(line);
    expect(text).toContain('so nothing would be sent');
  });

  it('reads nothing for a closure without a root', async () => {
    const port = refusedRoot(undefined);
    const row = await firstRow(port);
    expect(row.cell.textContent).toContain('not held');
    expect(reads(port, 'pack')).toBe(0);
    expect((await row.click('Register'))?.slice(1)).toEqual([false, { ifNoneMatch: '*' }]);
  });

  it('replaces it at the new revision after a 412', async () => {
    const port = refusedRoot('foundation', { registerFromArchive: refused({ title: 'Precondition Failed', status: 412 }) });
    const { state, held } = stateAt(port);
    await settle();
    held.revision = 'sha256:q';
    state.submit(UPLOAD);
    await settle();
    state.submit(UPLOAD);
    await settle();
    const sent = port.calls.filter((c) => c.method === 'registerFromArchive').map((c) => c.args[4]);
    expect(sent).toEqual([{ ifMatch: '"sha256:p"' }, { ifMatch: '"sha256:q"' }]);
  });
});

/** The page with the pack of your own filled in for an upload, so that its buttons are otherwise enabled. */
async function ownForm(port: FixtureCharterPort) {
  const fixture = setup(port);
  const el = fixture.nativeElement as HTMLElement;
  const update = async () => {
    await settle();
    fixture.detectChanges();
  };
  fixture.detectChanges();
  await update();
  const form = el.querySelector('app-registration-form')!;
  const id = form.querySelector<HTMLInputElement>('input:not([type])')!;
  id.value = 'foundation';
  id.dispatchEvent(new Event('input'));
  const file = form.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(file, 'files', { value: [new File(['x'], 'f.tar.gz')] });
  file.dispatchEvent(new Event('change'));
  await update();
  return {
    el,
    update,
    state: fixture.debugElement.injector.get(RegistrationState),
    controls: () => Array.from(form.querySelectorAll('input, button')),
    button: (name: string) => Array.from(form.querySelectorAll('button')).find((b) => b.textContent?.trim() === name)!,
  };
}

describe('RegistrationPage, on a pack of your own', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('disables every control of the form while a registration is followed', async () => {
    const port = new FixtureCharterPort();
    let answer = () => {};
    port.registerFromArchive = () =>
      new Promise((r) => (answer = () => r(refused({ title: 'Validation failed', status: 422 }))));
    const p = await ownForm(port);
    expect(p.controls().length).toBeGreaterThan(6);
    expect(p.controls().every((c) => !c.matches(':disabled'))).toBe(true);
    p.button('Replace held pack').click();
    await p.update();
    expect(p.controls().every((c) => c.matches(':disabled'))).toBe(true);
    answer();
    await p.update();
    expect(p.controls().every((c) => !c.matches(':disabled'))).toBe(true);
  });

  it("asks at the held revision of the pack id, whatever the descriptor id, and shows Charter's refusal as it came", async () => {
    const port = holding({ foundation: 'D-X' }, { registerFromArchive: ANOTHER_PACK_REFUSED });
    const p = await ownForm(port);
    p.button('Replace held pack').click();
    await p.update();
    expect(port.calls.find((c) => c.method === 'registerFromArchive')?.args.slice(-2)).toEqual([false, { ifMatch: '"sha256:p"' }]);
    expect(p.el.textContent).toContain(ANOTHER_PACK_REFUSED.data.problem.detail);
  });

  it('disables every control of the form while the holdings are read again', async () => {
    const port = new FixtureCharterPort();
    const p = await ownForm(port);
    const read = port.offering.bind(port);
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    port.offering = async () => {
      await gate;
      return read();
    };
    p.state.reread();
    await p.update();
    expect(p.controls().every((c) => c.matches(':disabled'))).toBe(true);
    release();
    await p.update();
    expect(p.controls().every((c) => !c.matches(':disabled'))).toBe(true);
  });
});

describe('RegistrationPage, on focus after sending a registration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  const heading = (el: HTMLElement) => el.querySelector('app-registration-status h2');

  /** A port whose registrations stay unanswered, so the page keeps its buttons disabled. */
  function unanswered(port = new FixtureCharterPort()) {
    port.registerFromSource = () => new Promise(() => {});
    port.registerFromArchive = () => new Promise(() => {});
    return port;
  }

  async function row(port: FixtureCharterPort) {
    const p = await ownForm(port);
    const button = (name: string) => p.el.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)!;
    return { ...p, rowButton: button };
  }

  for (const name of ['Replace held foundation', 'Preview foundation', 'Register rust']) {
    it(`focuses the status heading after "${name}" in a row`, async () => {
      const p = await row(unanswered());
      p.rowButton(name).focus();
      p.rowButton(name).click();
      await p.update();
      expect(document.activeElement).toBe(heading(p.el));
      expect(heading(p.el)?.getAttribute('tabindex')).toBe('-1');
      expect(heading(p.el)?.className).not.toContain('outline-none');
    });
  }

  for (const name of ['Replace held pack', 'Preview (dry run)']) {
    it(`focuses the status heading after "${name}" in the own-pack form`, async () => {
      const p = await ownForm(unanswered());
      p.button(name).focus();
      p.button(name).click();
      await p.update();
      expect(document.activeElement).toBe(heading(p.el));
    });
  }

  it('focuses the status heading after a press that never focused the button', async () => {
    const p = await row(unanswered());
    expect(document.activeElement).toBe(document.body);
    p.rowButton('Replace held foundation').click();
    await p.update();
    expect(document.activeElement).toBe(heading(p.el));
  });

  it('focuses the status heading when nothing was sent', async () => {
    const port = new FixtureCharterPort({ pack: refused({ title: 'Internal error', status: 500 }) });
    const p = await row(port);
    port.offering = () => new Promise(() => {});
    p.rowButton('Replace held foundation').focus();
    p.rowButton('Replace held foundation').click();
    await p.update();
    expect(p.el.textContent).toContain('Nothing was sent.');
    expect(document.activeElement).toBe(heading(p.el));
  });

  it('leaves focus where the person has put it', async () => {
    const p = await row(unanswered());
    const tab = p.el.querySelector<HTMLButtonElement>('hlm-tabs button')!;
    p.rowButton('Replace held foundation').focus();
    p.rowButton('Replace held foundation').click();
    tab.focus();
    await p.update();
    expect(document.activeElement).toBe(tab);
  });

  for (const keyboard of [true, false]) {
    it(`${keyboard ? 'scrolls to' : 'does not scroll to'} the heading for a ${keyboard ? 'keyboard' : 'pointer'} user`, async () => {
      const p = await row(unanswered());
      const button = p.rowButton('Replace held foundation');
      const matches = button.matches.bind(button);
      vi.spyOn(button, 'matches').mockImplementation((s: string) => (s === ':focus-visible' ? keyboard : matches(s)));
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      button.focus();
      button.click();
      await p.update();
      const at = focus.mock.contexts.indexOf(heading(p.el) as HTMLElement);
      expect(focus.mock.calls[at]).toEqual([{ preventScroll: !keyboard }]);
    });
  }
});

describe('RegistrationState', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('follows a registration from 202 to its end', async () => {
    vi.useFakeTimers();
    try {
      // One status read goes unanswered; following carries on to the end.
      let reads = 0;
      const port = new FixtureCharterPort();
      const answer = port.registration.bind(port);
      port.registration = (id: string) => (++reads === 1 ? Promise.resolve(unavailable('charter', 'blip')) : answer(id));
      TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
      const state = TestBed.inject(RegistrationState);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(0);
      const offeringReads = () => port.calls.filter((c) => c.method === 'offering').length;
      const before = offeringReads();
      state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
      await vi.advanceTimersByTimeAsync(0);
      expect(state.inHand()?.following).toBe(true);
      await vi.advanceTimersByTimeAsync(1100);
      expect(state.inHand()).toMatchObject({ following: true, note: expect.stringContaining('still following') });
      await vi.advanceTimersByTimeAsync(1100);
      const h = state.inHand()!;
      expect(h.following).toBe(false);
      expect(h.result).toMatchObject({ kind: 'ok', data: { state: 'succeeded', result: { outcome: 'created' } } });
      // What Charter holds is read again after a real registration.
      expect(offeringReads()).toBeGreaterThan(before);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops at Charter's refusal of the request, without polling", async () => {
    const port = new FixtureCharterPort({
      registerFromSource: refused({ title: 'Pack source unavailable', status: 503, code: 'pack_source_unavailable' }),
    });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    state.submit({ via: 'source', source: { kind: 'git', packId: 'p', url: 'https://h/r.git', ref: 'refs/tags/v1' }, dryRun: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(state.inHand()).toMatchObject({ following: false, result: { kind: 'refused', problem: { code: 'pack_source_unavailable' } } });
    expect(port.calls.some((c) => c.method === 'registration')).toBe(false);
  });

  it("reports Charter's stale refusal and reads what it holds again", async () => {
    const port = new FixtureCharterPort({
      registerFromArchive: refused({ title: 'Precondition Failed', status: 412, detail: 'not at that revision' }),
    });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    // Let the offering and the held revisions be read first.
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    const before = port.calls.filter((c) => c.method === 'offering').length;
    state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
    await new Promise((r) => setTimeout(r, 0));
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
    expect(state.inHand()).toMatchObject({ stale: true, following: false });
    expect(port.calls.find((c) => c.method === 'registerFromArchive')?.args[4]).toEqual({ ifMatch: '"sha256:p"' });
    expect(port.calls.filter((c) => c.method === 'offering').length).toBeGreaterThan(before);
    expect(port.calls.filter((c) => c.method === 'registerFromArchive')).toHaveLength(1);
  });

  it('sends nothing when a held pack\'s revision could not be read', async () => {
    const port = new FixtureCharterPort({ pack: refused({ title: 'Internal error', status: 500, code: 'internal_error' }) });
    TestBed.configureTestingModule({ providers: [RegistrationState, { provide: CharterPort, useValue: port }] });
    const state = TestBed.inject(RegistrationState);
    for (let i = 0; i < 4; i++) {
      TestBed.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    state.submit({ via: 'archive', packId: 'foundation', archive: new Blob(['x']), contentType: 'application/gzip', fileName: 'f.tar.gz', dryRun: false });
    expect(state.inHand()).toMatchObject({ following: false, result: { kind: 'unavailable' } });
    expect(port.calls.some((c) => c.method === 'registerFromArchive')).toBe(false);
  });

  it('reads a revision it could not read again, and then replaces at it', async () => {
    const port = new FixtureCharterPort();
    const read = port.pack.bind(port);
    let refusing = true;
    port.pack = (id: string) => (refusing ? Promise.resolve(refused({ title: 'Internal error', status: 500 })) : read(id));
    const { state } = stateAt(port);
    await settle();
    refusing = false;
    state.submit(UPLOAD);
    expect(reads(port, 'registerFromArchive')).toBe(0);
    await settle();
    state.submit(UPLOAD);
    await settle();
    expect(port.calls.find((c) => c.method === 'registerFromArchive')?.args[4]).toEqual({ ifMatch: '"sha256:p"' });
  });

  const replacements = [
    ['a stale refusal', refused({ title: 'Precondition Failed', status: 412 })],
    ['a replacement', ok({ registrationId: 'R1', state: 'succeeded', packId: 'foundation', acceptedAt: 't' })],
  ] as const;
  for (const [what, answer] of replacements) {
    it(`names the new revision after ${what}`, async () => {
      const port = new FixtureCharterPort({ registerFromArchive: answer });
      const { state, held } = stateAt(port);
      await settle();
      held.revision = 'sha256:q';
      state.submit(UPLOAD);
      await settle();
      expect(state.held()?.get('foundation')?.revision).toBe('sha256:q');
      state.submit(UPLOAD);
      await settle();
      expect(port.calls.filter((c) => c.method === 'registerFromArchive').at(-1)?.args[4]).toEqual({ ifMatch: '"sha256:q"' });
    });
  }

  it('does not read what Charter holds again after a dry run that succeeded', async () => {
    const port = new FixtureCharterPort({ registerFromArchive: ok({ registrationId: 'R1', state: 'succeeded', packId: 'foundation', acceptedAt: 't' }) });
    const { state } = stateAt(port);
    await settle();
    const before = [reads(port, 'offering'), reads(port, 'pack')];
    state.submit({ ...UPLOAD, dryRun: true });
    await settle();
    expect(state.inHand()).toMatchObject({ following: false, result: { kind: 'ok', data: { state: 'succeeded' } } });
    expect([reads(port, 'offering'), reads(port, 'pack')]).toEqual(before);
  });

  for (const status of [412, 409]) {
    it(`${status === 412 ? 'treats' : 'does not treat'} an accepted registration refused with ${status} as stale`, async () => {
      vi.useFakeTimers();
      try {
        const port = new FixtureCharterPort({
          registration: ok({ registrationId: 'R1', state: 'refused', packId: 'foundation', acceptedAt: 't', problem: { title: 'Refused', status } }),
        });
        const { state, held } = stateAt(port);
        const pass = async (ms: number) => {
          for (let i = 0; i < 4; i++) {
            TestBed.tick();
            await vi.advanceTimersByTimeAsync(i === 0 ? ms : 0);
          }
        };
        await pass(0);
        const before = [reads(port, 'offering'), reads(port, 'pack')];
        held.revision = 'sha256:q';
        state.submit(UPLOAD);
        await pass(1100);
        expect(state.inHand()?.following).toBe(false);
        if (status === 412) {
          expect(state.inHand()?.stale).toBe(true);
          expect(reads(port, 'offering')).toBeGreaterThan(before[0]);
          expect(reads(port, 'pack')).toBeGreaterThan(before[1]);
          state.submit(UPLOAD);
          await pass(0);
          expect(port.calls.filter((c) => c.method === 'registerFromArchive').at(-1)?.args[4]).toEqual({ ifMatch: '"sha256:q"' });
        } else {
          expect(state.inHand()?.stale).toBeFalsy();
          expect([reads(port, 'offering'), reads(port, 'pack')]).toEqual(before);
        }
      } finally {
        vi.useRealTimers();
      }
    });
  }

  it('labels and types requests from what the person gave', () => {
    expect(registrationLabel({ via: 'source', source: { kind: 'filesystem', packId: 'p', path: 'p' }, dryRun: true })).toBe('Preview of p from filesystem p');
    expect(archiveContentType('pack.tar.gz')).toBe('application/gzip');
    expect(archiveContentType('pack.zip')).toBe('application/zip');
    expect(archiveContentType('pack.tar')).toBeNull();
  });
});
