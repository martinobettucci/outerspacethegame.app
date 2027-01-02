/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
import type { PlanetBuilding } from '../api';
import { landLabels } from '../i18n/landLabels';
import { shoreLand } from './lots';
import type { Projected, ProjectedPost } from './three/surfaceRuntime';

type Site = Pick<PlanetBuilding, 'tileIndex' | 'id'> & { key?: string };

/** The pier index follows the very same array as projection and picking. An
 * artificial plot is numbered on its own after the letter of the structure. */
export function siteCodes(rows: readonly Site[], tiles: number) {
  let pier = 0;
  const codes = new Map<string, string>(), land = shoreLand(rows), letter = landLabels.en.code;
  for (const b of rows)
    codes.set(b.id, b === land ? letter : b.tileIndex === null ? 'P' + ++pier
      : b.tileIndex >= tiles ? letter + (b.tileIndex - tiles + 1) : String(b.tileIndex + 1).padStart(2, '0'));
  return codes;
}
type Plate = {
  index: number;
  code: string;
  x: number;
  y: number;
  kind: 'build' | 'repair' | 'remove' | 'suspended';
  priority: number;
};
type Bounds = { width: number; height: number; header?: number };
type ActiveSite = Pick<PlanetBuilding, 'id' | 'status' | 'condition' | 'completesAt' | 'works'>;
export function placeBeacons(
  positions: readonly Projected[],
  buildings: ReadonlyMap<number, ActiveSite>,
  codes: ReadonlyMap<string, string>,
  selected: string | null,
  pointer: number,
  shields: readonly ProjectedPost[],
  bounds: Bounds,
) {
  const requests: Plate[] = [];
  const ceiling = bounds.header === 0 ? 14 : Math.max(79, (bounds.header ?? 0) + 13);
  for (const [index, p] of positions.entries()) {
    const site = buildings.get(index);
    if (!site) continue;
    const repairing = site.condition?.repairDueAt != null;
    if (!site.completesAt && !site.works && !repairing) continue;
    const code = codes.get(site.id);
    if (!code) continue;
    const kind = repairing ? 'repair' : site.status === 'demolishing' ? 'remove'
      : site.works?.state === 'suspended' ? 'suspended' : 'build';
    const priority =
      index === pointer ? 0 : site.id === selected ? 1 : kind === 'repair' ? 2 : kind === 'remove' ? 3 : 4;
    const x = Math.round(p.x),
      y = Math.round(p.top);
    if (!Number.isFinite(x + y) || x < 25 || y < ceiling || x > bounds.width - 25 || y > bounds.height - 20)
      continue;
    if (bounds.header !== 0 && x < 269 && y < 240) continue;
    if (shields.some((post) => Math.abs(post.x - x) < 47 && Math.abs(post.y - y) < 40)) continue;
    requests.push({ index, x, y, code, kind, priority });
  }
  // Never move a plate to a different roof. The works list is exhaustive.
  requests.sort((a, b) => a.priority - b.priority || a.index - b.index);
  const result: Plate[] = [];
  for (const point of requests) {
    if (!result.some((p) => Math.abs(point.x - p.x) < 46 && Math.abs(point.y - p.y) < 31))
      result.push(point);
  }
  return result;
}
