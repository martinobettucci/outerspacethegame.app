/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import { siteQuote, type ColonyPlan } from '@atg/shared';
import { combatMs, type CombatReader } from './combatRules.js';

/** Same order and same deployed posts as the colony view. Repeat the
 * authority check at the read, including when a world just changed hands.
 * The foreign path uses the existing raid projection and never calls this. */
export async function localPlan(
  c: CombatReader,
  player: string,
  site: string,
): Promise<ColonyPlan | undefined> {
  const {
    rows: [row],
  } = await c.query(
    `SELECT b.population>0 AS staffed,
   ARRAY(SELECT json_build_object('id',s.id,'key',s.key,'level',s.level,'tileIndex',s.tile_index,
    'status',s.status,'recipe',s.recipe,'lines',s.lines,'upgradeTo',(s.config->>'upgradeTo')::int,'dark',s.power_cut_at IS NOT NULL,'hp',s.combat_hp,'revision',s.condition_revision,
    'incident',s.incident_at,'abandoned',s.abandoned_at IS NOT NULL,'due',s.repair_due_at)
    FROM buildings s WHERE s.body_id=b.id ORDER BY s.created_at,s.id) AS buildings,
   ARRAY(SELECT json_build_object('id',g.id,'key',g.unit_key,'level',g.level,'powered',g.powered)
    FROM ground_units g WHERE g.body_id=b.id AND g.status IN ('installed','impounded','returning')
    ORDER BY g.id) AS perimeter
   FROM bodies b WHERE b.id=$1 AND b.owner_id=$2 AND b.body_type='planet'`,
    [site, player],
  );
  if (!row) return;
  const buildings = row.buildings.map(
    (
      s: import('@atg/shared').ColonyStructure & {
        hp: number | null;
        revision: number;
        incident: string | null;
        abandoned: boolean;
        due: string | null;
      },
    ) => {
      const { hp, revision, incident, abandoned, due, lines, upgradeTo, dark, ...rest } = s;
      const site = { ...rest, ...(lines && { lines }), ...(upgradeTo && { upgradeTo }), ...(dark && { dark }) };
      if (hp === null && !abandoned && due === null) return site;
      return {
        ...site,
        condition: {
          ...siteQuote(s.level, hp, abandoned),
          revision,
          abandoned,
          incidentAt: incident === null ? null : combatMs(incident),
          repairDueAt: due === null ? null : combatMs(due),
        },
      };
    },
  );
  return { kind: 'local', staffed: row.staffed, buildings, perimeter: row.perimeter };
}
