/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§8.1/§8.3 | docs/FLIGHT.md §8/§10/§12 */
import assert from 'node:assert/strict';
import { around, join, universe } from './pockets.mjs';
import { dimensions, seedName } from './campaign.mjs';
import { departure, dist, fitFor, pocket, round, scopePc, shared, sum } from './rules.mjs';
import { forecast, fuels, profiles, sets } from './flight.mjs';

export const bit = f => 1 << fuels.indexOf(f);
export const grades = mask => fuels.filter(f => bit(f) & mask);
const counts = () => Object.fromEntries(fuels.map(f => [f, 0]));
const cargo = profiles('cargo_s');
const empty = cargo.find(p => p.name === 'empty');
const one = cargo.find(p => p.name === 'one');
const probe = departure('probe', fitFor('probe'), null, shared.BUILD_FUEL_FRACTION);

// Optimistic local sourcing ceiling. Start one L3 tanker at birth fill,
// use one scoop and return. A foreign slot cannot displace the natal
// residue. Burn that residue first on return. No price or availability
// guarantee is inferred from finding a geometrically usable source.
export function recoverable(pc, same) {
  const burn = pc * probe.drive.burnPerPc;
  const left = probe.stores.usable - burn;
  if (left <= 0 || pc > scopePc(1)) return 0;
  const other = same ? 0 : left;
  const atHome = probe.drive.tank - other - Math.max(0, burn - other);
  return Math.max(0, atHome);
}

// Paired, physically generated first-contact geometry. Own natal grant only.
// On the delivery path return empty, with a matching seller if one exists.
// This historical Cargo S has two tonnes of each reserve at spawn.
export function neighbour(pc, fuel, same, set) {
  const outward = forecast('cargo_s', one, pc, false, set, fuel);
  const home = forecast('cargo_s', empty, pc, false, set, fuel);
  const { drive, ship } = departure('cargo_s', empty.fit, fuel);
  const { crewDays } = shared.fuelAndStores(empty.fit, drive, {
    ...ship, survival: { food: 2, water: 2, oxygen: 2 },
  });
  const crewOK = crewDays > outward.outboundDays + home.homeDays + 1e-12;
  const refill = same ? Math.min(outward.burn, pocket.STARTER_FUEL_U) : 0;
  return { empty: home.arrivalFuel >= -1e-9 && home.outboundDays < crewDays,
    delivered: outward.arrivalFuel >= -1e-9 && outward.outboundDays < crewDays,
    returned: outward.arrivalFuel >= -1e-9 && crewOK &&
      outward.arrivalFuel + refill >= home.burn - 1e-9 };
}

function sample(n, i) {
  const u = universe(seedName(n, i));
  for (let k = 0; k < n; k++) assert(join(u, 0));
  const natal = counts(), stars = counts(), units = counts(), local = counts();
  const masks = Array.from({ length: 1 << fuels.length }, () => 0);
  const trade = Object.fromEntries(Object.keys(sets).map(s =>
    [s, { empty: 0, delivered: 0, returned: 0, lostEmpty: 0, lostDelivery: 0, gainedDelivery: 0 }]));
  let matching = 0, distance = 0;
  for (const b of u.stars) {
    stars[b.fuelType]++;
    units[b.fuelType] += b.fuelStock;
  }
  for (const pilot of u.players) {
    const home = pilot.bases[0], fuel = pilot.star.fuelType;
    natal[fuel]++;
    let mask = bit(fuel);
    for (const b of around(u, home, scopePc(1))) {
      if (b.kind === 'star' && recoverable(dist(home, b), fuel === b.fuelType) > 0) mask |= bit(b.fuelType);
    }
    masks[mask]++;
    for (const f of grades(mask)) local[f]++;
    let closest, pc = Infinity;
    for (const other of u.players) {
      if (other === pilot) continue;
      for (const target of other.bases) {
        const d = dist(home, target);
        if (d < pc) { pc = d; closest = other; }
      }
    }
    const same = closest.star.fuelType === fuel;
    distance += pc;
    matching += Number(same);
    const base = neighbour(pc, fuel, same, 'current');
    for (const [set, row] of Object.entries(trade)) {
      const result = set === 'current' ? base : neighbour(pc, fuel, same, set);
      for (const k of ['empty', 'delivered', 'returned']) row[k] += Number(result[k]);
      row.lostEmpty += Number(base.empty && !result.empty);
      row.lostDelivery += Number(base.delivered && !result.delivered);
      row.gainedDelivery += Number(!base.delivered && result.delivered);
    }
  }
  assert(sum(masks) === n);
  return { natal, stars, units, local, masks, trade, matching, distance };
}

function aggregate(rows) {
  const [first] = rows;
  if (typeof first === 'number') return round(sum(rows));
  if (Array.isArray(first)) return first.map((_, i) => aggregate(rows.map(r => r[i])));
  return Object.fromEntries(Object.keys(first).map(k => [k, aggregate(rows.map(r => r[k]))]));
}

export function availability(trials) {
  const sites = dimensions.sizes.map(n => {
    const raw = Array.from({ length: trials }, (_, i) => sample(n, i));
    return { n, total: aggregate(raw), raw };
  });
  return { sites, total: aggregate(sites.map(s => s.total)),
    probe: { level: 3, cost: shared.probeBuildCost(3), startU: probe.stores.usable,
      scopePc: scopePc(1), atEdgeForeignU: recoverable(scopePc(1), false),
      pumpPerHour: shared.PROBE.transferUPerHour, buildCap: shared.PROBE.buildCapPerDayPerPad },
    retoolHours: shared.RETOOL_HOURS };
}
