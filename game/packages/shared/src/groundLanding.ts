/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DAT.md §§14.138, 14.141, 14.151 */
import { AMMO_GOODS, ammunition, type AmmoStock, type ShotBill } from './ammunition.js';
import { isInColonyGrace } from './colonization.js';
import { COMBAT, protectedAt } from './combat.js';
import { DESCENT, descentPlan, descentShot, type DescentGun } from './descent.js';
import type { GroundHero } from './groundAssault.js';
import { emptyParty, partySize, type GroundParty } from './groundParty.js';
import { armorHpMult } from './items.js';
import { HULLS } from './ships.js';
import type { HullSize } from './types.js';

/** Server facts for an owned, foreign target. Check at admission and again at
 * transfer. No guns, hidden buildings or crew enter a review or a refusal. */
export interface GroundRights {
  nowMs: number;
  scale: number;
  worlds: number;
  authority: boolean;
  sanctuary: boolean;
  truce: boolean;
  pendingTruce: boolean;
  siege: boolean;
  /** Absent at commitment. Only live ground posts can coexist with a raid. */
  hold?: { sameWar: boolean; occupier: boolean; posts: boolean };
  account: { createdMs: number; voided: boolean; distancePc: number };
  starter?: { boundUntilMs: number | null };
  colonizedMs?: number;
}
export function groundAllowed(r: GroundRights) {
  const { createdMs, voided, distancePc } = r.account;
  if (r.hold ? !r.hold.sameWar || !r.hold.occupier : r.pendingTruce) return false;
  if (r.siege && !r.hold?.posts) return false;
  return r.worlds > 1 && r.authority && !r.sanctuary && !r.truce &&
    (!r.starter || (r.starter.boundUntilMs !== null && r.starter.boundUntilMs <= r.nowMs)) &&
    !protectedAt(createdMs, voided, distancePc, r.nowMs) &&
    (r.colonizedMs === undefined || !isInColonyGrace(r.colonizedMs, r.nowMs, r.scale));
}

/** Powered installed or returning units screen. Only a legal responder fires. */
export type GroundBattery = Omit<DescentGun, 'ammo'> & { powered: boolean; responds: boolean };
export interface Approach {
  size: HullSize;
  hp: number;
  armour: 1 | 2 | 3;
  cover: boolean;
  distance: number;
  crew: readonly GroundHero[];
  stock: AmmoStock;
  guns: readonly GroundBattery[];
  orbit?: boolean;
  party: GroundParty;
}
export function transportHp(size: HullSize, armour: Approach['armour']) {
  return HULLS[`civil_${size}`].armorHp * armorHpMult(armour === 1 ? {} : { armor: armour });
}

/** Private simulation of the §29.2 events on a fixed screen. Only the shot
 * selected by the real rotation consumes stock. Return disjoint passenger rolls. */
export function landTransport(input: Approach) {
  const { party, crew, armour, cover, distance } = input;
  let hp = input.hp;
  if (!Number.isFinite(hp) || hp <= 0 || hp > transportHp(input.size, armour)) throw new RangeError('Invalid hull');
  partySize(party);
  const stock = { ...input.stock };
  const plan = descentPlan(armour, cover, crew);
  const shots: { id: string; damage: number; spent: ShotBill; fired: number }[] = [];
  function result(status: 'turned' | 'wreck' | 'landed') {
    return { status, hp, stock, shots, prepared: plan.prepared, ashore: status === 'landed' ? party : emptyParty(),
      aboard: status === 'turned' ? party : emptyParty(), dead: status === 'wreck' ? party : emptyParty() };
  }
  if (input.orbit) return result('turned');
  const screen = input.guns.filter(g => g.powered);
  if (!screen.length) return result('landed');
  if (!plan.prepared) return result('turned');
  const guns = screen.filter(g => g.responds).map(g => ({ ...g }));
  const last = input.guns.reduce((rank, g) => Math.max(rank, g.fired ?? 0), 0);
  const mitigation = COMBAT.armorMitigation * (armour - 1);
  for (const [step, band] of DESCENT.bands.entries()) {
    const ready = guns.map(g => ({ ...g, ammo: ammunition(stock, g.key, g.level).power }));
    const shot = descentShot(ready, band, plan, distance, mitigation, step === DESCENT.bands.length - 1);
    if (!shot) continue;
    const gun = guns.find(g => g.id === shot.id)!;
    gun.fired = last + step + 1;
    const { spent } = ammunition(stock, gun.key, gun.level);
    for (const good of AMMO_GOODS) if (spent[good]) stock[good] = Math.max(0, stock[good]! - spent[good]!);
    shots.push({ ...shot, spent, fired: gun.fired });
    hp -= shot.damage;
    if (hp < 1e-8) {
      hp = 0;
      return result('wreck');
    }
  }
  return result('landed');
}
