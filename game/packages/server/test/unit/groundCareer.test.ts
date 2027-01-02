/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 */
import { expect, it } from 'vitest';
import { advanceGround, beginGround, crossWithParty, leafletDeadline, residentsOf, LEAFLET,
  BUILD_FUEL_FRACTION, flightDrive, GEAR, HULLS, MIN_FLIGHT_PC, LANDING_SEATS, PROBE,
  fitsInDocks, spaceportDocks, advanceTrades, BUILDINGS, landingCapacity, probeBuildCost, rollSize, tradeTargets, tradeCounts, TRADES, type Trades,
  type ResourceId } from '@atg/shared';
import { STARTER_FUEL_U } from '../../src/gen/spawn.js';
import { careers } from '../../src/db/proofIndustry.js';
import { groundDeskCourse, groundCruise, leafletCourse, groundTank, groundDrill, groundSchool, groundCall, groundReserve } from '../../src/db/groundCourse.js';

it.each(['hot', 'cold', 'gas'])('pays both crossings from the same stock and a tanker, %s', engineType => {
  const civil = HULLS.civil_s, watch = HULLS.combat_m;
  const drive = (hullCategory: 'civil' | 'combat', used: number) => flightDrive({ hullCategory,
    hullSize: hullCategory === 'civil' ? 's' : 'm', engineType,
    containers: civil.containers, used, upgrades: hullCategory === 'civil' ? { fuel: 2 } : {}, accessories: [], conversions: {} },
    0, false, 86400000)!;
  const loaded = drive('civil', 1), empty = drive('civil', 0), escort = drive('combat', 0);
  const limit = escort.tank / escort.burnPerPc;
  const { station, meeting, units } = groundCruise({ x: 0, y: 0 }, { x: -40, y: 0 });
  const hop = Math.hypot(meeting.x, meeting.y);
  expect(hop).toBeGreaterThan(MIN_FLIGHT_PC);
  const fuel = STARTER_FUEL_U - watch.tankU - PROBE.tankU * BUILD_FUEL_FRACTION;
  const beside = fuel - hop * empty.burnPerPc;
  expect(Math.abs(station.x + 40)).toBeLessThan(PROBE.scoopRangePc);
  expect(-station.x * PROBE.burnUPerPc).toBeLessThan(PROBE.tankU * BUILD_FUEL_FRACTION);
  expect(PROBE.tankU - (meeting.x - station.x) * PROBE.burnUPerPc - 1).toBeGreaterThan(units);
  // The stock tank would not cross. The larger one does, filled by the probe.
  expect(civil.tankU).toBeLessThan(limit * loaded.burnPerPc);
  expect(Math.min(beside + units, loaded.tank) - hop * empty.burnPerPc).toBeGreaterThan(limit * loaded.burnPerPc);
  expect(limit / loaded.speed).toBeLessThan(civil.survivalCrewDays);
  expect(rollSize(groundDrill)).toEqual(LANDING_SEATS.s);
  expect(rollSize(groundDrill)).toEqual(landingCapacity({ hull: 'civil_s' }));
  expect(loaded.speed).toBeGreaterThanOrEqual(watch.speedPcPerDay);
});

