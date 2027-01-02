/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DAT.md §14.138 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O4-18 | docs/COMBAT.md §3 | docs/DESIGN_GUIDE.md §9.2 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–§3 | docs/MASTER_PLAN.md §W3 | docs/FLIGHT.md §2/§12–§13 | docs/DESIGN_GUIDE.md §8.1 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { surfaceRotation, fireAtSurface, type ActiveRotation } from './groundRotation.js';
import { lockFleets } from './hullLocks.js';
import { localTruce } from './groundTruce.js';
import { compareTurn, term, GENERIC_MINE } from '@atg/shared';
import { hitStore, hitWorld } from '../custody/incidents.js';
import { openingSalvo } from '../observatory/materiel.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–§5 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/MANUAL_PLAN.md §6 */
import {
  isGenerator,
  COMBAT, ammunition, combatDistance, escapeRound, groundFire, simultaneousVolley, unitStats,
  type CombatHit, type Combatant, type FireOrder, type Vec2,
} from '@atg/shared';
import type pg from 'pg';
import { recomputePlanetRates } from '../sim/rebase.js';
import type { GameEvent } from '../sim/events.js';
import { witness } from './fleetRadar.js';
import { damageHull, destroyBuilding, destroyShip, destroyUnit } from './combatDamage.js';
/** @spec docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
import { groupedLosses } from '../sim/lossSettlement.js';
import { interruptAnchorTransfer } from './ships.js';
import { restartImpounds } from './combatGround.js';
import { atmosphericState, exposed, fighters, hullRows, inReach, type Fighter } from './combatHulls.js';
import { resolveShips, ownTacticReceipts } from './fleetTactics.js';
import { combatMs, type CombatReader, groundGuard, isSanctuary, shieldCovers, shieldsFor } from './combatRules.js';
import { roundMs, scheduleRound, identifies } from './combatOrders.js';
import { governingRoll } from './speciality.js';
import { projectSalvo, reportCombat, type SalvoSubject } from './combatReports.js';
import {
  ammoStore, chargeShot, dryNote, heldReceipts, spentNote, withNotes, type DryBattery,
} from './garrisonAmmo.js';

type Row = pg.QueryResultRow;
type Screen = Combatant & { row: Row; protected: boolean };

interface Battlefield {
  rotation?: ActiveRotation;
  position: Vec2;
  owner: string;
  units: Screen[];
  objective: Combatant | null;
  /** Extra fire of the owner's own guns under a governor who is a soldier. */
  fireBonus: number;
  /** What the store of the world holds for a shot. */
  store: Awaited<ReturnType<typeof ammoStore>>;
}

async function defendingSite(
  c: CombatReader, battle: Row, nowMs: number, lock=true, storeMs=nowMs,
): Promise<Battlefield | null> {
  const { rows } = await c.query(
    "SELECT id,owner_id,x,y FROM bodies WHERE id=$1 AND body_type='planet'"+(lock?' FOR UPDATE':''), [battle.body_id],
  );
  const site = rows[0];
  if (!site?.owner_id) return null;
  if (battle.mode === 'raid') {
    if (site.owner_id !== battle.defender_id || await groundGuard(c, site.id, nowMs, false)) return null;
    if (shieldCovers((await shieldsFor(c,[site.owner_id])).get(site.owner_id), site, nowMs)) return null;
  } else if (await isSanctuary(c, site.id)) return null;
  const { rows: active } = await c.query(
    `SELECT * FROM ground_units WHERE body_id=$1 AND status IN ('installed','returning') AND powered
       ORDER BY id${lock?' FOR UPDATE':''}`, [site.id],
  );
  const shields = await shieldsFor(c, active.map((u) => u.owner_id));
  const units: Screen[] = active.map((u) => {
    const stats = unitStats(u.unit_key, u.level);
    return {
      id: u.id, name: `${term('en', u.unit_key)} L${u.level}`, hp: u.hp,
      threat: stats.attack, mitigation: stats.mitigation, row: u,
      protected: shieldCovers(shields.get(u.owner_id), site, nowMs),
    };
  });
  let objective: Combatant | null = null;
  if (battle.focus_building_id) {
    const { rows: buildings } = await c.query(
      `SELECT id,key,level,combat_hp,recipe='generic_mine' OR config @> '{"genericMine":true}' AS separator
         FROM buildings WHERE body_id=$1 AND id=$2`+(lock?' FOR UPDATE':''),
      [site.id, battle.focus_building_id],
    );
    const b = buildings[0];
    if (b) objective = {
      id: b.id, name: `${term('en', b.separator ? GENERIC_MINE.recipe : b.key)} L${b.level}`,
      hp: b.combat_hp ?? COMBAT.buildingHp[b.level - 1], threat: 0, mitigation: 0,
    };
  }
  return {
    rotation: await surfaceRotation(c, site.id, combatMs(battle.next_at)),
    position: { x: site.x, y: site.y }, owner: site.owner_id, units, objective,
    fireBonus: await governingRoll(c, 'soldier', site.id),
    store: units.length ? await ammoStore(c, site.id, storeMs, lock) : { stock: {}, writtenMs: storeMs },
  };
}

