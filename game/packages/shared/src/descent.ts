/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/BALANCE_LOG.md Round 51 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 */
import { groundFire } from './combat.js';
import { compareTurn } from './fleetVolley.js';
import { RARITY_TIER_INDEX } from './pods.js';
import type { Rarity } from './types.js';
import type { UnitKey } from './units.js';

export const DESCENT = {
  armour: 2, coverRounds: 5, savingPerGrade: 0.01,
  shield: 0.15, finalProtection: 0.2, bands: ['hover', 'landing', 'landing'] as const,
};
export type DescentBand = typeof DESCENT.bands[number];
export type DescentPlan = ReturnType<typeof descentPlan>;
/** `ammo` is the share of power that the store gives the gun (COMBAT §30); a dry
 * gun has 0 and passes its turn. A study without a store fires at full power. */
export type DescentGun = { id: string; key: UnitKey; level: number; bonus?: number; fired?: number; ammo?: number };

/** Only information belonging to the attacking captain enters this calculation. */
export function descentPlan(armour: number, cover: boolean, crew: readonly {role: string; rarity: Rarity}[]) {
  const saving = (role: string) => DESCENT.savingPerGrade * Math.max(0,
    ...crew.filter(member => member.role === role).map(member => RARITY_TIER_INDEX[member.rarity]));
  return {
    shield: !cover && armour >= DESCENT.armour ? DESCENT.shield : 0,
    prepared: cover || armour >= DESCENT.armour,
    cover,
    hover: saving('pilot'),
    landing: saving('scientist'),
  };
}

export function descentShot(guns: readonly DescentGun[], band: DescentBand, plan: DescentPlan,
  distance: number, mitigation: number, final = false) {
  if (band === 'hover' && plan.cover) return;
  const candidates = guns.map(gun => ({ ...gun, fired: gun.fired ?? 0, joined: 0, cohort: 0,
    power: groundFire(gun.key, gun.level, band, distance) * (gun.ammo ?? 1) * (1 + (gun.bonus ?? 0)) }));
  const gun = candidates.filter(g => g.power > 0).sort(compareTurn)[0];
  if (!gun) return;
  const damage = gun.power * (1 - mitigation) * (1 - plan.shield) * (1 - plan[band]);
  return { id: gun.id, damage: final ? damage * (1 - DESCENT.finalProtection) : damage };
}
