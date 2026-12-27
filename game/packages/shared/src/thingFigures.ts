/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O1-85 | docs/BACKLOG.md#O2-44 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/GEAR_CATALOG.md §§1–6 */
/**
 * What a thing changes, in figures. Every figure comes from the rule that the
 * game applies; the screens and the table of GEAR_TABLE.md read it here.
 */
import { AMMO_POWER, AMMUNITION, shotCost } from './ammunition.js';
import type { HullKey } from './audio.js';
import { colonizerCost } from './colonization.js';
import { COMBAT } from './combat.js';
import { conversionOf, ENHANCED_RATE_MULT, ENHANCED_SUFFIX, GRAVITY_SLING, RAM_SCOOP } from './conversions.js';
import { FLEET_RULES } from './fleetVolley.js';
import { fitRefusal, GEAR, type GearDef } from './items.js';
import { CLAIM_HOURS, JUNK_SCOOP_COOLDOWN_HOURS, JUNK_SCOOP_T } from './junk.js';
import * as passive from './passives.js';
import { cradleCapacity } from './probeCradle.js';
import { SHIP_SCAN_PC } from './radar.js';
import { ALL_HULL_KEYS, HULLS, MAX_ANCHORED_PROBES, MAX_ANCHORED_PROBES_ADVANCED, SURVIVAL_ALARM_FRACTION, UPGRADE_EFFECTS, PROBE, type HullDef } from './ships.js';
import { HARVEST_D_SAFE_PC, harvestYieldPerDay } from './stars.js';
import { UNIT_UPKEEP_CELLS_PER_DAY, unitStats, type UnitKey } from './units.js';
import { percentSign, resourceName, type Language } from './vocabulary/terms.js';
import { SHIELD_MORPH_HOURS } from './wear.js';

const figure = (n: number, lang: Language) => {
  const text = String(Math.round(n * 100) / 100);
  return lang === 'fr' ? text.replace('.', ',') : text;
};
/** The change that a multiplier makes, « −25 % ». */
const percent = (mult: number, lang: Language) =>
  (mult >= 1 ? '+' : '−') + figure(Math.abs(mult - 1) * 100, lang) + percentSign(lang);
const good = (key: string, lang: Language) => resourceName(lang, key).toLowerCase();

type Words = Record<Language, string>;
const say = (lang: Language, words: Words) => words[lang];
type Fit = readonly string[];

