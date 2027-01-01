import { LiveAnnouncer } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FETCH, provideCharterHttp } from '../data-access';
import { PackPage } from './pack.page';

const CHANGED = 'The pack may have changed meanwhile, so no more rows were added.';
const AGAIN = 'Read the list again';
const FACTS = 'foundation';
const FIRST = 'foundation/artifacts';
const from = (position: number) => `${FIRST}?pageCursor=${position}`;
/** A list of two rows that starts over asks for four. Charter gives two at a time, so the rest follows. */
const ANEW = `${FIRST}?pageSize=4`;
const ANEW_REST = `${from(2)}&pageSize=2`;

const problem = (status: number, title: string, headers = {}) => () =>
  new Response(JSON.stringify({ title, status, ...(status === 400 ? {} : { code: 'a_code' }) }), { status, headers });
const DOWN = problem(502, 'Charter is unavailable', { 'x-pack-composer-host': 'host_charter_unavailable' });

/**
 * A stand-in for Charter. It holds packs with a revision each, and answers
 * their artefacts two to a page, also when it is asked for more. An artefact is named after the revision it
 * is of. A place in the list is a number, which holds in every revision.
 */
class Charter {
  readonly revisions: Record<string, string> = { foundation: 'one', extra: 'one' };
  /** How many artefacts each pack has. */
  count = 7;
  /** The reads that are answered without a fingerprint. */
  unmarked: (path: string) => boolean = () => false;
  /** The reads that wait until the test lets them through. Charter reads its packs then. */
  slow: (path: string) => boolean = () => false;
  /** What a read is answered with, when it is not the truth. */
  failure: (path: string) => (() => Response) | undefined = () => undefined;
  /** What happens in Charter right after it has answered a read. */
  after: (path: string) => void = () => undefined;
  /** The reads below `/packs`, in the order they were sent. */
  asked: string[] = [];
  private waiting: { path: string; answer: () => void }[] = [];

  readonly fetch = (url: string): Promise<Response> => {
    const path = url.replace('/api/charter/packs/', '');
    if (path !== url) this.asked.push(path);
    if (!this.slow(path)) return Promise.resolve(this.answer(path));
    return new Promise((resolve) => this.waiting.push({ path, answer: () => resolve(this.answer(path)) }));
  };

  waits(path: string): boolean {
    return this.waiting.some((w) => w.path === path);
  }

  letThrough(path: string): void {
    const index = this.waiting.findIndex((w) => w.path === path);
    expect(index, `${path} waits for an answer`).toBeGreaterThanOrEqual(0);
    this.waiting.splice(index, 1)[0].answer();
  }

  private answer(path: string): Response {
    const response = this.read(path);
    this.after(path);
    return response;
  }

  private read(path: string): Response {
    const failure = this.failure(path);
    if (failure) return failure();
    const fingerprint = `sha256:${Object.values(this.revisions).join('/')}`;
    const headers: Record<string, string> = this.unmarked(path) ? {} : { 'charter-source-fingerprint': fingerprint };
    return new Response(JSON.stringify(this.body(path)), { headers });
  }

  private body(path: string): unknown {
    if (path.endsWith('/offering/kinds')) {
      const _links = { artifacts: { href: '' } };
      return { kinds: ['directive', 'tactic'].map((kind) => ({ kind, artifact: true, _links })) };
    }
    const { pathname, searchParams } = new URL(path, 'http://host');
    const [, packId, part] = pathname.split('/');
    const revision = this.revisions[packId];
    if (part === 'presets') return { items: [{ id: `preset-${revision}` }] };
    if (part === 'doc') return { text: `document-${revision}` };
    if (part !== 'artifacts') return { packId, version: '1', revision: `revision-${revision}`, registrationState: 'registered' };
    const kind = searchParams.get('kind') ?? 'directive';
    const start = Number(searchParams.get('pageCursor') ?? 0);
    const items = [1, 2].map((n) => start + n).filter((n) => n <= this.count).map((n) => ({ kind, id: `${revision}-${n}` }));
    const hasNextPage = start + 2 < this.count;
    return { items, page: { hasNextPage, nextPageCursor: hasNextPage ? String(start + 2) : null, pageSize: 2 } };
  }
}

/** The ids of the first `count` artefacts of a revision. */
const rows = (revision: string, count: number) => Array.from({ length: count }, (_, i) => `${revision}-${i + 1}`);