it('carries a living soldier to a multi-site Rysh and keeps both titles in play for talks', () => {
  const size = rollSize(leafletCourse.party);
  expect(size).toBe(LANDING_SEATS.s);
  const { alive } = crossWithParty({trades:leafletCourse.party,people:{human:size,forged:0,vess:0}},[],0);
  expect(alive.trades.soldier).toBe(1);
  const battle = beginGround({
    prepared:false, colony:{residents:residentsOf({children:0,actives:80,seniors:0},{}),trades:{}},
    sites:[{id:'one',key:'warehouse',level:1,status:'active'},{id:'two',key:'mine',level:1,status:'active'}],
    party:alive,standing:{call:tradeCounts({},0),priority:[],leaflet:'refuse'},
  });
  const hour = Math.floor(leafletCourse.approachHours) - 1;
  expect(leafletDeadline(hour)).toBeDefined();
  expect(advanceGround(battle,LEAFLET.until-1).outcome).toBe('fighting');
  const crossing = 218.5 / HULLS.combat_m.speedPcPerDay + leafletCourse.approachHours / 24;
  expect(crossing).toBeLessThan(leafletCourse.days);
  expect(crossing).toBeLessThan(HULLS.combat_m.survivalCrewDays);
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

it('can pay for the two hulls, the larger tank, pad upgrades and tanker even after the mines close', () => {
  const pad = BUILDINGS.probe_pad;
  const bills = [pad.placementCost,...pad.levelUpCost,HULLS.civil_s.buildCost,HULLS.combat_m.buildCost,probeBuildCost(3),
    GEAR[groundTank]!.fabricationCost,GEAR[groundTank]!.installCost];
  for (const key of new Set(bills.flatMap(b => Object.keys(b) as ResourceId[]))) {
    const amount = (careers.combat.reserve[key] ?? 0) + (groundReserve[key] ?? 0);
    expect(amount,key).toBeGreaterThanOrEqual(bills.reduce((n,b) => n + (b[key] ?? 0),0));
  }
});

it('prepares two independent Civils with seats, recruits, materials and both berths for the played command',() => {
  const {relief,first,reserve} = groundDeskCourse;
  expect(fitsInDocks(['s','s','m'],spaceportDocks(2))).toBe(true);
  for (const trades of [first,relief]) expect(rollSize(trades)).toBe(LANDING_SEATS.s);
  let school:Trades = {target:groundSchool.velix};
  for (let day=0;day<8;day++) school = advanceTrades(school,80,true,true).trades;
  const available = tradeCounts(school.active,80);
  for (const k of TRADES) expect(available[k],k).toBeGreaterThanOrEqual(first[k]+relief[k]);
  const pad = BUILDINGS.probe_pad;
  const ferry = [HULLS.civil_s.buildCost,GEAR[groundTank]!.fabricationCost,GEAR[groundTank]!.installCost];
  const bills = [pad.placementCost,...pad.levelUpCost,HULLS.combat_m.buildCost,probeBuildCost(3),...ferry,...ferry];
  for (const key of new Set(bills.flatMap(b => Object.keys(b) as ResourceId[]))) {
    const budget = (careers.combat.reserve[key] ?? 0) + (reserve[key] ?? 0);
    expect(budget,key).toBeGreaterThanOrEqual(bills.reduce((n,b) => n + (b[key] ?? 0),0));
  }
});

it.each(['hot','cold','gas'])('brings both loaded ferries and their M to Rysh with one tanker, %s',engineType => {
  const {units} = groundDeskCourse;
  const distance = 218.5;
  const drive = (used:number) => flightDrive({ hullCategory:'civil',hullSize:'s',engineType,
    containers:HULLS.civil_s.containers,used,upgrades:{fuel:2},accessories:[],conversions:{} },0,false,86400000)!;
  const empty = drive(0), loaded = drive(1);
  const watch = HULLS.combat_m;
  const birth = HULLS.civil_s.tankU * BUILD_FUEL_FRACTION;
  const first = STARTER_FUEL_U - watch.tankU - PROBE.tankU * BUILD_FUEL_FRACTION - birth;
  expect(first).toBeGreaterThan(birth);
  expect(PROBE.maxHp).toBeGreaterThan(PROBE.scoopHullDamage * units.length);
  const {station,meeting} = groundCruise({x:0,y:0},{x:-40,y:0});
  const pump = (meeting.x-station.x)*PROBE.burnUPerPc;
  const hop = meeting.x*empty.burnPerPc;
  expect(watch.tankU).toBeGreaterThan(distance*watch.burnUPerPc);
  for (const [i,fuel] of [first,birth].entries()) {
    const supplied = Math.min(units[i]!,loaded.tank-fuel+hop);
    expect(PROBE.tankU - pump - supplied).toBeGreaterThan(i ? 1 : pump+1);
    expect(fuel+supplied-2*hop).toBeGreaterThan(distance*loaded.burnPerPc);
  }
  expect(distance / loaded.speed + 2).toBeLessThan(HULLS.civil_s.survivalCrewDays);
  expect(distance / watch.speedPcPerDay + 2).toBeLessThan(watch.survivalCrewDays);
});
