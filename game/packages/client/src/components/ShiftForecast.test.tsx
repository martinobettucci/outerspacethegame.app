/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/MANUAL_PLAN.md §10.123 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** @verifies docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
import {
  BUILDINGS, draftShift, emptyResidents, GENERIC_MINE, settleShift, type IndustryState, type ShiftInput,
} from '@atg/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { ShiftForecast } from './ShiftForecast';

let screen: LiveScreen | null = null;
afterEach(async () => {
  await screen?.close();
  screen = null;
});

const smelter: IndustryState = { buildingId: 's', key: 'smelter', level: 1, recipe: 'steel_l',
  baseBatchesPerDay: BUILDINGS.smelter.batchesPerDayByLevel![0], workforce: 100, runPct: 100, staffedDays: 30 };
const shift = (vess = 0, posts = [smelter]): ShiftInput => ({
  world: { planetMultiplier: 1, population: 1_000, stocks: { ore: 900, carbon: 900 }, deposits: {},
    residents: { ...emptyResidents(), human: { children: 0, actives: 1_000 - vess, seniors: 0 },
      vess: { children: 0, actives: vess, seniors: 0 } } },
  posts, services: [], repairs: [], storageBaseT: 100_000, depotBonusT: 0,
  actives: 1_000, assigned: 100, attending: 0,
});
const open = async (order: { workforce: number; runPct: number }, more: Partial<Parameters<typeof ShiftForecast>[0]> = {}) => {
  screen = await mountScreen(<ShiftForecast shift={shift()} idle={[]} buildingId="s" order={order} {...more} />);
};
const rows = () => screen!.all('.shift-forecast tbody tr').map((tr) =>
  Array.from(tr.children).map((cell) => cell.textContent!.replace(/\s/gu, ' ')));
const said = () => screen!.all('.shift-forecast')[0]?.textContent!.replace(/\s/gu, ' ') ?? '';
/** The names of the columns, and one cell by its good and its column. */
const headers = () => screen!.all('.shift-forecast thead th').map((th) => th.textContent!);
const column = (good: string, name: string) => rows().find((r) => r[0]!.startsWith(good))?.[headers().indexOf(name)];
const perDay = (input: ShiftInput, resource: string, id?: string, made?: boolean) =>
  settleShift(input).rates.flows.filter((f) => f.resource === resource && (id === undefined || (f.source.kind === 'building' && f.source.id === id))
    && (made === undefined || f.made === made)).reduce((sum, f) => sum + f.tPerDay, 0);
const two = (n: number) => String(Math.round(n * 100) / 100);

describe('The forecast of a team (§14.140)', () => {
  it('sets what is made and used now beside what Apply will give', async () => {
    // Fifty is the best team of this world's smelter: the order raises the figures.
    await open({ workforce: 50, runPct: 100 });
    const next = draftShift(shift(), { buildingId: 's', workforce: 50, runPct: 100 });
    const steel = rows().find((r) => r[0]!.includes('Light steel'))!;
    expect(steel.slice(1, 3)).toEqual([two(perDay(shift(), 'steel_l')), two(perDay(next, 'steel_l'))]);
    const ore = rows().find((r) => r[0]!.includes('Ore'))!;
    expect(ore[0]).toContain('used');
    expect(ore.slice(1, 3)).toEqual([two(perDay(shift(), 'ore')), two(perDay(next, 'ore'))]);
    expect(steel[3]).toMatch(/^\+/);
  });

  it('previews the lost output and saved inputs of a new stop on any recipe', async () => {
    await open({ workforce: 100, runPct: 0 });
    for (const row of rows()) {
      expect(Number(row[1])).toBeGreaterThan(0);
      expect(row[2]).toBe('0');
      expect(row[3]).toBe('−' + row[1]);
    }
    expect(said()).toContain('After Apply');
  });

  it('says why a paused line gives nothing and what it would give', async () => {
    await open({ workforce: 100, runPct: 0 }, { shift: shift(0, [{ ...smelter, runPct: 0 }]) });
    expect(said()).toContain('Paused at 0%. At 100% it would give');
    const full = draftShift(shift(), { buildingId: 's', workforce: 100, runPct: 100 });
    expect(rows().find((r) => r[0]!.includes('Light steel'))!.at(-1)).toBe(two(perDay(full, 'steel_l')));
  });

  it('shows the zero of an empty order, with no staffed example beside it', async () => {
    await open({ workforce: 0, runPct: 100 }, { limit: 900 });
    expect(said()).toContain('No team · output zero');
    expect(said()).not.toContain('With a team of');
    expect(rows().find((r) => r[0]!.includes('Light steel'))![2]).toBe('0');
  });

  it('says what a building under works will give', async () => {
    await open({ workforce: 100, runPct: 100 }, { shift: shift(0, []), idle: [{ ...smelter, level: 2 }] });
    expect(said()).toContain('Under works. Once they end it will give');
  });

  it('names the limit the order meets', async () => {
    await open({ workforce: 10, runPct: 100 }, { limitWords: (key) => `limit:${key}` });
    expect(said()).toContain('limit:understaffed');
  });

  it('tells that a new team gives more once it has trained', async () => {
    await open({ workforce: 200, runPct: 100 }, { shift: shift(1_000) });
    expect(said()).toMatch(/new team .*train/i);
    await screen!.close();
    await open({ workforce: 200, runPct: 100 });
    expect(said()).not.toMatch(/new team/i);
  });

  it('shows nothing for a sealed world or a building outside the rule', async () => {
    await open({ workforce: 10, runPct: 100 }, { shift: null });
    expect(screen!.all('.shift-forecast')).toHaveLength(0);
    await screen!.close();
    await open({ workforce: 10, runPct: 100 }, { buildingId: 'x' });
    expect(screen!.all('.shift-forecast')).toHaveLength(0);
  });
});