/** What each passive accessory changes, measured with the accessory aboard. */
const PASSIVE: Record<string, (fit: Fit, lang: Language) => string> = {
  heat_recycler: (fit, lang) => say(lang, { en: 'hover fuel ', fr: 'carburant en vol stationnaire ' })
    + percent(passive.hoverDrainMult(fit), lang),
  cryo_larder: (fit, lang) => say(lang, { en: 'room for provisions ', fr: 'place pour les vivres ' })
    + percent(passive.survivalCapacityMult(fit), lang),
  docking_clamps: (fit, lang) => say(lang, { en: 'stay at a foreign berth ×', fr: 'séjour à quai chez un autre ×' })
    + figure(passive.dwellMult(fit), lang),
  signal_mirror: (fit, lang) => {
    const far = figure(passive.shipScanPc(fit, SHIP_SCAN_PC), lang);
    return say(lang, {
      en: `ship scan ${far} pc instead of ${SHIP_SCAN_PC}`,
      fr: `portée sur les vaisseaux ${far} pc au lieu de ${SHIP_SCAN_PC}`,
    });
  },
  probe_cradle: (fit, lang) => say(lang, {
    en: `probes carried for launch at rest: ${cradleCapacity(fit)}`,
    fr: `sondes emportées, lancées à l’arrêt : ${cradleCapacity(fit)}`,
  }),
  beacon_transponder: (fit, lang) => fit.includes('beacon_transponder_enhanced')
    ? say(lang, {
      en: 'ship and route shown to friends and faction, at any distance, when on',
      fr: 'vaisseau et route montrés aux amis et à la faction, à toute distance, balise allumée',
    })
    : say(lang, {
      en: 'ship and route shown to friends, at any distance, when on',
      fr: 'vaisseau et route montrés aux amis, à toute distance, balise allumée',
    }),
  survey_suite: (fit, lang) => say(lang, {
    en: `one more survey level while hovering, up to level ${passive.surveyIntelCap(fit)}`,
    fr: `un niveau de relevé de plus en vol stationnaire, jusqu’au niveau ${passive.surveyIntelCap(fit)}`,
  }),
  ballast_shielding: (fit, lang) => say(lang, { en: 'debris damage ', fr: 'dégâts des débris ' })
    + percent(passive.junkDamageMult(fit), lang),
  flare_dampers: (fit, lang) => say(lang, { en: 'star field and flare wear ', fr: 'usure des champs d’étoiles et des éruptions ' })
    + percent(passive.starFieldWearMult(fit), lang),
  trim_vanes: (fit, lang) => say(lang, { en: 'penalty of a full hold ', fr: 'pénalité d’une soute pleine ' })
    + percent(passive.loadPenaltyMult(fit), lang),
  berth_module: (fit, lang) => say(lang, { en: 'passengers ', fr: 'passagers ' }) + percent(passive.paxMult(fit), lang),
  course_optimizer: (fit, lang) => say(lang, { en: 'fuel of a course ', fr: 'carburant d’un trajet ' })
    + percent(passive.travelBurnMult(fit), lang),
  cargo_netting: (fit, lang) => say(lang, { en: 'containers +', fr: 'conteneurs +' }) + passive.containerBonus(fit),
  mooring_winch: (fit, lang) => say(lang, { en: 'time to leave a warehouse ', fr: 'délai pour sortir d’un entrepôt ' })
    + percent(passive.retrieveTimeMult(fit), lang),
  bilge_purifier: (fit, lang) => say(lang, { en: 'provisions used by the crew ', fr: 'vivres consommés par l’équipage ' })
    + percent(passive.survivalDrainMult(fit), lang),
  stargate_caller: (fit, lang) => say(lang, { en: 'toll of a foreign stargate ', fr: 'péage d’une porte d’un autre joueur ' })
    + percent(passive.gateTollMult(fit), lang),
  salvage_grapnel: (fit, lang) => {
    const hours = figure(CLAIM_HOURS * passive.claimTimeMult(fit), lang);
    return say(lang, {
      en: `claim of a wreck in ${hours} h instead of ${CLAIM_HOURS}`,
      fr: `revendication d’une épave en ${hours} h au lieu de ${CLAIM_HOURS}`,
    });
  },
  haggler_matrix: (fit, lang) => say(lang, { en: 'price of a trading world’s offers ', fr: 'prix des offres d’un monde marchand ' })
    + percent(passive.innatePriceMult(fit), lang),
  ore_hopper: (fit, lang) => say(lang, { en: 'debris collected ', fr: 'débris ramassés ' })
    + percent(passive.junkScoopMult(fit), lang),
  solar_sails: (fit, lang) => say(lang, {
    en: `free hovering within ${passive.solarSailFreeHoverPc(fit)} pc of a star`,
    fr: `vol stationnaire gratuit à moins de ${passive.solarSailFreeHoverPc(fit)} pc d’une étoile`,
  }),
  escape_thrusters: (fit, lang) => {
    const early = figure(passive.fleeAlarmFraction(fit, SURVIVAL_ALARM_FRACTION) * 100, lang);
    const usual = figure(SURVIVAL_ALARM_FRACTION * 100, lang);
    return say(lang, {
      en: `automatic retreat with ${early}% of the provisions left instead of ${usual}%`,
      fr: `repli automatique quand il reste ${early} % des vivres au lieu de ${usual} %`,
    });
  },
  gyro_stabilizers: (fit, lang) => say(lang, { en: 'landing wear ', fr: 'usure à l’atterrissage ' })
    + percent(passive.landingWearMult(fit), lang),
};

