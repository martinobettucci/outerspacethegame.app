/** @verifies docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  CharterDesk,
  GRADES,
  createSubmitLatch,
  followUpOrder,
  formatCents,
  formatOdds,
  gradeOdds,
  isGradeIncluded,
  quoteIssue,
  sameOrder,
} from './CharterDesk';
import type { CharterDeskProps, Order, Quote, ReceiptWorld } from './CharterDesk';

const STANDARD = { A: 1, B: 4, C: 15, D: 30, E: 30, F: 20 };

const openQuote: Quote = {
  simulated: true,
  currency: 'EUR',
  order: { worlds: 1, minimumGrade: null },
  baseCents: 499,
  surchargeCentsPerWorld: 0,
  totalCents: 499,
  originalWeights: STANDARD,
  offeredWeights: STANDARD,
  totalWeight: 100,
  depositPercent: 100,
};

const filteredQuote: Quote = {
  ...openQuote,
  order: { worlds: 5, minimumGrade: 'C' },
  baseCents: 2000,
  surchargeCentsPerWorld: 150,
  totalCents: 2750,
  offeredWeights: { A: 1, B: 4, C: 15, D: 0, E: 0, F: 0 },
  totalWeight: 20,
};

function render(overrides: Partial<CharterDeskProps> = {}): string {
  const props: CharterDeskProps = {
    language: 'en',
    quote: openQuote,
    busy: false,
    review: vi.fn(),
    commit: vi.fn(),
    cancel: vi.fn(),
    close: vi.fn(),
    approved: false,
    visit: vi.fn(),
    ...overrides,
  };
  return renderToStaticMarkup(<CharterDesk {...props} />);
}

/** Intl uses several kinds of non-breaking space. */
function plain(value: string): string {
  return value.replace(/[\u00a0\u2009\u202f]/g, ' ');
}

function textOf(html: string): string {
  return plain(html.replace(/<[^>]*>/g, ' '))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ');
}

function tags(html: string, name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
}

/** Opening tag of the button whose visible text contains the label. */
function buttonTag(html: string, label: string): string {
  const buttons = html.match(/<button\b[^>]*>.*?<\/button>/gs) ?? [];
  const found = buttons.find((button) => textOf(button).includes(label));
  if (found === undefined) throw new Error(`No button labelled "${label}"`);
  return found.slice(0, found.indexOf('>') + 1);
}

function worldRow(overrides: Partial<ReceiptWorld> = {}): ReceiptWorld {
  return { id: 'w-1', name: 'Aster', grade: 'B', distance: 12.345, ...overrides };
}

describe('amounts', () => {
  it.each([
    [0, '€0.00'],
    [1, '€0.01'],
    [99, '€0.99'],
    [100, '€1.00'],
    [123456, '€1,234.56'],
  ])('formats %i cents in English', (cents, expected) => {
    expect(formatCents(cents, 'en')).toBe(expected);
  });

  it('formats French amounts', () => {
    expect(plain(formatCents(123456, 'fr'))).toBe('1 234,56 €');
  });

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'never presents %s as a price',
    (cents) => {
      expect(formatCents(cents, 'en')).toBe('—');
    },
  );

  it('accepts exact totals and rejects a one cent gap either way', () => {
    expect(quoteIssue(openQuote)).toBeNull();
    expect(quoteIssue(filteredQuote)).toBeNull();
    expect(quoteIssue({ ...filteredQuote, totalCents: 2749 })).toBe('amount');
    expect(quoteIssue({ ...filteredQuote, totalCents: 2751 })).toBe('amount');
  });

  it('accepts a zero total', () => {
    expect(quoteIssue({ ...openQuote, baseCents: 0, totalCents: 0 })).toBeNull();
  });
});

