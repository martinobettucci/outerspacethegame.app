/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { describe, expect, it } from 'vitest';

import {
  SHORT_CODE_MAX_LENGTH,
  describeHoldings,
  type Holding,
  type HoldingKind,
  type HoldingLanguage,
  type HoldingReason,
  type KnownCode,
} from './receiptNames.js';

const LANGUAGES: readonly HoldingLanguage[] = ['en', 'fr'];

// A record, so that the compiler reports any reason missing from the tests.
const REASON_SET: Readonly<Record<HoldingReason, true>> = {
  account: true,
  age: true,
  material: true,
  noWarehouse: true,
  displayed: true,
  locked: true,
  combat: true,
  listed: true,
  guest: true,
  occupied: true,
  relocating: true,
  rules: true,
  title: true,
  noAccess: true,
  unavailable: true,
};
const REASONS = Object.keys(REASON_SET);

const BLUEPRINT_A = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const BLUEPRINT_B = '3fa85f64-5717-4562-b3fc-2c963f66b1c2';
const OTHER = 'c41e7a90-1b2c-4d3e-9f40-5a6b7c8d9e0f';

function holding(id: string, overrides: Partial<Holding> = {}): Holding {
  return {
    id,
    key: 'blueprint.foundry',
    kind: 'article',
    label: 'Foundry blueprint',
    location: 'Port Azure',
    disposition: 'ready',
    ...overrides,
  };
}

function codesById(rows: readonly KnownCode[]): Record<string, string> {
  return Object.fromEntries(rows.map((row) => [row.id, row.shortCode]));
}

function codesOf(ids: readonly string[], previous?: readonly KnownCode[]): string[] {
  const assets = ids.map((id) => holding(id));
  return describeHoldings(assets, 'en', previous).map((row) => row.shortCode);
}

/** Written separately from the module so that the two can disagree. */
function blurred(code: string): string {
  return code
    .replace(/[DOQ]/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/Z/g, '2')
    .replace(/S/g, '5')
    .replace(/G/g, '6')
    .replace(/B/g, '8');
}

function expectUsableCodes(codes: readonly string[]): void {
  expect(new Set(codes.map(blurred)).size).toBe(codes.length);
  for (const code of codes) {
    expect(code.length).toBeGreaterThan(0);
    expect(code.length).toBeLessThanOrEqual(SHORT_CODE_MAX_LENGTH);
  }
}

/** Repeatable pseudo-random UUIDs, so that a failure can be replayed. */
function unrelatedIds(count: number, seed: number): string[] {
  let state = seed >>> 0;
  const nextHex = (): string => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0).toString(16).padStart(8, '0');
  };
  return Array.from({ length: count }, () => {
    const hex = nextHex() + nextHex() + nextHex() + nextHex();
    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      `4${hex.slice(13, 16)}`,
      `8${hex.slice(17, 20)}`,
      hex.slice(20, 32),
    ].join('-');
  });
}

/** Alike at both ends: only the middle, which no code shows, differs. */
function twinIds(count: number): string[] {
  return Array.from({ length: count }, (_, index) => {
    const middle = index.toString(16).padStart(4, '0');
    return `aaaaaaaa-${middle}-4000-8000-aaaaaaaaaaaa`;
  });
}

