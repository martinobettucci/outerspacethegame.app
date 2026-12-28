/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 */
import { expect, it } from 'vitest';
import { BUILD_FUEL_FRACTION, flightDrive, HULLS, LANDING_SEATS, PROBE,
  advanceTrades, BUILDINGS, landingCapacity, probeBuildCost, rollSize, tradeTargets, tradeCounts, TRADES, type Trades,
  type ResourceId } from '@atg/shared';
import { STARTER_FUEL_U } from '../../src/gen/spawn.js';
import { careers } from '../../src/db/proofIndustry.js';
import { groundCruise, groundDrill, groundSchool, groundCall, groundReserve } from '../../src/db/groundCourse.js';

it.each(['hot', 'cold', 'gas'])('pays both crossings from the same stock and a tanker, %s', engineType => {
  const civil = HULLS.civil_s, watch = HULLS.combat_m;
  const drive = (hullCategory: 'civil' | 'combat') => flightDrive({ hullCategory,
    hullSize: hullCategory === 'civil' ? 's' : 'm', engineType,
    containers: civil.containers, used: Number(hullCategory === 'civil'), upgrades: {}, accessories: [], conversions: {} },
    0, false, 86400000)!;
  const loaded = drive('civil'), escort = drive('combat');
  const limit = escort.tank / escort.burnPerPc;
  const { station, meeting, units } = groundCruise({ x: 0, y: 0 }, { x: -40, y: 0 }, { x: limit, y: 0 });
  const fuel = STARTER_FUEL_U - watch.tankU - PROBE.tankU * BUILD_FUEL_FRACTION;
  const remaining = fuel - meeting.x * loaded.burnPerPc;
  expect(Math.abs(station.x + 40)).toBeLessThan(PROBE.scoopRangePc);
  expect(-station.x * PROBE.burnUPerPc).toBeLessThan(PROBE.tankU * BUILD_FUEL_FRACTION);
  expect(remaining).toBeGreaterThan(0);
  expect(PROBE.tankU - (meeting.x - station.x) * PROBE.burnUPerPc - 1).toBeGreaterThan(units);
  const days = limit / loaded.speed + units / PROBE.transferUPerHour / 24;
  expect(days).toBeLessThan(civil.survivalCrewDays);
  expect(Math.min(remaining + units, loaded.tank) - 1).toBeGreaterThan((limit - meeting.x) * loaded.burnPerPc);
  expect(rollSize(groundDrill)).toEqual(LANDING_SEATS.s);
  expect(rollSize(groundDrill)).toEqual(landingCapacity({ hull: 'civil_s' }));
  expect(loaded.speed).toBeGreaterThanOrEqual(watch.speedPcPerDay);
});

it('trains both parties before the housing block closes, then keeps the earned trades', () => {
  for (const [name, party] of [['velix',groundDrill],['rysh',groundCall]] as const) {
    const target = groundSchool[name];
    expect(tradeTargets(target)).toBe(true);
    let school: Trades = {target};
    for (let day=0; day<8; day++) school = advanceTrades(school,80,true,true).trades;
    for (let day=0; day<12; day++) school = advanceTrades(school,80,false,false).trades;
    const available = tradeCounts(school.active,80);
    for (const k of TRADES) expect(available[k]).toBeGreaterThanOrEqual(party[k]);
  }
});

it('can pay for the two hulls, pad upgrades and tanker even after the mines close', () => {
  const pad = BUILDINGS.probe_pad;
  const bills = [pad.placementCost,...pad.levelUpCost,HULLS.civil_s.buildCost,HULLS.combat_m.buildCost,probeBuildCost(3)];
  for (const key of new Set(bills.flatMap(b => Object.keys(b) as ResourceId[]))) {
    const amount = (careers.combat.reserve[key] ?? 0) + (groundReserve[key] ?? 0);
    expect(amount,key).toBeGreaterThanOrEqual(bills.reduce((n,b) => n + (b[key] ?? 0),0));
  }
});
