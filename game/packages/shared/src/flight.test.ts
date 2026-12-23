/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { describe, it, expect } from 'vitest';
import { returnPassage, flightDrive, fuelAndStores, type FlightFit } from './flight.js';
import { CREW_OXYGEN_PER_DAY, limitingReserve, PROBE, HULLS } from './ships.js';

const cargo: FlightFit = {
  hullCategory: 'cargo',
  hullSize: 's',
  containers: 3,
  used: 0,
  accessories: [],
  upgrades: {},
  conversions: {},
};
const crew = {
  engineType: 'gas',
  fuel: { hot: 900, gas: 7 },
  crewCount: 1,
  survival: { food: 2, water: 1 },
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
        const base = flightDrive({ ...fit, used: 0 }, 0, false)!;
        const leg = flightDrive({ ...fit, upgrades: { armor: level } }, 0, false)!;
        expect(leg.hold).toBe(fit.used === 3 ? 1 : 0);
        expect(leg.armorWeight).toBe(extra);
        expect(leg.load).toBeCloseTo(leg.hold + extra);
        expect(leg.speed).toBeCloseTo(base.speed * (1 - 0.15 * leg.load));
        expect(leg.burnPerPc).toBeCloseTo(base.burnPerPc * (1 + 0.5 * leg.load));
      }
    }
  });
  it('does not count the wrong grade in a typed drive or overfill at a port', () => {
    const drive = flightDrive(cargo, 0, false)!;
    const supplies = fuelAndStores(cargo, drive, crew, 190);
    expect(supplies.tank).toBe(7);
    expect(supplies.topUp).toBe(HULLS.cargo_s.tankU - 7);
    expect(supplies.fuelRange).toBeCloseTo(HULLS.cargo_s.tankU / HULLS.cargo_s.burnUPerPc, 7);
    expect(supplies.crewRange).toBe(100 * HULLS.cargo_s.speedPcPerDay);
  });
  it('accounts for fittings, cargo, short-lived boosts, known stellar fields and wear', () => {
    const loaded = { ...cargo, used: 3 };
    const baseline = flightDrive(loaded, 0, false)!;
    expect(baseline.burnPerPc).toBeGreaterThan(HULLS.cargo_s.burnUPerPc);
    const fit: FlightFit = {
      ...loaded,
      accessories: ['trim_vanes', 'course_optimizer', 'gravity_sling', 'bilge_purifier'],
      upgrades: { fuel: 2, engine: 2 },
      conversions: { jump_primer: { boostUntilMs: 7000 }, gravity_sling: { runPct: 80 } },
    };
    const empty = flightDrive(fit, 7000, false)!;
    const hot = flightDrive(fit, 6999, true)!;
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
    const drive = flightDrive(fit, 0, false)!;
    expect(drive.tank).toBe(PROBE.tankU);
    const supplies = fuelAndStores(fit, drive, {
      ...crew,
      engineType: null,
      fuel: { cold: 4, gas: 2, hot: 1 },
      crewCount: 0,
    });
    expect(supplies.tank).toBe(7);
    expect(supplies.fuelRange).toBe(7 / PROBE.burnUPerPc);
    expect(supplies.crewRange).toBeNull();
    const personal = flightDrive({ ...fit, hullCategory: 'personal' }, 0, true)!;
    expect(personal.burnPerPc).toBe(0);
    expect(flightDrive({ ...fit, hullCategory: 'unknown' }, 0, true)).toBeNull();
  });
});

describe('Homeward fuel and life support', () => {
  it('distinguishes a sealed legacy manifest and an empty oxygen tank', () => {
    expect(limitingReserve(crew.survival)).toEqual({ resource: 'water', amount: 1 });
    expect(limitingReserve({ ...crew.survival, oxygen: 0 })).toEqual({ resource: 'oxygen', amount: 0 });
    const drive = flightDrive(cargo, 1, false)!;
    const stores = fuelAndStores(cargo, drive, {
      ...crew,
      crewCount: 2,
      survival: { ...crew.survival, oxygen: 12 * CREW_OXYGEN_PER_DAY },
    });
    expect(stores.crewDays).toBeCloseTo(6, 9);
    expect(stores.crewRange).toBeCloseTo(6 * drive.speed, 9);
    expect(stores.limiting).toBe('oxygen');
  });
  it('pays two legs and does not borrow a field boost or a pickup for the return', () => {
    const leg = { usable: 20, speed: 30, ordinarySpeed: 10, burnPerPc: 0.25, crewDays: 4 };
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