/** Fittings whose figure is a rule of their own, not a passive multiplier. */
const SPECIAL: Record<string, (lang: Language) => string> = {
  colonizer: (lang) => {
    const [first, second] = Object.values(colonizerCost({}));
    return say(lang, {
      en: `the first of each world is free, then ${first} T and ${second} T of its main deposits`,
      fr: `le premier de chaque monde est gratuit, ensuite ${first} T et ${second} T de ses principaux gisements`,
    });
  },
  advanced_refueling_system: (lang) => say(lang, {
    en: `tanker probes coupled at once: ${MAX_ANCHORED_PROBES_ADVANCED} instead of ${MAX_ANCHORED_PROBES}`,
    fr: `sondes ravitailleuses raccordées à la fois : ${MAX_ANCHORED_PROBES_ADVANCED} au lieu de ${MAX_ANCHORED_PROBES}`,
  }),
  harvest_rig: (lang) => {
    const yieldU = figure(harvestYieldPerDay(HARVEST_D_SAFE_PC), lang);
    return say(lang, {
      en: `${yieldU} u of fuel a day at ${HARVEST_D_SAFE_PC} pc from a star`,
      fr: `${yieldU} u de carburant par jour à ${HARVEST_D_SAFE_PC} pc d’une étoile`,
    });
  },
  junk_collector: (lang) => say(lang, {
    en: `collects ${JUNK_SCOOP_T} T of debris every ${JUNK_SCOOP_COOLDOWN_HOURS} h`,
    fr: `ramasse ${JUNK_SCOOP_T} T de débris toutes les ${JUNK_SCOOP_COOLDOWN_HOURS} h`,
  }),
  claim_rig: (lang) => say(lang, { en: `claim of a wreck in ${CLAIM_HOURS} h`, fr: `revendication d’une épave en ${CLAIM_HOURS} h` }),
  metamorphic_hull: (lang) => say(lang, {
    en: `one adaptation of the hull takes ${SHIELD_MORPH_HOURS} h`,
    fr: `une adaptation de la coque prend ${SHIELD_MORPH_HOURS} h`,
  }),
  salvo_router: (lang) => {
    const each = figure(FLEET_RULES.fireShare.spread * 100, lang);
    const pierce = figure(FLEET_RULES.fireShare.pierce * 100, lang);
    return say(lang, {
      en: `fire on ${FLEET_RULES.spreadTargets} targets at ${each}% each, or through armour at ${pierce}%`,
      fr: `tir sur ${FLEET_RULES.spreadTargets} cibles à ${each} % chacune, ou à travers le blindage à ${pierce} %`,
    });
  },
  repair_cassette: (lang) => say(lang, {
    en: `${FLEET_RULES.repairHp} hull points restored in a fight, used up once`,
    fr: `${FLEET_RULES.repairHp} points de coque rendus en combat, à usage unique`,
  }),
};

const goods = (bundle: Record<string, number | undefined>, lang: Language, rate = 1) =>
  Object.entries(bundle).map(([key, amount]) => {
    const n = figure(amount! * rate, lang);
    if (key === 'fuel') return n + say(lang, { en: ' u of engine fuel', fr: ' u de carburant moteur' });
    if (key === 'hp_pct') return n + say(lang, { en: '% of the hull', fr: ' % de la coque' });
    return lang === 'fr' ? `${good(key, lang)} ${n} T` : `${n} T ${good(key, lang)}`;
  }).join(' + ');

