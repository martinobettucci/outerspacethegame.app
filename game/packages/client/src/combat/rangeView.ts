/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 */
import * as T from 'three';
import { celestial } from '../scenes/three/celestials';
import { deckScale } from '../scenes/three/orbitalPlatform';
import { clearOf, type Rect } from '../scenes/three/quay';
import { reliefField, type Field } from '../scenes/three/planetRelief';
import type { SettlementPlot } from '../scenes/three/settlementPlot';
import type { BattleRange, OrbitGround } from './battleRange';
import type { OrbitalWeather } from './planetSight';

/** Camera, light and air of each field. Orbit: a raking view along the curve
 * of the world under a hard sun. Hover: the whole colony from above. Landing:
 * close to the ground. Over a known climate the light of these two is the one
 * of the hour and the weather (`fieldSky`). The values here serve elsewhere. */
export const RANGE_VIEW = {
  orbit: { yaw: 7, tilt: 40, sun: [-6.4, 4.6, -7.4], sunlight: 5.4, rim: 2.3, fill: 0.62, exposure: 1.04 },
  hover: { yaw: 31, tilt: 41, sun: [3.2, 8.4, -7.4], sunlight: 5.2, rim: 1.7, fill: 1.7, exposure: 1.14 },
  landing: { yaw: 31, tilt: 27, sun: [-8.8, 4.1, 2.6], sunlight: 7.4, rim: 1, fill: 0.62, exposure: 1.1 },
} as const satisfies Record<
  BattleRange,
  {
    yaw: number;
    tilt: number;
    sun: readonly [number, number, number];
    sunlight: number;
    rim: number;
    fill: number;
    exposure: number;
  }
>;

const rad = T.MathUtils.degToRad;
/** World point that the camera at rest shows `right` and `up` from the centre. */
export function onScreen(range: BattleRange, right: number, up: number, height: number) {
  const { yaw, tilt } = RANGE_VIEW[range];
  const a = rad(yaw), t = rad(tilt);
  const near = (height * Math.cos(t) - up) / Math.sin(t);
  return new T.Vector3(
    right * Math.cos(a) + near * Math.sin(a),
    height,
    -right * Math.sin(a) + near * Math.cos(a),
  );
}

/** The reverse: where the camera at rest shows a point, in units, right and down. */
export function atRest(range: BattleRange, p: { x: number; y: number; z: number }) {
  const { yaw, tilt } = RANGE_VIEW[range];
  const a = rad(yaw), t = rad(tilt);
  return {
    x: p.x * Math.cos(a) - p.z * Math.sin(a),
    y: (p.x * Math.sin(a) + p.z * Math.cos(a)) * Math.sin(t) - p.y * Math.cos(t),
  };
}

export type Box = { left: number; right: number; top: number; bottom: number };
/** How far the camera may leave the middle of a field on the ground. The shore
 * of a small world stands further out, on the scale of the picture. */
export const FIELD_REACH = 8;
type Place = { x: number; y: number };
type Picture = { w: number; h: number; drop: number };
/** Opening view of a field on the ground. Hover shows the whole colony, landing
 * closes in on its units. `units` are places `atRest` gives, `drop` is how far
 * a tag hangs under its unit, in pixels. */
export function openingView(
  range: 'hover' | 'landing',
  units: readonly Place[],
  panels: readonly Box[],
  picture: Picture,
) {
  const { w, h } = picture;
  if (range === 'hover') return clearView(units, panels, { ...picture, x: 0, y: 0, scale: Math.min(w / 17.4, h / 11.2) });
  const ends = (axis: 'x' | 'y') => {
    const all = units.length ? units.map((u) => u[axis]) : [0];
    return [Math.min(...all), Math.max(...all)] as const;
  };
  const [left, right] = ends('x'), [top, low] = ends('y');
  const scale = Math.min(w / 8.4, h / 5.6, (w - 70) / (right - left + 2.4), (h - 84) / (low - top + 1.6));
  return clearView(units, panels, { ...picture, x: (left + right) / 2, y: (top + low) / 2, scale });
}

/** Keep each unit and its tag in the picture, clear of the labels and keys over
 * it. It takes the largest scale that allows it, then the shortest move from
 * the wished centre. A view that is already clear does not change. */
function clearView(units: readonly Place[], panels: readonly Box[], wish: Picture & Place & { scale: number }) {
  const { w, h, drop, x, y } = wish;
  for (let scale = wish.scale; scale > wish.scale * 0.5; scale -= wish.scale * 0.05) {
    let best: { x: number; y: number; cost: number } | undefined;
    for (let i = -24; i <= 24; i++)
      for (let j = -18; j <= 18; j++) {
        const right = (i * w) / 80, down = (j * h) / 60;
        const cost = Math.hypot(right, down);
        if (best && cost >= best.cost) continue;
        const clear = units.every((u) => {
          const px = w / 2 + right + (u.x - x) * scale, py = h / 2 + down + (u.y - y) * scale;
          const box = { left: px - 21, right: px + 21, top: py - 0.35 * scale, bottom: py + drop };
          return (
            box.left > 4 && box.right < w - 4 && box.top > 4 && box.bottom < h - 4 &&
            panels.every((p) => box.left > p.right + 4 || box.right < p.left - 4 || box.top > p.bottom + 4 || box.bottom < p.top - 4)
          );
        });
        if (clear) best = { x: right, y: down, cost };
      }
    if (best) return { x: x - best.x / scale, y: y - best.y / scale, scale };
  }
  return { x, y, scale: wish.scale };
}

