/** @spec docs/BACKLOG.md#O4-26 | docs/DESIGN_GUIDE.md §10.4 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 | docs/FLIGHT.md §9 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/GEAR_CATALOG.md §6 */
/** @spec docs/MASTER_PLAN.md §W9f | docs/BACKLOG.md#O2-28 | docs/BACKLOG.md#O6 | docs/GEAR_CATALOG.md §§1–5 | docs/BALANCE_LOG.md Round 11 | docs/DESIGN_GUIDE.md §§7–8 | docs/FLIGHT.md §12 */
import { cradleCapacity } from '../probeCradle.js';
import { FLEET_RULES } from '../fleetVolley.js';
import { ALL_GEAR_KEYS, GEAR, canFitGear, installedUpgradeKeys, UNINSTALL_HOURS, type InstalledUpgrades } from '../items.js';
import { ALL_HULL_KEYS, HULLS, MAX_ANCHORED_PROBES, SURVIVAL_ALARM_FRACTION,
  containersUsed, hoverIdleFuelUPerDay, type HullDef } from '../ships.js';
import { conversionOf, ENHANCED_RATE_MULT, ENHANCED_SUFFIX, RAM_SCOOP, isValidRunPct } from '../conversions.js';
import { CLAIM_HOURS, JUNK_SCOOP_COOLDOWN_HOURS, JUNK_SCOOP_T, junkHitHp } from '../junk.js';
import { DOCK_DWELL_HOURS_DEFAULT, SHIP_RETRIEVE_HOURS } from '../docks.js';
import { harvestYieldPerDay, HARVEST_D_SAFE_PC } from '../stars.js';
import { REPAIR_STEEL_T_PER_HP, hullWearPerDay, SHIELD_MORPH_HOURS } from '../wear.js';
import { finishBatch } from '../holdOutput.js';
import { flightDrive } from '../flight.js';
import { planTrip } from '../trip.js';
import * as p from '../passives.js';
import { LANDING_WEAR_FRACTION } from '../diplomacy.js';

type HullKey = keyof typeof HULLS;
const baseName = (key: string) => key.endsWith(ENHANCED_SUFFIX) ? key.slice(0, -ENHANCED_SUFFIX.length) : key;
const round = (n: number) => Number(n.toFixed(5));

function fits(hull: HullDef, keys: string[], upgrades: InstalledUpgrades = {}) {
  const installed: string[] = [];
  for (const key of keys) {
    if (installed.includes(key) || !canFitGear(GEAR[key]!, installed, upgrades, { ...hull.slots }, 'en', hull.category).ok) return false;
    installed.push(key);
  }
  return true;
}

const DAY_MS = 86_400_000;

/** One fully paid leg. The drive is sampled at dispatch, as in services/ships.ts. */
function drive(hull: HullDef, keys: string[], used = 0, upgrades: InstalledUpgrades = {}, boostDays = 1) {
  const containers = p.fittedContainers(hull, keys, upgrades);
  if (!fits(hull, keys, upgrades) || used > containers) throw new RangeError('Illegal flight fit');
  return flightDrive({
    hullCategory: hull.category, hullSize: hull.size, engineType: null, accessories: keys, upgrades, containers, used,
    conversions: Object.fromEntries(keys.map(k => [k, { runPct: 100, boostUntilMs: boostDays * DAY_MS }])),
  }, 0, true, DAY_MS)!;
}

/** The live settlement rule in an otherwise empty hold. Goods occupy integer spaces,
 * even at fractional mass. No other freight. Special outputs go to the hull or tank. */
export function batchHold(key: string, capacity: number) {
  const def = conversionOf(key);
  if (def?.mode !== 'batch' || !Number.isSafeInteger(capacity) || capacity < 0)
    throw new RangeError('Expected a batch recipe and a whole hold');
  const required = containersUsed(def.input);
  const goods = finishBatch(def, { containers: capacity, cargo: {}, fuel: 0, tank: 0, hull: { hp: 0, maxHp: 0 } })
    .outputs.filter(({ key }) => key !== 'hp_pct' && key !== 'fuel');
  const output = goods.reduce((sum, line) => sum + line.made, 0);
  const loaded: Record<string, number> = capacity >= required
    ? Object.fromEntries(goods.map(line => [line.key, line.kept])) : {};
  const kept = Object.values(loaded).reduce((a, b) => a + b, 0);
  return { required, starts: capacity >= required, output, loaded, kept,
    clipped: capacity < required ? 0 : output - kept };
}