/** A running or one-off conversion, at the rate of the grade. */
function converting(key: string, lang: Language): string | null {
  const def = conversionOf(key);
  if (!def) return null;
  const better = key.endsWith(ENHANCED_SUFFIX);
  if (def.mode === 'continuous') {
    if (def.stance === 'ram_scoop') {
      const wear = figure(RAM_SCOOP.wearHpPerPc * (better ? RAM_SCOOP.wearMultEnhanced : RAM_SCOOP.wearMult), lang);
      const fuel = figure(RAM_SCOOP.fuelUPerPcAt100, lang);
      return say(lang, {
        en: `${fuel} u of fuel per pc of matching field, for ${wear} HP per pc`,
        fr: `${fuel} u de carburant par pc de champ adapté, contre ${wear} point de coque par pc`,
      });
    }
    if (def.stance === 'gravity_sling') {
      const hp = figure(GRAVITY_SLING.damageHpAt100 * (better ? GRAVITY_SLING.damageMultEnhanced : 1), lang);
      return say(lang, {
        en: `speed up to +50% when leaving within ${GRAVITY_SLING.windowPc} pc of a star, for up to ${hp} HP`,
        fr: `vitesse jusqu’à +50 % au départ à moins de ${GRAVITY_SLING.windowPc} pc d’une étoile, contre ${hp} points de coque au plus`,
      });
    }
    const { ratePerHourAt100: rate } = def;
    const burnt = figure(def.fuelUPerHourAt100, lang);
    const both = def.reversible ? say(lang, { en: ', both ways', fr: ', dans les deux sens' }) : '';
    return `${goods(def.input, lang, rate)} → ${goods(def.output, lang, rate)} `
      + say(lang, { en: `per hour, ${burnt} u of fuel`, fr: `par heure, ${burnt} u de carburant brûlé` }) + both;
  }
  if (def.charge) {
    const { minHours: from, maxHours: to, boostSpeedMult } = def.charge;
    const lasts = figure(def.charge.boostDurationMult * (better ? ENHANCED_RATE_MULT : 1), lang);
    const speed = figure(boostSpeedMult, lang);
    return say(lang, {
      en: `charge from ${from} to ${to} h, then speed ×${speed} for ${lasts} times as long`,
      fr: `charge de ${from} à ${to} h, puis vitesse ×${speed} pendant ${lasts} fois la charge`,
    });
  }
  const hours = figure(def.processHours, lang);
  if (def.kedge) return say(lang, {
    en: `${def.kedge.pc} pc without fuel in ${hours} h, ${def.kedge.boostPc} pc on an empty tank`,
    fr: `${def.kedge.pc} pc sans carburant en ${hours} h, ${def.kedge.boostPc} pc réservoir vide`,
  });
  if (def.scanSnapshotTier) return say(lang, {
    en: `level ${def.scanSnapshotTier} survey of the nearest world in sight, in ${hours} h`,
    fr: `relevé de niveau ${def.scanSnapshotTier} du monde le plus proche en vue, en ${hours} h`,
  });
  if (def.stasis)
    return better
      ? say(lang, {
        en: `supplies and ageing stopped for up to ${def.stasis.maxHours} h, even under way`,
        fr: `vivres et vieillissement suspendus jusqu’à ${def.stasis.maxHours} h, même en route`,
      })
      : say(lang, {
        en: `supplies and ageing stopped for ${hours} h, waking in ${def.stasis.wakeMinutes} min`,
        fr: `vivres et vieillissement suspendus pendant ${hours} h, réveil en ${def.stasis.wakeMinutes} min`,
      });
  return `${goods(def.input, lang)} → ${goods(def.output, lang)} ` + say(lang, { en: `in ${hours} h`, fr: `en ${hours} h` });
}