function duty(ship: Fighter): boolean {
  return ship.stats.canFire && (ship.row.side === 'attack'
    || (ship.row.combat_retaliate && ship.row.combat_posture !== 'hold'));
}

async function shots(
  c:CombatReader,battle: Row, fleet: Fighter[], ground: Battlefield | null,commit=false,dry?:DryBattery[],
): Promise<FireOrder[]> {
  const orders: FireOrder[] = [];
  // A late wing or a moving escort can bring both commanders into
  // another fight. Remove that pair before targeting or billing a shot.
  const held = await localTruce(c,combatMs(battle.next_at),fleet,battle.body_id);
  const screen=battle.mode==='screen';
  const manual=new Map<string,string>();
  if(screen){
    const {rows}=await c.query('SELECT unit_id,target_id FROM combat_screen_orders WHERE engagement_id=$1',[battle.id]);
    for(const entry of rows)manual.set(entry.unit_id,entry.target_id);
  }
  const contacts = new Map<string,boolean>();
  async function unknown(owner:string,peer:string,site?:string){
    const key=owner+'/'+peer+'/'+(site??'');
    if(!contacts.has(key))contacts.set(key,await identifies(c,owner,peer,site));
    return !contacts.get(key);
  }
  for (const ship of fleet) {
    if (!duty(ship)) continue;
    const source = ship;
    const priority = ship.row.combat_priority;
    const firesAtSite = (battle.mode === 'raid' && ship.row.side === 'attack') || (screen && ship.row.side==='defense');
    if (firesAtSite && ground) {
      if (held(ship.row.owner_id,ground.owner,ship.row)) continue;
      if (atmosphericState(ship.row, battle.body_id) !== 'hover' || !inReach(ship, ground.position)) continue;
      const candidates = ground.units.length
        ? ground.units.filter((u) => !u.protected && u.row.owner_id !== ship.row.owner_id
          && !held(ship.row.owner_id,u.row.owner_id,ship.row))
        : battle.mode === 'raid' && ground.objective ? [ground.objective] : [];
      orders.push({
        source, priority, focusId: screen?
          ground.units.find(u=>manual.get(u.id)===ship.id)?.id:battle.focus_building_id,
        candidates: candidates.map((target) => ({ target, power: ship.stats.ground })),
      });
    } else {
      let enemies = fleet.filter((other) => other.row.side !== ship.row.side && !other.protected
        && !held(ship.row.owner_id,other.row.owner_id,ship.row,other.row)
        && other.row.owner_id !== ship.row.owner_id && inReach(ship, other.position));
      if(ship.row.automatic_order) {
        if(!['all','unknown'].includes(ship.row.combat_posture))continue;
        if(ship.row.combat_posture==='unknown'){
          const valid=[];
          for(const target of enemies){
            if(await unknown(ship.row.owner_id,target.row.owner_id,ship.row.hover_body_id))valid.push(target);
          }
          enemies=valid;
        }
      }
      orders.push({
        source, priority, focusId: ship.row.focus_ship_id,
        candidates: enemies.map((target) => ({ target, power: ship.stats.air })),
      });
    }
  }
  if (ground) {
    for (const unit of ground.units) {
      const u = unit.row;
      // A manual fire order is scoped to its commander. Reinforcing
      // guests cannot silently commit the host's whole garrison to a war.
      const selected=manual.get(u.id);
      if(u.status!=='installed'||unit.protected||screen&&u.owner_id!==battle.initiator_id)continue;
      if(!screen && u.posture==='hold')continue;
      // A dry battery keeps what it sees and its standing order, and fires
      // nothing: the turn goes to the next one that can.
      const load=ammunition(ground.store.stock,u.unit_key,u.level);
      const candidates=[],reached=new Set<string>();
      for(const target of fleet){
        if (held(ground.owner,target.row.owner_id,target.row) || held(u.owner_id,target.row.owner_id,target.row)) continue;
        if (ground.rotation?.captain === target.row.owner_id && ground.rotation?.silent.includes(u.id)) continue;
        if(target.row.owner_id===ground.owner || target.row.owner_id===u.owner_id || target.protected
         || target.row.side!==(screen?'defense':'attack'))continue;
        if(screen && target.id!==selected){
          if(u.posture==='unknown'){
            if(!await unknown(u.owner_id,target.row.owner_id,battle.body_id))continue;
          }else if(u.posture!=='all')continue;
        }
        const range=groundFire(u.unit_key,u.level,atmosphericState(target.row,battle.body_id),
          combatDistance(ground.position,target.position));
        if(!(range>0))continue;
        reached.add(target.id);
        const power=range*load.power*(u.owner_id===ground.owner?1+ground.fireBonus:1);
        if(power>0)candidates.push({target,power});
      }
      const manualFire=!!selected&&reached.has(selected);
      if(reached.size&&!load.power)dry?.push({id:u.id,owner:u.owner_id,key:u.unit_key,level:u.level});
      if(commit&&selected&&!manualFire){
        await c.query('DELETE FROM combat_screen_orders WHERE engagement_id=$1 AND unit_id=$2',[battle.id,u.id]);
      }
      if(candidates.length) orders.push({
        source:unit, priority:manualFire?'focus':u.priority,focusId:manualFire?selected:undefined,candidates,
      });
    }
  }
  return orders;
}

