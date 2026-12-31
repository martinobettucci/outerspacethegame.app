/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 | docs/MANUAL_PLAN.md §10.118 */
import {
  COMBAT, DESCENT, ammunition, combatDistance, descentPlan, term,
  type CombatHit, type DescentPlan, type Rarity,
} from '@atg/shared';
import type pg from 'pg';
import { approachRound, type GroundRotation } from './groundSteps.js';
import { isPlayerAlly } from './diplomacyAccess.js';
import { guards } from '../messages/catalogue.js';
import { enqueue } from '../sim/events.js';
import { forgedAsleep } from '../sim/shipDrain.js';
import { damageHull, destroyShip } from './combatDamage.js';
import type { Fighter } from './combatHulls.js';
import { projectSalvo, reportCombat, type SalvoSubject } from './combatReports.js';
import { ammoStore, chargeShot, dryNote, heldReceipts, spentNote, withNotes } from './garrisonAmmo.js';
import { gameHoursMs, shieldCovers, shieldsFor, worldTitle, type CombatReader } from './combatRules.js';
import { governingRoll } from './speciality.js';

export function raidCover(hit: CombatHit, body: string, ship: string) {
  const r = hit.replay;
  if (!r || hit.raidSite !== body) return false;
  if (r.to.kind === 'screen' && r.targetLost) return r.from.kind === 'ship' && !!r.from.ownId;
  return r.from.kind === 'screen' && r.to.kind === 'ship' && !!r.to.ownId && r.to.ownId !== ship;
}

const interval = () => gameHoursMs(COMBAT.roundSeconds / 3600);

/** The board and order use precisely the same private receipts. */
export async function reviewDescent(c: CombatReader, actor: Fighter, now: number) {
  const s = actor.row;
  const { rows } = await c.query<{hits: CombatHit[]}>(
    `SELECT hits FROM combat_reports WHERE player_id=$1 AND event_at BETWEEN $2 AND $3
       AND kind IN ('round','lost')`, [s.owner_id, new Date(now - DESCENT.coverRounds * interval()), new Date(now)]);
  const cover = rows.some(row => row.hits.some(hit => raidCover(hit, s.hover_body_id, actor.id)));
  const members: {role:string; rarity:Rarity; own:boolean; people:string}[] = s.members ?? [];
  const asleep = forgedAsleep(s, now);
  return descentPlan(s.upgrades?.armor ?? 1, cover,
    members.filter(m => m.own && !(asleep && m.people === 'forged')));
}

export async function landingRights(c: CombatReader, body: string, attacker: string, started?: Date) {
  const title = await worldTitle(c, body);
  if (!title?.owner_id) return guards.missingRuler;
  if (title.worlds <= 1) return guards.lastPlanet;
  const { rows: [war] } = await c.query(
    `SELECT begun_at,truce_by FROM hostilities WHERE player_a=least($1::uuid,$2::uuid)
       AND player_b=greatest($1::uuid,$2::uuid)`, [attacker, title.owner_id]);
  if (started) return !war || war.begun_at > started ? guards.interruptedLanding : null;
  return war?.truce_by ? guards.landingTruce : null;
}

export async function scheduleDescent(c: pg.PoolClient, landing: string, now: number,
  plan: DescentPlan, step = 0, fired: Record<string,number> = {}) {
  await enqueue(c, 'combat_operation', new Date(now + interval()), {landing, step, plan, fired});
}

/** Only a scheduled edge, never the POST, reads the defence. The locked
 * operation reserves one corridor. A live siege interrupts rather than
 * lending its batteries a second activation. */
export async function flyDescent(c: pg.PoolClient, hold: pg.QueryResultRow, actor: Fighter,
  world: pg.QueryResultRow, now: number, step: number, plan: DescentPlan, fired: Record<string,number>) {
  const result = await flyTransport(c, hold, actor, world, now, step, plan, { fired, ready: true, silent: [] });
  if (result.status === 'turned') return guards.interruptedLanding;
  if (result.status === 'continue') {
    await scheduleDescent(c, hold.id, now, plan, step + 1,
      result.shot ? { ...fired, [result.shot.id]: step + 1 } : fired);
  }
}

