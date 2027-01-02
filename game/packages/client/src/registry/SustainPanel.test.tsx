/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  SustainPanel,
  deriveSustain,
  formatDays,
  formatMass,
  formatResidents,
  pickTapeScale,
  tapeTicks,
} from './SustainPanel';
import type { SustainInput, SustainPanelProps } from './SustainPanel';

/** Water 3 days, rations 2.5 days, oxygen 0.9 / (0.1 + 0.1) = 4.5 days. */
const BASE: SustainInput = {
  hostile: true,
  waterT: 3,
  foodT: 1,
  oxygenT: 0.9,
  overheadT: 0.1,
  day: { waterT: 1, foodT: 0.4, oxygenT: 0.1 },
};

const NO_DEMAND = { waterT: 0, foodT: 0, oxygenT: 0 };
const UNREADABLE = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1];

function plainSpaces(value: string): string {
  return value.replace(/[\u00a0\u202f\s]+/g, ' ').trim();
}

function render(overrides: Partial<SustainPanelProps> = {}): string {
  const props: SustainPanelProps = { ...BASE, lang: 'en', residents: 40, ...overrides };
  return renderToStaticMarkup(<SustainPanel {...props} />);
}

function textOf(html: string): string {
  return plainSpaces(
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&'),
  );
}

function rowsOf(html: string): { water: string; food: string; oxygen: string } {
  const [water, food, oxygen, ...rest] = html.match(/<li[\s\S]*?<\/li>/g) ?? [];
  if (water === undefined || food === undefined || oxygen === undefined || rest.length > 0) {
    throw new Error('Expected exactly three rows');
  }
  return { water, food, oxygen };
}

