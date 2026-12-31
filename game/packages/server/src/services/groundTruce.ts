/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import type { ShipRow } from '../sim/shipDrain.js';
import type { CombatReader } from './combatRules.js';

function siteOf(row:ShipRow) {
  const hull = row.leader ?? row;
  if (hull.status === 'hovering') return hull.hover_body_id;
  if (hull.status === 'docked') return hull.docked_body_id;
}

/** One indexed reading for a whole formation under the usual site and
 * hull locks. An escort follows its carrier. A flight's old coordinates
 * confer no protection. A third captain cannot borrow either signature. */
export async function localTruce(c: CombatReader, at: number, fleet: readonly {row:ShipRow}[], surface?: string) {
  const sites = new Set<string>();
  if (surface) sites.add(surface);
  for (const {row} of fleet) {
    const site = siteOf(row);
    if (site) sites.add(site);
  }
  if (!sites.size) return () => false;
  const { rows } = await c.query<{body_id:string; owner_id:string; defender_id:string}>(
    `SELECT body_id,owner_id,defender_id FROM ground_operations WHERE body_id=ANY($1::uuid[])
       AND leaflet_sent_at<=$2 AND (leaflet_closed_at IS NULL OR leaflet_closed_at>$2)`, [[...sites],new Date(at)]);
  // A group order commits the whole group. Individual shots and escorts
  // only concern the pair in range, or one hull and the surface it faces.
  return (a: string, b: string, from?:ShipRow, to?:ShipRow) => rows.some(r =>
    (r.owner_id === a && r.defender_id === b || r.owner_id === b && r.defender_id === a)
    && (!from || r.body_id === siteOf(from) || r.body_id === (to ? siteOf(to) : surface)));
}
