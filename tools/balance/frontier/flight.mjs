/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §6/§8/§19/§20/§21/§22/§27 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/FLIGHT.md §8/§12 */
import assert from 'node:assert/strict';
import { departure, fitFor, pocket, rolls, shared, trip } from './rules.mjs';

// [TUNE] Each row is speed, burn per pc, stellar wear rate, enemy sensor
// radius against this target. All deltas are applied on the typed diagonal.
const unit = [1, 1, 1, 1];
export const sets = {
  current: { cold: unit, hot: unit, gas: unit },
  split: {
    cold: [0.98, 0.96, 0.97, 0.97],
    hot:  [1.04, 1.04, 1.05, 1.04],
    gas:  unit,
  },
  roles: {
    cold: [1, 1, 0.97, 0.96],
    hot:  [1.03, 1.02, 1.02, 1.03],
    gas:  [1, 0.97, 1.03, 1.01],
  },
  reserve: {
    cold: [1, 0.98, 1.02, 1.01],
    hot:  [1.02, 1, 1.02, 1.02],
    gas:  [1.01, 0.99, 0.97, 0.98],
  },
  // Isolate the same drive choices without changing sensor coverage.
  diagonal: {
    cold: [1, 0.98, 1.02, 1],
    hot:  [1.02, 1, 1.02, 1],
    gas:  [1.01, 0.99, 0.97, 1],
  },
  // Follow-up sensitivity after the midpoint gas drive almost never
  // minimized elapsed time plus rig time. Only gas burn changes.
  economy: {
    cold: [1, 0.98, 1.02, 1],
    hot:  [1.02, 1, 1.02, 1],
    gas:  [1.01, 0.988, 0.97, 1],
  },
  // Negative control. Test whether elapsed time cancels nominal extra wear.
  redline: {
    cold: [1, 1, 0.99, 0.98],
    hot:  [1.03, 0.99, 1.01, 1.02],
    gas:  [1.01, 1, 0.99, 1],
  },
  // A one-point change to Redline gas isolates the last remaining
  // field advantage when the nominally abrasive hot engine is faster.
  flat: {
    cold: [1, 1, 0.99, 0.98],
    hot:  [1.03, 0.99, 1.01, 1.02],
    gas:  [1.01, 1, 1, 1],
  },
};

export const fuels = [...shared.ENGINE_TYPES];
export const courses = [20, 40, 54.41, 60, 100, 120, 150, 178.65, 195, 240, 300, 660, 800, 1400, 4000];
const starRadius = shared.starFieldRadiusPc(rolls.rollStar('geometry', 's').rNova);
export const monitor = { radiusPc: pocket.SHIP_SCAN_PC, grazingOffset: 0.99, starRadius };

export function profiles(key) {
  const h = shared.HULLS[key];
  if (!h) return key === 'probe'
    ? [1, 2, 3].map(level => ({ name: 'L' + level, fit: fitFor('probe'), fill: 1 }))
    : [{ name: 'personal', fit: fitFor('personal'), fill: 1 }];
  const one = shared.containersUsed({ ore: 1 });
  const a = h.slots.engine > 1 ? ['course_optimizer'] : [];
  const variants = [
    { name: 'empty', fit: fitFor(key) },
    { name: 'quarter', fit: fitFor(key), fill: shared.BUILD_FUEL_FRACTION },
    { name: 'armor', fit: fitFor(key, 0, { armor: 2 }) },
    { name: 'refit', fit: fitFor(key, h.containers, { engine: 3, armor: 3, fuel: 3 }, a) },
    { name: 'sling', fit: fitFor(key, 0, {}, ['gravity_sling'], { gravity_sling: { runPct: 100 } }) },
  ];
  if (h.containers > 0) variants.push({ name: 'one', fit: fitFor(key, one) });
  if (h.containers > one) variants.push({ name: 'full', fit: fitFor(key, h.containers) });
  return variants;
}

// A clean path and one unshielded S field. A sling starts at the star,
// never halfway along the leg. Its fixed HP bill stays independent of fuel.
// The scanner scenarios are two virtual observers, not a change to combat.
export function forecast(key, profile, pc, field, set, fuel) {
  const { fit, fill = 1 } = profile;
  const h = shared.HULLS[key];
  const sling = profile.name === 'sling';
  assert(!sling || field);
  const base = departure(key, fit, fuel, fill, sling);
  const [speed, burn, wear, signature] = h ? sets[set][fuel] : unit;
  assert([speed, burn, wear, signature].every(x => x >= 0.95 && x <= 1.05));
  const drive = { ...base.drive, speed: base.drive.speed * speed,
    ordinarySpeed: base.drive.ordinarySpeed * speed, burnPerPc: base.drive.burnPerPc * burn };
  const stores = shared.fuelAndStores(fit, drive, base.ship);
  const leg = trip(pc, drive, stores);
  const maxHp = h ? h.armorHp * shared.armorHpMult(fit.upgrades) : key === 'probe' ? shared.PROBE.maxHp : 0;
  const chord = (r, y, x = pc / 2) => shared.segmentCircleCrossingPc(0, 0, pc, 0, x, y, r);
  const inField = field ? chord(starRadius, 0, sling ? 0 : pc / 2) : 0;
  const dailyWear = shared.hullWearPerDay(maxHp, { starFieldsUnshielded: 1,
    radiativeWearMult: shared.starFieldWearMult(fit.accessories) });
  const hp = maxHp > 0 ? Math.min(maxHp - shared.HULL_WEAR_FLOOR_HP,
    drive.slingWear + dailyWear * wear * (inField / drive.speed)) : 0;
  const radius = monitor.radiusPc * signature;
  const visible = offset => chord(radius, monitor.radiusPc * offset) / drive.speed;
  return { ...leg, hp, visibleDays: visible(0), rimDays: visible(monitor.grazingOffset),
    fuelRange: stores.fuelRange, crewRange: stores.crewRange, usable: stores.usable,
    speed: drive.speed, burnRate: drive.burnPerPc };
}

export function* cases() {
  for (const key of [...shared.ALL_HULL_KEYS, 'probe', 'personal']) {
    for (const profile of profiles(key)) {
      for (const pc of courses) {
        for (const field of profile.name === 'sling' ? [true] : [false, true]) {
          yield { key, profile, pc, field };
        }
      }
    }
  }
}

export function dominates(a, b, withSignature) {
  if (!a.outward) return false;
  if (!b.outward) return true;
  const axes = ['outboundDays', 'burn', 'hp'];
  if (withSignature) axes.push('visibleDays', 'rimDays');
  return axes.every(k => a[k] <= b[k] + 1e-10) && axes.some(k => a[k] < b[k] - 1e-10);
}

export function dominance(legs, available, withSignature) {
  const viable = available.filter(f => legs[f].outward);
  const best = viable.filter(a => available.every(b =>
    a === b || dominates(legs[a], legs[b], withSignature)));
  const frontier = viable.filter(a => !viable.some(b => dominates(legs[b], legs[a], withSignature)));
  return { viable, best, frontier };
}
