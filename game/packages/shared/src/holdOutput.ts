/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 | docs/FLIGHT.md §9 */
import { conversionOf, type BatchDef, type ConversionDef, type ContinuousDef } from './conversions.js';
import { toTonnes, unusedGrams, type PacedWork } from './pacedWorks.js';
import { JUNK_SCOOP_T } from './junk.js';
import { junkScoopMult } from './passives.js';
import { containersUsedTotal } from './ships.js';

/** `containers` is the fitted capacity, extensions and netting included. */
export interface HoldLoad {
  containers: number;
  cargo: Record<string, number>;
  itemCargo?: readonly string[] | null;
  vehicleContainers?: number;
}

/** Tonnes of one material that still fit. Its own part-filled box can be
 * topped up. The slack in another material's box is never available. */
export function roomFor(material: string, hold: HoldLoad): number {
  const { [material]: aboard = 0, ...other } = hold.cargo;
  const claimed = containersUsedTotal(other, hold.itemCargo, hold.vehicleContainers);
  const free = hold.containers - claimed - aboard;
  return Number.isSafeInteger(hold.containers) && Number.isFinite(free) && aboard >= 0 && free > 1e-9 ? free : 0;
}

/** One order from a junk field. `left` is within the scoop's reach but has
 * no room aboard. The field keeps it. */
export function junkScoop(available: number, accessories: readonly string[], hold: HoldLoad) {
  const reach = Math.max(0, Math.min(available, JUNK_SCOOP_T * junkScoopMult(accessories)));
  const load = Math.min(reach, roomFor('junk', hold));
  return { reach, load, left: reach - load };
}

/** `fuel` counts engine units and `hp_pct` percent of maximum hull points.
 * Every other key counts tonnes in the hold. */
export interface ProcessOutput {
  key: string;
  made: number;
  kept: number;
}
export interface ProcessShip extends HoldLoad {
  fuel: number;
  tank: number;
  hull: { hp: number; maxHp: number };
}
export interface ProcessResult {
  cargo: Record<string, number>;
  fuel: number;
  hp: number;
  outputs: ProcessOutput[];
}

function store(ship: ProcessShip, output: Record<string, number>, scale: number): ProcessResult {
  const cargo = { ...ship.cargo };
  let { fuel } = ship;
  let { hp } = ship.hull;
  const outputs = Object.entries(output).map(([key, each]): ProcessOutput => {
    const made = each * scale;
    let kept: number;
    if (key === 'fuel') {
      kept = Math.min(made, Math.max(0, ship.tank - fuel));
      fuel += kept;
    } else if (key === 'hp_pct') {
      const { maxHp } = ship.hull;
      kept = maxHp > 0 ? Math.min(made, (Math.max(0, maxHp - hp) / maxHp) * 100) : 0;
      hp += (kept / 100) * maxHp;
    } else {
      kept = Math.min(made, roomFor(key, { ...ship, cargo }));
      if (kept > 0) cargo[key] = (cargo[key] ?? 0) + kept;
    }
    return { key, made, kept };
  });
  return { cargo, fuel, hp, outputs };
}

/** Once all inputs have been paid, store what the batch delivers. */
export function finishBatch(def: BatchDef, ship: ProcessShip): ProcessResult {
  return store(ship, def.output as Record<string, number>, 1);
}

/** Run a continuous system for `hours`. It stops early on a spent input,
 * an empty tank or a full tank or hull. A full hold does not stop it. */