/** The boost lasts for its paid window only, as in flight. `current` is the study
 * figure of a boost that would cover the whole leg. Empty, unarmored Cargo L. */
export function primerTrip(pc: number, hours: number, enhanced = false) {
  const key = enhanced ? 'jump_primer_enhanced' : 'jump_primer';
  const def = conversionOf(key);
  if (def?.mode !== 'batch' || !def.charge || !(hours >= def.charge.minHours && hours <= def.charge.maxHours))
    throw new RangeError('Invalid charge');
  const charge = hours / 24;
  const window = charge * def.charge.boostDurationMult * (enhanced ? ENHANCED_RATE_MULT : 1);
  const trip = drive(HULLS.cargo_l, [key], 0, {}, window);
  if (!(pc > 0 && pc * trip.burnPerPc <= trip.tank)) throw new RangeError('Unfunded leg');
  const { days, bends } = planTrip(pc, trip.paces);
  return {
    bare: pc / trip.ordinarySpeed, window, boostedPc: pc * (bends[0]?.share ?? 1),
    current: charge + pc / trip.speed,
    bounded: charge + days,
  };
}

/** Extra wear alone, before unrelated climate damage. Full tank at departure. */
export function scoopCrossing(key: HullKey, pc: number, pct: number, enhanced = false) {
  const h = HULLS[key];
  const burn = h.burnUPerPc * pc;
  if (!isValidRunPct(pct) || !(pc >= 0 && burn <= h.tankU)) throw new RangeError('Invalid crossing');
  const gross = pc * RAM_SCOOP.fuelUPerPcAt100 * pct / 100;
  const wear = pct === 0 ? 0 : pc * RAM_SCOOP.wearHpPerPc *
    (enhanced ? RAM_SCOOP.wearMultEnhanced : RAM_SCOOP.wearMult);
  const credited = Math.min(gross, burn);
  return { gross, credited, burn, wear, steel: wear * REPAIR_STEEL_T_PER_HP, pctHull: wear * 100 / h.armorHp };
}