export const HOVER_HEIGHT = 3.3;
const airspace: Record<number, [number, number][]> = {
  1: [[5.3, 2.7]],
  2: [[4.6, 3.6], [6.7, 1.3]],
  3: [[4, 4.1], [6.9, 2.6], [6.6, -0.4]],
  4: [[3.6, 4.3], [6.5, 3.5], [7.3, 1], [6.2, -1.5]],
  5: [[3.4, 4.4], [6.3, 4], [7.5, 1.9], [7.3, -0.4], [5.6, -2.4]],
};
/** Ships hold the sky on either side of the colony, never over its roofs.
 * Our side is on the left and the other one on the right, for both captains. */
export function hoverStation(seat: number, count: number, wing: number) {
  const [right, up] = airspace[Math.min(5, Math.max(1, count))]![seat] ?? [6.5, 0];
  return onScreen('hover', right * wing, up, HOVER_HEIGHT);
}

export type Spot = { x: number; z: number; y: number };
/** Half length of a landed hull, in plots. */
export const HULL_REACH = 0.36;
/** Natural ground for each landed hull, on the two shores that face the camera,
 * our side on the left. It takes the flattest place that clears the guns and
 * the piers. No pad or strip is added: the shore is the one of the builder. */
export function landingSpots(
  grid: Field,
  seed: number,
  artificial: boolean,
  wings: readonly number[],
  taken: readonly { x: number; z: number }[],
  dome?: SettlementPlot,
  shore: readonly Rect[] = [],
): Spot[] {
  const relief = reliefField(grid, seed, undefined, dome).height;
  const deck = 1.99 * deckScale(grid.cols, grid.rows);
  // The outer drum of the platform, less a margin. Past it there is only space.
  const edge = artificial ? 2.78 * deckScale(grid.cols, grid.rows) - 0.15 : Infinity;
  // A platform is flat. A hull stands on its outer drum only when the deck is full.
  const height = artificial
    ? (x: number, z: number) => Math.min(0, deck - Math.hypot(x, z))
    : relief;
  const w = grid.cols / 2, d = grid.rows / 2;
  const a = rad(RANGE_VIEW.landing.yaw);
  const spots: Spot[] = [];
  for (const wing of wings) {
    let best: (Spot & { cost: number }) | undefined;
    for (let along = -d; along <= w + d + 0.01; along += 0.1) {
      for (let out = 0.42; out <= 1.12; out += 0.07) {
        // Walk the near shore from the left end of +z, round the corner, up +x.
        const x = along - 0.35 <= w - d ? along - (w - d) / 2 : w + out;
        const z = along - 0.35 <= w - d ? d + out : d - (along - 0.35 - (w - d));
        if (Math.hypot(x, z) > edge || !clearOf(shore, x, z, HULL_REACH + 0.1)) continue;
        const samples = [height(x, z)];
        for (let i = 0; i < 8; i++) {
          const t = (i * Math.PI) / 4;
          samples.push(height(x + HULL_REACH * Math.cos(t), z + HULL_REACH * Math.sin(t)));
        }
        const top = Math.max(...samples), low = Math.min(...samples);
        const crowd = [...taken, ...spots].reduce((sum, p, i) => {
          const room = i < taken.length ? HULL_REACH + 0.22 : HULL_REACH * 2.15;
          return sum + Math.max(0, room - Math.hypot(p.x - x, p.z - z));
        }, dome ? Math.max(0, HULL_REACH + dome.reach - Math.hypot(dome.x - x, dome.z - z)) : 0);
        const right = x * Math.cos(a) - z * Math.sin(a);
        const cost = (top - low) * (artificial ? 5 : 1.6) + crowd * 14 + Math.max(0, 0.45 - right * wing) * 0.9 + out * 0.05;
        if (!best || cost < best.cost) best = { x, z, y: artificial ? 0 : top, cost };
      }
    }
    spots.push({ x: best!.x, z: best!.z, y: best!.y });
  }
  return spots;
}

/** Brightness of the world below, against the one of the star chart. */
const GROUND_LEVEL = '0.34';

/** The world itself is the ground of an orbital fight. Its curve gives its
 * size, and the ships keep a fixed clearance above the highest point. */
export function orbitWorld(site: OrbitGround, weather: OrbitalWeather, speed?: () => number) {
  const radius = site.artificial ? 5.6 : site.size === 's' ? 10.5 : site.size === 'l' ? 17 : 13;
  const [sunX, , sunZ] = RANGE_VIEW.orbit.sun;
  const world = celestial(
    { ...site, bodyType: 'planet', flaring: false, starClass: null, starFuelType: null },
    // The world and the hulls above it take the light from the same side.
    { x: site.x + sunX, y: site.y + sunZ } as Parameters<typeof celestial>[1],
    site.artificial ? undefined : weather.get(),
    speed,
  );
  const ratio = radius / world.radius;
  const root = new T.Group();
  root.name = 'Orbit · ' + site.id;
  world.root.position.set(0, 0, 0);
  world.root.scale.multiplyScalar(ratio);
  root.position.y = site.artificial ? -5.4 : -radius - 2.1;
  root.add(world.root);
  world.root.traverse((part) => {
    if (!(part instanceof T.Mesh) || !(part.material instanceof T.ShaderMaterial)) return;
    // The chart exposes a small disc in full sun. Under a fight the same world
    // fills the picture and must stay darker than the hulls.
    part.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, '  gl_FragColor.rgb *= ' + GROUND_LEVEL + ';\n}');
    };
  });
  return {
    root,
    radius,
    tick(clock: number, still: boolean, camera: T.Camera, height: number) {
      const pixels = height * Math.abs(camera.projectionMatrix.elements[5] ?? 1) * 0.5;
      // A slow pass under the hulls, a tenth of the chart's spin.
      world.tick(camera, still ? 0 : clock * 0.1, ratio * pixels);
    },
  };
}