export function runContinuous(
  def: ContinuousDef,
  runPct: number,
  direction: 'forward' | 'reverse',
  hours: number,
  ship: ProcessShip,
): ProcessResult & { starved: boolean; processed: number } {
  const rate = (def.ratePerHourAt100 * runPct) / 100;
  const fuelPerHour = (def.fuelUPerHourAt100 * runPct) / 100;
  const input = (direction === 'reverse' ? def.output : def.input) as Record<string, number>;
  const output = (direction === 'reverse' ? def.input : def.output) as Record<string, number>;
  let processed = rate * Math.max(0, hours);
  let starved = false;
  const limit = (most: number) => {
    if (most < processed - 1e-9) {
      processed = most;
      starved = true;
    }
  };
  for (const [key, each] of Object.entries(input)) if (each) limit(Math.max(0, ship.cargo[key] ?? 0) / each);
  if (rate > 0 && fuelPerHour > 0) limit((ship.fuel / fuelPerHour) * rate);
  if (output.fuel) limit(Math.max(0, ship.tank - ship.fuel) / output.fuel);
  if (output.hp_pct) {
    const each = (output.hp_pct / 100) * ship.hull.maxHp;
    limit(each > 0 ? Math.max(0, ship.hull.maxHp - ship.hull.hp) / each : 0);
  }
  processed = Math.max(0, processed);
  if (processed === 0) return { cargo: ship.cargo, fuel: ship.fuel, hp: ship.hull.hp, outputs: [], starved, processed };
  const cargo = { ...ship.cargo };
  for (const [key, each] of Object.entries(input)) {
    cargo[key] = Math.max(0, (cargo[key] ?? 0) - processed * each);
    if (cargo[key]! <= 1e-9) delete cargo[key];
  }
  const fuel = Math.max(0, ship.fuel - fuelPerHour * (processed / rate));
  return { ...store({ ...ship, cargo, fuel }, output, processed), starved, processed };
}

/** Settlement horizon of a continuous system, in game hours [TUNE]. */
export const CONVERSION_HORIZON_HOURS = 24;

export interface ConversionForecast {
  mode: ConversionDef['mode'];
  /** Tonnes needed to finish a batch, or what keeps a continuous system
   * from starting. `fuel` is the engine tank. */
  missing: { key: string; tons?: number }[];
  outputs: ProcessOutput[];
  /** At least one output does not entirely fit. */
  clipped: boolean;
}

/** What the chosen order delivers with today's load, from the settlement
 * rules themselves. Null when the system makes nothing storable. */
export function forecastConversion(
  itemKey: string,
  order: {
    runPct: number;
    direction?: 'forward' | 'reverse';
    /** The part of a paced batch already paid is out of the hold. */
    batch?: PacedWork;
    /** A batch fully paid at launch before the update. */
    running?: boolean;
    /** What a continuous system has done since the hold was last settled.
     * The order settles it first. */
    since?: { runPct: number; direction: 'forward' | 'reverse'; hours: number };
  },
  ship: ProcessShip,
): ConversionForecast | null {
  const def = conversionOf(itemKey);
  if (!def || Object.keys(def.output).length === 0) return null;
  let missing: ConversionForecast['missing'] = [];
  let outputs: ProcessOutput[];
  if (def.mode === 'batch') {
    const inputs = Object.entries(order.batch ? toTonnes(unusedGrams(order.batch)) : order.running ? {} : def.input);
    missing = inputs
      .map(([key, tons]) => ({ key, tons: tons - (ship.cargo[key] ?? 0) }))
      .filter(({ tons }) => tons > 1e-9);
    const cargo = { ...ship.cargo };
    for (const [key, tons] of inputs) {
      cargo[key] = (cargo[key] ?? 0) - tons;
      if (cargo[key]! <= 1e-9) delete cargo[key];
    }
    outputs = missing.length ? [] : finishBatch(def, { ...ship, cargo }).outputs;
  } else {
    const direction = order.direction ?? 'forward';
    const { since } = order;
    if (since && since.runPct > 0) {
      const { cargo, fuel, hp } = runContinuous(def, since.runPct, since.direction, since.hours, ship);
      ship = { ...ship, cargo, fuel, hull: { ...ship.hull, hp } };
    }
    outputs = runContinuous(def, order.runPct, direction, CONVERSION_HORIZON_HOURS, ship).outputs;
    if (order.runPct > 0 && !outputs.length) {
      const input = Object.keys(direction === 'reverse' ? def.output : def.input);
      missing = input.filter((key) => !((ship.cargo[key] ?? 0) > 0)).map((key) => ({ key }));
      if (def.fuelUPerHourAt100 > 0 && ship.fuel <= 0) missing.push({ key: 'fuel' });
    }
  }
  return { mode: def.mode, missing, outputs, clipped: outputs.some((o) => o.kept < o.made - 1e-9) };
}
