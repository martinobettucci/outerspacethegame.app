/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O2-44 | docs/GEAR_CATALOG.md §§1–4 | docs/GEAR_TABLE.md | docs/DESIGN_GUIDE.md §8.2 */
import { cradleCapacity } from '../probeCradle.js';
import { CONVERSIONS, conversionOf, ENHANCED_RATE_MULT, ENHANCED_SUFFIX, GRAVITY_SLING, RAM_SCOOP } from '../conversions.js';
import { GEAR, type GearDef } from '../items.js';
import { CLAIM_HOURS, JUNK_SCOOP_COOLDOWN_HOURS, JUNK_SCOOP_T } from '../junk.js';
import * as passive from '../passives.js';
import { SHIP_SCAN_PC } from '../radar.js';
import { SURVIVAL_ALARM_FRACTION, UPGRADE_EFFECTS } from '../ships.js';
import { term } from '../vocabulary/catalogue.js';
import { resourceName } from '../vocabulary/terms.js';

/** The table the owner reads. Every figure comes from the rule the game applies. */

const figure = (n: number) => String(Math.round(n * 100) / 100);
const percent = (mult: number) => (mult >= 1 ? '+' : '−') + figure(Math.abs(mult - 1) * 100) + ' %';
const cost = (bundle: Record<string, number | undefined>) =>
  Object.entries(bundle).map(([key, tons]) => `${figure(tons!)} T ${resourceName('en', key as never).toLowerCase()}`).join(', ') || 'none';

type Fit = readonly string[];
/** What each passive accessory changes, measured with the accessory aboard. */
const PASSIVE: Record<string, (fit: Fit) => string> = {
  heat_recycler: (fit) => 'hover fuel ' + percent(passive.hoverDrainMult(fit)),
  cryo_larder: (fit) => 'room for provisions ' + percent(passive.survivalCapacityMult(fit)),
  docking_clamps: (fit) => `stay at a foreign berth ×${figure(passive.dwellMult(fit))}`,
  signal_mirror: (fit) => `ship scan ${figure(passive.shipScanPc(fit, SHIP_SCAN_PC))} pc instead of ${SHIP_SCAN_PC}`,
  probe_cradle: (fit) => `probes carried for launch at rest: ${cradleCapacity(fit)}`,
  beacon_transponder: (fit) => fit.includes('beacon_transponder_enhanced')
    ? 'ship and route shown to friends and faction, at any distance, when on'
    : 'ship and route shown to friends, at any distance, when on',
  survey_suite: (fit) => `one more survey level while hovering, up to level ${passive.surveyIntelCap(fit)}`,
  ballast_shielding: (fit) => 'debris damage ' + percent(passive.junkDamageMult(fit)),
  flare_dampers: (fit) => 'star field and flare wear ' + percent(passive.starFieldWearMult(fit)),
  trim_vanes: (fit) => 'penalty of a full hold ' + percent(passive.loadPenaltyMult(fit)),
  berth_module: (fit) => 'passengers ' + percent(passive.paxMult(fit)),
  course_optimizer: (fit) => 'fuel of a course ' + percent(passive.travelBurnMult(fit)),
  cargo_netting: (fit) => `containers +${passive.containerBonus(fit)}`,
  mooring_winch: (fit) => 'time to leave a warehouse ' + percent(passive.retrieveTimeMult(fit)),
  bilge_purifier: (fit) => 'supplies used by the crew ' + percent(passive.survivalDrainMult(fit)),
  stargate_caller: (fit) => 'toll of a foreign stargate ' + percent(passive.gateTollMult(fit)),
  salvage_grapnel: (fit) => `claim of a wreck in ${figure(CLAIM_HOURS * passive.claimTimeMult(fit))} h instead of ${CLAIM_HOURS}`,
  haggler_matrix: (fit) => 'price of innate trade ' + percent(passive.innatePriceMult(fit)),
  ore_hopper: (fit) => 'debris collected ' + percent(passive.junkScoopMult(fit)),
  solar_sails: (fit) => `free hovering within ${passive.solarSailFreeHoverPc(fit)} pc of a star`,
  escape_thrusters: (fit) => `automatic retreat with ${figure(passive.fleeAlarmFraction(fit, SURVIVAL_ALARM_FRACTION) * 100)} % of the provisions left instead of ${figure(SURVIVAL_ALARM_FRACTION * 100)} %`,
  gyro_stabilizers: (fit) => 'landing wear ' + percent(passive.landingWearMult(fit)),
  junk_collector: () => `collects ${JUNK_SCOOP_T} T of debris every ${JUNK_SCOOP_COOLDOWN_HOURS} h`,
};

const goods = (bundle: Record<string, number | undefined>, rate = 1) =>
  Object.entries(bundle).map(([key, amount]) => {
    const n = figure(amount! * rate);
    if (key === 'fuel') return n + ' u of engine fuel';
    if (key === 'hp_pct') return n + ' % of the hull';
    return `${n} T ${resourceName('en', key as never).toLowerCase()}`;
  }).join(' + ');

