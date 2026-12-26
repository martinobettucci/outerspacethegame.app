/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  ADVISED_DAYS,
  LANDFALL_COPY,
  OXYGEN_DAYS_REQUIRED,
  assessLandfall,
  assessStore,
  ceilTenth,
  describeNextStep,
  describeSettlers,
  describeShortfall,
  describeStore,
  floorTenth,
  formatDays,
  formatKg,
  gaugePercent,
  type LandfallInput,
  type NextStep,
  type OpenLandfall,
} from './landfallCheck';

const READY: LandfallInput = {
  climate: 'temperate',
  minimum: 20,
  present: 0,
  aboard: 20,
  waterKg: 1000,
  oxygenKg: 0,
  foodKg: 500,
  dayWaterKg: 200,
  dayOxygenKg: 0,
  dayFoodKg: 100,
  hasCivilian: true,
};

const HOSTILE: Partial<LandfallInput> = { climate: 'hot', oxygenKg: 50, dayOxygenKg: 50 };

function assessOpen(overrides: Partial<LandfallInput> = {}): OpenLandfall {
  const result = assessLandfall({ ...READY, ...overrides });
  if (result.phase !== 'open') throw new Error(`Expected an open checklist, got ${result.phase}`);
  return result;
}

/** Intl and the copy use no-break spaces; tests compare the words. */
function plain(text: string | null): string | null {
  return text === null ? null : text.replace(/[\u00a0\u202f]/g, ' ');
}

const IMPOSSIBLE = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1];

describe('phases', () => {
  it('is ready on a temperate world without any oxygen', () => {
    const result = assessOpen();
    expect(result.oxygen).toBeNull();
    expect(result.unmet).toEqual([]);
    expect(result.total).toBe(2);
    expect(result.next).toEqual({ kind: 'disembark', action: 'fleet' });
  });

  it('drops every instruction once the world is inhabited', () => {
    expect(assessLandfall({ ...READY, present: 1, aboard: 0, hasCivilian: false })).toEqual({
      phase: 'settled',
      residents: 1,
    });
  });

  it('counts residents to the nearest person, as every other screen does', () => {
    expect(assessLandfall({ ...READY, present: 343.7 })).toEqual({ phase: 'settled', residents: 344 });
    expect(assessLandfall({ ...READY, present: 0.7 }).phase).not.toBe('settled');
  });

  it('keeps a poison world orbital, even with contradictory residents', () => {
    expect(assessLandfall({ ...READY, climate: 'poison' })).toEqual({ phase: 'orbital-only' });
    expect(assessLandfall({ ...READY, climate: 'poison', present: 12 })).toEqual({
      phase: 'orbital-only',
    });
  });

  it.each(IMPOSSIBLE)('claims nothing when the resident count is %s', (present) => {
    expect(assessLandfall({ ...READY, present })).toEqual({ phase: 'unavailable' });
  });
});

describe('settlers', () => {
  it.each([
    [0, 'unmet', 20],
    [19, 'unmet', 1],
    [20, 'met', 0],
    [21, 'met', 0],
  ] as const)('%i aboard for a minimum of 20 is %s', (aboard, state, missing) => {
    expect(assessOpen({ aboard }).settlers).toEqual({ state, aboard, minimum: 20, missing });
  });

  it('never rounds a partial count up to the minimum', () => {
    expect(assessOpen({ aboard: 19.9 }).settlers).toMatchObject({ state: 'unmet', missing: 1 });
    expect(assessOpen({ minimum: 19.1, aboard: 19 }).settlers).toMatchObject({
      state: 'unmet',
      minimum: 20,
    });
  });

  it('still needs one person when the minimum is zero', () => {
    expect(assessOpen({ minimum: 0, aboard: 0 }).settlers).toMatchObject({
      state: 'unmet',
      missing: 1,
    });
    expect(assessOpen({ minimum: 0, aboard: 1 }).settlers.state).toBe('met');
  });

  it('does not count anyone without a landed transport', () => {
    const result = assessOpen({ hasCivilian: false, aboard: 40 });
    expect(result.settlers).toEqual({
      state: 'unknown',
      aboard: null,
      minimum: 20,
      missing: null,
    });
    expect(result.unmet).toEqual(['transport', 'settlers']);
  });

  it.each(IMPOSSIBLE)('treats a count of %s as unavailable, not zero', (aboard) => {
    const result = assessOpen({ aboard });
    expect(result.settlers).toMatchObject({ state: 'unknown', aboard: null });
    expect(result.next.kind).toBe('verify-settlers');
  });

  it.each(IMPOSSIBLE)('blocks when the minimum is %s', (minimum) => {
    const result = assessOpen({ minimum });
    expect(result.unmet).toEqual(['settlers']);
    expect(result.next).toEqual({ kind: 'verify-minimum', action: 'help' });
  });
});

