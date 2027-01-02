/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/BALANCE_LOG.md Round 44 */
/** @verifies docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/BALANCE_LOG.md Round 44 | docs/OBSERVATORY.md §2 */
/**
 * Balance Round 44: when the regulator of purchased worlds starts, how far it
 * goes and when it stops. The worlds sold, the mines, the refinery recipe and
 * the regulator are those of the game. The stocks of the residents come from
 * four measured openings (Round 43 script, indices 0, 3, 6 and 9).
 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, CLIMATE_CRYSTAL, DEPOSIT_WINDOW_DAYS, RECIPES } from '@atg/shared';
import { rollCharterPlanet } from '../../src/gen/rolls.js';
import { regulate, type Regulation } from '../../src/observatory/worldRegulator.js';

const DAY = 86_400_000;
/** Mean of the four openings, every five game days: cells, then residents. */
const OPENING: readonly (readonly [number, number])[] = [
  [2.4, 700], [2.3, 669], [2.3, 648], [2.2, 640], [43.4, 610], [71.8, 586], [59.5, 566], [59.4, 551], [36.9, 544],
  [4.3, 538],
];
/** The stock of a world that has a refinery and has not left yet. */
const SETTLED = OPENING[7]!;
const FIRST_CELLS_DAY = 20;

interface Day {
  readonly day: number;
  readonly cells: number;
  readonly residents: number;
}
type Sold = { id: string; day: number; seed: string; percent: number; deposits: Record<string, number> };
type Line = { perDay: number; days: number };

const tonnes = (deposits: Record<string, number>) => Object.values(deposits).reduce((sum, t) => sum + t, 0);
const readings = (history: readonly Day[], sold: readonly Sold[], day: number): Regulation => {
  const at = (d: number) => {
    const found = history[d];
    return found ? { cells: found.cells, residents: found.residents, complete: true } : null;
  };
  return regulate({
    universe: 'round-44',
    from: (day - DEPOSIT_WINDOW_DAYS) * DAY,
    until: day * DAY,
    opening: at(day - DEPOSIT_WINDOW_DAYS),
    closing: at(day),
    seasoned: day >= 2 * DEPOSIT_WINDOW_DAYS,
    steady: true,
    sold: sold
      .filter((w) => w.day >= day - DEPOSIT_WINDOW_DAYS && w.day < day)
      .map(({ id, day: d, deposits }) => ({ id, at: d * DAY, deposits })),
  });
};

/** What one extractor and one mine of level 1 give to a refinery, until a vein is dry. */
const perDay = Math.min(
  BUILDINGS.crystal_extractor.batchesPerDayByLevel![0],
  BUILDINGS.mine.batchesPerDayByLevel![0],
  BUILDINGS.refinery.batchesPerDayByLevel![0],
);
function lifetimeCells(world: Sold): Line {
  const { climate } = rollCharterPlanet(world.seed, null).planet;
  const crystal = CLIMATE_CRYSTAL[climate];
  const recipe = Object.values(RECIPES).find((r) => r.outputs.fuel_cells && r.inputs[crystal])!;
  const batches = Math.min(
    ...Object.entries(recipe.inputs).map(([key, each]) => (world.deposits[key] ?? 0) / each!),
  );
  return { perDay: perDay * recipe.outputs.fuel_cells!, days: batches / perDay };
}

