/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { SPATIAL_GRID_CELL_PC as width } from '@atg/shared';

// Keep the same literal as migration 061, including for generic plans.
// Only these fixed SQL expressions enter the query. Coordinates remain bound values.
function bounds(left: string, right: string, bottom: string, top: string) {
  return `floor(s.x/${width}) BETWEEN floor(${left}/${width}) AND floor(${right}/${width})
    AND floor(s.y/${width}) BETWEEN floor(${bottom}/${width}) AND floor(${top}/${width})`;
}

export const sweptGrid = bounds('$1::float8', '$2::float8', '$3::float8', '$4::float8');
export const patrolGrid = `${sweptGrid} AND s.hull_category='combat' AND s.status IN ('idle','hovering')
    AND s.combat_posture IN ('unknown','all') AND s.owner_id<>$5`;

// For each instrument, probe the expression index first, then intersect
// with its real disc. A ship in overlapping discs still appears only once
// in the outer IN. Escorts and transits are projected by their own paths.
export const instrumentGrid = `SELECT s.id
  FROM unnest($3::float8[], $4::float8[], $5::float8[]) AS v(x,y,r)
  JOIN ships s ON ${bounds('(v.x-v.r)', '(v.x+v.r)', '(v.y-v.r)', '(v.y+v.r)')}
    AND (s.x-v.x)^2 + (s.y-v.y)^2 <= v.r^2
  WHERE s.owner_id IS NOT NULL AND s.hull_category<>'personal' AND s.status<>'warehoused'
    AND s.owner_id<>$1 AND ($2::uuid IS NULL OR s.docked_body_id=$2 OR s.hover_body_id=$2)`;

// A ship in flight can have a distant departure grid. An escort can be
// nowhere near its stored berth. Use their indexed swept boxes (§150).
export const movingContacts = `SELECT p.subject
  FROM unnest($3::float8[], $4::float8[], $5::float8[]) AS v(x,y,r)
  CROSS JOIN LATERAL (
    SELECT t.subject FROM probe_tracks t JOIN ships h ON h.id=t.subject
      WHERE t.family='hull' AND t.end_ms IS NULL AND t.owner_id<>$1
        AND t.bounds && box(point(v.x-v.r,v.y-v.r),point(v.x+v.r,v.y+v.r))
        AND (h.status='transit' OR h.follow_ship_id IS NOT NULL)
    OFFSET 0
  ) p`;