describe('oxygen on hostile worlds', () => {
  it.each(['hot', 'cold'] as const)('requires one day on a %s world', (climate) => {
    const enough = assessOpen({ ...HOSTILE, climate });
    expect(enough.total).toBe(3);
    expect(enough.unmet).toEqual([]);

    const short = assessOpen({ ...HOSTILE, climate, oxygenKg: 49 });
    expect(short.unmet).toEqual(['oxygen']);
    expect(short.next).toEqual({ kind: 'deliver-oxygen', action: 'freight', shortKg: 1 });
  });

  it('reports an empty store as an honest zero', () => {
    expect(assessOpen({ ...HOSTILE, oxygenKg: 0 }).oxygen).toEqual({
      state: 'unmet',
      stockKg: 0,
      demandKg: 50,
      days: 0,
      targetDays: OXYGEN_DAYS_REQUIRED,
      shortKg: 50,
    });
  });

  it('cannot verify a reserve against a zero or missing demand', () => {
    for (const dayOxygenKg of [0, ...IMPOSSIBLE]) {
      const result = assessOpen({ ...HOSTILE, dayOxygenKg });
      expect(result.oxygen).toMatchObject({ state: 'unknown', stockKg: 50, days: null });
      expect(result.unmet).toEqual(['oxygen']);
      expect(result.next).toEqual({ kind: 'verify-oxygen', action: 'help' });
    }
  });
});

describe('one-day boundary', () => {
  const state = (stock: number, demand: number) => assessStore(stock, demand, OXYGEN_DAYS_REQUIRED).state;

  it('forgives floating-point noise in either operand', () => {
    expect(state(0.3, 0.1 + 0.2)).toBe('met');
    expect(state(0.1 + 0.2, 0.3)).toBe('met');
    const accumulated = Array.from({ length: 10 }, () => 0.1).reduce((sum, kg) => sum + kg, 0);
    expect(accumulated).toBeLessThan(1);
    expect(state(accumulated, 1)).toBe('met');
  });

  it('does not forgive a real shortage, however small', () => {
    expect(state(1 - 1e-6, 1)).toBe('unmet');
    const store = assessStore(199.99, 200, OXYGEN_DAYS_REQUIRED);
    expect(store).toMatchObject({ state: 'unmet', shortKg: 0.1 });
    expect(plain(formatDays(store.days, 'en'))).toBe('0.9 days');
  });

  it('never shows a full day beside an unmet state', () => {
    for (const stock of [0.9, 0.95, 0.99, 0.999999, 1 - 1e-8, 1 - 1e-9, 1 - 1e-10, 1, 1.01]) {
      const store = assessStore(stock, 1, OXYGEN_DAYS_REQUIRED);
      expect(floorTenth(store.days ?? Number.NaN) >= 1).toBe(store.state === 'met');
    }
  });

  it('states a shortfall that is enough once delivered', () => {
    for (const [stock, demand] of [
      [0, 33.33],
      [12.34, 33.33],
      [199.99, 200],
      [0.001, 0.007],
    ] as const) {
      const { shortKg } = assessStore(stock, demand, OXYGEN_DAYS_REQUIRED);
      expect(state(stock + (shortKg ?? 0), demand)).toBe('met');
    }
  });
});