let el: HTMLElement;

async function open(charter = new Charter()) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideCharterHttp(), { provide: FETCH, useValue: charter.fetch }],
  });
  const said = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
  const fixture = TestBed.createComponent(PackPage);
  el = fixture.nativeElement as HTMLElement;
  document.body.append(el);
  const settle = async () => {
    for (let i = 0; i < 6; i++) {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
    }
  };
  const show = async (packId: string) => {
    fixture.componentRef.setInput('packId', packId);
    await settle();
  };
  await show('foundation');
  const below = () => el.querySelector('app-later-page')!;
  const buttons = () => Array.from(below().querySelectorAll('button'));
  /** Presses the one button below the list, as the keyboard does. Gives what Charter was asked for then. */
  const press = async () => {
    charter.asked = [];
    expect(buttons()).toHaveLength(1);
    buttons()[0].focus();
    buttons()[0].click();
    await settle();
    return charter.asked;
  };
  /** Lets a read through, and those of the same that follow it. */
  const letThrough = async (path: string) => {
    do {
      charter.letThrough(path);
      await settle();
    } while (charter.waits(path));
  };
  const choose = async (kind: string) => {
    const select = el.querySelector('select')!;
    select.value = kind;
    select.dispatchEvent(new Event('change'));
    await settle();
  };
  const ids = () => Array.from(el.querySelectorAll('app-artifact-table a'), (a) => a.textContent?.trim());
  const labels = () => buttons().map((b) => b.textContent?.trim());
  /** The revisions that the page speaks of beside the list. */
  const around = () => el.textContent?.match(/(revision|preset|document)-(one|two|three|four)/g);
  const times = (words: string) => said.mock.calls.filter(([message]) => message === words).length;
  /** That the list has ended with these rows, and leads on by being read again. */
  const expectStopped = (shown: string[]) => {
    expect(ids()).toEqual(shown);
    expect(below().querySelector('app-announced-note')?.textContent).toBe(CHANGED);
    expect(labels()).toEqual([AGAIN]);
    expect(document.activeElement?.textContent?.trim()).toBe(AGAIN);
  };
  /** That the list goes on with these rows, without a word. */
  const expectWentOn = (shown: string[]) => {
    expect(ids()).toEqual(shown);
    expect(below().textContent?.trim()).toBe('Load more');
    expect(times(CHANGED)).toBe(0);
  };
  return { charter, settle, show, below, press, letThrough, choose, ids, labels, around, times, expectStopped, expectWentOn };
}

const all = (revision: string) => [`revision-${revision}`, `preset-${revision}`, `document-${revision}`];

afterEach(() => {
  el.remove();
  TestBed.resetTestingModule();
});