describe('grades and odds', () => {
  it.each([
    [null, 'ABCDEF'],
    ['E', 'ABCDE'],
    ['D', 'ABCD'],
    ['C', 'ABC'],
  ] as const)('minimum %s keeps %s', (minimum, expected) => {
    expect(GRADES.filter((grade) => isGradeIncluded(grade, minimum)).join('')).toBe(expected);
  });

  it('rejects a quote that offers a grade just below the minimum', () => {
    const offeredWeights = { ...filteredQuote.offeredWeights, D: 1 };
    expect(quoteIssue({ ...filteredQuote, offeredWeights, totalWeight: 21 })).toBe('grade');
  });

  it('computes shares within each set of weights', () => {
    expect(gradeOdds(filteredQuote.offeredWeights, 'C')).toBe(0.75);
    expect(gradeOdds(filteredQuote.offeredWeights, 'D')).toBe(0);
    expect(gradeOdds(filteredQuote.originalWeights, 'C')).toBe(0.15);
  });

  it('gives no odds at all when a weight is missing or invalid', () => {
    expect(gradeOdds({ A: 1, B: 1 }, 'A')).toBeNull();
    expect(gradeOdds({ ...STANDARD, F: -1 }, 'A')).toBeNull();
    expect(gradeOdds({ A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 }, 'A')).toBeNull();
    expect(gradeOdds(undefined, 'A')).toBeNull();
  });

  it('accepts the offered or the original total weight, and nothing else', () => {
    expect(quoteIssue({ ...filteredQuote, totalWeight: 20 })).toBeNull();
    expect(quoteIssue({ ...filteredQuote, totalWeight: 100 })).toBeNull();
    expect(quoteIssue({ ...filteredQuote, totalWeight: 50 })).toBe('odds');
    expect(quoteIssue({ ...filteredQuote, totalWeight: Number.NaN })).toBe('odds');
  });

  it('never rounds a possible grade to 0% or an uncertain one to 100%', () => {
    expect(formatOdds(0, 'en')).toBe('0%');
    expect(formatOdds(0.00001, 'en')).toBe('<0.01%');
    expect(formatOdds(0.0001, 'en')).toBe('0.01%');
    expect(formatOdds(1 / 3, 'en')).toBe('33.33%');
    expect(formatOdds(0.99999, 'en')).toBe('>99.99%');
    expect(formatOdds(1, 'en')).toBe('100%');
    expect(plain(formatOdds(0.125, 'fr'))).toBe('12,50 %');
    expect(formatOdds(null, 'en')).toBe('—');
  });

  it('rejects a quote that is not marked as simulated', () => {
    const real = { ...openQuote, simulated: false } as unknown as Quote;
    expect(quoteIssue(real)).toBe('nature');
  });
});

describe('selection follow-up', () => {
  const one: Order = { worlds: 1, minimumGrade: null };
  const five: Order = { worlds: 5, minimumGrade: null };
  const fiveC: Order = { worlds: 5, minimumGrade: 'C' };

  it('compares orders by value', () => {
    expect(sameOrder(five, { ...five })).toBe(true);
    expect(sameOrder(five, fiveC)).toBe(false);
    expect(sameOrder(one, five)).toBe(false);
  });

  it('requests a newer selection after an older quote arrives', () => {
    expect(followUpOrder(fiveC, five, five)).toEqual(fiveC);
  });

  it('does not repeat a request that failed', () => {
    expect(followUpOrder(five, five, one)).toBeNull();
  });

  it('never sends the quoted order, which would reserve it', () => {
    expect(followUpOrder(one, five, one)).toBeNull();
    expect(followUpOrder(null, five, one)).toBeNull();
  });
});

describe('duplicate submission guard', () => {
  it('runs one action until released', () => {
    const latch = createSubmitLatch();
    const commit = vi.fn();
    expect(latch.run(commit)).toBe(true);
    expect(latch.run(commit)).toBe(false);
    expect(latch.run(commit)).toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);

    latch.release();
    expect(latch.run(commit)).toBe(true);
    expect(commit).toHaveBeenCalledTimes(2);
  });

  it('blocks a second click fired from inside the first', () => {
    const latch = createSubmitLatch();
    const inner = vi.fn();
    latch.run(() => {
      latch.run(inner);
    });
    expect(inner).not.toHaveBeenCalled();
  });

  it('reopens when the action throws', () => {
    const latch = createSubmitLatch();
    expect(() =>
      latch.run(() => {
        throw new Error('host failure');
      }),
    ).toThrow('host failure');
    expect(latch.held()).toBe(false);
  });
});

