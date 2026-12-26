/** @verifies docs/BACKLOG.md#O1-60 | docs/DESIGN_SYSTEM_APP.md §14.94 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  PlanReader,
  formatTons,
  readGate,
} from './PlanReader';
import type { PlanReaderProps } from './PlanReader';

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
  onReview: () => undefined,
};

/** Renders with every kind of space normalized, including narrow French ones. */
const render = (overrides: Partial<PlanReaderProps> = {}): string =>
  renderToStaticMarkup(<PlanReader {...plan} {...overrides} />).replace(/\s/gu, ' ');

const plainSpaces = (text: string): string => text.replace(/\s/gu, ' ');

describe('PlanReader markup', () => {
  it('shows the held count, thumbnail, status and every exact cost', () => {
    const html = render();
    expect(html).toContain('<span>Plans held here</span> <strong>3</strong>');
    expect(html).toContain('src="/mine.webp"');
    expect(html).toContain('Ready to read.');
    expect(html).toContain('<dt>Iron</dt><dd>1,200 T</dd>');
    expect(html).toContain('<dt>Silicon</dt><dd>0.125 T</dd>');
    expect(html).toContain('Reading replaces the research bill. Place the building separately.');
  });

  it('starts on review, without any consuming control', () => {
    const html = render();
    expect(html).toContain('>Review plan</button>');
    expect(html).toContain('aria-disabled="false"');
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it('is fully rendered in French', () => {
    const html = render({ language: 'fr' });
    expect(html).toContain('Plans détenus ici');
    expect(html).toContain('Prêt à lire.');
    expect(html).toContain('Coût de pose d’un bâtiment');
    expect(html).toContain('<dd>1 200 T</dd>');
    expect(html).toContain('<dd>0,125 T</dd>');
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

  it('escapes supplied text and never opens the review while rendering', () => {
    const onReview = vi.fn();
    const html = render({ title: '<b>Mine</b>', onReview });
    expect(html).toContain('&lt;b&gt;Mine&lt;/b&gt;');
    expect(onReview).not.toHaveBeenCalled();
  });
});

describe('formatTons', () => {
  it.each([
    [0, '0 T'],
    [0.1, '0.1 T'],
    [0.0000001, '0.0000001 T'],
    [1234567.89, '1,234,567.89 T'],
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
