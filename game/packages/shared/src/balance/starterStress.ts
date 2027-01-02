/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/DESIGN_GUIDE.md §§2/3/5/19 | docs/FLIGHT.md §5 */
import { BUILDINGS, DEMOLISH_REFUND_RATIO } from '../buildings.js';
import { minimumEmbarkation, settlerLosses, settlerTripRisk } from '../colonization.js';
import { COLONY_MIN_SETTLERS } from '../recipes.js';
import { probeBuildCost } from '../ships.js';
import { type ResourceBundle, resolveCost } from '../resources.js';
import { TECH_NODES, STARTER_PRE_UNLOCKED, archetypeAllows, planetTechAvailability } from '../techtree.js';
import { CLOCK_DAYS } from '../popv2.js';
import { DAY_MS, civic, count, entries, settleDay, shift, starterWorld, type Line } from './starterWorld.js';

/** One specific no-income spending sequence. Buying knowledge is irreversible.
 * Give the player the entire legitimate demolition refund before flagging a
 * domestic dead end. External aid or trade remains possible. */
export function researchFirst(index: number, guard = false) {
  const { stock, seed } = starterWorld(index);
  const known = new Set(STARTER_PRE_UNLOCKED);
  const dna = planetTechAvailability(seed);
  const mine = BUILDINGS.mine.placementCost.ore!;
  const starting = stock.ore!;
  let refund = 0, spent = 0, stop = 'completed';
  function buy(cost: ResourceBundle, event: string) {
    if (entries(cost).some(([r, n]) => (stock[r] ?? 0) < n)) {
      stop = 'unfunded ' + event;
      return false;
    }
    if (guard && stock.ore! - (cost.ore ?? 0) < mine) {
      stop = 'reserved ' + event;
      return false;
    }
    for (const [r, n] of entries(cost)) stock[r] = stock[r]! - n;
    spent += cost.ore ?? 0;
    return true;
  }
  for (const key of ['workshop', 'waterworks', 'market', 'residential'] as const) {
    const node = TECH_NODES[key];
    if (!dna.available.has(key) || !archetypeAllows('civic', key) || node.prerequisites.some(k => !known.has(k))) {
      stop = 'unavailable ' + key;
      break;
    }
    if (!buy(resolveCost(node.unlockCost, 'temperate'), key)) break;
    known.add(key);
  }
  const pad = BUILDINGS.probe_pad.placementCost;
  if (stop === 'completed' && buy(pad, 'pad')) {
    refund = pad.ore! * DEMOLISH_REFUND_RATIO;
    buy(probeBuildCost(1), 'probe');
  }
  return { index, stop, starting, spent, free: stock.ore!, refund, mine,
    immediate: stock.ore! < mine, trapped: stock.ore! + refund < mine };
}

/** Separate destructive controls. Never substitute these shocks for seed variation. */
export function starterStress(scale: 1 | 3600 = 1) {
  const drought = (resource: 'food_1' | 'water', relief = false) => {
    const w = starterWorld(0);
    w.stock[resource] = 0;
    // The shock empties the reserve at spawn. Arm the clock at that edge.
    const family = resource === 'water' ? 'water' : 'food';
    const state = { over: 0, illness: 0, deadlines: { [family]: CLOCK_DAYS[family] * DAY_MS / scale } };
    const rows = [];
    for (let day = 1; day <= 10 && count(w.pyramid) > 0; day++) {
      if (relief && day === 2) w.stock[resource] = 5;
      for (let i = 0; i < 4; i++) shift(w, [], {}, 0.25);
      const stats = settleDay(w, [], {}, day, scale, state);
      rows.push({ day, famine: stats.famine, natural: stats.natural, population: count(w.pyramid),
        clocks: Object.keys(state.deadlines).length });
    }
    return rows;
  };
  const full = starterWorld(0);
  full.stock = { carbon: full.cap };
  const mine: Line = { key: 'mine', level: 1, active: true, output: 'ore', workforce: 0, runPct: 0 };
  const jammed = shift(full, [mine], { ore: 8 }, 0.25).ore ?? 0;
  full.stock.carbon = 0.7 * full.cap;
  const released = shift(full, [mine], { ore: 8 }, 0.25).ore ?? 0;
  const ship = (aboard: number) => {
    const risk = settlerTripRisk([]) * civic.settlerRisk;
    const survivors = aboard - settlerLosses(aboard, risk, 0).deaths;
    return { aboard, survivors, relief: Math.max(0, COLONY_MIN_SETTLERS - survivors) };
  };
  return { dry: drought('water'), relief: drought('water', true), hunger: drought('food_1'),
    jammed, released, trips: [ship(COLONY_MIN_SETTLERS), ship(minimumEmbarkation())] };
}