function effect(key: string): string {
  const keys = [key];
  const def = conversionOf(key);
  const h = HULLS.cargo_s;
  const d = (n: number, unit: string) => round(n) + ' ' + unit;
  if (def?.mode === 'continuous') {
    if (def.stance === 'ram_scoop') {
      const row = scoopCrossing('cargo_l', 60, 100, key.endsWith(ENHANCED_SUFFIX));
      return '+' + d(row.credited, 'u') + ', −' + d(row.wear, 'HP / 60 pc (L)');
    }
    if (def.stance === 'gravity_sling') {
      const trip = drive(HULLS.cargo_l, keys);
      return d(120 / trip.speed, 'd / 120 pc (L)') + ', −' + d(trip.slingWear, 'HP');
    }
    return d(def.ratePerHourAt100, 'cycles/h') + ', ' + d(def.fuelUPerHourAt100, 'u/h') +
      (def.reversible ? ', reversible' : '');
  }
  if (def?.mode === 'batch') {
    if (def.charge) return d(primerTrip(300, 24, key.endsWith(ENHANCED_SUFFIX)).window, 'boost days / day charged');
    if (def.stasis && key.endsWith(ENHANCED_SUFFIX)) return d(def.stasis.maxHours / 24, 'd max autopilot');
    const special = def.kedge ? d(def.kedge.pc, 'pc') + ' or ' + d(def.kedge.boostPc, 'pc') :
      def.stasis ? d(def.stasis.wakeMinutes, 'min wake') :
      def.scanSnapshotTier ? 'snapshot L' + def.scanSnapshotTier :
      Object.entries(def.output).map(([res, n]) => n + ' ' + res).join(' + ');
    return d(def.processHours, 'h') + ', ' + special;
  }
  switch (baseName(key)) {
    case 'salvo_router': return d(FLEET_RULES.fireShare.spread * 100, '% × ' + FLEET_RULES.spreadTargets +
      ' targets') + ' or ' + d(FLEET_RULES.fireShare.pierce * 100, '% piercing');
    case 'repair_cassette': return d(FLEET_RULES.repairHp, 'HP per cassette') +
      ', ' + d(FLEET_RULES.fireShare.patch * 100, '% fire');
    case 'metamorphic_hull': return d(SHIELD_MORPH_HOURS, 'h per morph');
    case 'advanced_refueling_system': return MAX_ANCHORED_PROBES + ' → 2 anchors';
    case 'harvest_rig': return d(harvestYieldPerDay(HARVEST_D_SAFE_PC), 'u/d at ' + HARVEST_D_SAFE_PC + ' pc');
    case 'junk_collector': return d(JUNK_SCOOP_T, 'T cap per scoop');
    case 'claim_rig': return d(CLAIM_HOURS, 'h per claim');
    case 'heat_recycler': return d(h.tankU / (hoverIdleFuelUPerDay('cargo', 's') * p.hoverDrainMult(keys)), 'tank days');
    case 'cryo_larder': return d(h.survivalCrewDays * p.survivalCapacityMult(keys), 'rated days');
    case 'docking_clamps': return d(DOCK_DWELL_HOURS_DEFAULT * p.dwellMult(keys), 'h stay');
    case 'signal_mirror': return d(p.shipScanPc(keys, 20), 'pc scan');
    case 'probe_cradle': return d(cradleCapacity(keys), 'probes carried');
    case 'beacon_transponder': return d(keys.includes('beacon_transponder_enhanced') ? 2 : keys.includes(key) ? 1 : 0,
      'audiences that see the ship');
    case 'survey_suite': return 'intel cap L' + p.surveyIntelCap(keys);
    case 'ballast_shielding': return d(junkHitHp(30, keys), 'HP a hit at 30 T');
    case 'flare_dampers': return d(hullWearPerDay(h.armorHp, {
      starFieldsUnshielded: 1, radiativeWearMult: p.starFieldWearMult(keys),
    }), 'HP/d in field');
    case 'trim_vanes': return d(drive(h, keys, h.containers).burnPerPc, 'u/pc full');
    case 'berth_module': return d(Math.floor(HULLS.civil_m.pax! * p.paxMult(keys)), 'seats (Civil M)');
    case 'course_optimizer': return d(drive(h, keys).burnPerPc, 'u/pc empty');
    case 'cargo_netting': return d(p.effectiveContainers(h.containers, keys), 'spaces');
    case 'mooring_winch': return d(SHIP_RETRIEVE_HOURS.s * p.retrieveTimeMult(keys), 'h retrieval');
    case 'bilge_purifier': return d(h.survivalCrewDays / p.survivalDrainMult(keys), 'rated days');
    case 'stargate_caller': return d(100 * p.gateTollMult(keys), '% toll');
    case 'salvage_grapnel': return d(CLAIM_HOURS * p.claimTimeMult(keys), 'h with rig');
    case 'haggler_matrix': return d(100 * p.innatePriceMult(keys), '% innate price');
    case 'ore_hopper': return d(JUNK_SCOOP_T * p.junkScoopMult(keys), 'T nominal scoop');
    case 'solar_sails': return d(p.solarSailFreeHoverPc(keys), 'pc free hover');
    case 'escape_thrusters': return d(100 * p.fleeAlarmFraction(keys, SURVIVAL_ALARM_FRACTION), '% alarm');
    case 'gyro_stabilizers': return d(h.armorHp * LANDING_WEAR_FRACTION * p.landingWearMult(keys), 'HP per landing');
    default: throw new Error('Unmeasured fitted accessory ' + key);
  }
}

/** Slot eligibility is different from usefulness, for example on a hull with no hold. */
export function accessoryLedger() {
  const born = ['metamorphic_hull'];
  return ALL_GEAR_KEYS.filter(k => GEAR[k]!.kind === 'accessory' && !GEAR[k]!.freightOnly).map(key => {
    const g = GEAR[key]!;
    const bare = ALL_HULL_KEYS.filter(k => fits(HULLS[k], [key]));
    const retained = bare.filter(k => key === born[0] || fits(HULLS[k], [...born, key]));
    const recipe = conversionOf(key);
    const capacity = bare.filter(k => {
      const h = HULLS[k];
      if (key === 'salvo_router' || key === 'repair_cassette') return h.slots.weapon > 0;
      if (baseName(key) === 'berth_module') return !!h.pax;
      if (baseName(key) === 'salvage_grapnel') return fits(h, ['claim_rig', key]);
      if (baseName(key) === 'ore_hopper') return fits(h, ['junk_collector', key]);
      if (recipe?.mode === 'batch') return batchHold(key, h.containers).starts;
      return !recipe || !!recipe.stance || h.containers >= Object.keys(recipe.input).length;
    });
    return { key, base: baseName(key), slot: g.slot, mode: recipe?.mode ?? 'passive',
      fabricator: g.fabricator, level: g.fabricatorMinLevel ?? 1, fabrication: g.fabricationCost,
      install: g.installCost, hours: g.fabricationHours + g.installHours,
      swapHours: !bare.includes('cargo_s') ? null : key === born[0] ? 0
        : g.installHours + (retained.includes('cargo_s') ? 0 : UNINSTALL_HOURS),
      bare, retained, capacity, effect: effect(key), recipe };
  });
}