function active(key: string): string | null {
  const def = conversionOf(key);
  if (!def) return null;
  const better = key.endsWith(ENHANCED_SUFFIX);
  if (def.mode === 'continuous') {
    if (def.stance === 'ram_scoop')
      return `${RAM_SCOOP.fuelUPerPcAt100} u of fuel per pc of matching field, for ${figure(RAM_SCOOP.wearHpPerPc * (better ? RAM_SCOOP.wearMultEnhanced : RAM_SCOOP.wearMult))} HP per pc`;
    if (def.stance === 'gravity_sling')
      return `speed up to +50 % when leaving within ${GRAVITY_SLING.windowPc} pc of a star, for up to ${figure(GRAVITY_SLING.damageHpAt100 * (better ? GRAVITY_SLING.damageMultEnhanced : 1))} HP`;
    const { ratePerHourAt100: rate } = def;
    return `${goods(def.input, rate)} → ${goods(def.output, rate)} per hour, ${def.fuelUPerHourAt100} u of fuel${def.reversible ? ', both ways' : ''}`;
  }
  if (def.charge) {
    const lasts = def.charge.boostDurationMult * (better ? ENHANCED_RATE_MULT : 1);
    return `charge from ${def.charge.minHours} to ${def.charge.maxHours} h, then speed ×${figure(def.charge.boostSpeedMult)} for ${figure(lasts)} times as long`;
  }
  const time = figure(def.processHours) + ' h';
  if (def.kedge) return `${def.kedge.pc} pc without fuel in ${time}, ${def.kedge.boostPc} pc on an empty tank`;
  if (def.scanSnapshotTier) return `level ${def.scanSnapshotTier} survey of the nearest world in sight, in ${time}`;
  if (def.stasis)
    return better
      ? `supplies and ageing stopped for up to ${def.stasis.maxHours} h, even under way`
      : `supplies and ageing stopped for ${figure(def.processHours)} h, waking in ${def.stasis.wakeMinutes} min`;
  return `${goods(def.input)} → ${goods(def.output)} in ${time}`;
}

const kindOf = (key: string) =>
  CONVERSIONS[key] ? (CONVERSIONS[key].mode === 'continuous' ? 'under way' : 'stopped') : 'passive';
const effectOf = (def: GearDef) => active(def.key) ?? PASSIVE[def.key.replace(ENHANCED_SUFFIX, '')]?.([def.key]) ?? def.note;

function upgradeEffect({ slot, level }: GearDef): string {
  const at = (list: readonly number[], first = 2) => list[level! - first]!;
  const e = UPGRADE_EFFECTS;
  if (slot === 'engine') return 'speed ' + percent(at(e.engine.speedMult));
  if (slot === 'armor') return `hull ${percent(at(e.armor.hpMult))}, weight of ${figure(at(e.armor.weightAdd) * 100)} % of a full hold`;
  if (slot === 'fuel') return 'tank ' + percent(at(e.fuel.tankMult));
  if (slot === 'obs') return `aim ${percent(at(e.obs.accuracyMult))}, range of fire ${percent(at(e.obs.rangeMult))}`;
  if (slot === 'cargo') return `containers ×${at(e.cargo.containersMult, 1)}, cargo ships only`;
  return GEAR['weapon_l' + level]!.note;
}

const maker = (def: GearDef) => `${term('en', def.fabricator)} L${def.fabricatorMinLevel ?? 1}`;
const line = (cells: string[]) => '| ' + cells.join(' | ') + ' |';

export function gearTable(): string {
  const all = Object.values(GEAR).filter((def) => !def.design);
  const section = (title: string, rows: GearDef[], effect: (def: GearDef) => string, use: (def: GearDef) => string) => [
    `## ${title}`, '',
    line(['Name', 'Effect', 'Use', 'Slot', 'Made at', 'Price', 'Time', 'Fitting']),
    '|---|---|---|---|---|---|---|---|',
    ...rows.map((def) => line([
      `${term('en', def.key)}<br>\`${def.key}\``, effect(def), use(def), def.freightOnly ? 'freight' : def.slot, maker(def),
      cost(def.fabricationCost), figure(def.fabricationHours) + ' h',
      def.freightOnly ? 'never fitted' : `${cost(def.installCost)}, ${figure(def.installHours)} h`,
    ])), '',
  ];
  const base = all.filter((def) => def.kind === 'accessory' && !def.key.endsWith(ENHANCED_SUFFIX));
  return [
    '# GEAR_TABLE — every accessory and upgrade of the game', '',
    '> @spec docs/BACKLOG.md#O2-44 | docs/GEAR_CATALOG.md §§1–4', '',
    'Generated from the constants the game applies, by `game/packages/shared/src/balance/gearTable.ts`.',
    'Do not edit it by hand: `UPDATE_GEAR_TABLE=1 npx vitest run src/balance/gearTable.test.ts` in',
    '`game/packages/shared` writes it again, and the same test fails when it is out of date.',
    'Times are game hours. Every value is `[TUNE]`. The reasons are in GEAR_CATALOG.', '',
    ...section('Accessories', base, effectOf, (def) => kindOf(def.key)),
    ...section('Enhanced accessories', all.filter((def) => def.key.endsWith(ENHANCED_SUFFIX)), effectOf, (def) => kindOf(def.key.replace(ENHANCED_SUFFIX, ''))),
    ...section('Upgrades', all.filter((def) => def.kind === 'upgrade'), upgradeEffect, () => 'passive'),
  ].join('\n');
}