describe('deriveSustain', () => {
  it('reports whole days and the limiting good', () => {
    const summary = deriveSustain(BASE);
    expect(summary.status).toBe('covered');
    expect(summary.fullDays).toBe(2);
    expect(summary.coverage).toBeCloseTo(2.5, 9);
    expect(summary.limiting).toEqual(['food']);
  });

  it('always lists water, food and oxygen in that order', () => {
    expect(deriveSustain(BASE).lines.map((line) => line.good)).toEqual(['water', 'food', 'oxygen']);
  });

  it('derives the shortfall to one day for each good', () => {
    const { lines, status, fullDays } = deriveSustain({ ...BASE, waterT: 0.25, foodT: 0 });
    const [water, food, oxygen] = lines;
    expect(status).toBe('short');
    expect(fullDays).toBe(0);
    expect(water).toMatchObject({ status: 'short', shortfallT: 0.75, fullDays: 0 });
    expect(food).toMatchObject({ status: 'short', shortfallT: 0.4, fullDays: 0 });
    expect(oxygen).toMatchObject({ status: 'covered', shortfallT: 0, fullDays: 4 });
  });

  it('adds the overhead once per day to oxygen on hostile worlds', () => {
    const [water, food, oxygen] = deriveSustain({ ...BASE, overheadT: 0.35 }).lines;
    expect(oxygen.needT).toBeCloseTo(0.45, 12);
    expect(oxygen.fullDays).toBe(2);
    expect(water.needT).toBe(1);
    expect(food.needT).toBe(0.4);
  });

  it('still requires oxygen when only the overhead consumes it', () => {
    const summary = deriveSustain({ ...BASE, oxygenT: 0.05, day: NO_DEMAND });
    expect(summary.limiting).toEqual(['oxygen']);
    expect(summary.lines[2].shortfallT).toBeCloseTo(0.05, 12);
  });

  it('ignores oxygen entirely when the air is breathable', () => {
    const summary = deriveSustain({ ...BASE, hostile: false, oxygenT: 0 });
    expect(summary.lines[2]).toMatchObject({
      status: 'breathable',
      needT: 0,
      shortfallT: 0,
      coverage: null,
      fullDays: null,
    });
    expect(summary.limiting).toEqual(['food']);
    expect(summary.fullDays).toBe(2);
  });

  it('ignores unreadable oxygen demand and overhead when the air is breathable', () => {
    const summary = deriveSustain({
      ...BASE,
      hostile: false,
      overheadT: Number.NaN,
      day: { ...BASE.day, oxygenT: Number.NaN },
    });
    expect(summary.status).toBe('covered');
    expect(summary.fullDays).toBe(2);
  });

  it('ignores goods without demand, even with an empty stock', () => {
    const summary = deriveSustain({
      ...BASE,
      foodT: 0,
      day: { ...BASE.day, foodT: 0 },
    });
    expect(summary.lines[1]).toMatchObject({ status: 'idle', shortfallT: 0, fullDays: null });
    expect(summary.limiting).toEqual(['water']);
    expect(summary.fullDays).toBe(3);
  });

  it('is idle when nothing at all is consumed', () => {
    expect(deriveSustain({ ...BASE, overheadT: 0, day: NO_DEMAND })).toMatchObject({
      status: 'idle',
      fullDays: null,
      coverage: null,
      limiting: [],
    });
  });

  it('lists every tied limiting good', () => {
    const summary = deriveSustain({ ...BASE, waterT: 0, foodT: 0, oxygenT: 0 });
    expect(summary.limiting).toEqual(['water', 'food', 'oxygen']);
  });

  it('treats coverages separated by float noise only as tied', () => {
    const summary = deriveSustain({
      ...BASE,
      hostile: false,
      waterT: 0.3,
      foodT: 3,
      day: { waterT: 0.1, foodT: 1, oxygenT: 0 },
    });
    expect(summary.limiting).toEqual(['water', 'food']);
    expect(summary.fullDays).toBe(3);
  });

  describe('floating-point noise', () => {
    it.each([
      [0.3, 0.1, 3],
      [0.7, 0.1, 7],
      [0.3, 0.1 + 0.2, 1],
      [1.1 * 3, 1.1, 3],
      [2.999, 1, 2],
      [0.9999, 1, 0],
    ])('stock %d against a daily need of %d gives %d whole days', (stock, need, days) => {
      const [water] = deriveSustain({
        ...BASE,
        waterT: stock,
        day: { ...BASE.day, waterT: need },
      }).lines;
      expect(water.fullDays).toBe(days);
    });

    it('does not report a residual shortfall for an exactly loaded day', () => {
      const [water] = deriveSustain({
        ...BASE,
        waterT: 0.3,
        day: { ...BASE.day, waterT: 0.1 + 0.2 },
      }).lines;
      expect(water).toMatchObject({ status: 'covered', shortfallT: 0 });
    });

    it('reads a residual demand as no demand', () => {
      const [water] = deriveSustain({
        ...BASE,
        waterT: 0,
        day: { ...BASE.day, waterT: 0.1 + 0.2 - 0.3 },
      }).lines;
      expect(water.status).toBe('idle');
    });

    it('reads a residual negative stock as empty, not as unreadable', () => {
      const [water] = deriveSustain({ ...BASE, waterT: -1e-15 }).lines;
      expect(water).toMatchObject({ stockT: 0, stockReadable: true, shortfallT: 1 });
    });
  });

  describe('invalid inputs', () => {
    it.each(UNREADABLE)('counts an unreadable stock of %d as empty', (stock) => {
      const summary = deriveSustain({ ...BASE, waterT: stock });
      expect(summary.lines[0]).toMatchObject({
        stockT: 0,
        stockReadable: false,
        shortfallT: 1,
        status: 'short',
      });
      expect(summary.fullDays).toBe(0);
      expect(summary.limiting).toEqual(['water']);
    });

    it.each(UNREADABLE)('never promises days with an unreadable demand of %d', (need) => {
      const summary = deriveSustain({ ...BASE, day: { ...BASE.day, waterT: need } });
      expect(summary).toMatchObject({ status: 'unknown', fullDays: null, limiting: [] });
      expect(summary.lines[0]).toMatchObject({ status: 'unknown', needT: null, shortfallT: 0 });
    });

    it.each(UNREADABLE)('rejects an unreadable overhead of %d on hostile worlds', (overheadT) => {
      const summary = deriveSustain({ ...BASE, overheadT });
      expect(summary.status).toBe('unknown');
      expect(summary.lines[2].status).toBe('unknown');
    });

    it('keeps the shortfalls of readable goods next to an unreadable one', () => {
      const summary = deriveSustain({
        ...BASE,
        foodT: 0,
        day: { ...BASE.day, waterT: Number.NaN },
      });
      expect(summary.lines[1]).toMatchObject({ status: 'short', shortfallT: 0.4 });
    });

    it('stays finite with extreme magnitudes', () => {
      const [water] = deriveSustain({
        ...BASE,
        waterT: Number.MAX_VALUE,
        day: { ...BASE.day, waterT: 1e-8 },
      }).lines;
      expect(water.fullDays).toBe(Number.MAX_SAFE_INTEGER);
    });
  });

  it('does not mutate its input', () => {
    const input = Object.freeze({ ...BASE, day: Object.freeze({ ...BASE.day }) });
    expect(() => deriveSustain(input)).not.toThrow();
  });
});