/** Read and resolution use the same one-slot queue for a site. A second
 * screen order keeps its own focus until the next eligible turn. */
async function surfaceSelection(
  c:CombatReader,battle:Row,fleet:Fighter[],ground:Battlefield,commit:boolean,dry?:DryBattery[],
) {
 const orders=await shots(c,battle,fleet,ground,commit,dry)
 const {rows}=await c.query('SELECT unit_id,fired_round FROM combat_ground_turns WHERE engagement_id=$1',[battle.id])
 const counters=new Map(rows.map(r=>[r.unit_id,r.fired_round as number]))
 const selected=new Map<string,{rank:Parameters<typeof compareTurn>[0];order:FireOrder;ground:boolean}>()
 const turn=battle.round_no+1
 const local = battle.mode === 'screen' ? 'attack' : 'defense'
 const rotation = ground.rotation
 for(const order of orders){
   if(!(order.source.hp>0)||!order.candidates.some(t=>t.target.hp>0&&t.power>0))continue
   const id=order.source.id
   const ship=fleet.find(s=>s.id===id)
   const side=ship?.row.side??(battle.mode==='screen'?'attack':'defense')
   const rank={id,joined:Number(ship?.row.joined_round??0),cohort:Number(ship?.row.entry_cohort??0),
      fired:ship?Number(ship.row.fired_round??0):counters.get(id)??0}
   const prior=selected.get(side)
   if(Math.max(rank.fired,rank.joined)>=turn)continue
   if(rotation && side===local){
     if(!rotation.ready)continue
     // Compare absolute instants: a descent has no raid round number.
     const stamp=(n:number)=>n ? combatMs(battle.started_at) + n * roundMs() : 0
     rank.joined=stamp(rank.joined)
     rank.fired=Math.max(stamp(rank.fired),rotation.fired[id]??0)
   }
   if(prior&&compareTurn(prior.rank,rank)<=0)continue
   selected.set(side,{rank,order,ground:!ship})
 }
 if(commit){
   const responder = selected.get(local)
   if (responder && rotation) await fireAtSurface(c,rotation.id,responder.order.source.id,combatMs(battle.next_at))
   for(const entry of selected.values()){
     if(entry.ground)await c.query(`INSERT INTO combat_ground_turns(engagement_id,unit_id,fired_round)
       VALUES($1,$2,$3) ON CONFLICT(engagement_id,unit_id) DO UPDATE SET fired_round=excluded.fired_round`,
       [battle.id,entry.order.source.id,turn])
     else await c.query('UPDATE combat_participants SET fired_round=$3 WHERE engagement_id=$1 AND ship_id=$2',
       [battle.id,entry.order.source.id,turn])
   }
 }
 return [...selected.values()].map(s=>s.order)
}

export async function surfaceForecast(c:CombatReader,battle:Row,fleet:Fighter[],when:number){
 // The store as the coming round will find it.
 const ground=await defendingSite(c,battle,when,false,Math.max(when,combatMs(battle.next_at)))
 if(!ground)return []
 const selected=await surfaceSelection(c,battle,fleet.filter(s=>!s.protected),ground,false)
 return selected.map(o=>o.source.id)
}