describe('preview screen', () => {
  it('shows prices from the quote and checks the quoted order', () => {
    const html = render({ quote: filteredQuote });
    const text = textOf(html);
    expect(text).toContain('€20.00');
    expect(text).toContain('€1.50 × 5');
    expect(text).toContain('€27.50');

    const radios = tags(html, 'input');
    expect(radios).toHaveLength(6);
    const checked = radios.filter((radio) => radio.includes('checked=""'));
    expect(checked).toHaveLength(2);
    expect(checked[0]).toContain('value="5"');
    expect(checked[1]).toContain('value="C"');
  });

  it('exposes one labelled meter per grade', () => {
    const html = render({ quote: filteredQuote });
    const meters = tags(html, 'span').filter((tag) => tag.includes('role="meter"'));
    expect(meters).toHaveLength(6);
    expect(meters[2]).toContain('aria-label="Odds of grade C"');
    expect(meters[2]).toContain('aria-valuenow="75"');
    expect(meters[2]).toContain('aria-valuetext="75.00%, standard 15.00%"');
    expect(meters[3]).toContain('aria-valuenow="0"');
    expect(meters[3]).toContain('excluded by the minimum grade');
  });

  it('offers reservation but no confirmation', () => {
    const text = textOf(render());
    expect(text).toContain('Reserve this quote');
    expect(text).not.toContain('Confirm simulated debit');
  });

  it('survives missing weights and says why the quote is unusable', () => {
    const quote = { ...openQuote, offeredWeights: { A: 1 } } as unknown as Quote;
    const html = render({ quote });
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('role="meter"');
    expect(textOf(html)).toContain('The odds in this quote are incomplete.');
  });
});

describe('the offer of a purchased world', () => {
  const reduced: Quote = { ...filteredQuote, depositPercent: 80 };
  const sentence = {
    en: 'Every deposit of these worlds is lowered to 80% of normal.',
    fr: 'Chaque gisement de ces mondes est abaissé à 80 % de la normale.',
  };
  /** A size of world, its deposits or a range of tonnes, in either language. */
  const holds =
    /What each world holds|Ce que contient|Small world|Medium world|Large world|Petit monde|Monde moyen|Grand monde|\d\s*T\b|tonne|deposits per world|gisements par monde/i;

  it.each([
    ['en', false, reduced],
    ['en', true, reduced],
    ['fr', false, reduced],
    ['fr', true, reduced],
    ['en', false, openQuote],
    ['fr', true, openQuote],
  ] as const)('shows nothing that a world could hold (%s, reserved: %s)', (language, approved, quote) => {
    const html = render({ language, approved, quote });
    expect(textOf(html)).not.toMatch(holds);
  });

  it.each(['en', 'fr'] as const)('says in one sentence that the deposits are lowered (%s)', (language) => {
    for (const approved of [false, true]) {
      const text = textOf(render({ quote: reduced, approved, language }));
      expect(text.split(sentence[language])).toHaveLength(2);
    }
  });

  it.each(['en', 'fr'] as const)('says nothing of the deposits when nothing is lowered (%s)', (language) => {
    for (const approved of [false, true])
      expect(textOf(render({ approved, language }))).not.toMatch(/deposit|gisement/i);
  });

  it('leaves the sentence to the docket beside its switch when one is shown', () => {
    const html = render({ quote: reduced, approved: true, guard: <aside>Docket plate</aside> });
    expect(textOf(html)).toContain('Docket plate');
    expect(textOf(html)).not.toContain(sentence.en);
  });

  it.each([false, true])('shows the price, the number, the minimum and each odd (reserved: %s)', (approved) => {
    const text = textOf(render({ quote: filteredQuote, approved }));
    expect(text).toContain('5 worlds, C, B or A');
    expect(text).toContain('€27.50');
    expect(text).toContain('Odds by grade');
    for (const row of ['A 5.00% 1.00%', 'B 20.00% 4.00%', 'C 75.00% 15.00%', 'D 0% 30.00%', 'F 0% 20.00%'])
      expect(text).toContain(row);
  });

  it.each([undefined, 0, 49, 101, 80.5, Number.NaN])('refuses to sell with the share %s', (share) => {
    const broken = { ...openQuote, depositPercent: share as number };
    expect(quoteIssue(broken)).toBe('share');
    const html = render({ approved: true, quote: broken });
    expect(buttonTag(html, 'Confirm simulated debit')).toContain('aria-disabled="true"');
    expect(textOf(html)).toContain('The share of the deposits in this quote cannot be read.');
    expect(textOf(html)).not.toContain('NaN');
  });
});