describe('advised water and food', () => {
  it('never blocks, even when empty or unavailable', () => {
    for (const kg of [0, Number.NaN]) {
      const result = assessOpen({ waterKg: kg, foodKg: kg });
      expect(result.unmet).toEqual([]);
      expect(result.next.kind).toBe('disembark');
    }
  });

  it('distinguishes an empty store from a missing reading', () => {
    expect(assessOpen({ waterKg: 0 }).water).toMatchObject({ state: 'unmet', days: 0 });
    expect(assessOpen({ waterKg: Number.NaN }).water).toMatchObject({
      state: 'unknown',
      stockKg: null,
      days: null,
      shortKg: null,
    });
  });

  it('compares with five days and states the gap', () => {
    const { water, food } = assessOpen({ waterKg: 640, foodKg: 500 });
    expect(water).toMatchObject({ days: 3.2, targetDays: ADVISED_DAYS, shortKg: 360 });
    expect(food).toMatchObject({ state: 'met', days: 5, shortKg: 0 });
    expect(assessOpen({ waterKg: 999 }).water.state).toBe('unmet');
  });
});

describe('next step order', () => {
  it('lands a transport first and still lists every unmet constraint', () => {
    const result = assessOpen({ ...HOSTILE, hasCivilian: false, aboard: 0, oxygenKg: 0 });
    expect(result.unmet).toEqual(['transport', 'settlers', 'oxygen']);
    expect(result.next).toEqual({ kind: 'land-transport', action: 'fleet', minimum: 20 });
  });

  it('completes the settlers before the oxygen', () => {
    const result = assessOpen({ ...HOSTILE, aboard: 12, oxygenKg: 0 });
    expect(result.next).toEqual({
      kind: 'board-settlers',
      action: 'fleet',
      minimum: 20,
      missing: 8,
    });
  });

  it('prefers a feasible delivery to an unverifiable count', () => {
    const result = assessOpen({ ...HOSTILE, aboard: Number.NaN, oxygenKg: 0 });
    expect(result.next.kind).toBe('deliver-oxygen');
  });
});

describe('rounding and formatting', () => {
  it('keeps exact tenths and rounds the rest in the prudent direction', () => {
    for (let tenths = 0; tenths <= 1000; tenths += 1) {
      expect(floorTenth(tenths / 10)).toBe(tenths / 10);
      expect(ceilTenth(tenths / 10)).toBe(tenths / 10);
    }
    expect(floorTenth(4.99)).toBe(4.9);
    expect(ceilTenth(33.33)).toBe(33.4);
  });

  it.each([
    [0, '0 days', '0 jour'],
    [0.04, 'under 0.1 days', 'moins de 0,1 jour'],
    [0.999, '0.9 days', '0,9 jour'],
    [1, '1 day', '1 jour'],
    [1.5, '1.5 days', '1,5 jour'],
    [2, '2 days', '2 jours'],
    [null, 'unavailable', 'indisponible'],
  ] as const)('formats %s days', (days, en, fr) => {
    expect(plain(formatDays(days, 'en'))).toBe(en);
    expect(plain(formatDays(days, 'fr'))).toBe(fr);
  });

  it('formats kilograms, without a negative zero', () => {
    expect(plain(formatKg(12400.55, 'en'))).toBe('12,400.5 kg');
    expect(plain(formatKg(12400.55, 'fr'))).toBe('12 400,5 kg');
    expect(plain(formatKg(assessStore(-0, 1, 1).stockKg, 'en'))).toBe('0 kg');
  });

  it('bounds the gauge and leaves it out when unknown', () => {
    expect(gaugePercent(assessStore(0, 10, 5))).toBe(0);
    expect(gaugePercent(assessStore(25, 10, 5))).toBe(50);
    expect(gaugePercent(assessStore(900, 10, 5))).toBe(100);
    expect(gaugePercent(assessStore(Number.NaN, 10, 5))).toBeNull();
  });
});