/** An upgrade of one family at one level; level 1 is the hull as built. */
function upgrading(slot: GearDef['slot'], level: number, lang: Language): string {
  const e = UPGRADE_EFFECTS;
  const at = (list: readonly number[], built: number, first = 2) => list[level - first] ?? built;
  if (slot === 'engine') return say(lang, { en: 'speed ', fr: 'vitesse ' }) + percent(at(e.engine.speedMult, 1), lang);
  if (slot === 'armor') {
    const blocked = percent(1 - COMBAT.armorMitigation * (level - 1), lang);
    const weight = figure(at(e.armor.weightAdd, 0) * 100, lang);
    return say(lang, {
      en: `hull ${percent(at(e.armor.hpMult, 1), lang)}, damage in a fight ${blocked}, weight of ${weight}% of a full hold`,
      fr: `coque ${percent(at(e.armor.hpMult, 1), lang)}, dégâts en combat ${blocked}, poids de ${weight} % d’une soute pleine`,
    });
  }
  if (slot === 'fuel') return say(lang, { en: 'tank ', fr: 'réservoir ' }) + percent(at(e.fuel.tankMult, 1), lang);
  if (slot === 'obs') {
    const aim = percent(at(e.obs.accuracyMult, 1), lang);
    const range = percent(at(e.obs.rangeMult, 1), lang);
    return say(lang, { en: `aim ${aim}, range of fire ${range}`, fr: `visée ${aim}, portée de tir ${range}` });
  }
  if (slot === 'cargo') return say(lang, {
    en: `containers ×${at(e.cargo.containersMult, 1, 1)}, cargo ships only`,
    fr: `conteneurs ×${at(e.cargo.containersMult, 1, 1)}, cargos seulement`,
  });
  const { s, m, l } = COMBAT.batteries;
  const power = [s, m, l].map((battery) => battery.air[level - 1]).join(' / ');
  return say(lang, {
    en: `gun power on a small, medium or large hull: ${power}`,
    fr: `puissance de tir d’une petite, moyenne ou grande coque : ${power}`,
  });
}

/** The figure of an article, as GEAR_TABLE writes it: no capital first letter.
 * A printed plan has none, its price stands on the screen that prints it. */