interface Outcome {
  first: number | null;
  back: number | null;
  lowest: number;
  highestGrowth: number;
  reducedWorlds: number;
  worlds: number;
  tonnes: number;
  whole: number;
  /** Cells that the sold worlds can make until their veins are dry. */
  cellsLeft: number;
  cellsWhole: number;
}
/** A thousand settled worlds whose own cells stay level, and one wave of sales. */
function wave(perSale: number, until: number, length = 400, homes = 1000): Outcome {
  const history: Day[] = [];
  const sold: (Sold & { line: Line })[] = [];
  const out: Outcome = {
    first: null, back: null, lowest: 100, highestGrowth: 0, reducedWorlds: 0, worlds: 0, tonnes: 0, whole: 0,
    cellsLeft: 0, cellsWhole: 0,
  };
  for (let day = 0; day <= length; day++) {
    let cells = SETTLED[0] * homes;
    for (const world of sold) {
      const { line } = world;
      cells += line.perDay * Math.min(line.days, Math.max(0, day - world.day - FIRST_CELLS_DAY));
    }
    history.push({ day, cells, residents: SETTLED[1] * homes });
    const now = readings(history, sold, day);
    if (now.growth !== null) out.highestGrowth = Math.max(out.highestGrowth, now.growth);
    if (now.percent < 100) {
      out.first ??= day;
      out.back = null;
    } else if (out.first !== null) out.back ??= day;
    out.lowest = Math.min(out.lowest, now.percent);
    if (day < 60 || day >= until) continue;
    for (let n = 0; n < perSale; n++) {
      const seed = `round-44:${day}:${n}`;
      const draw = (percent: number) =>
        Object.fromEntries(rollCharterPlanet(seed, null, percent).planet.deposits.map((d) => [d.resource, d.initialT]));
      const deposits = draw(now.percent);
      const world = { id: seed, seed, day, percent: now.percent, deposits };
      const full = { ...world, deposits: draw(100) };
      const line = lifetimeCells(world);
      const wholeLine = lifetimeCells(full);
      sold.push({ ...world, line });
      out.tonnes += tonnes(deposits);
      out.whole += tonnes(full.deposits);
      out.cellsLeft += line.perDay * line.days;
      out.cellsWhole += wholeLine.perDay * wholeLine.days;
    }
  }
  out.worlds = sold.length;
  out.reducedWorlds = sold.filter((w) => w.percent < 100).length;
  return out;
}

/** Players who arrive and follow the measured opening. One world is sold every ten days. */
function arrivals(perDayAt: (day: number) => number, length = 240): number[] {
  const at = (age: number) => {
    const n = Math.min(age / 5, OPENING.length - 1);
    const [a, b] = [OPENING[Math.floor(n)]!, OPENING[Math.ceil(n)]!];
    const part = n - Math.floor(n);
    return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part] as const;
  };
  const history: Day[] = [];
  const reducedOn: number[] = [];
  const sold: Sold[] = [];
  for (let day = 0; day <= length; day++) {
    let [cells, residents] = [0, 0];
    for (let born = 0; born <= day; born++) {
      const [c, r] = at(day - born);
      cells += perDayAt(born) * c;
      residents += perDayAt(born) * r;
    }
    history.push({ day, cells, residents });
    if (readings(history, sold, day).percent < 100) reducedOn.push(day);
    if (day % 10 === 0) sold.push({ id: 's' + day, seed: '', day, percent: 100, deposits: { ore: 1 } });
  }
  return reducedOn;
}

const summary = (o: Outcome) => [o.first, o.back, o.lowest, Math.round(o.highestGrowth), o.reducedWorlds, o.worlds];
const lost = (left: number, whole: number) => Math.round(1000 * (1 - left / whole)) / 10;

describe('Balance Round 44: the regulator of purchased worlds', () => {
  it('starts after the first cells of a wave, and stops when the last sale leaves the window', () => {
    // [first reduced day, first whole day after it, lowest share, highest growth, reduced worlds, worlds]
    expect(summary(wave(1, 120))).toEqual([null, null, 100, 14, 0, 60]);
    expect(summary(wave(3, 120))).toEqual([125, 150, 92, 31, 0, 180]);
    expect(summary(wave(5, 120))).toEqual([116, 150, 83, 46, 20, 300]);
    expect(summary(wave(10, 120))).toEqual([106, 150, 69, 74, 140, 600]);
  });

  it('returns to whole worlds under steady sales too, once the stock has caught up with them', () => {
    const three = wave(3, 400);
    const ten = wave(10, 400);
    expect(summary(three)).toEqual([125, 350, 87, 39, 675, 1020]);
    expect(summary(ten)).toEqual([106, 369, 69, 75, 2630, 3400]);
    expect([lost(three.tonnes, three.whole), lost(ten.tonnes, ten.whole)]).toEqual([5.4, 12.2]);
    expect([lost(three.cellsLeft, three.cellsWhole), lost(ten.cellsLeft, ten.cellsWhole)]).toEqual([5.6, 12.3]);
  });

  it('ignores steady arrivals, and mistakes a sudden tripling of them for an inflation', () => {
    expect(arrivals(() => 1)).toEqual([]);
    expect(arrivals((day) => Math.exp(0.03 * day))).toEqual([]);
    expect(arrivals((day) => (day === 0 ? 100 : 1))).toEqual([]);
    const tripled = arrivals((day) => (day < 120 ? 1 : 3));
    expect([tripled.length, tripled[0], tripled.at(-1)]).toEqual([24, 152, 175]);
  });
});
