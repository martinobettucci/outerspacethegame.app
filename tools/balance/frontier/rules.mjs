/** @spec docs/BACKLOG.md §P0.4 | docs/GAME_BOOK.md §19/§22/§27 | docs/DESIGN_GUIDE.md §2.2b/§8.3 | docs/FLIGHT.md §3/§8/§12 */
// Offline studies only. Run from the repository root with Node's TypeScript stripping.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const packages = pathToFileURL(resolve('game/packages') + sep);
export const shared = await import(new URL('shared/dist/index.js', packages));
export const rolls = await import(new URL('server/src/gen/rolls.ts', packages));
export const { computeRates } = await import(new URL('server/src/sim/production.ts', packages));

// Importing the whole spawn or visibility service would load the runtime.
// Accept only plain numeric literals. A changed declaration must stop the study.
function constants(file, names) {
  const src = readFileSync(new URL('server/src/' + file + '.ts', packages), 'utf8');
  return Object.fromEntries(names.map(name => {
    const m = src.match(new RegExp('^(?:export )?const ' + name + ' = ([0-9_]+);', 'm'));
    assert(m, 'Review ' + file + ' before using ' + name);
    return [name, Number(m[1].replaceAll('_', ''))];
  }));
}

export const pocket = {
  ...constants('gen/spawn', [
    'POCKET_MIN_ISOLATION_PC', 'POCKET_NEIGHBOR_MAX_PC', 'POCKET_STAR_MAX_PC',
    'POCKET_WILD_MAX_PC', 'STARTER_FUEL_U', 'BELT_MIN', 'BELT_MAX',
  ]),
  ...constants('services/world', ['PROBE_SCAN_PC', 'SHIP_SCAN_PC']),
  // Local literals from findPocketCenter, extra-starter/wild and placeBonusCandidate.
  innerPc: 18, centerTrials: 512, nearTrials: 66, companionMinPc: 5, companionMaxPc: 30,
};

export const sum = xs => xs.reduce((a, b) => a + b, 0);
export const mean = xs => sum(xs) / xs.length;
export function round(x) {
  const value = Math.round(x * 1e6) / 1e6;
  return Object.is(value, -0) ? 0 : value; // JSON has one representation for a zero margin.
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const polar = (a, r, angle) => ({ x: a.x + r * Math.cos(angle), y: a.y + r * Math.sin(angle) });
export const scopePc = level => shared.BASE_SKY_PC + level * shared.TELESCOPE_SCOPE_PC_PER_LEVEL;

// Keep one numeric tuple per line for raw arrays. Null denotes an unbounded
// margin (e.g. crewless craft), never a measured zero.
export function report(data) {
  function write(x, level) {
    if (!x || typeof x !== 'object') return JSON.stringify(x);
    const list = Array.isArray(x);
    const entries = Object.entries(x);
    if (!entries.some(([, v]) => v && typeof v === 'object')) return JSON.stringify(x);
    const pad = '  '.repeat(level);
    const body = entries.map(([k, v]) => pad + '  ' +
      (list ? '' : JSON.stringify(k) + ': ') + write(v, level + 1));
    return (list ? '[' : '{') + '\n' + body.join(',\n') + '\n' + pad + (list ? ']' : '}');
  }
  return write(data, 0) + '\n';
}

export function fitFor(key, used = 0, upgrades = {}, accessories = [], conversions = {}) {
  const h = shared.HULLS[key];
  assert(h || key === 'probe' || key === 'personal');
  if (h) {
    for (const [i, k] of accessories.entries())
      assert(shared.canFitGear(shared.GEAR[k], accessories.slice(0, i), upgrades, h.slots).ok, k);
    const slots = shared.slotFamilyUsage(accessories, upgrades);
    for (const [family, n] of Object.entries(slots)) assert(n <= h.slots[family], key + ' ' + family);
  }
  const containers = shared.effectiveContainers(h?.containers ?? 0, accessories);
  assert(used >= 0 && used <= containers);
  return { hullCategory: h?.category ?? key, hullSize: h?.size ?? null, containers, used,
    accessories, upgrades, conversions };
}

export function departure(key, fit, chemistry, fill = 1, inStarWindow = false) {
  const drive = shared.flightDrive(fit, 0, inStarWindow);
  assert(drive);
  const h = shared.HULLS[key];
  const crewCount = h ? shared.MIN_CREW[h.size] : 0;
  const amount = shared.survivalCapacityT(h?.survivalCrewDays ?? 0, crewCount)
    * shared.survivalCapacityMult(fit.accessories);
  const units = drive.tank * fill;
  const fuel = h ? { [chemistry]: units } : key === 'probe'
    ? { cold: 0.25 * units, hot: 0.25 * units, gas: 0.5 * units } : {};
  const ship = { engineType: h ? chemistry : null, fuel, crewCount,
    survival: { food: amount, water: amount, oxygen: amount * shared.OXYGEN_RATION_RATIO } };
  return { drive, ship, stores: shared.fuelAndStores(fit, drive, ship) };
}

export function trip(pc, drive, stores) {
  const leg = shared.returnPassage(pc, { ...drive, ...stores });
  const outward = leg.arrivalFuel >= -1e-9 &&
    (stores.crewDays == null || stores.crewDays - leg.outboundDays > 1e-12);
  return { ...leg, outward };
}

export function summary(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const at = p => ordered[Math.ceil(p * ordered.length) - 1];
  return { mean: round(mean(values)), p10: round(at(0.1)), p90: round(at(0.9)) };
}