describe('translations', () => {
  const STEPS: readonly NextStep[] = [
    { kind: 'land-transport', action: 'fleet', minimum: 20 },
    { kind: 'land-transport', action: 'fleet', minimum: null },
    { kind: 'board-settlers', action: 'fleet', minimum: 20, missing: 8 },
    { kind: 'deliver-oxygen', action: 'freight', shortKg: 12.5 },
    { kind: 'verify-settlers', action: 'fleet' },
    { kind: 'verify-minimum', action: 'help' },
    { kind: 'verify-oxygen', action: 'help' },
    { kind: 'disembark', action: 'fleet' },
  ];

  it('words every step differently in each language, with no leaked value', () => {
    for (const step of STEPS) {
      const en = describeNextStep(step, 'en');
      const fr = describeNextStep(step, 'fr');
      expect(en).not.toBe(fr);
      expect(`${en} ${fr}`).not.toMatch(/null|undefined|NaN/);
    }
  });

  it('states the figures of actionable steps', () => {
    const oxygen: NextStep = { kind: 'deliver-oxygen', action: 'freight', shortKg: 12.5 };
    expect(plain(describeNextStep(oxygen, 'en'))).toBe(
      'Deliver at least 12.5 kg of oxygen to reach 1 day in store.',
    );
    expect(plain(describeNextStep(oxygen, 'fr'))).toBe(
      'Livrez au moins 12,5 kg d’oxygène pour atteindre 1 jour de réserve.',
    );
    const board: NextStep = { kind: 'board-settlers', action: 'fleet', minimum: 20, missing: 8 };
    expect(plain(describeNextStep(board, 'fr'))).toBe(
      'Portez le transport civil posé à 20k colons : il en manque 8k.',
    );
  });

  it('agrees in number', () => {
    expect(plain(LANDFALL_COPY.en.settlers(1))).toBe('At least 1k settlers aboard');
    expect(plain(LANDFALL_COPY.fr.settlers(2))).toBe('Au moins 2k colons à bord');
    expect(plain(LANDFALL_COPY.fr.progress(0, 3))).toBe('0 condition remplie sur 3');
    expect(plain(LANDFALL_COPY.fr.progress(2, 3))).toBe('2 conditions remplies sur 3');
    expect(plain(LANDFALL_COPY.en.settled(1))).toBe(
      '1k residents on the ground. The first landing is complete.',
    );
  });

  it('explains settler counts, including missing ones', () => {
    const short = assessOpen({ aboard: 12 }).settlers;
    expect(describeSettlers(short, true, 'en')).toBe('12k aboard, 8k more needed');
    expect(describeSettlers(short, true, 'fr')).toBe('12k à bord, il en manque 8k');
    const unread = assessOpen({ aboard: Number.NaN }).settlers;
    expect(describeSettlers(unread, true, 'en')).toBe('Count unavailable');
    expect(describeSettlers(unread, false, 'fr')).toContain('sans transport civil');
  });

  it('names the missing half of a store reading', () => {
    expect(plain(describeStore(assessStore(0, Number.NaN, 5), 'en'))).toBe(
      '0 kg in store, daily demand unavailable',
    );
    expect(plain(describeStore(assessStore(Number.NaN, 200, 5), 'fr'))).toBe(
      'réserve indisponible, 200 kg/jour',
    );
  });

  it('gives a shortfall only when there is one', () => {
    expect(plain(describeShortfall(assessStore(640, 200, 5), 'en'))).toBe('Add 360 kg to reach 5 days');
    expect(plain(describeShortfall(assessStore(640, 200, 5), 'fr'))).toBe(
      'Ajouter 360 kg pour atteindre 5 jours',
    );
    expect(describeShortfall(assessStore(1000, 200, 5), 'en')).toBeNull();
    expect(describeShortfall(assessStore(Number.NaN, 200, 5), 'en')).toBeNull();
  });
});