/** Landings after which the steel saved on repairs has paid for the stabilizers.
 * @spec docs/BACKLOG.md#O2-45 | docs/GEAR_CATALOG.md §1 | docs/BALANCE_LOG.md Round 36 */
export function landingWearStudy() {
  const tons = (key: string) => [GEAR[key]!.fabricationCost, GEAR[key]!.installCost]
    .flatMap(cost => Object.values(cost)).reduce((sum, t) => sum + t!, 0);
  return ALL_HULL_KEYS.filter(k => HULLS[k].armorHp > 0 && fits(HULLS[k], ['gyro_stabilizers'])).map(hull => {
    const wear = HULLS[hull].armorHp * LANDING_WEAR_FRACTION;
    const grade = (key: string) => {
      const mult = p.landingWearMult([key]);
      return { wear: wear * mult, landingsToHalf: 0.5 / (LANDING_WEAR_FRACTION * mult),
        steelSaved: wear * (1 - mult) * REPAIR_STEEL_T_PER_HP,
        payback: tons(key) / (wear * (1 - mult) * REPAIR_STEEL_T_PER_HP) };
    };
    return { hull, bare: wear, standard: grade('gyro_stabilizers'), enhanced: grade('gyro_stabilizers' + ENHANCED_SUFFIX) };
  });
}

/** Bare-hull control at every whole free-space count. The candidate changes
 * only the cooldown. The fitted comparison below uses the live hold. */
export function hopperSweep() {
  return ALL_HULL_KEYS.flatMap(hull => {
    const h = HULLS[hull];
    if (!fits(h, ['junk_collector', 'ore_hopper'])) return [];
    return Array.from({ length: h.containers + 1 }, (_, free) => {
      const collect = (keys: string[]) => Math.min(free, JUNK_SCOOP_T * p.junkScoopMult(keys));
      const plain = collect([]);
      return { hull, free, plain, standard: collect(['ore_hopper']), enhanced: collect(['ore_hopper_enhanced']),
        // Starts at 0h, instant unload between scoops and fresh fields, [0,48h).
        twiceDaily: plain * Math.ceil(48 / 12), every16h: plain * Math.ceil(48 / 16),
        daily: plain * Math.ceil(48 / JUNK_SCOOP_COOLDOWN_HOURS) };
    });
  });
}

/** Fixed 60 u tank, no engine upgrade, no special departure, one full hold.
 * Integer distances cover the entire neighbor band including both ends. */
export function freightFits() {
  const options = (key: string) => ['', key, key + ENHANCED_SUFFIX];
  return options('trim_vanes').flatMap(trim => options('course_optimizer').map(optimizer => {
    const h = HULLS.cargo_s;
    const keys = [trim, optimizer].filter(Boolean);
    const trip = drive(h, keys, h.containers);
    const range = trip.tank / trip.burnPerPc;
    const routes = Array.from({ length: 91 }, (_, i) => 150 + i).filter(pc => pc <= range + 1e-9);
    return { keys, range, speed: trip.speed, routes, cost: keys.map(k => GEAR[k]!.fabricationCost),
      withEngine: fits(h, keys, { engine: 3 }), withTank: drive(h, keys, h.containers, { fuel: 2 }).tank / trip.burnPerPc };
  }));
}

