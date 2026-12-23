/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import type { GalaxyBody, ShipView } from '../../api';
import { cartographicRadius, nearestSun } from './celestials';
import { PlanCamera } from './orbit';
import { UNIVERSE_SIZE_PC } from '@atg/shared';

export const chartZoom = { minZoom: 0.15, maxZoom: 8 };
const edge = UNIVERSE_SIZE_PC - 0.0001;
const bounds = { minX: 0, maxX: edge, minZ: 0, maxZ: edge };
export const frameHeight = 96;

/** Find an open bearing for the primary and its neighbours in an oblique
 * view. Optimise only framing. Never displace a planet, even in a cluster. */
export function prepareChart(bodies: GalaxyBody[], aspect: number) {
  const origin = bodies.find((b) => b.owned && b.isStarter) ?? bodies.find((b) => b.owned) ?? bodies[0];
  const options = { ...chartZoom, bounds, tilt: 46, minTilt: 24, maxTilt: 78 };
  if (!origin) return new PlanCamera(options);
  const primary = nearestSun(
    origin,
    bodies.filter((b) => b.bodyType === 'star' && b !== origin),
  );
  const dist = (b: GalaxyBody) => Math.hypot(b.x - origin.x, b.y - origin.y);
  const near = bodies
    .filter((b) => dist(b) < 100)
    .sort((a, b) => dist(a) - dist(b))
    .slice(0, 12);
  const h = frameHeight,
    w = h * aspect;
  const temp = new PlanCamera({ ...options, x: origin.x, z: origin.y });
  temp.resize(w, h, 1);
  let best = -Infinity,
    pose = temp.view;
  for (let yaw = 0; yaw < 360; yaw += 5) {
    temp.set({ x: origin.x, z: origin.y, yaw });
    const sun = primary ? temp.project(primary.x, primary.y) : { x: w * 0.5, y: h * 0.5 };
    // Keep room for the active fleet and the name plate under each body.
    const dx = Math.min(18, Math.max(-18, (w * 0.5 - sun.x) * 0.47));
    const dy = Math.min(7, Math.max(-7, (h * 0.5 - sun.y) * 0.45));
    temp.pan(dx, dy);
    let score = 0;
    const points = near.map((b) => ({ ...temp.project(b.x, b.y), r: cartographicRadius(b) }));
    points.forEach(({ x, y, r }, i) => {
      const clearance = Math.min(x - r - 3, y - r - 6, w - x - r - 3, h - y - r - 11);
      score += Math.min(1, clearance * 0.1) * (near[i] === primary ? 3 : 1.2);
      if (near[i] === primary) score -= Math.hypot(x - w * 0.29, y - h * 0.33) * 0.15;
      for (let j = 0; j < i; j++) {
        const p = points[j]!;
        const gap = Math.hypot(p.x - x, p.y - y) - p.r - r;
        score += Math.min(2, gap * 0.18) - Math.max(0, 3 - gap) * 0.65;
      }
    });
    if (score > best) {
      best = score;
      pose = temp.view;
    }
  }
  return new PlanCamera({ ...options, ...pose });
}

/** Draw hosts before followers, preserving input order inside each group.
 * The parent supplies a time-varying chart fix, never another launch order. */
export function stationLeaders(fleet: ShipView[]) {
  const index = new Map(fleet.map((s) => [s.id, s]));
  const leaders = new Map<string, ShipView>();
  const ordered: ShipView[] = [];
  const followers: ShipView[] = [];
  for (const s of fleet) {
    const leader = s.followShipId && index.get(s.followShipId);
    if (leader && leader !== s && !leader.followShipId) {
      followers.push(s);
      leaders.set(s.id, leader);
    } else ordered.push(s);
  }
  return { ordered: ordered.concat(followers), leaders };
}

export function interpolatedShip(s: Pick<ShipView, 'x' | 'y' | 'mission'>, at: number) {
  const m = s.mission;
  if (!m) return { x: s.x, y: s.y };
  const t0 = Date.parse(m.departedAt),
    t1 = Date.parse(m.arrivesAt);
  const f = Math.min(1, Math.max(0, (at - t0) / Math.max(1, t1 - t0)));
  return { x: m.originX + (m.destX - m.originX) * f, y: m.originY + (m.destY - m.originY) * f };
}

export type ChartLabel = {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  owned: boolean;
  lift: number;
};

/** Label positions are in CSS pixels. When zoomed far out the contact index
 * still contains every contact, even those which cannot be labelled. */
export function chartLabels(rig: PlanCamera, bodies: GalaxyBody[], active: string | null) {
  const result: ChartLabel[] = [];
  const weight = (b: GalaxyBody) => (b.id === active ? 4 : b.owned ? 3 : b.bodyType === 'star' ? 2 : 1);
  const ordered = [...bodies].sort((a, b) => weight(b) - weight(a));
  for (const b of ordered) {
    const p = rig.project(b.x, b.y),
      radius = cartographicRadius(b) * rig.scale;
    if (p.x < -radius || p.y < -radius || p.x > rig.width + radius || p.y > rig.height + radius) continue;
    const width = b.name.length * 4.2 + (b.owned ? 43 : 23);
    const clear = (lift: number) => {
      const top = p.y + lift;
      if (top < 5 || top > rig.height - 33 || p.x < width || p.x + width > rig.width) return false;
      if (top < 80 && p.x - width < 223) return false;
      if (top > rig.height - 134 && (p.x - width < 526 || p.x + width > rig.width - 254)) return false;
      return !result.some(
        (l) =>
          Math.abs(p.x - l.x) < width + l.name.length * 4 + (l.owned ? 43 : 22) &&
          Math.abs(top - l.y - l.lift) < 34,
      );
    };
    const lift = [radius + 10, -radius - 40].find(clear);
    if (lift === undefined) continue;
    result.push({ ...p, radius, lift, id: b.id, owned: b.owned, name: b.name });
  }
  return result;
}
