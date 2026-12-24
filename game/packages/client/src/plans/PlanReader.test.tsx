/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  PlanReader,
  formatTons,
  planReaderCopy,
  readGate,
  readOnce,
  readerStatus,
  snapshotKey,
} from './PlanReader';
import type { PlanReaderProps, ReadRun } from './PlanReader';

const plan: PlanReaderProps = {
  language: 'en',
  design: 'mine',
  title: 'Deep mine',
  image: '/mine.webp',
  stock: 3,
  placement: [
    { label: 'Iron', tons: 1200 },
    { label: 'Silicon', tons: 0.125 },
  ],
  onRead: () => Promise.resolve(),
};

/** Renders with every kind of space normalized, including narrow French ones. */
const render = (overrides: Partial<PlanReaderProps> = {}): string =>
  renderToStaticMarkup(<PlanReader {...plan} {...overrides} />).replace(/\s/gu, ' ');

const plainSpaces = (text: string): string => text.replace(/\s/gu, ' ');

/** A promise settled by the test. */
function deferred() {
  let resolve: () => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

describe('PlanReader markup', () => {
  it('shows the held count, thumbnail, status and every exact cost', () => {
    const html = render();
    expect(html).toContain('<span>Plans held here</span> <strong>3</strong>');
    expect(html).toContain('src="/mine.webp"');
    expect(html).toContain('Ready to read.');
    expect(html).toContain('<dt>Iron</dt><dd>1,200 t</dd>');
    expect(html).toContain('<dt>Silicon</dt><dd>0.125 t</dd>');
    expect(html).toContain('Reading replaces the research bill. Place the building separately.');
  });

  it('starts on review, without any consuming control', () => {
    const html = render();
    expect(html).toContain('>Review plan</button>');
    expect(html).toContain('aria-disabled="false"');
    expect(html).not.toContain('Use one plan');
    expect(html).not.toContain('Cancel');
  });

  it('is fully rendered in French', () => {
    const html = render({ language: 'fr' });
    expect(html).toContain('Plans détenus ici');
    expect(html).toContain('Prêt à lire.');
    expect(html).toContain('Coût de pose d’un bâtiment');
    expect(html).toContain('<dd>1 200 t</dd>');
    expect(html).toContain('<dd>0,125 t</dd>');
    expect(html).toContain('>Examiner le plan</button>');
    expect(html).not.toContain('Review plan');
  });

  it('shows the supplied reason and disables review', () => {
    const html = render({ reason: 'Already known here' });
    expect(html).toContain('data-status="blocked"');
    expect(html).toContain('Already known here');
    expect(html).toContain('aria-disabled="true"');
  });

  it('distinguishes an empty stock from invalid data', () => {
    expect(render({ stock: 0 })).toContain('No plan held here.');
    const invalid = render({ stock: Number.NaN });
    expect(invalid).toContain('Plan data is incomplete.');
    expect(invalid).toContain('<strong>—</strong>');
  });

  it('omits the image element when no source is available', () => {
    expect(render({ image: ' ' })).not.toContain('<img');
  });

  it('escapes supplied text and never reads while rendering', () => {
    const onRead = vi.fn(() => Promise.resolve());
    const html = render({ title: '<b>Mine</b>', onRead });
    expect(html).toContain('&lt;b&gt;Mine&lt;/b&gt;');
    expect(onRead).not.toHaveBeenCalled();
  });
});

describe('formatTons', () => {
  it.each([
    [0, '0 t'],
    [0.1, '0.1 t'],
    [0.0000001, '0.0000001 t'],
    [1234567.89, '1,234,567.89 t'],
  ])('keeps %d exact', (tons, expected) => {
    expect(plainSpaces(formatTons(tons, 'en'))).toBe(expected);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('does not invent a value for %d', (tons) => {
    expect(formatTons(tons, 'fr')).toBe('—');
  });
});

describe('readGate', () => {
  it('opens for complete data with stock and no reason', () => {
    expect(readGate(plan)).toBeNull();
    expect(readGate({ ...plan, reason: '  ' })).toBeNull();
  });

  it.each<[string, Partial<PlanReaderProps>]>([
    ['a blank design', { design: ' ' }],
    ['a blank title', { title: '' }],
    ['a negative stock', { stock: -1 }],
    ['a fractional stock', { stock: 1.5 }],
    ['a missing cost', { placement: [] }],
    ['an unnamed material', { placement: [{ label: '', tons: 1 }] }],
    ['a non-finite cost', { placement: [{ label: 'Iron', tons: Number.NaN }] }],
  ])('rejects %s', (_case, overrides) => {
    expect(readGate({ ...plan, ...overrides })).toBe('invalid');
  });

  it('gives the supplied reason precedence over an empty stock', () => {
    expect(readGate({ ...plan, stock: 0, reason: 'Known' })).toBe('blocked');
    expect(readGate({ ...plan, stock: 0 })).toBe('empty');
  });
});

describe('snapshotKey', () => {
  it('is stable for equal content', () => {
    const copy = { ...plan, placement: plan.placement.map((cost) => ({ ...cost })) };
    expect(snapshotKey(copy)).toBe(snapshotKey(plan));
  });

  it.each<[string, Partial<PlanReaderProps>]>([
    ['design', { design: 'farm' }],
    ['stock', { stock: 2 }],
    ['cost', { placement: [{ label: 'Iron', tons: 1201 }] }],
  ])('changes with the %s', (_case, overrides) => {
    expect(snapshotKey({ ...plan, ...overrides })).not.toBe(snapshotKey(plan));
  });
});

describe('readerStatus', () => {
  it('asks for confirmation only when nothing prevents reading', () => {
    expect(readerStatus(null, undefined, false)).toBe('ready');
    expect(readerStatus(null, undefined, true)).toBe('confirming');
    expect(readerStatus('blocked', undefined, true)).toBe('blocked');
    expect(readerStatus('empty', undefined, true)).toBe('empty');
  });

  it('keeps pending and done above everything else', () => {
    expect(readerStatus(null, 'pending', true)).toBe('pending');
    expect(readerStatus('empty', 'done', false)).toBe('done');
  });

  it('allows another confirmation after a failure', () => {
    expect(readerStatus(null, 'failed', false)).toBe('failed');
    expect(readerStatus(null, 'failed', true)).toBe('confirming');
  });
});

describe('readOnce', () => {
  it('sends one request for a double activation, then stays locked', async () => {
    const request = deferred();
    const onRead = vi.fn((_design: string) => request.promise);
    const locks = new Set<string>();
    const reports: [string, ReadRun][] = [];
    const report = (design: string, run: ReadRun) => {
      reports.push([design, run]);
    };

    const first = readOnce(locks, 'mine', onRead, report);
    const second = readOnce(locks, 'mine', onRead, report);
    request.resolve();
    await Promise.all([first, second]);
    await readOnce(locks, 'mine', onRead, report);

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(onRead).toHaveBeenCalledWith('mine');
    expect(reports).toEqual([
      ['mine', 'pending'],
      ['mine', 'done'],
    ]);
  });

  it('attributes late results to the design that was sent', async () => {
    const mine = deferred();
    const farm = deferred();
    const runs = new Map<string, ReadRun>();
    const report = (design: string, run: ReadRun) => {
      runs.set(design, run);
    };
    const onRead = (design: string) => (design === 'mine' ? mine.promise : farm.promise);
    const locks = new Set<string>();

    const readingMine = readOnce(locks, 'mine', onRead, report);
    const readingFarm = readOnce(locks, 'farm', onRead, report);
    mine.reject(new Error('offline'));
    await readingMine;
    expect([...runs]).toEqual([
      ['mine', 'failed'],
      ['farm', 'pending'],
    ]);

    farm.resolve();
    await readingFarm;
    expect(runs.get('farm')).toBe('done');
    expect(runs.get('mine')).toBe('failed');
  });

  it('unlocks after a synchronous failure', async () => {
    const onRead = vi
      .fn<(design: string) => Promise<void>>()
      .mockImplementationOnce(() => {
        throw new Error('refused');
      })
      .mockResolvedValueOnce(undefined);
    const report = vi.fn<(design: string, run: ReadRun) => void>();
    const locks = new Set<string>();

    await readOnce(locks, 'mine', onRead, report);
    expect(report).toHaveBeenLastCalledWith('mine', 'failed');
    await readOnce(locks, 'mine', onRead, report);
    expect(report).toHaveBeenLastCalledWith('mine', 'done');
    expect(onRead).toHaveBeenCalledTimes(2);
  });
});

describe('confirmation copy', () => {
  it('states consumption, permanence and the remaining cost', () => {
    const english = planReaderCopy.en.consequence(2);
    expect(english).toContain('One plan is consumed (2 left)');
    expect(english).toContain('permanently');
    expect(english).toContain('still costs the full amount');

    const french = plainSpaces(planReaderCopy.fr.consequence(0));
    expect(french).toContain('Un plan est consommé (reste : aucun)');
    expect(french).toContain('définitivement');
    expect(french).toContain('coûte toujours la totalité');
  });
});
