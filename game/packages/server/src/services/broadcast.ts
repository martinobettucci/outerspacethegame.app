/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7.3 | docs/SCHEMA.md §074–075 | docs/DAT.md §14.5–14.6 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21–14.22 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
/** @spec docs/BACKLOG.md#O1-69 | docs/BROADCAST.md §7.1 | docs/SCHEMA.md §128 | docs/DAT.md §14.109 */
import { peoplesByNumber, RELAY_CAPACITY, type Bulletin, type Broadcast } from '@atg/shared';
import { visibleBodies } from './world.js';
import { currentBanner } from './diplomacyCore.js';

/** Only this serializer crosses into the client. No internal IDs except
 * for the opaque news edition, no role or population data on public leads. */
function toBulletin(r: pg.QueryResultRow): Bulletin {
  const head = { id: String(r.id), at: r.occurred_at.getTime() };
  const route = { origin: r.world, end: r.peer, controller: r.actor };
  switch (r.kind) {
    case 'settled': {
      // Names only: the recorded counts stay on the server.
      const peoples = r.settlers ? peoplesByNumber(r.settlers) : [];
      return { ...head, kind: 'settled', world: r.world, founder: r.actor, ...(peoples.length ? { peoples } : {}) };
    }
    case 'governor':
      return {
        ...head,
        kind: 'governor',
        world: r.world,
        role: r.official_role,
        people: r.official_people,
        gender: r.official_gender,
        face: r.official_face,
      };
    case 'charter':
      return { ...head, kind: 'charter', name: r.name, tag: r.tag };
    case 'gate_planned':
      return { ...head, ...route, kind: 'gate_planned', due: r.due.getTime() };
    case 'gate_online':
      return { ...head, ...route, kind: 'gate_online' };
    case 'toll':
      if (!(Number(r.toll_amount) > 0))
        return { ...head, ...route, kind: 'toll', change: 'waived', price: null };
      return {
        ...head,
        ...route,
        kind: 'toll',
        change: Number(r.previous_amount) > 0 ? 'adjusted' : r.restored ? 'restored' : 'new',
        price: { resource: r.toll_resource, amount: Number(r.toll_amount) },
      };
    default:
      throw Error('Unsupported bulletin');
  }
}
export async function visibleNews(
  pool: pg.Pool,
  viewer: string,
  timeScale: number,
  referenceTime?: number,
): Promise<Broadcast> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    // Acquire the connection before dating the snapshot. At high simulation
    // speeds even a short pool wait can encompass a whole appointment.
    const asOf = referenceTime ?? gameNow();
    const visible = await visibleBodies(c, viewer);
    const mine = await currentBanner(c, viewer);
    const flags = new Set<string>();
    if (mine && !mine.retiredUntil) flags.add(mine.id);
    const occupied: string[] = [];
    for (const body of visible) {
      if (!body.ownerId || body.annihilated) continue;
      occupied.push(body.id);
      if (body.banner && !body.banner.retiredUntil) flags.add(body.banner.id);
    }
    // Filter before LIMIT. No gaps in the list or counters from hidden events.
    // The current chart is the entire spatial authority, including share expiry.
    const { rows } = await c.query(
      `
     SELECT n.id,n.occurred_at,n.kind,n.settlers,w.name AS world,peer.name AS peer,
       p.display_name AS actor,n.official_people,n.official_role,
       officer.gender AS official_gender,officer.face AS official_face,f.name,f.tag,
       g.completes_at AS due,n.previous_amount,n.toll_amount,n.toll_resource,
       (n.kind='toll' AND EXISTS (
         SELECT 1 FROM news_events prior WHERE prior.gate_id=n.gate_id
           AND prior.kind='toll' AND (prior.occurred_at,prior.id)<(n.occurred_at,n.id)
           AND (prior.toll_amount>0 OR prior.previous_amount>0)
       )) AS restored
     FROM news_events n
     JOIN players p ON p.id=n.actor_id
     LEFT JOIN bodies w ON w.id=n.body_id
     LEFT JOIN bodies peer ON peer.id=n.peer_body_id
     LEFT JOIN stargates g ON g.id=n.gate_id
     LEFT JOIN factions f ON f.id=n.faction_id
     LEFT JOIN npcs officer ON officer.id=n.official_id AND n.kind='governor'
     WHERE n.occurred_at<$1::timestamptz+interval '1 millisecond' AND (
       (n.kind='charter' AND n.faction_id=ANY($4::uuid[]) AND f.minted_at IS NOT NULL)
       OR (n.body_id=ANY($3::uuid[]) AND (
         (n.kind='settled' AND w.owner_id=n.actor_id AND w.colonized_at=n.occurred_at)
         OR (n.kind='governor' AND w.owner_id=$2 AND n.actor_id=$2
           AND (w.colonized_at IS NULL OR w.colonized_at<=n.occurred_at)
           AND EXISTS (SELECT 1 FROM npcs npc WHERE npc.id=n.official_id AND npc.owner_id=$2
              AND npc.bound_host_type='planet' AND npc.bound_host_id=w.id
              AND npc.role=n.official_role AND npc.people=n.official_people))
         OR (n.peer_body_id=ANY($3::uuid[]) AND n.actor_id=g.owner_id
           AND g.owner_id IN (w.owner_id,peer.owner_id)
           AND g.a_body_id=w.id AND g.b_body_id=peer.id AND (
             (n.kind='gate_planned' AND g.status='building' AND g.completes_at IS NOT NULL)
             OR (n.kind='gate_online' AND g.status='active')
             OR (n.kind='toll' AND (
                (n.toll_amount=0 AND (g.toll_resource IS NULL OR COALESCE(g.toll_amount,0)=0))
                OR (n.toll_amount>0 AND n.toll_resource=g.toll_resource AND n.toll_amount=g.toll_amount))
                AND NOT EXISTS (
                 SELECT 1 FROM news_events fresh WHERE fresh.gate_id=n.gate_id AND fresh.kind='toll'
                  AND (fresh.occurred_at,fresh.id)>(n.occurred_at,n.id)
                ))
           ))
       ))
     )
     ORDER BY n.occurred_at DESC,n.id DESC LIMIT $5`,
      [new Date(asOf), viewer, occupied, [...flags], RELAY_CAPACITY],
    );
    const items = rows.map(toBulletin);
    await c.query('COMMIT');
    return { asOf: referenceTime ?? gameNow(), timeScale, items };
  } catch (e) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}