describe('tape scale', () => {
  it.each([
    [null, 2],
    [0, 2],
    [0.99, 2],
    [2, 5],
    [4.9, 5],
    [5, 10],
    [12, 30],
    [30, 100],
    [5_000, 100],
    [Number.POSITIVE_INFINITY, 100],
  ])('covers %s days with a span of %d', (coverage, span) => {
    expect(pickTapeScale(coverage).span).toBe(span);
  });

  it('prints numerals inside the tape, leaving day one to its marker', () => {
    expect(tapeTicks({ span: 2, step: 1 })).toEqual([]);
    expect(tapeTicks({ span: 5, step: 1 })).toEqual([2, 3, 4]);
    expect(tapeTicks({ span: 30, step: 5 })).toEqual([5, 10, 15, 20, 25]);
  });
});

describe('formatMass', () => {
  it.each([
    [0, '0 kg'],
    [1e-12, '0 kg'],
    [0.0000004, '< 1 g'],
    [0.00085, '850 g'],
    [0.0125, '12.5 kg'],
    [0.34, '340 kg'],
    [1, '1 T'],
    [1.25, '1.25 T'],
    [12.34, '12.3 T'],
    [123.4, '123 T'],
    [1_234, '1,234 T'],
    [12_500, '12.5 kT'],
    [25_000_000, '25 MT'],
  ])('formats %d T as %s', (tonnes, expected) => {
    expect(plainSpaces(formatMass(tonnes, 'en'))).toBe(expected);
  });

  it('uses French separators', () => {
    expect(plainSpaces(formatMass(1.25, 'fr'))).toBe('1,25 T');
    expect(plainSpaces(formatMass(1_234, 'fr'))).toBe('1 234 T');
  });

  it('moves to the next unit when rounding reaches it', () => {
    expect(plainSpaces(formatMass(0.9996, 'en'))).toBe('1 T');
    expect(plainSpaces(formatMass(0.0009996, 'en'))).toBe('1 kg');
    expect(plainSpaces(formatMass(9_999.9, 'en'))).toBe('10 kT');
  });

  it('rounds deliveries up without inflating float noise', () => {
    expect(plainSpaces(formatMass(1.2301, 'en'))).toBe('1.23 T');
    expect(plainSpaces(formatMass(1.2301, 'en', 'up'))).toBe('1.24 T');
    expect(plainSpaces(formatMass(0.4 - 0.1, 'en', 'up'))).toBe('300 kg');
    expect(plainSpaces(formatMass(0.0000004, 'en', 'up'))).toBe('1 g');
  });

  it('keeps the number and its unit on one line', () => {
    expect(formatMass(1.25, 'en')).toBe('1.25\u00a0T');
  });

  it('bounds the length of absurd amounts', () => {
    expect(plainSpaces(formatMass(Number.MAX_VALUE, 'en'))).toBe('> 999,999 MT');
  });

  it.each(UNREADABLE)('shows a dash for %d', (value) => {
    expect(formatMass(value, 'en')).toBe('—');
  });
});

