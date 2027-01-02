/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DAT.md §§14.138, 14.141, 14.151 */
import { AMMO_GOODS, ammunition, type AmmoStock, type ShotBill } from './ammunition.js';
import { isInColonyGrace } from './colonization.js';
import { COMBAT, protectedAt } from './combat.js';
import { DESCENT, descentPlan, descentShot, type DescentGun, type DescentPlan } from './descent.js';
import type { GroundHero } from './groundAssault.js';
import { emptyParty, partySize, type GroundParty } from './groundParty.js';
import { armorHpMult } from './items.js';
import { HULLS } from './ships.js';
import type { HullSize } from './types.js';

/** Server facts for an owned, foreign target. Check at admission and again at
 * transfer. No guns, hidden buildings or crew enter a review or a refusal. */
export interface GroundRights {
  /** Account protection and the founding bond count real days. */
  wallMs?: number;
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
    (!r.starter || (r.starter.boundUntilMs !== null && r.starter.boundUntilMs <= (r.wallMs ?? r.nowMs))) &&
    !protectedAt(createdMs, voided, distancePc, r.wallMs ?? r.nowMs) &&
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

export interface LandingRound {
  hp: number;
  step: number;
  distance: number;
  mitigation: number;
  plan: DescentPlan;
  stock: AmmoStock;
  guns: readonly GroundBattery[];
}

/** One live step. The caller pays only this receipt, then re-reads the
 * screen, stores, hit points and rotation for the following step. */
export function landingRound({ hp, step, distance, mitigation, plan, guns, stock }: LandingRound) {
  const band = DESCENT.bands[step];
  if (!band || !(hp > 0)) throw new RangeError('Invalid descent step');
  const screen = guns.filter(g => g.powered);
  if (!step && !screen.length) return { status: 'landed' as const, hp };
  if (!plan.prepared) return { status: 'turned' as const, hp };
  const final = step === DESCENT.bands.length - 1;
  const ready = screen.filter(g => g.responds).map(g => ({ ...g, ammo: ammunition(stock, g.key, g.level).power }));
  const hit = descentShot(ready, band, plan, distance, mitigation, final);
  const gun = hit && ready.find(g => g.id === hit.id);
  const shot = gun && hit ? { ...hit, power: gun.ammo, spent: ammunition(stock, gun.key, gun.level).spent } : undefined;
  const left = hp - (shot?.damage ?? 0);
  if (left < 1e-8) return { status: 'wreck' as const, hp: 0, shot };
  return { status: final ? 'landed' as const : 'continue' as const, hp: left, shot };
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
  const guns = input.guns.map(g => ({ ...g }));
  const last = input.guns.reduce((rank, g) => Math.max(rank, g.fired ?? 0), 0);
  const mitigation = COMBAT.armorMitigation * (armour - 1);
  for (const step of DESCENT.bands.keys()) {
    const next = landingRound({ hp, step, distance, mitigation, plan, guns, stock });
    const shot = next.shot;
    if (shot) {
      const gun = guns.find(g => g.id === shot.id)!;
      gun.fired = last + step + 1;
      const { spent, id, damage } = shot;
      for (const good of AMMO_GOODS) if (spent[good]) stock[good] = Math.max(0, stock[good]! - spent[good]!);
      shots.push({ id, damage, spent, fired: gun.fired });
    }
    hp = next.hp;
    if (next.status !== 'continue') return result(next.status);
  }
  throw new RangeError('Incomplete descent');
}