describe('The list of a pack that was replaced', () => {
  async function replaced() {
    const view = await open();
    view.charter.revisions['foundation'] = 'two';
    await view.press();
    return view;
  }

  it('gets no row of the new revision, says why, and has one button that reads it again', async () => {
    const { below, around, times, expectStopped } = await replaced();
    expectStopped(rows('one', 2));
    expect(below().textContent).not.toContain('Charter does not continue');
    expect(times(CHANGED)).toBe(1);
    expect(around()).toEqual(all('one'));
  });

  it('is read again by that button alone, and goes on to the end', async () => {
    const { charter, below, press, letThrough, ids, labels, around, expectStopped } = await replaced();
    expectStopped(rows('one', 2));
    charter.slow = (path) => path.startsWith(FIRST);
    await press();
    expect(charter.asked).toEqual([ANEW]);
    expect(below().textContent).toContain('Reading Charter again…');
    expect(below().textContent).not.toContain(CHANGED);
    expect(labels()).toEqual([AGAIN]);
    // A press does nothing now, and the button says so.
    expect(document.activeElement?.getAttribute('aria-disabled')).toBe('true');
    await letThrough(ANEW);
    expect(ids()).toEqual(rows('one', 2));
    expect(around()).toEqual(all('one'));
    await letThrough(ANEW_REST);
    expect(ids()).toEqual(rows('two', 4));
    expect(document.activeElement?.textContent).toBe('two-3');
    expect(labels()).toEqual(['Load more']);

    charter.slow = () => false;
    expect(await press()).toEqual([from(4)]);
    expect(await press()).toEqual([from(6)]);
    expect(ids()).toEqual(rows('two', 7));
    expect(around()).toEqual(all('one'));
    expect(labels()).toEqual([]);
  });

  it('shows the latest revision when the pack is replaced again before the button is pressed, and stops when it is after', async () => {
    const { charter, press, ids, times, expectStopped } = await replaced();
    expectStopped(rows('one', 2));
    charter.revisions['foundation'] = 'three';
    await press();
    expect(ids()).toEqual(rows('three', 4));

    charter.revisions['foundation'] = 'four';
    await press();
    expectStopped(rows('three', 4));
    expect(times(CHANGED)).toBe(2);
    await press();
    expect(ids()).toEqual(rows('four', 6));
  });

  it('is not mixed when the pack is replaced and put back around the first page', async () => {
    const { charter, press, choose, expectStopped } = await open();
    charter.revisions['foundation'] = 'two';
    charter.after = (path) => {
      if (path === `${FIRST}?kind=tactic`) charter.revisions['foundation'] = 'one';
    };
    await choose('tactic');
    await press();
    expectStopped(rows('two', 2));
  });

  it('is not mixed when the pack is replaced between two parts of a list that is read again', async () => {
    const { charter, press, letThrough, ids, expectStopped } = await open();
    charter.failure = () => problem(400, 'Bad Request');
    await press();
    charter.failure = () => undefined;
    charter.slow = (path) => path.startsWith(FIRST);
    await press();
    await letThrough(ANEW);
    charter.revisions['foundation'] = 'two';
    await letThrough(ANEW_REST);
    expectStopped(rows('one', 2));
    charter.slow = () => false;
    await press();
    expect(ids()).toEqual(rows('two', 4));
  });

  it('stops when the pack was replaced after the first page and before the facts', async () => {
    const charter = new Charter();
    charter.slow = (path) => path === FACTS;
    const { press, letThrough, expectStopped } = await open(charter);
    charter.revisions['foundation'] = 'two';
    charter.slow = () => false;
    await letThrough(FACTS);
    await press();
    expectStopped(rows('one', 2));
  });

  it.each([
    { reads: 'with fingerprints', unmarked: () => false },
    { reads: 'without fingerprints', unmarked: () => true },
  ])('knows its revision when the pack was replaced after the facts and before the first page, $reads', async ({ unmarked }) => {
    const charter = new Charter();
    charter.unmarked = unmarked;
    charter.slow = (path) => path === FIRST;
    const { press, letThrough, expectStopped, expectWentOn } = await open(charter);
    charter.revisions['foundation'] = 'two';
    await letThrough(FIRST);
    charter.revisions['extra'] = 'two';
    await press();
    expectWentOn(rows('two', 4));
    charter.revisions['foundation'] = 'three';
    await press();
    expectStopped(rows('two', 4));
  });
});

describe('The list of a pack, while it is not known whether the pack changed', () => {
  it.each([
    { how: 'not answered', failure: DOWN, reason: 'Charter is unavailable.', label: 'Try again' },
    { how: 'refused', failure: problem(500, 'Stale input'), reason: 'Stale input', label: 'Load more' },
    { how: 'refused without a code', failure: problem(400, 'Bad Request'), reason: 'Bad Request', label: 'Load more' },
  ])('gets no row when that question is $how, and asks for the same place again', async ({ failure, reason, label }) => {
    const { charter, below, press, ids, labels, expectWentOn } = await open();
    charter.revisions['extra'] = 'two';
    charter.failure = (path) => (path === FACTS ? failure : undefined);
    await press();
    expect(ids()).toEqual(rows('one', 2));
    expect(below().textContent).toContain(reason);
    // A refusal says what was being read. "Try again" is the button of no answer, which has no such line.
    expect(below().textContent?.includes('Reading the pack to check its revision')).toBe(label !== 'Try again');
    expect(below().textContent).not.toContain('Charter does not continue');
    expect(labels()).toEqual([label]);
    charter.failure = () => undefined;
    expect(await press()).toEqual([from(2), FACTS]);
    expectWentOn(rows('one', 4));
  });

  it('gets no row until that is known, and none at all when another kind is chosen meanwhile', async () => {
    const { charter, press, letThrough, choose, ids, expectWentOn } = await open();
    charter.revisions['extra'] = 'two';
    charter.slow = (path) => path === FACTS;
    await press();
    expect(ids()).toEqual(rows('one', 2));
    charter.slow = () => false;
    charter.count = 3;
    await choose('tactic');
    await letThrough(FACTS);
    expectWentOn(rows('one', 2));
    await press();
    expect(ids()).toEqual(rows('one', 3));
  });
});

