/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import type pg from 'pg';
import {
  hullRadar, radarRunning, telescopeRangePc,
  type RadarInstrument, type RadarKind, type RadarOrder,
} from '@atg/shared';
import { gameNow } from '../sim/devClock.js';
import { chartInstant, lockTimeline } from '../sim/events.js';
import { rateSql } from './serviceRates.js';
import { orderTransaction } from './orderTransaction.js';

type Key = { kind: RadarKind; id: string };

/** A telescope loan never appears here. A cradled probe is reached
 * through its current bearer and keeps its book until it is lost. */
export async function radarInstruments(c: pg.Pool | pg.PoolClient, owner: string, key?: Key): Promise<RadarInstrument[]> {
  const { rows } = await c.query(`
    SELECT 'world' AS kind,b.id,b.name,b.radar_warn,coalesce(max(t.level),0)::int AS level,
           ${rateSql('b','telescope')} AS rate,NULL AS category,NULL AS status,NULL::uuid AS carrier,NULL::jsonb AS gear,
           NULL::text AS issued_name
      FROM bodies b LEFT JOIN buildings t ON t.body_id=b.id AND t.key='telescope' AND t.status='active'
     WHERE b.owner_id=$1 AND b.body_type='planet' AND ($2::uuid IS NULL OR b.id=$2) GROUP BY b.id
    UNION ALL
    SELECT 'ship',id,name,radar_warn,0,1,hull_category,
           CASE WHEN hull_category='personal' AND meeting_id IS NOT NULL THEN 'away' ELSE status END,
           follow_ship_id,accessories,issued_name
      FROM ships WHERE owner_id=$1 AND hull_category<>'probe' AND ($2::uuid IS NULL OR id=$2)
    UNION ALL
    SELECT 'probe',p.probe_id,coalesce(stowed->>'name',s.name),p.radar_warn,
           coalesce((stowed->>'level')::int,s.probe_level,1),1,'probe',
           CASE WHEN s.id=p.probe_id THEN s.status ELSE 'carried' END,s.follow_ship_id,NULL,NULL
      FROM ships s JOIN probe_books p ON p.bearer_id=s.id
      LEFT JOIN LATERAL jsonb_array_elements(s.cradled_probes) stowed ON stowed->>'id'=p.probe_id::text
     WHERE s.owner_id=$1 AND ($2::uuid IS NULL OR p.probe_id=$2)
     ORDER BY kind,name,id`, [owner, key?.id ?? null]);
  return rows.filter(r => !key || r.kind === key.kind).map(r => ({
    id: r.id, name: r.name, kind: r.kind, on: r.radar_warn,
    ...(r.issued_name && { issuedName: r.issued_name }),
    running: r.kind === 'world' || radarRunning(r.status, r.carrier),
    radiusPc: r.kind === 'world' ? telescopeRangePc(r.level, r.rate)
      : hullRadar({ hullCategory: r.category, probeLevel: r.level, accessories: r.gear }).radiusPc,
  }));
}

/** Lock the current owners' rows in identifier order before dating the
 * change. A sale cannot transfer a preference to the new holder. */
export function setRadar(pool: pg.Pool, owner: string, order: RadarOrder) {
  return orderTransaction(pool, async c => {
    await lockTimeline(c, 'order');
    const kind = 'all' in order ? order.all : order.kind;
    const id = 'id' in order ? order.id : null;
    const selection = kind === 'world'
      ? "SELECT id FROM bodies WHERE owner_id=$1 AND body_type='planet' AND ($2::uuid IS NULL OR id=$2)"
      : kind === 'ship'
        ? "SELECT id FROM ships WHERE owner_id=$1 AND hull_category<>'probe' AND ($2::uuid IS NULL OR id=$2)"
        : `SELECT id FROM ships WHERE owner_id=$1 AND id IN (
             SELECT bearer_id FROM probe_books WHERE $2::uuid IS NULL OR probe_id=$2)`;
    const { rows } = await c.query<{ id: string }>(selection + ' ORDER BY id FOR UPDATE', [owner, id]);
    if (!rows.length) return null;
    await chartInstant(c, gameNow());
    const held = rows.map(r => r.id);
    const result = kind === 'probe'
      ? await c.query(`UPDATE probe_books SET radar_warn=$1 WHERE bearer_id=ANY($2::uuid[])
           AND ($3::uuid IS NULL OR probe_id=$3)`, [order.on, held, id])
      : await c.query(`UPDATE ${kind === 'world' ? 'bodies' : 'ships'} SET radar_warn=$1
           WHERE id=ANY($2::uuid[]) AND owner_id=$3`, [order.on, held, owner]);
    if (!result.rowCount) return null;
    return radarInstruments(c, owner, 'id' in order ? order : undefined);
  });
}
