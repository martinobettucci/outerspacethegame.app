/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import type { DerelictView, JunkFieldView } from '../../api';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import { signalBerths, type Disc } from './signalBerths';
import { projectedRadii } from './projectedRadii';
import { BADGE_HEIGHT, placeBadges, leaderSegment, type Segment, type PanelRect } from './placeBadges';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import type { GalaxyBody, ShipView } from '../../api';
import { cartographicRadius, nearestSun } from './celestials';
import { PlanCamera } from './orbit';
import { legPoint, legProgress, UNIVERSE_SIZE_PC } from '@atg/shared';

export const chartZoom = { minZoom: 0.04, maxZoom: 8 };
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
  return legPoint(
    { x: m.originX, y: m.originY }, { x: m.destX, y: m.destY }, legProgress(t0, t1, at, m.payment?.bends),
  );
}

export type ChartLabel = {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  owned: boolean;
  lift: number;
  captionX: number;
  captionWidth: number;
  leader: Segment | null;
};

/** Perspective affects the space between projected centres. Reduce the
 * visible footprint without changing the map's physical coordinate system. */
export function chartFootprints(rig: PlanCamera, bodies: GalaxyBody[]) {
  const candidates = bodies.map((b) => ({
    id: b.id,
    ...rig.project(b.x, b.y),
    r: cartographicRadius(b) * rig.scale,
  }));
  // Include a complete neighbouring ring so a globe can start to separate
  // before crossing the edge. Never include a contact absent from the survey.
  const halo = rig.scale * 60 + 32;
  const close = candidates.filter(
    (b) => b.x >= -halo && b.x < rig.width + halo && b.y >= -halo && b.y < rig.height + halo,
  );
  const sizes = projectedRadii(close, 9);
  for (const point of candidates) point.r = sizes.get(point.id) ?? point.r;
  return candidates;
}

/** Positions are in CSS pixels. The index preserves contacts at every
 * scale, even those which cannot be labelled. The pointer target and
 * the ring always remain on the contact, independently of its caption. */
export function chartLabels(
  rig: PlanCamera,
  bodies: GalaxyBody[],
  active: string | null,
  points = chartFootprints(rig, bodies),
  panels: readonly PanelRect[] = [],
) {
  const byId = new Map<string, (typeof contacts)[number]>();
  const contacts = points.map((point, i) => {
    const body = bodies[i]!;
    const width = Math.min(
      228,
      Math.max(61, Array.from(body.name).length * 8.15 + (body.owned ? 99 : 41)),
    );
    return {
      ...point,
      body,
      labelWidth: Math.ceil(width) + 8,
      priority: body.id === active ? 3 : body.owned ? 1 : body.bodyType === 'star' ? 0 : -1,
    };
  });
  for (const contact of contacts) byId.set(contact.id, contact);
  const result: ChartLabel[] = [];
  const buttons = placeBadges(rig.width, rig.height, contacts, [], panels);
  for (const badge of buttons) {
    const b = byId.get(badge.id)!;
    const captionX = badge.x + b.labelWidth * 0.5;
    const offCentre = Math.abs(captionX - b.x) > 4;
    result.push({
      id: b.id,
      name: b.body.name,
      x: b.x,
      y: b.y,
      owned: b.body.owned,
      radius: b.r,
      lift: badge.y - b.y + (BADGE_HEIGHT - 22) * 0.5,
      captionX,
      captionWidth: b.labelWidth - 8,
      leader: badge.leader || offCentre ? leaderSegment(b, badge) : null,
    });
  }
  return result;
}

export function chartPanels(mount: HTMLElement) {
  const container = mount.parentElement;
  if (!container) return [];
  const chart = mount.getBoundingClientRect();
  const panels = container.querySelectorAll<HTMLElement>(
    '.galaxy-scene__readout,.galaxy-panel,.galaxy-zoom,.bearing-controls,.galaxy-contact-index,.chart-abort',
  );
  return Array.from(panels)
    .map((x) => x.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({
      x: r.left - chart.left - 6,
      y: r.top - chart.top - 6,
      w: r.width + 12,
      h: r.height + 12,
    }));
}

/** Only contact symbols can offset their position. Survey coordinates, body
 * discs, sight sources and course quotes always retain the original point. */
export function recoveryPlots(
  rig: PlanCamera,
  wrecks: readonly DerelictView[],
  scrap: readonly JunkFieldView[],
  obstacles: readonly Disc[],
  preferred: string | null,
) {
  return signalBerths(
    [
      ...wrecks.map((w) => ({
        ...rig.project(w.x, w.y),
        r: Math.max(16, Math.min(42, rig.scale * 3.3)),
        kind: 'wreck' as const,
        id: w.id,
      })),
      ...scrap
        .filter((s) => s.amountT > 0)
        .map((f) => ({
          ...rig.project(f.x, f.y),
          r: Math.max(12, Math.min(34, rig.scale * 3)),
          kind: 'junk' as const,
          id: f.id,
        })),
    ],
    obstacles,
    rig.width,
    rig.height,
    preferred,
  );
}
