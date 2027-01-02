/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import type { BuildingKey } from './buildings.js';
import { GAME_DAY_SECONDS } from './constants.js';
import { dailyCount, type CensusInput, type censusCrews } from './populationDay.js';
import { CLOCK_DAYS } from './popv2.js';
import { bury, CLOCK_FAMILIES, hasLivingResidents, LIVING, residentTotals, settleResidents } from './residents.js';
import { clockVictims, isBreathless, isRelieved, isStarving } from './supplyRules.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import type { ShiftInput, ShiftResult } from './shiftRule.js';
import { overfullShifts, survivingShifts } from './staffing.js';

/** What the posts of an owner do not already say about the next counts.
 * These are also sent with the shift for a launch review. */
export interface SupplyCalendar extends Pick<CensusInput, 'illness' | 'unempOverDays' | 'colonizedAtMs'
  | 'chassisOrder' | 'chassisRecycle' | 'clockDeadlines'> {
  asOfMs: number;
  nextCountMs: number;
  timeScale: number;
  illnessDecay: number;
  cap: number;
  credit: number;
  otherPosts: (CensusInput['buildings'][number] & { id: string })[];
  workCrews: ReturnType<typeof censusCrews>;
}

/** Private to one walk. A change to a team here never touches the owner's shift. */
export function supplyCensus(shift: ShiftInput, calendar: SupplyCalendar) {
  const { world } = shift;
  const dayMs = GAME_DAY_SECONDS * 1000 / calendar.timeScale;
  const state = { ...calendar, clockDeadlines: { ...calendar.clockDeadlines } };
  const buildings = [
    ...shift.posts.map(p => ({ id: p.buildingId, key: p.key as BuildingKey, level: p.level,
      status: 'active', recipe: p.recipe, workforce: p.workforce })),
    ...shift.services.map(p => ({ id: p.id ?? p.key, key: p.key, level: p.level,
      status: 'active', recipe: null, workforce: p.workforce })),
    ...calendar.otherPosts.map(p => ({ ...p })),
  ];
  const workCrews = calendar.workCrews.map(p => ({ ...p }));
  const posts = [...buildings, ...workCrews];
  const apply = (cut: ReturnType<typeof survivingShifts>) => {
    if (!cut) return;
    state.credit = cut.credit;
    const kept = new Map(cut.retained.map(p => [p.id, p.workforce]));
    for (const p of posts) p.workforce = kept.get(p.id) ?? 0;
    for (const p of shift.posts) p.workforce = kept.get(p.buildingId) ?? 0;
    for (const p of shift.services) p.workforce = kept.get(p.id ?? p.key) ?? 0;
    shift.assigned = buildings.reduce((n, p) => n + p.workforce, 0);
  };
  function book(goods: ResourceBundle, sign: 1 | -1) {
    for (const [id, tons] of Object.entries(goods) as [ResourceId, number][])
      world.stocks[id] = Math.max(0, (world.stocks[id] ?? 0) + sign * tons);
  }
  function count(census: ReturnType<typeof settleResidents>, recycled = 0) {
    const adults = census.pyramid.actives;
    apply(survivingShifts(posts, shift.actives, adults + recycled, state.credit));
    if (recycled) apply(overfullShifts(posts, adults));
    shift.actives = adults;
    world.residents = census.residents;
    world.population = census.population;
  }
  return {
    next: Math.max(0, (calendar.nextCountMs - calendar.asOfMs) / dayMs),
    deadline: Infinity,
    /** A later supply is only used by those left. These private deadlines
     * never arm or move an event on the world. */
    observe(day: number, live: ShiftResult) {
      this.deadline = Infinity;
      if (!hasLivingResidents(world.residents)) return false;
      const snap = { stocks: world.stocks, rates: live.rates };
      if (isBreathless(snap)) {
        count(settleResidents(bury(world.residents, Infinity, LIVING).left));
        return true;
      }
      const clocks = state.clockDeadlines;
      for (const family of CLOCK_FAMILIES) {
        if (!clocks[family] && isStarving(snap, family))
          clocks[family] = new Date(calendar.asOfMs + (day + CLOCK_DAYS[family]) * dayMs).toISOString();
        else if (clocks[family] && isRelieved(snap, family)) delete clocks[family];
        if (!clocks[family]) continue;
        const due = (Date.parse(clocks[family]) - calendar.asOfMs) / dayMs;
        if (due <= day) {
          delete clocks[family];
          const lost = clockVictims(live, family);
          if (lost.length) {
            count(settleResidents(bury(world.residents, Infinity, lost).left));
            return true;
          }
        } else this.deadline = Math.min(this.deadline, due);
      }
      return false;
    },
    advance(now: number, live: ShiftResult) {
      const result = dailyCount({
        ...state, shift, buildings, residents: world.residents, pyramid: residentTotals(world.residents),
        stocks: world.stocks, population: world.population, workforce: live.workforce, hands: live.hands,
        rates: live.rates, serviceRates: live.crewed.rates,
        workCrews,
      }, calendar.asOfMs + now * dayMs, calendar.timeScale, calendar.illnessDecay, calendar.cap);
      const { shop, census } = result;
      state.illness = result.newIllness;
      state.unempOverDays = result.unempOverDays;
      state.chassisOrder = Math.max(0, state.chassisOrder - shop.built);
      state.chassisRecycle = shop.recycled?.left ?? 0;
      book(shop.bill, -1);
      if (shop.recycled) book(shop.recycled.returns, 1);
      count(census, shop.recycled?.inService);
      this.next += 1;
      return !result.extinct;
    },
  };
}