describe('Taking the team away (O5.38)', () => {
  it('previews the actual zero on both sides of Apply, even if a better crew is available', async () => {
    await open({ workforce: 0, runPct: 100 }, { limit: 900 });
    expect(said()).toContain('No team · output zero');
    expect(said()).toContain('Assign');
    expect(rows().length).toBeGreaterThan(1);
    for (const row of rows()) {
      expect(Number(row[1])).toBeGreaterThan(0);
      expect(row[2]).toBe('0');
      expect(row[3]).toMatch(/^−/);
    }
  });

  it('explains how to reopen when there is no adult to assign', async () => {
    await open({ workforce: 0, runPct: 100 }, { limit: 0 });
    expect(said()).toContain('No team · output zero');
    expect(said()).toContain('settlers');
  });

  it('leaves the advice to the top of the panel when nobody works there already', async () => {
    await open({ workforce: 100, runPct: 100 }, { shift: { ...shift(), attending: 100 } });
    expect(said()).not.toContain('No team');
    // Nothing changes: one column is enough.
    for (const row of rows()) expect(row.slice(1)).toEqual(['0']);
  });
});

/** @verifies docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 */
describe('The forecast of a building that lacks a good (§14.216)', () => {
  // A level 1 farm of preserved food: 35 hands at 90 %, no sulfur in store and 1.81 T a day
  // arriving. The governance of this world makes the order worth 2.52 T a day.
  const farm: IndustryState = { buildingId: 'f', key: 'farm', level: 1, recipe: 'food_2',
    baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel![0], workforce: 35, runPct: 90, staffedDays: 30 };
  const mine: IndustryState = { buildingId: 'm', key: 'mine', level: 1, recipe: 'extract:sulfur',
    baseBatchesPerDay: BUILDINGS.mine.batchesPerDayByLevel![0], workforce: 50, runPct: 100, staffedDays: 30 };
  const starved = (): ShiftInput => {
    const base = shift(0, [farm, mine]);
    const input = { ...base, assigned: 85,
      world: { ...base.world, planetMultiplier: 0.28, stocks: { carbon: 900, water: 900 }, deposits: { sulfur: 900 } } };
    const given = perDay(input, 'sulfur', 'm', true);
    return { ...input, posts: [farm, { ...mine, baseBatchesPerDay: mine.baseBatchesPerDay * 1.81 / given }] };
  };
  /** The same farm with all the sulfur it could ask. */
  const supplied = (workforce: number, runPct: number) => {
    const input = draftShift(starved(), { buildingId: 'f', workforce, runPct });
    return { ...input, world: { ...input.world, stocks: { ...input.world.stocks, sulfur: 900 } } };
  };
  const forecast = (workforce: number, runPct: number) => <ShiftForecast shift={starved()} idle={[]} buildingId="f"
    order={{ workforce, runPct }} known="input:sulfur" shown limitWords={(key) => `limit:${key}`} />;

  it('reads the real case: 1.81 T a day now, 2.52 at this setting, before any change', async () => {
    screen = await mountScreen(forecast(35, 90));
    expect(perDay(starved(), 'sulfur', 'f', false)).toBeCloseTo(1.81);
    expect(column('Sulfur', 'At this setting')).toBe('2.52');
  });

  it.each([[35, 90], [30, 90], [35, 100]])('says what %i hands at %i %% are worth once supplied', async (workforce, runPct) => {
    expect(perDay(starved(), 'sulfur', 'f', false)).toBeCloseTo(1.81);
    screen = await mountScreen(forecast(workforce, runPct));
    // The lines of the farm already give today: the table has no column for it.
    expect(headers()).toEqual(['Good', 'At this setting']);
    const worth = supplied(workforce, runPct);
    for (const [name, good, made] of [['Sulfur', 'sulfur', false], ['Preserved food', 'food_2', true]] as const)
      expect(column(name, 'At this setting')).toBe(two(perDay(worth, good, 'f', made)));
    // The head already gives the reason.
    expect(said()).not.toContain('limit:');
  });

  it('keeps the table of a change for a setting that nothing holds', async () => {
    // Fifty hands are past the best team: they ask for less sulfur than arrives.
    screen = await mountScreen(forecast(50, 90));
    expect(headers()).toEqual(['Good', 'After Apply', 'Change']);
    await screen.close();
    screen = await mountScreen(forecast(35, 20));
    expect(headers()).toEqual(['Good', 'After Apply', 'Change']);
  });
});