export function gearPhrase(key: string, lang: Language): string {
  const def = GEAR[key];
  if (!def || def.design) return '';
  if (def.kind === 'upgrade') return upgrading(def.slot, def.level!, lang);
  return converting(key, lang)
    ?? PASSIVE[key.replace(ENHANCED_SUFFIX, '')]?.([key], lang)
    ?? SPECIAL[key]?.(lang)
    ?? '';
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The same figure, as a screen shows it. */
export const gearEffect = (key: string, lang: Language) => capital(gearPhrase(key, lang));

export type GearPrior =
  | { grade: 'standard'; effect: string }
  | { grade: 'level'; level: number; effect: string };

/** The present value beside an enhanced grade or a higher level. */
export function gearPrior(key: string, lang: Language): GearPrior | null {
  const def = GEAR[key];
  if (!def || def.design) return null;
  if (key.endsWith(ENHANCED_SUFFIX))
    return { grade: 'standard', effect: gearEffect(key.slice(0, -ENHANCED_SUFFIX.length), lang) };
  if (def.kind !== 'upgrade' || def.level === 1) return null;
  const level = def.level! - 1;
  return { grade: 'level', level, effect: capital(upgrading(def.slot, level, lang)) };
}

/** The hulls with a place for the article, by the rule of the installation. */
export function gearHulls(key: string): HullKey[] {
  const def = GEAR[key];
  if (!def || def.freightOnly) return [];
  return ALL_HULL_KEYS.filter((hull) => !fitRefusal(def, [], {}, { ...HULLS[hull].slots }, HULLS[hull].category));
}

export interface Figure {
  id: string;
  label: string;
  value: string;
  /** The same figure one level below. */
  before?: string;
}

const UNIT_LABELS: Record<string, Words> = {
  attack: { en: 'Fire power', fr: 'Puissance de feu' },
  health: { en: 'Hit points', fr: 'Points de vie' },
  protection: { en: 'Damage blocked', fr: 'Dégâts bloqués' },
  places: { en: 'Garrison places', fr: 'Places de garnison' },
  containers: { en: 'Containers to carry it', fr: 'Conteneurs pour le transport' },
  upkeep: { en: 'Fuel cells a day once placed', fr: 'Piles à combustible par jour une fois posée' },
};

/** What one shot takes, ore first. The material of a step comes on top of it. */
function shotLabel(key: UnitKey, id: string, lang: Language): string | undefined {
  const def = AMMUNITION[key];
  const share = (power: number) => figure(power * 100, lang) + percentSign(lang);
  if (id === 'shotOre') return say(lang, { en: `Ore a shot (${share(AMMO_POWER.base)} fire)`,
    fr: `Minerai par tir (${share(AMMO_POWER.base)} du feu)` });
  if (id === 'shotMid') return say(lang, { en: `Adding ${good(def.mid, lang)} (${share(AMMO_POWER.mid)} fire)`,
    fr: `En plus, ${good(def.mid, lang)} (${share(AMMO_POWER.mid)} du feu)` });
  if (id === 'shotFull') return say(lang, { en: `Or ${good(def.full, lang)} instead (full fire)`,
    fr: `Ou ${good(def.full, lang)} à la place (plein feu)` });
}
/** Tonnes as the store counts them: a level can leave three decimals. */
const shotTonnes = (tons: number, lang: Language) =>
  (lang === 'fr' ? String(tons).replace('.', ',') : String(tons)) + ' T';

function unitValues(key: UnitKey, level: number, lang: Language): [string, string][] {
  const stats = unitStats(key, level);
  const shot = shotCost(key, level);
  return [
    ['attack', figure(stats.attack, lang)],
    ['health', figure(stats.hp, lang)],
    ...(stats.mitigation ? [['protection', figure(stats.mitigation * 100, lang) + percentSign(lang)] as [string, string]] : []),
    ['places', figure(stats.slots, lang)],
    ['containers', figure(stats.containers, lang)],
    ['upkeep', figure(UNIT_UPKEEP_CELLS_PER_DAY, lang)],
    ['shotOre', shotTonnes(shot.ore, lang)],
    ['shotMid', shotTonnes(shot.other, lang)],
    ['shotFull', shotTonnes(shot.other, lang)],
  ];
}

/** A ground unit at one level, beside the level below when there is one. */
export function unitFigures(key: UnitKey, level: number, lang: Language): Figure[] {
  const below = level > 1 ? new Map(unitValues(key, level - 1, lang)) : null;
  return unitValues(key, level, lang).map(([id, value]) => {
    const before = below?.get(id);
    return { id, label: shotLabel(key, id, lang) ?? UNIT_LABELS[id]![lang], value, ...(before && before !== value ? { before } : {}) };
  });
}

const HULL_LABELS: Record<string, Words> = {
  speed: { en: 'Speed, pc a day', fr: 'Vitesse, pc par jour' },
  health: { en: 'Hull points', fr: 'Points de coque' },
  tank: { en: 'Fuel tank, u', fr: 'Réservoir, u' },
  containers: { en: 'Containers in the hold', fr: 'Conteneurs en soute' },
  passengers: { en: 'Passengers', fr: 'Passagers' },
  provisions: { en: 'Days of provisions', fr: 'Jours de vivres' },
  guns: { en: 'Weapon places', fr: 'Places d’armes' },
  accessories: { en: 'Accessory places', fr: 'Places d’accessoires' },
};

/** A hull as it leaves the yard. */
export function hullFigures(key: HullKey | 'probe', lang: Language): Figure[] {
  const hull: Partial<Pick<HullDef, 'speedPcPerDay' | 'armorHp' | 'tankU' | 'containers' | 'pax' | 'survivalCrewDays' | 'slots'>> =
    key === 'probe' ? { speedPcPerDay: PROBE.speedPcPerDay, armorHp: PROBE.maxHp, tankU: PROBE.tankU } : HULLS[key];
  const values: [string, number | undefined][] = [
    ['speed', hull.speedPcPerDay],
    ['health', hull.armorHp],
    ['tank', hull.tankU],
    ['containers', hull.containers],
    ['passengers', hull.pax],
    ['provisions', hull.survivalCrewDays],
    ['guns', hull.slots?.weapon],
    ['accessories', hull.slots?.accessory],
  ];
  return values.filter(([, n]) => n !== undefined)
    .map(([id, n]) => ({ id, label: HULL_LABELS[id]![lang], value: figure(n!, lang) }));
}
