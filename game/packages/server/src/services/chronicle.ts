/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { calendarSql, currentClock } from '../sim/devClock.js';
import { observe } from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7.3 | docs/SCHEMA.md §074–075 | docs/DAT.md §14.5–14.6 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21–14.22 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/SCHEMA.md §128 | docs/DAT.md §14.109 */
import {peopleCounts,residentsOf,ROLE_TO_ARCHETYPE,type NpcRole} from '@atg/shared';
import type pg from 'pg';
/** All writes execute in the transaction of the successful command.
 * Do not broadcast proposed, unpaid, future or historical actions. */
/** Call once the founding has written its residents: the world was empty, so
 * it then holds exactly the settlers who landed. Their peoples are written with
 * the report and never read from the world again. */
export async function chronicleColony(c: pg.PoolClient, bodyId: string, founder: string, at: number) {
  const {rows:[world]}=await c.query(
    'SELECT population,pop_children,pop_seniors,peoples FROM bodies WHERE id=$1',[bodyId],
  );
  const children=Number(world.pop_children), seniors=Number(world.pop_seniors);
  const settlers=peopleCounts(residentsOf(
    {children,actives:Number(world.population)-children-seniors,seniors},world.peoples,
  ));
  await c.query(
    `INSERT INTO news_events(kind,occurred_at,actor_id,body_id,settlers)
   VALUES ('settled',$1,$2,$3,$4)`,
    [new Date(at), founder, bodyId, settlers],
  );
}
export async function chronicleGovernors(
  c: pg.PoolClient,
  bodyId: string,
  officers: string[],
  at: number,
) {
  if (!officers.length) return;
  const {rows:appointments}=await c.query(
    `INSERT INTO news_events(kind,occurred_at,actor_id,body_id,official_role,official_people,official_id)
 SELECT 'governor',$1,n.owner_id,n.bound_host_id,n.role,n.people,n.id
 FROM npcs n JOIN bodies b ON b.id=n.bound_host_id AND b.owner_id=n.owner_id
 WHERE n.id=ANY($2::uuid[]) AND n.bound_host_type='planet' AND n.bound_host_id=$3 RETURNING id,official_role`,
    [new Date(at), officers, bodyId],
  );
  for(const entry of appointments){
    await observe(c,'personnel','governor:'+entry.id,at,{kind:'appointment',archetype:ROLE_TO_ARCHETYPE[entry.official_role as NpcRole]})
  }
}
export async function chronicleCharter(c: pg.PoolClient, id: string) {
  await c.query(
    `INSERT INTO news_events(kind,occurred_at,actor_id,faction_id)
 SELECT 'charter',${currentClock() ? calendarSql() : 'minted_at'},owner_id,id FROM factions WHERE id=$1 AND minted_at IS NOT NULL`,
    [id],
  );
}
export async function chronicleGate(c: pg.PoolClient, id: string, opened?: Date) {
  await c.query(
    `INSERT INTO news_events(kind,occurred_at,actor_id,body_id,peer_body_id,gate_id,scheduled_at)
 SELECT CASE WHEN status='active' THEN 'gate_online' ELSE 'gate_planned' END,
   COALESCE($2::timestamptz,created_at),owner_id,a_body_id,b_body_id,id,completes_at
 FROM stargates WHERE id=$1 AND owner_id IS NOT NULL
 AND (status='active' AND $2 IS NOT NULL OR status='building' AND $2 IS NULL)`,
    [id, opened ?? null],
  );
}
/** A toll has an effect only when both the posted commodity and a
 * positive rate are set. Coalesce equivalent updates under the gate lock. */
export async function chroniclePrice(
  c: pg.PoolClient,
  gate: pg.QueryResultRow,
  next: { resource: string | null; amount: number },
) {
  const before = gate.toll_resource ? Number(gate.toll_amount ?? 0) : 0;
  const after = next.resource ? next.amount : 0;
  if (before === after && (after === 0 || gate.toll_resource === next.resource)) return;
  // Server clock at the locked revision, independent of transaction start.
  await c.query(
    `INSERT INTO news_events(kind,occurred_at,actor_id,body_id,peer_body_id,gate_id,
   previous_amount,toll_resource,toll_amount)
 VALUES ('toll',${calendarSql('clock_timestamp()')},$1,$2,$3,$4,$5,$6,$7)`,
    [gate.owner_id, gate.a_body_id, gate.b_body_id, gate.id, before, after ? next.resource : null, after],
  );
}