/** Read only. Share the exact eligibility filter with orders and the watch. */
export function duelOrders(c: CombatReader, fleet: Fighter[]) {
  return shots(c,{mode:'duel',next_at:fleet[0]?.row.next_at},fleet,null);
}

async function withdraw(
  c: pg.PoolClient, battle: Row, survivors: Fighter[], round: number, when: number,
  involved: Set<string>, stalled: ReadonlySet<string>,
): Promise<Set<string>> {
  const leaving = new Set<string>();
  if (battle.mode !== 'duel') return leaving;
  for (const ship of survivors) {
    const initiating = ship.row.side === 'attack';
    const requested = ship.row.retreat || (!initiating && ship.row.combat_evade);
    if (!requested || !ship.mobile || stalled.has(ship.id)) continue;
    const pursuers = survivors.filter((other) => other.row.side !== ship.row.side && inReach(other, ship.position));
    // Standing evasion only breaks a real pursuit. An explicit request also
    // ends for a ship nobody can reach, once its own term is served.
    if (!ship.row.retreat && !pursuers.length) continue;
    const speed = Math.max(0, ...pursuers.map((enemy) => enemy.stats.speed));
    const lock = escapeRound(initiating, speed, ship.stats.speed);
    if (round - Number(ship.row.joined_round) < lock) continue;
    leaving.add(ship.id);
    await c.query('DELETE FROM combat_participants WHERE ship_id=$1 AND engagement_id=$2', [ship.id, battle.id]);
    await reportCombat(c, involved, {
      incident: battle.id, when, kind: 'escape', round, title: `Disengaged · ${ship.name}`,
      detail: `Released after ${round - Number(ship.row.joined_round)} rounds in contact.`,
    });
  }
  return leaving;
}

/** Which dry batteries a reader may learn: all of them on his world, and his
 * own on another. */
function dryFor(reader: string, host: string | undefined, dry: readonly DryBattery[]) {
  return dryNote(dry.filter((d) => reader === host || reader === d.owner));
}

async function finish(
  c: pg.PoolClient, battle: Row, owners: Set<string>, when: number, round: number, reason: string,
  note: (reader: string) => string | undefined = () => undefined,
) {
  await c.query('DELETE FROM combat_engagements WHERE id=$1', [battle.id]);
  if (battle.body_id) await restartImpounds(c,battle.body_id,combatMs(battle.started_at),when);
  const held = battle.body_id
    ? await heldReceipts(c, [...owners], battle.id, combatMs(battle.started_at)) : new Map();
  for (const owner of owners) {
    // A reader who may learn of an empty battery reads the true reason: the
    // target can still be in range. The other side keeps the neutral one.
    const dry = note(owner);
    await reportCombat(c, [owner], {
      incident: battle.id, when, kind: round ? 'victory' : 'cancel', round,
      title: battle.mode === 'duel' ? 'Contact ended' : 'Siege lifted',
      detail: withNotes(dry ? 'No gun or ship can fire.' : reason, dry, spentNote(held.get(owner) ?? [])),
    });
  }
}

/** Only an edge for the exact persisted round can apply a volley.
 * All choices, including the last shot of a destroyed ship or gun, are
 * made before the first write. Locks apply to the participant rows too. */