describe('formatDays', () => {
  it('follows the plural rules of each language', () => {
    expect([0, 1, 2].map((n) => plainSpaces(formatDays(n, 'en')))).toEqual(['0 days', '1 day', '2 days']);
    expect([0, 1, 2].map((n) => plainSpaces(formatDays(n, 'fr')))).toEqual([
      '0 jour',
      '1 jour',
      '2 jours',
    ]);
  });

  it('offers a short form', () => {
    expect(plainSpaces(formatDays(3, 'en', 'short'))).toBe('3 d');
    expect(plainSpaces(formatDays(3, 'fr', 'short'))).toBe('3 j');
  });

  it('rounds down, except for float noise', () => {
    expect(plainSpaces(formatDays(2.9, 'en'))).toBe('2 days');
    expect(plainSpaces(formatDays(2.9999999999999996, 'en'))).toBe('3 days');
  });

  it('caps very long durations', () => {
    expect(plainSpaces(formatDays(9_999, 'en'))).toBe('9,999 days');
    expect(plainSpaces(formatDays(10_000, 'en'))).toBe('9,999+ days');
  });

  it.each([null, ...UNREADABLE])('shows a dash for %s', (value) => {
    expect(formatDays(value, 'en')).toBe('—');
  });
});

describe('formatResidents', () => {
  it('counts residents in both languages', () => {
    expect(plainSpaces(formatResidents(1, 'en'))).toBe('1k residents');
    expect(plainSpaces(formatResidents(1, 'fr'))).toBe('1k résidents');
    expect(plainSpaces(formatResidents(0, 'en'))).toBe('0 residents');
    expect(plainSpaces(formatResidents(0, 'fr'))).toBe('0 résident');
    expect(plainSpaces(formatResidents(1_200, 'fr'))).toBe('1 200k résidents');
  });

  it('does not invent a count', () => {
    expect(plainSpaces(formatResidents(Number.NaN, 'en'))).toBe('— residents');
    expect(plainSpaces(formatResidents(-3, 'en'))).toBe('— residents');
  });
});

