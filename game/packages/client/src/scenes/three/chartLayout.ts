/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import type { DerelictView, JunkFieldView } from '../../api';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import { signalBerths, type Contact, type Disc, type Plot } from './signalBerths';
import { arcBeads, arcPoint, fieldWorld, placeArc } from '../debrisField';
import { outerRing, type Plate } from './chartOrbit';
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
    t1 = Date.parse(m.flightEndsAt ?? m.arrivesAt);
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

/** What names and marks must keep clear of. An open card counts as a panel:
 * the course review lies over the chart from outside its frame.
 * @spec docs/BACKLOG.md#O1-64 | docs/DESIGN_SYSTEM_APP.md §§14.28, 14.96 */
export function chartPanels(mount: HTMLElement) {
  const container = mount.parentElement;
  if (!container) return [];
  const chart = mount.getBoundingClientRect();
  const panels = container.querySelectorAll<HTMLElement>(
    '.galaxy-scene__readout,.galaxy-panel,.galaxy-zoom,.bearing-controls,.galaxy-contact-index,.chart-abort',
  );
  return [...panels, ...mount.ownerDocument.querySelectorAll<HTMLElement>('.course-slip')]
    .map((x) => x.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({
      x: r.left - chart.left - 6,
      y: r.top - chart.top - 6,
      w: r.width + 12,
      h: r.height + 12,
    }));
}

/** Centre and width of the part of the chart that the open panels leave free,
 * in chart pixels. A panel is a column: it takes the side it stands on.
 * @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
export function freeCentre(width: number, height: number, panels: readonly PanelRect[]) {
  let left = 0,
    right = width;
  for (const panel of panels) {
    if (panel.x + panel.w / 2 < width / 2) left = Math.max(left, panel.x + panel.w);
    else right = Math.min(right, panel.x);
  }
  // Panels that leave nothing free keep the chart where it is.
  if (right <= left) [left, right] = [0, width];
  return { x: (left + right) / 2, y: height / 2, width: right - left };
}

/** Where the craft or the world of the open panel must be drawn, from the middle
 * of the chart. The panel is read from its layout box: its entrance animation
 * must not move the chart.
 * @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
export function panelShift(mount: HTMLElement, open: 'ship' | 'body' | null) {
  const panel = open && mount.parentElement?.querySelector<HTMLElement>('.galaxy-panel--' + open);
  if (!panel || !panel.offsetWidth) return { x: 0, y: 0 };
  const width = mount.clientWidth,
    height = mount.clientHeight;
  const centre = freeCentre(width, height, [{
    x: panel.offsetLeft - mount.offsetLeft,
    y: panel.offsetTop - mount.offsetTop,
    w: panel.offsetWidth,
    h: panel.offsetHeight,
  }]);
  return { x: centre.x - width / 2, y: centre.y - height / 2 };
}

/** Thin overlapping discs reserve the full width of a name.
 * @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export function nameDiscs({ captionX, captionWidth, y, lift }: ChartLabel): Disc[] {
  const half = Math.max(0, captionWidth / 2 - 12);
  const steps = Math.max(1, Math.ceil(half / 10));
  return Array.from({ length: steps + 1 }, (_, j) => ({
    x: captionX + half * ((j * 2) / steps - 1),
    y: y + lift + 11,
    r: 13,
  }));
}

/** Screen radius of a whole field. It grows with the view so that a close
 * look shows the wreckage in detail.
 * @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export const fieldRadius = (scale: number) =>
  Math.max(22, Math.min(62, scale * 6)) + 1.2 * Math.max(0, scale - 10.4);

/** What the fields must keep clear of in the present view.
 * @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 */
export interface FieldSky {
  bodies: readonly GalaxyBody[];
  discs: ReadonlyMap<string, number>;
  /** Screen radius of each craft in orbit, by world. */
  rings: ReadonlyMap<string, readonly number[]>;
  /** Screen radius that a world without craft keeps free for the first one. */
  berth: number;
  plates: ReadonlyMap<string, Plate>;
  panels: readonly PanelRect[];
  scope?: (p: { x: number; y: number }) => number;
  /** The angle each field has now, so that a live update never moves it. */
  kept: Map<string, number>;
}

/** Only contact symbols can offset their position. Survey coordinates, body
 * discs, sight sources and course quotes always retain the original point. */
export function recoveryPlots(
  rig: PlanCamera,
  wrecks: readonly DerelictView[],
  scrap: readonly JunkFieldView[],
  obstacles: readonly Disc[],
  preferred: string | null,
  sky?: FieldSky,
): Plot[] {
  const taken = [...obstacles];
  const plots = signalBerths(
    wrecks.map((w) => ({
      ...rig.project(w.x, w.y),
      r: Math.max(16, Math.min(42, rig.scale * 3.3)),
      kind: 'wreck' as const,
      id: w.id,
    })),
    taken,
    rig.width,
    rig.height,
    preferred,
  );
  taken.push(...plots);
  const r = fieldRadius(rig.scale);
  const adrift: Contact[] = [];
  const fields = scrap.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const f of fields) {
    const cargo = f.floating ? { containers: true, fragments: f.amountT > 0 } : {};
    const origin = rig.project(f.x, f.y);
    const world = sky && fieldWorld(f, sky.bodies);
    if (!sky || !world) {
      adrift.push({ ...origin, ...cargo, r, kind: 'junk', id: f.id });
      continue;
    }
    const ring = sky.rings.get(world.id) ?? [];
    const hull = ring.length ? Math.max(...ring) : sky.berth;
    const disc = { ...rig.project(world.x, world.y), r: sky.discs.get(world.id) ?? 0 };
    const belt = { disc, ring: outerRing(disc.r, ring.length, hull), hull, plate: sky.plates.get(world.id) };
    const arc = placeArc(f.id, r, belt, taken, sky.panels, rig, sky.scope, sky.kept.get(f.id));
    sky.kept.set(f.id, arc.angle);
    const beads = arcBeads(arc);
    taken.push(...beads);
    plots.push({ ...arcPoint(arc, 0), ...cargo, r, kind: 'junk', id: f.id, originX: origin.x, originY: origin.y, arc, beads });
  }
  // A drifting cloud stays out of the rings where craft circle a world.
  if (adrift.length && sky)
    for (const [id, ring] of sky.rings) {
      const world = sky.bodies.find((b) => b.id === id);
      if (!world || !ring.length) continue;
      const hull = Math.max(...ring);
      taken.push({ ...rig.project(world.x, world.y), r: outerRing(sky.discs.get(id) ?? 0, ring.length, hull) + hull });
    }
  return plots.concat(signalBerths(adrift, taken, rig.width, rig.height, preferred));
}
