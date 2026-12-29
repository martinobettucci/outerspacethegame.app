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
  BUILDINGS, draftShift, emptyResidents, settleShift, type IndustryState, type ShiftInput,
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
const perDay = (input: ShiftInput, resource: string) =>
  settleShift(input).rates.flows.find((f) => f.resource === resource)?.tPerDay ?? 0;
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