describe('SustainPanel', () => {
  it('shows stock, daily need and coverage for each good in English', () => {
    const { water, food, oxygen } = rowsOf(render());
    expect(textOf(water)).toContain('Water Available 3 T Need 1 T/d per day');
    expect(textOf(water)).toContain('Covered 3 d');
    expect(textOf(food)).toContain('Rations Available 1 T Need 400 kg/d per day');
    expect(textOf(oxygen)).toContain('O₂ Available 900 kg Need 200 kg/d per day');
  });

  it('shows the same panel in French', () => {
    const html = render({ lang: 'fr', foodT: 0.1 });
    const { water, food } = rowsOf(html);
    expect(html).toContain('lang="fr"');
    expect(textOf(html)).toContain('Réserves vitales 40k résidents Hostile');
    expect(textOf(water)).toContain('Eau Disponible 3 T Besoin 1 T/j par jour');
    expect(textOf(food)).toContain('À décharger pour un jour ▼ 300 kg');
    expect(textOf(html)).toContain('Limitant Rations Jours pleins 0 jour');
  });

  it('shows the limiting good and whole days', () => {
    expect(textOf(render())).toContain('Limiting Rations Full days 2 days');
  });

  it('marks only the goods to unload for one day', () => {
    const { water, food, oxygen } = rowsOf(render({ foodT: 0.1 }));
    expect(food).toContain('sust-row--short');
    expect(textOf(food)).toContain('To unload for one day ▼ 300 kg');
    expect(water).not.toContain('sust-order--short');
    expect(oxygen).not.toContain('sust-order--short');
  });

  it('draws the missing part between the stock and the one-day mark', () => {
    const { food } = rowsOf(render({ foodT: 0.1 }));
    expect(food).toContain('class="sust-band sust-band--day" style="width:12.5%"');
    expect(food).toContain('class="sust-gap" style="left:12.5%;width:37.5%"');
    expect(food).toContain('class="sust-daymark" style="left:50%"');
  });

  it('splits the tape between the first day and the rest', () => {
    const { food } = rowsOf(render());
    expect(food).toContain('class="sust-band sust-band--day" style="width:20%"');
    expect(food).toContain('class="sust-band sust-band--beyond" style="left:20%;width:30%"');
    expect(food).not.toContain('sust-gap');
  });

  it('flags a stock running past the end of the tape', () => {
    const { water, food } = rowsOf(render({ waterT: 60 }));
    expect(water).toContain('sust-more');
    expect(water).toContain('style="left:20%;width:80%"');
    expect(food).not.toContain('sust-more');
  });

  it('does not multiply the demand by the population', () => {
    const one = rowsOf(render({ residents: 1 }));
    const many = rowsOf(render({ residents: 9_999 }));
    expect(many).toEqual(one);
  });

  it('keeps a neutral oxygen row when the air is breathable', () => {
    const html = render({ hostile: false, oxygenT: 0 });
    const { oxygen } = rowsOf(html);
    expect(textOf(html)).toContain('Breathable');
    expect(oxygen).toContain('sust-row--breathable');
    expect(oxygen).toContain('sust-tape--off');
    expect(textOf(oxygen)).toBe('O₂ Available 0 kg Need — Open air —');
  });

  it('states that nothing limits an idle settlement', () => {
    const html = render({ residents: 0, overheadT: 0, day: NO_DEMAND });
    expect(html).toContain('sust-panel--idle');
    expect(textOf(html)).toContain('Limiting None Full days No limit');
    expect(textOf(rowsOf(html).water)).toContain('Need 0 kg/d per day No demand —');
  });

  it('announces an unreadable demand instead of a number of days', () => {
    const html = render({ day: { ...BASE.day, waterT: Number.NaN } });
    expect(html).toContain('sust-panel--unknown');
    expect(textOf(html)).toContain('Limiting Demand unreadable Full days —');
    expect(textOf(rowsOf(html).water)).toContain('Need — Bad reading —');
  });

  it('shows a dash for an unreadable stock and asks for the full day', () => {
    const { water } = rowsOf(render({ waterT: Number.NaN }));
    expect(textOf(water)).toContain('Available — Need 1 T');
    expect(textOf(water)).toContain('To unload for one day ▼ 1 T');
  });

  it('never leaks raw invalid numbers into the markup', () => {
    for (const value of UNREADABLE) {
      const html = render({
        residents: value,
        waterT: value,
        foodT: value,
        oxygenT: value,
        overheadT: value,
        day: { waterT: value, foodT: value, oxygenT: value },
      });
      expect(html).not.toMatch(/NaN|Infinity|undefined|null/);
    }
  });

  it('lists tied limiting goods', () => {
    expect(textOf(render({ waterT: 0, foodT: 0, oxygenT: 0 }))).toContain(
      'Limiting Water + Rations + O₂ Full days 0 days',
    );
  });

  it('names the region from its visible title', () => {
    const html = render();
    const id = /<section[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id ?? ''}">Vital reserves<`);
  });

  it('gives each instance its own title id', () => {
    const html = renderToStaticMarkup(
      <>
        <SustainPanel {...BASE} lang="en" residents={1} />
        <SustainPanel {...BASE} lang="fr" residents={2} />
      </>,
    );
    const ids = Array.from(html.matchAll(/aria-labelledby="([^"]+)"/g), (match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('hides the decorative tapes and keeps list semantics', () => {
    const html = render();
    expect(html.match(/class="sust-tape" aria-hidden="true"/g)).toHaveLength(3);
    expect(html).toContain('<ul class="sust-rows" role="list">');
  });

  it('uses only sust- class names', () => {
    const states = [
      render(),
      render({ foodT: 0 }),
      render({ hostile: false }),
      render({ overheadT: Number.NaN }),
    ];
    for (const html of states) {
      const names = Array.from(html.matchAll(/class="([^"]*)"/g)).flatMap((match) =>
        (match[1] ?? '').split(' '),
      );
      expect(names.length).toBeGreaterThan(0);
      expect(names.filter((name) => !name.startsWith('sust-'))).toEqual([]);
    }
  });
});