export async function onRound(c: pg.PoolClient, event: GameEvent) {
  const when = event.dueAt.getTime();
  const { rows } = await c.query(
    'SELECT * FROM combat_engagements WHERE id=$1 FOR UPDATE', [event.payload.id],
  );
  const battle = rows[0];
  const round = Number(event.payload.round);
  if (!battle || combatMs(battle.next_at) !== when || battle.round_no + 1 !== round) return;
  const { rows: participants } = await c.query(
    'SELECT ship_id FROM combat_participants WHERE engagement_id=$1 ORDER BY ship_id FOR UPDATE', [battle.id],
  );
  // A volley may break a carrier: the hulls moored to it are taken with the fighters.
  await lockFleets(c, () => participants.map((p) => String(p.ship_id)), [battle.body_id]);
  const hulls = await hullRows(c, 's.id=ANY($1::uuid[])', [participants.map((p) => p.ship_id)], true);
  const ships = await fighters(c, hulls.filter(exposed), when);
  const ground = battle.body_id ? await defendingSite(c, battle, when) : null;
  const owners = new Set<string>([battle.initiator_id, battle.defender_id, ...ships.map((s) => s.row.owner_id)]);
  if (ground) {
    owners.add(ground.owner);
    for (const unit of ground.units) owners.add(unit.row.owner_id);
  }
  if (battle.body_id && !ground) {
    return finish(c, battle, owners, when, round - 1, 'The world or its protection changed.');
  }
  const fleet = ships.filter((s) => !s.protected);
  const dry: DryBattery[] = [];
  const orders=ground?await surfaceSelection(c,battle,fleet,ground,true,dry):await shots(c,battle,fleet,null);
  const destroyed = new Set<string>();
  const subjects = new Map<string, SalvoSubject>();
  // A breach and a destroyed hull, gun or building drop debris: one settlement
  // of each cell and world for the whole volley (DAT §14.100).
  const volley = await groupedLosses(c, async () => {
    const tactics=battle.mode==='duel'?await resolveShips(c,battle.id,fleet,orders,round,when):null
    const volleyed = tactics??simultaneousVolley(orders);
    const { impacts, pairs } = volleyed;
    const hits: CombatHit[] = volleyed.hits;
    if (!hits.length) return null;
    // One gun of a world fires in a round: it is paid before anything falls.
    const shot = pairs.findIndex((pair) => ground?.units.some((u) => u.id === pair.sourceId));
    if (ground && shot >= 0) {
      const unit = ground.units.find((u) => u.id === pairs[shot]!.sourceId)!.row;
      const load = ammunition(ground.store.stock, unit.unit_key, unit.level);
      await chargeShot(c, battle.body_id, load.spent, when);
      hits[shot] = { ...hits[shot]!, ammo: { world: battle.body_id, power: load.power, spent: load.spent } };
    }
    if(round===1 && ground && battle.mode==='raid')await openingSalvo(c,when,battle.id,fleet,ground.units)
    for (const ship of fleet) subjects.set(ship.id, {
      name: ship.name, owner: ship.row.owner_id,
      shape: { kind:'ship', category:ship.fit.category, size:ship.fit.size },
    });
    if (ground) {
      if (ground.objective) subjects.set(ground.objective.id, {
        name:ground.objective.name, owner:ground.owner, shape:{ kind:'structure' },
      });
      for (const unit of ground.units) subjects.set(unit.id, {
        name:unit.name, owner:unit.row.owner_id,
        shape:{ kind:'unit', key:unit.row.unit_key, level:unit.row.level },
      });
    }
    // A reinforcing gun may have opened fire after first contact. The
    // victim still has its radar until this simultaneous exchange resolves.
    for(const {sourceId,targetId} of pairs){
      const aggressor=fleet.find(f=>f.id===sourceId)
      const victim=subjects.get(targetId)
      if(aggressor && victim?.owner)
        await witness(c,victim.owner,battle.id,[aggressor],victim.name,when)
    }
    for (const impact of impacts) {
      const ship = fleet.find((s) => s.id === impact.id);
      const unit = ground?.units.find((u) => u.id === impact.id);
      const structure = ground?.objective?.id === impact.id ? ground.objective : null;
      const object = ship ?? unit ?? structure;
      if (!object) continue;
      if(ground && battle.body_id && impact.damage>0 && (structure || (unit && unit.row.owner_id===ground.owner))){
         await hitWorld(c,battle.body_id,when,impact.damage)
      }
      if(structure && impact.damage>0) await hitStore(c,structure.id,when,impact.damage);
      if (impact.hp > 0) {
        if (ship) await damageHull(c, ship.id, impact.hp, when);
        else if (unit) await c.query('UPDATE ground_units SET hp=$2 WHERE id=$1', [impact.id, impact.hp]);
        else {
          const { rows: [repair] } = await c.query(
            "SELECT body_id FROM works WHERE kind='repair' AND host_id=$1 AND closed_at IS NULL", [impact.id]);
          if (repair) await recomputePlanetRates(c, repair.body_id, when);
          const { rows: [hit] } = await c.query(
            `UPDATE buildings SET combat_hp=$2,incident_at=$3,condition_revision=condition_revision+1,
             repair_due_at=NULL WHERE id=$1 RETURNING key, body_id`, [impact.id, impact.hp, new Date(when)],
          );
          // An interrupted repair no longer holds the generator offline.
          if (hit && (repair || isGenerator(hit.key))) await recomputePlanetRates(c, hit.body_id, when);
        }
        continue;
      }
      destroyed.add(impact.id);
      if(ship){
        // Never award a combined kill or the defender's counter-fire to one pirate.
        const sources=pairs.flatMap((p,i)=>p.targetId===impact.id && (hits[i]?.damage??0)>0?[p.sourceId]:[])
        const attacker=sources.length===1?fleet.find(f=>f.id===sources[0]&&f.row.side==='attack'):null
        const aggressor=attacker&&attacker.row.owner_id&&attacker.row.owner_id!==ship.row.owner_id&&ship.row.owner_id&&ship.row.side==='defense'?
          {ship:attacker.id,owner:attacker.row.owner_id}:undefined
        // Shots were chosen while attached. Settle each live line at the lethal
        // round's timestamp, before either tank disappears with its hull.
        if (ship.fit.anchored) {
          const { rows: probes } = await c.query(
            `SELECT * FROM ships WHERE transfer_target_id=$1 OR (id=$1 AND transfer_target_id IS NOT NULL)
             ORDER BY id FOR UPDATE`, [ship.id],
          );
          for (const probe of probes) await interruptAnchorTransfer(c, probe, when);
        }
        await destroyShip(c, ship.row, ship.position, when, 'combat', aggressor, subjects.get(ship.id));
      }
      else if (unit && ground) await destroyUnit(c, unit.id, ground.position, when);
      else if (structure && ground) await destroyBuilding(c, structure.id, ground.position, when);
    }
    return { tactics, hits, impacts, pairs };
  });
  if (!volley) {
    return finish(c, battle, owners, when, round - 1, 'No legal target remains in range.',
      (reader) => dryFor(reader, ground?.owner, dry));
  }
  const { tactics, hits, impacts, pairs } = volley;
  const total = impacts.reduce((n, hit) => n + hit.damage, 0);
  for (const recipient of owners) {
    const view = projectSalvo(recipient, ground?.owner, subjects, hits, pairs, destroyed);
    // Assign screen positions only to observed hits. Do not copy a
    // hostile subject ID into the report, even when names collide.
    const mine=fleet.find(s=>s.row.owner_id===recipient)?.row.side??(battle.mode==='screen'?'attack':'defense')
    const cast=new Map<string,number>()
    let left=0,right=0
    const mark=(id:string)=>{
      const known=cast.get(id)
      if(known!==undefined)return known
      const side=fleet.find(s=>s.id===id)?.row.side??(battle.mode==='screen'?'attack':'defense')
      const position=side===mine?--left:++right
      cast.set(id,position)
      return position
    }
    view.hits.forEach((shot,index)=>{
      if (battle.mode === 'raid' && recipient === battle.initiator_id) shot.raidSite = battle.body_id;
      const pair=pairs[index]!
      shot.marks=[mark(pair.sourceId),mark(pair.targetId)]
    })
    if(tactics)ownTacticReceipts(view.hits,tactics,recipient,fleet)
    await reportCombat(c, [recipient], {
      incident: battle.id, when, kind: destroyed.size ? 'lost' : 'round', round,
      title: destroyed.size ? `Destroyed · ${view.losses.join(', ')}` : `Volley ${round}`,
      detail: withNotes(`${hits.length} hit${hits.length === 1 ? '' : 's'} · ${total.toFixed(1)} HP of fire`,
        dryFor(recipient, ground?.owner, dry)),
      hits: view.hits,
    });
  }
  const survivors = fleet.filter((s) => !destroyed.has(s.id));
  const stalled=new Set(tactics?.effects.filter(e=>e.kind==='drive').map(e=>e.id)??[])
  const leaving = await withdraw(c, battle, survivors, round, when, owners, stalled);
  const active = survivors.filter((s) => !leaving.has(s.id));
  const attack = active.some((s) => s.row.side === 'attack');
  const defense = active.some((s) => s.row.side === 'defense');
  const screen = ground?.units.some((u) => !destroyed.has(u.id) &&
    (battle.mode === 'raid' || u.row.owner_id === battle.initiator_id));
  const building = ground?.objective && !destroyed.has(ground.objective.id);
  const ongoing = battle.mode === 'duel' ? attack && defense : battle.mode === 'raid'
    ? attack && (screen || building) : screen && defense;
  if (!ongoing) {
    return finish(c, battle, owners, when, round,
      leaving.size ? 'Surviving ships broke contact.' : 'The firing objective has ended.');
  }
  const due = when + roundMs();
  await c.query('UPDATE combat_engagements SET round_no=$2,next_at=$3 WHERE id=$1',
    [battle.id, round, new Date(due)]);
  await scheduleRound(c, battle.id, round + 1, due);
}