describe('short codes', () => {
  it('uses the shortest start that singles out an id', () => {
    expect(codesOf([BLUEPRINT_A, OTHER])).toEqual(['3FA8', 'C41E']);
    expect(
      codesOf(['3fa85a00-0000-4000-8000-000000000001', '3fa85c00-0000-4000-8000-000000000001']),
    ).toEqual(['3FA85A', '3FA85C']);
  });

  it('shows start and end when copies share their first eight characters', () => {
    expect(codesOf([BLUEPRINT_A, BLUEPRINT_B])).toEqual(['3FA8-AFA6', '3FA8-B1C2']);
  });

  it('does not depend on row order and leaves rows in the order received', () => {
    const ids = [BLUEPRINT_A, OTHER, BLUEPRINT_B, ...twinIds(5), ...unrelatedIds(20, 7)];
    const assets = ids.map((id) => holding(id));
    const reversed = [...assets].reverse();

    const forward = describeHoldings(assets, 'en');
    const backward = describeHoldings(reversed, 'en');

    expect(codesById(backward)).toEqual(codesById(forward));
    expect(backward.map((row) => row.id)).toEqual(reversed.map((asset) => asset.id));
  });

  it('gives the same codes in both languages', () => {
    const assets = [BLUEPRINT_A, BLUEPRINT_B, OTHER].map((id) => holding(id));
    expect(codesById(describeHoldings(assets, 'fr'))).toEqual(codesById(describeHoldings(assets, 'en')));
  });

  it('separates a thousand unrelated ids', () => {
    const ids = unrelatedIds(1000, 20_261_224);
    expect(new Set(ids).size).toBe(1000);
    expectUsableCodes(codesOf(ids));
  });

  it('separates ids that are alike at both ends', () => {
    const codes = codesOf(twinIds(1200));
    expectUsableCodes(codes);
    expect(codes.slice(0, 2)).toEqual(['AAAA/1', 'AAAA/2']);
  });

  it('does not rely on characters that look alike to tell codes apart', () => {
    expect(
      codesOf(['b0000000-0000-4000-8000-000000001111', '80000000-0000-4000-8000-000000002222']),
    ).toEqual(['B000-1111', '8000-2222']);
  });

  it('numbers ids whose visible parts differ only by look-alikes', () => {
    expect(
      codesOf(['b0000000-0000-4000-8000-000000001111', '80000000-0000-4000-8000-000000001111']),
    ).toEqual(['B000/2', '8000/1']);
  });

  it('shares a code between rows describing the same id', () => {
    const [first, second] = codesOf([BLUEPRINT_A, BLUEPRINT_A]);
    expect(first).toBe('3FA8');
    expect(second).toBe(first);
  });

  it('still separates malformed ids', () => {
    expectUsableCodes(codesOf(['', '-', 'a', 'A', 'ab', BLUEPRINT_A]));
  });
});

describe('codes over time', () => {
  it('leaves unrelated rows alone after a deletion', () => {
    const before = codesOf([BLUEPRINT_A, OTHER]);
    expect(codesOf([OTHER])).toEqual(before.slice(1));
  });

  it('keeps every surviving code when given the previous result', () => {
    const assets = [BLUEPRINT_A, BLUEPRINT_B, OTHER, ...twinIds(6)].map((id) => holding(id));
    const before = describeHoldings(assets, 'en');
    const kept = before.filter((_, index) => index % 2 === 1);

    const after = describeHoldings(kept, 'en', before);

    expect(codesById(after)).toEqual(codesById(kept));
  });

  it('keeps known codes and gives newcomers free ones', () => {
    const twins = twinIds(4);
    const before = describeHoldings(
      [...twins.slice(1), BLUEPRINT_A].map((id) => holding(id)),
      'en',
    );
    const after = describeHoldings(
      [...twins, BLUEPRINT_A, BLUEPRINT_B].map((id) => holding(id)),
      'en',
      before,
    );

    expect(codesById(after)).toMatchObject(codesById(before));
    expectUsableCodes(after.map((row) => row.shortCode));
  });

  it('repairs previous codes that are empty, too long or repeated', () => {
    const codes = codesOf(
      [BLUEPRINT_A, BLUEPRINT_B, OTHER],
      [
        { id: BLUEPRINT_A, shortCode: 'SAME' },
        { id: BLUEPRINT_B, shortCode: 'SAME' },
        { id: OTHER, shortCode: 'FAR-TOO-LONG' },
      ],
    );
    expectUsableCodes(codes);
    expect(codes).toEqual(['SAME', '3FA8-B1C2', 'C41E']);
  });
});