/** @verifies docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 */
describe('Every case of an order that the world holds (§14.216)', () => {
  type World = Partial<ShiftInput['world']>;
  const made = (posts: IndustryState[], world: World = {}, storageBaseT = 100_000): ShiftInput => {
    const base = shift(0, posts);
    return { ...base, storageBaseT, assigned: posts.reduce((sum, p) => sum + p.workforce, 0), world: { ...base.world, ...world } };
  };
  /** Fifty hands, the best team of this world is thirty-five. */
  const at = async (input: ShiftInput, workforce: number, runPct: number, more: Partial<Parameters<typeof ShiftForecast>[0]> = {}) => {
    screen = await mountScreen(<ShiftForecast shift={input} idle={[]} buildingId="s" order={{ workforce, runPct }}
      limitWords={(key) => `limit:${key}`} {...more} />);
  };
  const best = { ...smelter, workforce: 35 };
  /** Light steel of the same order on a world that holds nothing. */
  const full = (workforce = 35, runPct = 100) =>
    two(perDay(draftShift(made([best]), { buildingId: 's', workforce, runPct }), 'steel_l', 's', true));
  const noOre = { stocks: { carbon: 900 } };

  it('gives what an industry with no input would make, beside what it makes', async () => {
    await at(made([best], noOre), 35, 100, { known: 'input:ore' });
    expect(headers()).toEqual(['Good', 'Now', 'At this setting']);
    expect(column('Light steel', 'Now')).toBe('0');
    expect(column('Light steel', 'At this setting')).toBe(full());
    expect(column('Ore', 'At this setting')).toBe(two(2 * Number(full())));
    expect(said()).not.toContain('limit:');
  });

  it('adds what Apply would make only when it differs from now', async () => {
    const ore = { ...mineOre(), baseBatchesPerDay: 6 };
    const input = made([best, ore], { ...noOre, deposits: { ore: 900 } });
    await at(input, 35, 100);
    expect(headers()).toEqual(['Good', 'Now', 'At this setting']);
    await screen!.close();
    // A rate under what the ore arriving can feed: nothing holds it any more.
    await at(input, 35, 5);
    expect(headers()).toEqual(['Good', 'Now', 'After Apply', 'Change']);
    await screen!.close();
    // No team at all: its own order stops it.
    await at(input, 0, 100);
    expect(headers()).toEqual(['Good', 'Now', 'After Apply', 'Change']);
    expect(said()).toContain('No team · output zero');
  });

  const mineOre = (): IndustryState => ({ buildingId: 'm', key: 'mine', level: 1, recipe: 'extract:ore',
    baseBatchesPerDay: BUILDINGS.mine.batchesPerDayByLevel![0], workforce: 35, runPct: 100, staffedDays: 30 });

  it('shows the three figures when the order slows what a full store holds', async () => {
    await at(made([best], { stocks: { ore: 4_500, carbon: 4_500 } }, 10_000), 35, 60, { known: 'storage_brake' });
    expect(headers()).toEqual(['Good', 'Now', 'After Apply', 'At this setting']);
    expect(column('Light steel', 'At this setting')).toBe(full(35, 60));
    expect(Number(column('Light steel', 'After Apply'))).toBeLessThan(Number(full(35, 60)));
  });

  it('says why an order would be held that nothing holds yet', async () => {
    const input = made([{ ...best, runPct: 5 }, { ...mineOre(), baseBatchesPerDay: 6 }], { ...noOre, deposits: { ore: 900 } });
    await at(input, 35, 100, { limitWords: (key) => `limit:${key}` });
    expect(headers()).toEqual(['Good', 'Now', 'After Apply', 'At this setting']);
    expect(said()).toContain('limit:input:ore');
    expect(column('Light steel', 'At this setting')).toBe(full());
  });

  it('supplies the two goods that are missing', async () => {
    await at(made([best], { stocks: {} }), 35, 100, { known: 'input:ore' });
    expect(column('Ore', 'At this setting')).toBe(two(2 * Number(full())));
    expect(column('Carbon', 'At this setting')).toBe(full());
  });

  it.each([[10_000, 'storage_full'], [9_000, 'storage_brake']])('gives the room that a store of %i T in 10000 lacks', async (ore, known) => {
    await at(made([best], { stocks: { ore: ore / 2, carbon: ore / 2 } }, 10_000), 35, 100, { known });
    expect(headers()).toEqual(['Good', 'Now', 'At this setting']);
    expect(column('Light steel', 'At this setting')).toBe(full());
    expect(Number(column('Light steel', 'Now'))).toBeLessThan(Number(full()));
    expect(said()).not.toContain('limit:');
  });

  it('gives the generic mine its goods once there is room', async () => {
    const ring: IndustryState = { ...mineOre(), buildingId: 's', level: 3, recipe: GENERIC_MINE.recipe };
    await at(made([ring], { stocks: { ore: 10_000 } }, 10_000), 35, 100, { known: 'storage_full' });
    expect(headers()).toEqual(['Good', 'Now', 'At this setting']);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]![1]).toBe('0');
    expect(Number(rows()[0]![2])).toBeGreaterThan(0);
  });

  it('keeps the reading of a dry seam: no store and no good would revive it', async () => {
    const mine = { ...mineOre(), buildingId: 's' };
    await at(made([mine], { deposits: { ore: 0 } }), 35, 100, { known: 'deposit_dry' });
    expect(headers()).not.toContain('At this setting');
  });

  it('keeps the reading of a pause, with what a full run is worth once supplied', async () => {
    await at(made([{ ...best, runPct: 0 }], noOre), 35, 0, { known: 'input:ore' });
    expect(said()).toContain('Paused at 0%. At 100% it would give');
    expect(headers()).toEqual(['Good', 'Now', 'Would give']);
    expect(column('Light steel', 'Would give')).toBe(full());
  });

  it('keeps the reading of a site under works, with what it is worth once supplied', async () => {
    await at(made([], noOre), 35, 100, { idle: [best] });
    expect(said()).toContain('Under works. Once they end it will give');
    expect(column('Light steel', 'Would give')).toBe(full());
    expect(said()).toContain('limit:input:ore');
  });

  it('gives the line that lacks its good its equal share, on a farm of two lines', async () => {
    const pair: IndustryState = { buildingId: 's', key: 'farm', level: 2, recipe: 'food_1', workforce: 70, runPct: 100, staffedDays: 30,
      baseBatchesPerDay: BUILDINGS.farm.batchesPerDayByLevel![1],
      lines: [{ recipe: 'food_1', on: true }, { recipe: 'food_2', on: true }] };
    await at(made([pair], { stocks: { carbon: 900, water: 900, phosphor: 900 } }), 70, 100, { shown: true });
    expect(headers()).toEqual(['Good', 'At this setting']);
    expect(column('Preserved food', 'At this setting')).toBe(column('Staple rations', 'At this setting'));
    expect(column('Sulfur', 'At this setting')).toBe(column('Preserved food', 'At this setting'));
    // The line without its good says why: the head of this farm says nothing.
    expect(said()).not.toContain('limit:');
  });

  it('says the same in French', async () => {
    await at(made([best], noOre), 35, 100, { known: 'input:ore' });
    await screen!.speak('fr');
    expect(headers()).toEqual(['Matière', 'Maintenant', 'Avec ce réglage']);
  });
});
