/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§5, 29–30 | docs/BALANCE_LOG.md Round 53 */
import type { AmmoStock } from '../ammunition.js';
import { BUILDINGS, type BuildingKey } from '../buildings.js';
import { DEPOSIT_COUNT_MAX } from '../formulas.js';
import {
  advanceGround, beginGround, GROUND, linkGroundSites, silentGuns, type GroundHero, type GroundSite, type GroundTuning,
} from '../groundAssault.js';
import { landTransport, transportHp, type GroundBattery } from '../groundLanding.js';
import {
  crossWithParty, embarkParty, landingCapacity, shareRoll, type GroundColony,
} from '../groundParty.js';
import { populationLimit } from '../orbitals.js';
import { RARITY_BASELINE_BONUS, RARITY_TIER_INDEX, STAT_ROLL_RANGE } from '../pods.js';
import { stableSplit } from '../popv2.js';
import { starterResidents } from '../residents.js';
import { SeededStream } from '../rng.js';
import { tradeCounts, type TradeTargets } from '../trades.js';
import type { NpcRole, PlanetSize } from '../types.js';
import type { UnitKey } from '../units.js';
import { AMMO_WORLDS } from './ammunitionRound.js';

const carrier = { hull: 'civil_m' } as const;
export const FORCE = landingCapacity(carrier);
export const PREPARATIONS = {
  none: { armour: 1, cover: false }, armour: { armour: 2, cover: false },
  cover: { armour: 1, cover: true }, both: { armour: 2, cover: true },
} as const;
export type Preparation = keyof typeof PREPARATIONS;
export interface Theatre {
  size: PlanetSize;
  sites: GroundSite[];
  guns: GroundBattery[];
  stock: AmmoStock;
  origin: GroundColony;
  colony: GroundColony;
  attack: TradeTargets;
  defence: TradeTargets;
  priority: string[];
  standing: string[];
  present: boolean;
  condition: number;
}

/** Whole 5% rungs. Each side draws independently from exactly the same law. */
function contingent(random: SeededStream) {
  const rung = FORCE / 20;
  const roll = tradeCounts({ soldier: random.int(5, 16) * rung }, FORCE);
  for (const k of random.shuffle(['engineer', 'official', 'medic'] as const)) {
    roll[k] = random.int(0, roll.civilian / rung) * rung;
    roll.civilian -= roll[k];
  }
  return roll;
}

/** The local reserve can supply one more wave of the selected trades. */
export function district(population: number, mix: TradeTargets, random: SeededStream): GroundColony {
  const { soldier, medic, engineer, official } = mix;
  return { residents: starterResidents(stableSplit(population), (lo, hi) => random.uniform(lo, hi)),
    trades: { active: { soldier: 2 * soldier, medic: 2 * medic, engineer: 2 * engineer, official: 2 * official } } };
}

export function battery(id: string, key: UnitKey, level = 1): GroundBattery {
  return { id, key, level, powered: true, responds: true };
}

/** A linked unit has no vote. Neither commander gets the other side's postings. */
export function screened(t: Theatre, guns: GroundBattery[]): Theatre {
  const sites = linkGroundSites(t.sites, guns.filter(g => g.powered).map(g => g.id));
  return { ...t, sites, guns };
}

export function theatre(seed: string, index: number): Theatre {
  const r = new SeededStream(seed, 'ground:' + index);
  const size = (['s', 'm', 'l'] as const)[index % 3]!;
  const n = r.int(1, { s: 8, m: 12, l: 20 }[size]);
  const population = Math.min(populationLimit(size, 'F', false) / 2, 1100 + 110 * n);
  const keys: BuildingKey[] = ['mine', 'farm', 'waterworks', 'depot', 'warehouse', 'smelter', 'residential', 'refinery'];
  const sites: GroundSite[] = [];
  for (let i = 0; i < n; i++) {
    const pick = r.int(0, keys.length - 1), key = keys[pick]!;
    sites.push({ id: 'b' + i, status: 'active', key, level: ([1, 2, 3] as const)[r.weighted([70, 25, 5])]! });
    const limit = key === 'mine' ? DEPOSIT_COUNT_MAX : BUILDINGS[key].maxInstances;
    if (limit && sites.filter(s => s.key === key).length === limit) keys.splice(pick, 1);
  }
  const ids = sites.map(s => s.id);
  const attack = contingent(r), defence = contingent(r);
  const upper = (['turret_light', 'turret_heavy', 'cannon'] as const)[r.int(0, 2)]!;
  const lower = (['tank_ground', 'tank_antiair', 'tank_combined'] as const)[r.int(0, 2)]!;
  return screened({
    size, sites, attack, defence, guns: [], stock: AMMO_WORLDS.established.stock,
    origin: district(population, attack, r), colony: district(population, defence, r),
    priority: r.shuffle(ids), standing: r.shuffle(ids), present: index % 2 === 0, condition: r.uniform(0.5, 1),
  }, [battery('a', upper), battery('b', lower)]);
}

export function approach(t: Theatre, prep: Preparation, heroes: GroundHero[], carry = 0, duty: 'first' | 'relief' = 'first') {
  const { armour, cover } = PREPARATIONS[prep];
  const loaded = embarkParty(t.origin, t.attack, carrier, duty);
  const draws = heroes.filter(h => h.role === 'pilot')
    .map(h => RARITY_TIER_INDEX[h.rarity] * RARITY_BASELINE_BONUS * STAT_ROLL_RANGE[1]);
  const trip = crossWithParty(loaded.party, draws, carry);
  const entry = landTransport({ size: 'm', hp: transportHp('m', armour) * t.condition, armour, cover,
    distance: 0, crew: heroes, stock: t.stock, guns: t.guns, party: trip.alive });
  return { loaded, trip, entry };
}

export type Relief = 'attack' | 'defence' | 'both';
export function assault(t: Theatre, prep: Preparation, role?: NpcRole, relief?: Relief,
  rates: GroundTuning = GROUND) {
  const heroes: GroundHero[] = role ? [{ role, rarity: 'legendary' }] : [];
  const first = approach(t, prep, heroes);
  const { entry, loaded, trip } = first;
  if (entry.status !== 'landed') return { ...first, outcome: entry.status, battle: undefined, extra: undefined };
  const standing = { call: t.defence, priority: t.standing, leaflet: 'refuse' as const };
  // A present captain covers the linked installations first.
  const command = t.present ? { ...standing, priority: t.sites.filter(s => s.guns?.length).map(s => s.id) } : undefined;
  let state = beginGround({ prepared: entry.prepared, colony: t.colony, sites: t.sites, party: entry.ashore, priority: t.priority,
    standing, command, heroes });
  let extra;
  if (relief) {
    const hour = 12;
    state = advanceGround(state, hour - 1, [], rates);
    if (state.outcome === 'fighting') {
      if (relief !== 'defence') {
        const silent = silentGuns(state);
        extra = approach({ ...t, origin: loaded.home, attack: shareRoll(t.attack, FORCE / 2),
          stock: entry.stock, guns: t.guns.filter(g => !silent.includes(g.id)) }, prep, [], trip.carry, 'relief');
      }
      state = advanceGround(state, hour, [{ hour, landed: extra?.entry.ashore,
        call: relief !== 'attack' ? shareRoll(t.defence, FORCE / 2) : undefined }], rates);
    }
  }
  const battle = advanceGround(state, rates.hours, [], rates);
  return { ...first, outcome: battle.outcome, battle, extra };
}
export type Assault = ReturnType<typeof assault>;