describe('localized text', () => {
  it('names each kind without jargon', () => {
    const kinds: readonly HoldingKind[] = ['world', 'ship', 'unit', 'npc', 'article', 'card'];
    const assets = kinds.map((kind, index) => holding(`${index}${OTHER.slice(1)}`, { kind }));

    expect(describeHoldings(assets, 'en').map((row) => row.typeName)).toEqual([
      'World',
      'Ship',
      'Unit',
      'Character',
      'Item',
      'Card',
    ]);
    expect(describeHoldings(assets, 'fr').map((row) => row.typeName)).toEqual([
      'Monde',
      'Vaisseau',
      'Unité',
      'Personnage',
      'Objet',
      'Carte',
    ]);
  });

  it('writes accented French with its own typography', () => {
    const [title, access, warehouse] = describeHoldings(
      [
        holding(BLUEPRINT_A, { disposition: 'denied', reason: 'title' }),
        holding(BLUEPRINT_B, { disposition: 'locked', reason: 'noAccess' }),
        holding(OTHER, { disposition: 'denied', reason: 'noWarehouse' }),
      ],
      'fr',
    );
    expect(title?.statusText).toBe('Refus\u00A0: titre de propriété non établi');
    expect(access?.statusText).toBe('En attente\u00A0: accès non accordé');
    expect(warehouse?.statusText).toBe('Refus\u00A0: aucun entrepôt ne peut l’accueillir');
  });

  it.each(LANGUAGES)('explains every reason distinctly and without figures (%s)', (language) => {
    const texts = REASONS.map((reason) => {
      const [row] = describeHoldings([holding(OTHER, { disposition: 'denied', reason })], language);
      return row?.statusText ?? '';
    });
    expect(new Set(texts).size).toBe(REASONS.length);
    for (const text of texts) {
      expect(text).toMatch(/: \S/);
      expect(text).not.toMatch(/\d/);
    }
  });

  it('never shows an unknown reason', () => {
    for (const reason of ['constructor', 'toString', '__proto__', 'E_CUSTODY', '']) {
      const [row] = describeHoldings([holding(OTHER, { disposition: 'locked', reason })], 'en');
      expect(row?.statusText).toBe('On hold');
    }
  });

  it('ignores a leftover reason on a ready holding', () => {
    const [row] = describeHoldings([holding(OTHER, { reason: 'combat' })], 'fr');
    expect(row?.statusText).toBe('Disponible pour un transfert');
  });
});

describe('display names', () => {
  it('joins label and location without revealing identities', () => {
    const [row] = describeHoldings(
      [holding(BLUEPRINT_A, { label: ' Étoile d’Orée ', location: 'Écluse Nord' })],
      'fr',
    );
    expect(row?.displayName).toBe('Étoile d’Orée — Écluse Nord');
    expect(row?.displayName).not.toContain(row?.id);
    expect(row?.displayName).not.toContain(row?.key);
    expect(row?.displayName).not.toContain(row?.shortCode);
  });

  it('copes with blank or repeated parts', () => {
    const rows = describeHoldings(
      [
        holding(BLUEPRINT_A, { kind: 'ship', label: ' ' }),
        holding(BLUEPRINT_B, { location: '' }),
        holding(OTHER, { kind: 'world', label: 'Orée', location: 'Orée' }),
      ],
      'fr',
    );
    expect(rows.map((row) => row.displayName)).toEqual([
      'Vaisseau — Port Azure',
      'Foundry blueprint',
      'Orée',
    ]);
  });
});

describe('inputs and sorting', () => {
  it('accepts a frozen readonly list and keeps extra fields typed', () => {
    const assets = Object.freeze([
      Object.freeze({ ...holding(BLUEPRINT_A), quantity: 3 }),
      Object.freeze({ ...holding(OTHER), quantity: 1 }),
    ]);
    const quantities: readonly number[] = describeHoldings(assets, 'en').map((row) => row.quantity);

    expect(quantities).toEqual([3, 1]);
    expect(assets[0]).not.toHaveProperty('shortCode');
  });

  it('lets callers sort a copy of the result without changing any code', () => {
    const labels: readonly string[] = ['Zénith', 'Éclat', 'Abri'];
    const ids: readonly string[] = [BLUEPRINT_A, BLUEPRINT_B, OTHER];
    const rows = describeHoldings(
      ids.map((id, index) => holding(id, { label: labels[index] ?? '' })),
      'fr',
    );
    const collator = new Intl.Collator('fr');
    const sorted = [...rows].sort((a, b) => collator.compare(a.displayName, b.displayName));

    expect(sorted.map((row) => row.label)).toEqual(['Abri', 'Éclat', 'Zénith']);
    expect(rows.map((row) => row.label)).toEqual(labels);
    expect(codesById(describeHoldings(sorted, 'fr'))).toEqual(codesById(rows));
  });

  it('returns an empty list for an empty list', () => {
    expect(describeHoldings([], 'fr')).toEqual([]);
  });
});