describe('confirmation screen', () => {
  it('locks the order and offers cancel or confirm', () => {
    const html = render({ quote: filteredQuote, approved: true });
    expect(tags(html, 'input')).toHaveLength(0);
    expect(textOf(html)).toContain('5 worlds, C, B or A');
    expect(buttonTag(html, 'Cancel')).toContain('aria-disabled="false"');
    expect(buttonTag(html, 'Confirm simulated debit')).toContain('aria-disabled="false"');
  });

  it('blocks both actions while busy and keeps close available', () => {
    const html = render({ approved: true, busy: true });
    expect(buttonTag(html, 'Cancel')).toContain('aria-disabled="true"');
    expect(buttonTag(html, 'Confirm simulated debit')).toContain('aria-disabled="true"');
    const close = tags(html, 'button').find((tag) => tag.includes('Close the charter desk'));
    expect(close).toBeDefined();
    expect(close).not.toContain('disabled');
  });

  it('blocks confirmation, not cancellation, of an incoherent quote', () => {
    const html = render({ approved: true, quote: { ...filteredQuote, totalCents: 1 } });
    expect(buttonTag(html, 'Confirm simulated debit')).toContain('aria-disabled="true"');
    expect(buttonTag(html, 'Cancel')).toContain('aria-disabled="false"');
    expect(textOf(html)).toContain('The amounts in this quote do not add up.');
  });
});

describe('receipt screen', () => {
  it('lists awarded worlds without price, choice or confirmation', () => {
    const html = render({ approved: true, receipt: [worldRow()] });
    const text = textOf(html);
    expect(text).toContain('Aster');
    expect(text).toContain('Grade B, Distance 12.35');
    expect(html).toContain('aria-label="Visit Aster"');
    expect(text).not.toContain('€');
    expect(text).not.toContain('Confirm simulated debit');
    expect(tags(html, 'input')).toHaveLength(0);
  });

  it('handles incomplete rows, repeated ids and an empty list', () => {
    const bare = { id: '', name: ' ', distance: Number.NaN } as unknown as ReceiptWorld;
    const html = render({ receipt: [bare, worldRow(), worldRow()] });
    const text = textOf(html);
    expect(text).toContain('Unnamed world');
    expect(text).toContain('Grade not reported, Distance not reported');
    expect(text).not.toContain('NaN');
    const visits = tags(html, 'button').filter((tag) => tag.includes('aria-label="Visit '));
    expect(visits.map((tag) => tag.includes('aria-disabled="true"'))).toEqual([true, false, false]);

    expect(textOf(render({ receipt: [] }))).toContain('no world has been listed yet');
  });
});

describe('every screen', () => {
  const screens: [string, Partial<CharterDeskProps>][] = [
    ['preview', {}],
    ['confirmation', { approved: true }],
    ['receipt', { receipt: [worldRow()] }],
  ];

  it.each(screens)('%s carries the simulation notice in both languages', (_name, props) => {
    expect(textOf(render(props))).toContain('Simulation. No real money is charged.');
    const french = render({ ...props, language: 'fr' });
    expect(french).toContain('lang="fr"');
    expect(textOf(french)).toContain('Simulation. Aucun argent réel n’est débité.');
  });

  it.each(screens)('%s announces an escaped host error', (_name, props) => {
    const html = render({ ...props, error: 'Relay <offline>' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Relay &lt;offline&gt;');
  });
});