/** Distinguish gross nameplate output, net self-consumption and a paid first leg. */
export function fuelAndRepair(key: 'cargo_s' | 'cargo_l' | 'combat_l', enhanced = false) {
  const h = HULLS[key];
  const grade = enhanced ? ENHANCED_SUFFIX : '';
  const crack = conversionOf('cell_cracker' + grade);
  const decomp = conversionOf('cell_decompressor' + grade);
  const patch = conversionOf('hull_patch_kit' + grade);
  const bay = conversionOf('fab_bay' + grade);
  if (crack?.mode !== 'continuous' || decomp?.mode !== 'batch' || patch?.mode !== 'batch' ||
      bay?.mode !== 'continuous') throw new Error('Unexpected recipe mode');
  const net = crack.output.fuel! - crack.fuelUPerHourAt100 / crack.ratePerHourAt100;
  const hp = h.armorHp * patch.output.hp_pct! / 100;
  return { key, net, perBatch: decomp.output.fuel!, stopHours: decomp.processHours,
    firstLegPc: h.tankU / drive(h, ['cell_cracker' + grade], h.containers).burnPerPc,
    emptyPc: h.tankU / h.burnUPerPc, patchSteel: patch.input.steel_l! / hp,
    mobileSteel: bay.input.steel_l! / (bay.output.hp_pct! / 100 * h.armorHp),
    dockSteel: REPAIR_STEEL_T_PER_HP, bayMaxPctPerLoad: h.containers / bay.input.steel_l! * bay.output.hp_pct! };
}

/** One three- or one-tonne job on Cargo S. Count Pareto losses only within
 * this job: no higher material cost in ANY resource, no longer serialized
 * preparation, no higher burn, at least as fast and as many feasible legs.
 * Tank upgrades start filled, with no free in-flight top-up. A larger cargo
 * capacity has no value here beyond its actual impact on load penalties. */
export function routeFrontier(tonnes: 1 | 3 = 3) {
  const h = HULLS.cargo_s;
  const empty = ['metamorphic_hull'];
  const options = (key: string) => ['', key, key + ENHANCED_SUFFIX];
  const rows: { parts: string[]; invoice: Record<string, number>; hours: number; routes: number;
    speed: number; burn: number; tank: number }[] = [];
  for (const trim of options('trim_vanes')) for (const course of options('course_optimizer'))
    for (const net of options('cargo_netting')) for (const fuel of [1, 2, 3] as const)
      for (const engine of [1, 2, 3] as const) {
        const keys = [trim, course, net].filter(Boolean);
        const upgrades: InstalledUpgrades = {};
        const parts = [...keys];
        for (const [family, level] of [['fuel', fuel], ['engine', engine]] as const) {
          if (level === 1) continue;
          const part = family + '_l' + level;
          if (!canFitGear(GEAR[part]!, [...empty, ...keys], upgrades, { ...h.slots }).ok) break;
          upgrades[family] = level;
          parts.push(part);
        }
        if ((upgrades.engine ?? 1) !== engine || (upgrades.fuel ?? 1) !== fuel ||
            !fits(h, [...empty, ...keys], upgrades)) continue;
        const trip = drive(h, [...empty, ...keys], tonnes, upgrades);
        const invoice: Record<string, number> = {};
        let hours = 0;
        for (const part of parts) {
          const g = GEAR[part]!;
          hours += g.fabricationHours + g.installHours;
          for (const bundle of [g.fabricationCost, g.installCost]) for (const [id, n] of Object.entries(bundle))
            invoice[id] = (invoice[id] ?? 0) + n;
        }
        const range = Math.min(trip.tank / trip.burnPerPc, h.survivalCrewDays * trip.speed);
        const routes = Math.max(0, Math.min(91, Math.floor(range + 1e-9) - 149));
        rows.push({ parts, invoice, hours, routes, speed: trip.speed, burn: trip.burnPerPc, tank: trip.tank });
      }
  type Option = typeof rows[number];
  const dominates = (a: Option, b: Option) => {
    const ids = new Set([...Object.keys(a.invoice), ...Object.keys(b.invoice)]);
    const differences = [a.hours - b.hours, a.burn - b.burn, b.speed - a.speed, b.routes - a.routes,
      ...Array.from(ids, id => (a.invoice[id] ?? 0) - (b.invoice[id] ?? 0))];
    return differences.every(v => v < 1e-9) && differences.some(v => v < -1e-9);
  };
  const full = rows.filter(r => r.routes === 91);
  const required = (all: Option[]) => all[0]?.parts.filter(part => all.every(r => r.parts.includes(part))) ?? [];
  const plain = full.filter(r => r.tank === h.tankU);
  return { tonnes, complete: full.length, universal: required(full), standardTank: plain.length,
    requiredAt60: required(plain),
    familiesAt60: Array.from(new Set(plain[0]?.parts.map(baseName))).filter(family =>
      plain.every(r => r.parts.some(part => baseName(part) === family))),
    rows: rows.map(r => ({
      ...r, dominatedBy: rows.find(f => dominates(f, r))?.parts ?? null,
    })) };
}

