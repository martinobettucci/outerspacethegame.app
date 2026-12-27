/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/BALANCE_LOG.md Round 35 */
/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 */
/** @verifies docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { describe, it, expect } from 'vitest';
import { crewOutlook } from './crewSupplies.js';
import { returnPassage, flightDrive, fuelAndStores, type FlightFit } from './flight.js';
import { CREW_OXYGEN_PER_DAY, ENGINE_TRAVEL, ENGINE_TYPES, engineTravel, PROBE, HULLS } from './ships.js';

const DAY = 86_400_000;
const cargo: FlightFit = {
  hullCategory: 'cargo',
  hullSize: 's',
  engineType: null,
  containers: 3,
  used: 0,
  accessories: [],
  upgrades: {},
  conversions: {},
};
const crew = {
  engineType: 'gas',
  fuel: { hot: 900, gas: 7 },
  crewPeople: { human: 1, forged: 0, vess: 0 },
  survival: { food_2: 0.2, water: 0.1 },
};

describe('Course projection', () => {
  it('charges armour mass on an empty hold, a packed freighter and a vessel without a hold', () => {
    for (const level of [2, 3] as const) {
      const extra = level === 2 ? 0.08 : 0.16;
      for (const fit of [
        cargo,
        { ...cargo, used: 3 },
        { ...cargo, hullCategory: 'combat', containers: 0 },
      ]) {
        const base = flightDrive({ ...fit, used: 0 }, 0, false, DAY)!;
        const leg = flightDrive({ ...fit, upgrades: { armor: level } }, 0, false, DAY)!;
        expect(leg.hold).toBe(fit.used === 3 ? 1 : 0);
        expect(leg.armorWeight).toBe(extra);
        expect(leg.load).toBeCloseTo(leg.hold + extra);
        expect(leg.speed).toBeCloseTo(base.speed * (1 - 0.15 * leg.load));
        expect(leg.burnPerPc).toBeCloseTo(base.burnPerPc * (1 + 0.5 * leg.load));
      }
    }
  });
  it('does not count the wrong grade in a typed drive or overfill at a port', () => {
    const drive = flightDrive(cargo, 0, false, DAY)!;
    const supplies = fuelAndStores(cargo, drive, crew, 190);
    expect(supplies.tank).toBe(7);
    expect(supplies.topUp).toBe(HULLS.cargo_s.tankU - 7);
    expect(supplies.fuelRange).toBeCloseTo(HULLS.cargo_s.tankU / HULLS.cargo_s.burnUPerPc, 7);
    expect(supplies.crewRange).toBe(100 * HULLS.cargo_s.speedPcPerDay);
  });
  it('accounts for fittings, cargo, short-lived boosts, known stellar fields and wear', () => {
    const loaded = { ...cargo, used: 3 };
    const baseline = flightDrive(loaded, 0, false, DAY)!;
    expect(baseline.burnPerPc).toBeGreaterThan(HULLS.cargo_s.burnUPerPc);
    const fit: FlightFit = {
      ...loaded,
      accessories: ['trim_vanes', 'course_optimizer', 'gravity_sling', 'bilge_purifier'],
      upgrades: { fuel: 2, engine: 2 },
      conversions: { jump_primer: { boostUntilMs: 7000 }, gravity_sling: { runPct: 80 } },
    };
    const empty = flightDrive(fit, 7000, false, DAY)!;
    const hot = flightDrive(fit, 6999, true, DAY)!;
    expect(empty.burnPerPc).toBeLessThan(baseline.burnPerPc);
    expect(empty.tank).toBeGreaterThan(baseline.tank);
    expect(empty.speed).toBeGreaterThan(baseline.speed);
    expect(empty.slingWear).toBe(0);
    expect(hot.speed).toBeCloseTo(empty.speed * 1.5 * 1.4);
    expect(hot.slingWear).toBeGreaterThan(0);
    expect(fuelAndStores(fit, hot, crew).crewDays).toBeGreaterThan(100);
  });
  it('displays real mixed tanks on probes and no life support requirement for automated units', () => {
    const fit = { ...cargo, hullCategory: 'probe', hullSize: null, containers: 0 };
    const drive = flightDrive(fit, 0, false, DAY)!;
    expect(drive.tank).toBe(PROBE.tankU);
    const supplies = fuelAndStores(fit, drive, {
      ...crew,
      engineType: null,
      fuel: { cold: 4, gas: 2, hot: 1 },
      crewPeople: { human: 0, forged: 0, vess: 0 },
    });
    expect(supplies.tank).toBe(7);
    expect(supplies.fuelRange).toBe(7 / PROBE.burnUPerPc);
    expect(supplies.crewRange).toBeNull();
    const personal = flightDrive({ ...fit, hullCategory: 'personal' }, 0, true, DAY)!;
    expect(personal.burnPerPc).toBe(0);
    expect(flightDrive({ ...fit, hullCategory: 'unknown' }, 0, true, DAY)).toBeNull();
  });
});

describe('Homeward fuel and life support', () => {
  it('distinguishes a sealed legacy manifest and an empty oxygen tank', () => {
    expect(crewOutlook(crew.survival, crew.crewPeople)).toMatchObject({ lossKey: 'water', lossDays: 100 });
    expect(crewOutlook({ ...crew.survival, oxygen: 0 }, crew.crewPeople)).toMatchObject({ lossKey: 'oxygen', lossDays: 0 });
    const drive = flightDrive(cargo, 1, false, DAY)!;
    const stores = fuelAndStores(cargo, drive, {
      ...crew,
      crewPeople: { human: 2, forged: 0, vess: 0 },
      survival: { ...crew.survival, oxygen: 12 * CREW_OXYGEN_PER_DAY },
    });
    expect(stores.crewDays).toBeCloseTo(6, 9);
    expect(stores.crewRange).toBeCloseTo(6 * drive.speed, 9);
    expect(stores.limiting).toBe('oxygen');
  });
  it('pays two legs and does not borrow a field boost or a pickup for the return', () => {
    const leg = { usable: 20, paces: [{ speed: 30, days: null }], ordinarySpeed: 10, burnPerPc: 0.25, crewDays: 4 };
    const safe = returnPassage(29, leg);
    expect(safe.returnReady).toBe(true);
    expect(safe.crewMargin).toBeCloseTo(0.133333, 5);
    expect(returnPassage(30, leg).returnReady).toBe(false);
    const far = returnPassage(45, leg);
    expect(far.arrivalFuel).toBe(8.75);
    expect(far.fuelMargin).toBe(-2.5);
    expect(far.homeDays).toBe(4.5);
    expect(far.returnReady).toBe(false);
    expect(returnPassage(40, { ...leg, crewDays: null }).returnReady).toBe(true);
  });
});

describe('Travel effects of the engine', () => {
  it('keeps the decided table of Round 25', () => {
    expect(ENGINE_TRAVEL).toEqual({
      cold: { speed: 1, burn: 0.98, wear: 1.02 },
      hot: { speed: 1.02, burn: 1, wear: 1.02 },
      gas: { speed: 1.01, burn: 0.988, wear: 0.97 },
    });
  });
  it.each(ENGINE_TYPES)('applies %s once, after load and equipment, to both speeds and the burn', (engineType) => {
    const fit: FlightFit = {
      ...cargo, used: 2, accessories: ['trim_vanes', 'course_optimizer', 'gravity_sling'],
      upgrades: { engine: 3, armor: 2 },
      conversions: { jump_primer: { boostUntilMs: 10 }, gravity_sling: { runPct: 60 } },
    };
    const neutral = flightDrive(fit, 0, true, DAY)!, typed = flightDrive({ ...fit, engineType }, 0, true, DAY)!;
    const effect = ENGINE_TRAVEL[engineType];
    expect(typed.speed / neutral.speed).toBeCloseTo(effect.speed, 12);
    expect(typed.ordinarySpeed / neutral.ordinarySpeed).toBeCloseTo(effect.speed, 12);
    expect(typed.burnPerPc / neutral.burnPerPc).toBeCloseTo(effect.burn, 12);
    expect(typed.fieldWear).toBe(effect.wear);
    // The sling charge, the tank and the load are the same for the three engines.
    expect([typed.slingWear, typed.tank, typed.load]).toEqual([neutral.slingWear, neutral.tank, neutral.load]);
  });
  it('leaves probes, the personal ship and an unknown engine neutral', () => {
    const neutral = { speed: 1, burn: 1, wear: 1 };
    for (const type of ENGINE_TYPES)
      for (const category of ['probe', 'personal']) {
        expect(engineTravel(category, type)).toEqual(neutral);
        const fit = { ...cargo, hullCategory: category, hullSize: null };
        expect(flightDrive({ ...fit, engineType: type }, 0, false, DAY)).toEqual(flightDrive(fit, 0, false, DAY));
      }
    for (const type of [null, undefined, '', 'nox', 'toString']) expect(engineTravel('cargo', type)).toEqual(neutral);
  });
});

describe('Primer boost of a drive', () => {
  const primed = (hours: number, extra: Partial<FlightFit> = {}): FlightFit => ({
    ...cargo, accessories: ['jump_primer'], conversions: { jump_primer: { boostUntilMs: 1000 + hours * 3 * DAY / 24 } }, ...extra,
  });
  it('boosts the paid window only, then returns to ordinary speed', () => {
    const drive = flightDrive(primed(8), 1000, false, DAY)!;
    expect(drive.paces).toEqual([{ speed: 36, days: 1 }, { speed: 24, days: null }]);
    expect(drive.speed).toBe(36);
    expect(fuelAndStores(cargo, drive, crew).crewRange).toBeCloseTo(36 + 99 * 24, 9);
    const passage = returnPassage(60, { ...drive, usable: 60, crewDays: 9 });
    expect(passage.outboundDays).toBe(2);
    expect(passage.homeDays).toBe(2.5);
    expect(passage.crewMargin).toBe(4.5);
    // The burn depends on the distance alone.
    expect(passage.burn).toBe(60 * HULLS.cargo_s.burnUPerPc);
  });
  it('reads the end of the boost on the accelerated clock', () => {
    expect(flightDrive(primed(8), 1000, false, DAY / 3600)!.paces[0]!.days).toBe(3600);
  });
  it('keeps the gravity assist of the leg after the primer ends', () => {
    const drive = flightDrive(primed(8, {
      accessories: ['jump_primer', 'gravity_sling'],
      conversions: { jump_primer: { boostUntilMs: DAY }, gravity_sling: { runPct: 100 } },
    }), 0, true, DAY)!;
    expect(drive.paces).toEqual([{ speed: 54, days: 1 }, { speed: 36, days: null }]);
    expect(drive.ordinarySpeed).toBe(24);
  });
  it('has one pace once the boost is over', () => {
    expect(flightDrive(primed(0), 1000, false, DAY)!.paces).toEqual([{ speed: 24, days: null }]);
  });
});

describe('O2.38 · a flight and its Forged', () => {
  const fit = { hullCategory: 'cargo', hullSize: 's', engineType: 'gas', containers: 3, used: 0,
    accessories: [], upgrades: {}, conversions: {} };
  const drive = flightDrive(fit, 0, false, DAY)!;
  const survival = { food_2: 0.2, water: 0.1, oxygen: 1, cells: 0.0005 };
  it('stops a lone Forged pilot at the last cell', () => {
    const run = fuelAndStores(fit, drive, { ...crew, crewPeople: { human: 0, forged: 1, vess: 0 }, survival });
    expect(run).toMatchObject({ limiting: 'cells', active: 1, required: 1 });
    expect(run.crewDays).toBeCloseTo(2, 9);
  });
  it('does not hold a hull whose living crew is enough', () => {
    const run = fuelAndStores(fit, drive, { ...crew, crewPeople: { human: 1, forged: 1, vess: 0 }, survival });
    expect(run.limiting).not.toBe('cells');
    expect(run.outlook!.next).toMatchObject({ kind: 'standby', key: 'cells' });
  });
});