/** The M without passengers and the Civil with a party use the same
 * selection, damage, ammunition debit, destruction and private replays. */
export async function flyTransport(c: pg.PoolClient, hold: pg.QueryResultRow, actor: Fighter,
  world: pg.QueryResultRow, now: number, step: number, plan: DescentPlan, rotation: GroundRotation) {
  const { rows } = await c.query(
    `SELECT * FROM ground_units WHERE body_id=$1 AND powered AND status IN ('installed','returning')
       ORDER BY id FOR UPDATE`, [world.id]);
  const partners = new Set<string>();
  for (const owner of new Set(rows.map(u => u.owner_id as string))) {
    if (owner !== world.owner_id && await isPlayerAlly(c, hold.owner_id, owner)) partners.add(owner);
  }
  const shields = await shieldsFor(c, rows.map(u => u.owner_id));
  const point = { x:world.x, y:world.y };
  const bonus = await governingRoll(c, 'soldier', world.id);
  const guns = rows.filter(u => u.status === 'installed' && u.posture !== 'hold' && u.hp > 0
    && u.owner_id !== hold.owner_id && !partners.has(u.owner_id) && !shieldCovers(shields.get(u.owner_id), point, now));
  const stock = guns.length ? (await ammoStore(c, world.id, now, true)).stock : {};
  const result = approachRound({ hp: actor.hp, step, distance: combatDistance(point, actor.position),
    mitigation: actor.mitigation, plan, stock, guns: rows.map(u => ({ id:u.id, key:u.unit_key, level:u.level,
      bonus:u.owner_id === world.owner_id ? bonus : 0, powered: true, responds: guns.includes(u) })) }, rotation);
  const { shot } = result;
  const recipients = [hold.owner_id, hold.defender_id];
  if (shot) {
    const gun = guns.find(u => u.id === shot.id)!;
    const name = `${term('en', gun.unit_key)} L${gun.level}`;
    const subjects = new Map<string,SalvoSubject>([
      [gun.id, {owner:gun.owner_id, name, shape:{kind:'unit', key:gun.unit_key, level:gun.level}}],
      [actor.id, {owner:hold.owner_id, name:actor.name, shape:{kind:'ship', category:actor.fit.category, size:actor.fit.size}}],
    ]);
    const lost = result.status === 'wreck';
    const { power, spent } = shot;
    await chargeShot(c, world.id, spent, now);
    // Project the goods from the actual wreck for the same private readers.
    if (lost) await destroyShip(c, actor.row, actor.position, now, 'combat', undefined, subjects.get(actor.id));
    for (const player of new Set([...recipients, gun.owner_id])) {
      const view = projectSalvo(player, world.owner_id, subjects,
        [{source:name, target:actor.name, damage:shot.damage, ammo:{world:world.id, power, spent}}],
        [{sourceId:gun.id, targetId:actor.id}],
        new Set(lost ? [actor.id] : []));
      await reportCombat(c, [player], {
        incident:hold.id, when:now, round:step + 1, kind:lost ? 'lost' : 'round', hits:view.hits,
        title:lost ? `Destroyed · ${actor.name}` : `Volley ${step + 1}`,
        detail:`1 hit · ${shot.damage.toFixed(1)} HP of fire`,
      });
    }
    if (lost) return result;
    await damageHull(c, actor.id, result.hp, now);
  }
  if (result.status === 'landed' && step === DESCENT.bands.length - 1) {
    // The owner of the world reads what the descent spent and which batteries
    // are left without ore.
    const after = guns.length ? (await ammoStore(c, world.id, now)).stock : {};
    const dry = guns.filter(u => !ammunition(after, u.unit_key, u.level).power)
      .map(u => ({id:u.id, owner:u.owner_id, key:u.unit_key, level:u.level}));
    const since = now - (DESCENT.bands.length + 1) * interval();
    const held = await heldReceipts(c, recipients, hold.id, since);
    for (const reader of recipients) {
      const own = dry.filter(d => reader === world.owner_id || reader === d.owner);
      await reportCombat(c, [reader], {incident:hold.id, when:now, kind:'occupy', title:'Touchdown',
        detail:withNotes('The occupation continues.', dryNote(own), spentNote(held.get(reader) ?? []))});
    }
  }
  return result;
}