/** Yield and operating cost against the corresponding mobile recipe.
 * These are nameplate rates with enough input and tank space. The separate
 * batchHold measurement tests what really survives a single hold settlement. */
export function conversionPairs() {
  const pairs = [
    ['electrolysis_vat', 'electrolyzer'], ['hydroponic_run', 'vivarium'],
    ['smelting_run', 'arc_furnace'], ['apothecary_still', 'med_synth'],
    ['cell_decompressor', 'cell_cracker'], ['hull_patch_kit', 'fab_bay'],
  ] as const;
  return pairs.flatMap(([stop, mobile]) => ['', ENHANCED_SUFFIX].map(grade => {
    const batch = conversionOf(stop + grade), continuous = conversionOf(mobile + grade);
    if (batch?.mode !== 'batch' || continuous?.mode !== 'continuous') throw new Error('Recipe pair changed');
    const input = Object.keys(continuous.input)[0]! as keyof typeof continuous.input;
    const cycles = batch.input[input]! / continuous.input[input]!;
    if (Object.entries(continuous.input).some(([id, n]) => batch.input[id as typeof input] !== n * cycles))
      throw new Error('Unlike inputs');
    const hours = cycles / continuous.ratePerHourAt100;
    return { stop, mobile, enhanced: grade !== '', input: batch.input, stoppedHours: batch.processHours,
      mobileHours: hours, fuel: hours * continuous.fuelUPerHourAt100,
      mobileOutput: Object.fromEntries(Object.entries(continuous.output).map(([id, n]) => [id, n * cycles])),
      stoppedOutput: batch.output, settled: batchHold(stop + grade, HULLS.cargo_l.containers) };
  }));
}

/** O2.28. Collector and vat are separate fits. Keep the unextended scoop
 * as a historical control. Only the netting column includes the net. */
export function cargoGradePreview() {
  return (['cargo_m', 'cargo_l'] as const).flatMap(hull => ([null, 1, 2] as const).map(level => {
    const h = HULLS[hull];
    const upgrades: InstalledUpgrades = level ? { cargo: level } : {};
    const grade = installedUpgradeKeys(upgrades)[0] ?? null;
    const hold = p.fittedContainers(h, [], upgrades);
    const factor = hold / h.containers;
    if (!fits(h, ['junk_collector', 'ore_hopper', 'cargo_netting_enhanced'], upgrades))
      throw new Error('Insufficient preview slots');
    const collect = (keys: string[]) => Math.min(hold, JUNK_SCOOP_T * p.junkScoopMult(keys));
    return { hull, grade, factor, hold, withNet: p.fittedContainers(h, ['cargo_netting_enhanced'], upgrades),
      rawOnly: Math.min(h.containers, JUNK_SCOOP_T), baseline: collect([]),
      standard: collect(['ore_hopper']), enhanced: collect(['ore_hopper_enhanced']),
      vat: batchHold('electrolysis_vat', hold), food: batchHold('hydroponic_run', hold),
      medicine: batchHold('apothecary_still', hold) };
  }));
}

export function accessoryRound() {
  return { ledger: accessoryLedger(), preview: cargoGradePreview(), hoppers: hopperSweep(), freight: freightFits(),
    frontiers: [routeFrontier(1), routeFrontier(3)], pairs: conversionPairs(),
    grades: [false, true].map(enhanced => ({
      enhanced, primer: [1, 24, 160, 240].map(hours => ({ hours, ...primerTrip(300, hours, enhanced) })),
      crossing: [0, 5, 50, 100].map(pct => ({ pct, ...scoopCrossing('cargo_s', 60, pct, enhanced) })),
      costs: (['cargo_s', 'cargo_l', 'combat_l'] as const).map(h => fuelAndRepair(h, enhanced)),
    })) };
}