describe('The list of a pack that did not change', () => {
  it('goes on with no more requests than its pages', async () => {
    const { charter, press, ids, expectWentOn } = await open();
    expect([...charter.asked].sort()).toEqual([FACTS, FIRST, 'foundation/doc', 'foundation/presets']);
    expect(await press()).toEqual([from(2)]);
    expectWentOn(rows('one', 4));
    expect(await press()).toEqual([from(4)]);
    expect(await press()).toEqual([from(6)]);
    expect(ids()).toEqual(rows('one', 7));
  });

  it('goes on when another pack changed, each time anew, with one more request for each change', async () => {
    const { charter, press, ids, times, expectWentOn } = await open();
    charter.revisions['extra'] = 'two';
    expect(await press()).toEqual([from(2), FACTS]);
    expectWentOn(rows('one', 4));
    expect(await press()).toEqual([from(4)]);
    expectWentOn(rows('one', 6));
    charter.revisions['extra'] = 'three';
    expect(await press()).toEqual([from(6), FACTS]);
    expect(ids()).toEqual(rows('one', 7));
    expect(times(CHANGED)).toBe(0);
  });

  it('goes on when another pack changed between the facts and the first page', async () => {
    const charter = new Charter();
    charter.slow = (path) => path === FIRST;
    const { press, letThrough, expectWentOn } = await open(charter);
    charter.revisions['extra'] = 'two';
    await letThrough(FIRST);
    charter.revisions['extra'] = 'three';
    await press();
    expectWentOn(rows('one', 4));
  });

  it('goes on when another pack changed between a page and the question that follows it', async () => {
    const { charter, press, expectWentOn } = await open();
    charter.revisions['extra'] = 'two';
    charter.after = (path) => {
      if (path === from(2)) charter.revisions['extra'] = 'three';
    };
    await press();
    expectWentOn(rows('one', 4));
  });

  it('waits for the facts that are still under way, and does not ask for them twice', async () => {
    const charter = new Charter();
    charter.slow = (path) => path === FACTS;
    const { press, letThrough, expectWentOn } = await open(charter);
    await letThrough(FACTS);
    expect(charter.asked.filter((path) => path === FACTS)).toHaveLength(1);
    charter.slow = () => false;
    charter.revisions['extra'] = 'two';
    await press();
    expectWentOn(rows('one', 4));
  });

  it('is read once when another pack is opened while the list is read again', async () => {
    const { charter, show, press, letThrough } = await open();
    charter.revisions['foundation'] = 'two';
    await press();
    charter.slow = (path) => path.startsWith(FIRST);
    await press();
    charter.asked = [];
    await show('extra');
    await letThrough(ANEW);
    expect(charter.asked.filter((path) => path === 'extra')).toHaveLength(1);
    expect(charter.asked.filter((path) => path === 'extra/doc')).toHaveLength(1);
  });

  it('is not taken for the pack shown before it', async () => {
    const charter = new Charter();
    charter.revisions['extra'] = 'other';
    // The facts of the first pack do not fit its rows, so it is read once more, while the other is opened.
    charter.slow = (path) => path === FACTS;
    const { show, press, letThrough, expectWentOn } = await open(charter);
    charter.revisions['foundation'] = 'two';
    charter.slow = (path) => path === FACTS || path === 'extra/artifacts';
    await show('extra');
    await letThrough(FACTS);
    await letThrough('extra/artifacts');
    charter.slow = () => false;
    charter.revisions['foundation'] = 'three';
    await press();
    expectWentOn(rows('other', 4));
  });

  it.each([
    { reads: 'both reads', unmarked: () => true },
    { reads: 'the page', unmarked: (path: string) => path.startsWith(FIRST) },
    { reads: 'the pack', unmarked: (path: string) => path === FACTS },
  ])('goes on when $reads came without a fingerprint, and stops once it did change', async ({ unmarked }) => {
    const charter = new Charter();
    charter.unmarked = unmarked;
    const { press, expectWentOn, expectStopped } = await open(charter);
    charter.revisions['extra'] = 'two';
    await press();
    expectWentOn(rows('one', 4));
    await press();
    expectWentOn(rows('one', 6));
    charter.revisions['foundation'] = 'two';
    await press();
    expectStopped(rows('one', 6));
  });

  describe('and whose facts could be read only later, but before another pack changed', () => {
    async function readLater() {
      const charter = new Charter();
      charter.failure = (path) => (path === FACTS ? DOWN : undefined);
      const view = await open(charter);
      charter.failure = () => undefined;
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Try again')!.click();
      await view.settle();
      charter.revisions['extra'] = 'two';
      return view;
    }

    it('goes on, also after the next change', async () => {
      const { charter, press, expectWentOn } = await readLater();
      expect(await press()).toEqual([from(2), FACTS]);
      expectWentOn(rows('one', 4));
      charter.revisions['extra'] = 'three';
      expect(await press()).toEqual([from(4), FACTS]);
      expectWentOn(rows('one', 6));
    });

    it('goes on once the question about its revision is answered', async () => {
      const { charter, press, ids, labels, expectWentOn } = await readLater();
      charter.failure = (path) => (path === FACTS ? DOWN : undefined);
      await press();
      expect(ids()).toEqual(rows('one', 2));
      expect(labels()).toEqual(['Try again']);
      charter.failure = () => undefined;
      expect(await press()).toEqual([from(2), FACTS]);
      expectWentOn(rows('one', 4));
    });
  });

  it('goes on when its revision could not be found out, as long as nothing changed', async () => {
    const charter = new Charter();
    charter.failure = (path) => (path === FACTS ? DOWN : undefined);
    const { press, expectWentOn } = await open(charter);
    expect(await press()).toEqual([from(2)]);
    expectWentOn(rows('one', 4));
  });

  it('is not asked about for a page that another choice has overtaken', async () => {
    const { charter, press, letThrough, choose, expectWentOn } = await open();
    charter.slow = (path) => path === from(2);
    await press();
    await choose('tactic');
    charter.revisions['extra'] = 'two';
    await letThrough(from(2));
    expect(charter.asked).toEqual([from(2), `${FIRST}?kind=tactic`]);
    expectWentOn(rows('one', 2));
  });

  it('stops with no more requests when the revision of its first page could not be found out', async () => {
    const charter = new Charter();
    charter.after = (path) => {
      if (path === FACTS && charter.revisions['extra'] === 'one') charter.revisions['extra'] = 'two';
      if (path === FIRST) charter.revisions['extra'] = 'three';
    };
    const { press, expectStopped } = await open(charter);
    expect(await press()).toEqual([from(2)]);
    expectStopped(rows('one', 2));
  });

  it('is not asked about again for another kind while nothing has changed since', async () => {
    const charter = new Charter();
    charter.after = (path) => {
      if (path === FACTS && charter.revisions['extra'] === 'one') charter.revisions['extra'] = 'two';
    };
    const { press, choose } = await open(charter);
    expect(charter.asked.filter((path) => path === FACTS)).toHaveLength(2);
    charter.asked = [];
    await choose('tactic');
    expect(charter.asked).toEqual([`${FIRST}?kind=tactic`]);

    charter.revisions['extra'] = 'four';
    expect((await press()).filter((path) => path === FACTS)).toHaveLength(1);
    charter.asked = [];
    await choose('directive');
    expect(charter.asked).toEqual([`${FIRST}?kind=directive`]);
  });

  it('is not asked about when it fits in one page and nothing changed since the facts, without fingerprints', async () => {
    const charter = new Charter();
    charter.count = 2;
    charter.unmarked = () => true;
    const { ids } = await open(charter);
    expect(ids()).toEqual(rows('one', 2));
    expect(charter.asked.filter((path) => path === FACTS)).toHaveLength(1);
  });
});

describe('The word that a pack may have changed', () => {
  it('goes when another kind is chosen', async () => {
    const { charter, below, press, choose, ids, labels } = await open();
    charter.revisions['foundation'] = 'two';
    await press();
    await choose('tactic');
    expect(ids()).toEqual(rows('two', 2));
    expect(below().textContent).not.toContain(CHANGED);
    expect(labels()).toEqual(['Load more']);
    await press();
    expect(ids()).toEqual(rows('two', 4));
  });
});
