/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237 | docs/ANIMATION.md §33 */
/** What a place in the open has round it: the land of its climate, the sky up to the top of the
 * widest view, stars, and what falls from the sky down to the first roof. */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import type { TelescopeFacts } from '../../../interior/telescope';
import type { Room } from './frame';
import type { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import type { Stage } from './stage';
import { chance } from './streaks';

/** Sky and land go this far past both ends: beyond the edges of the widest screen. */
export const SIDE = 125;
/** The same for a place as high as its building: the widest screen shows more of the land the higher the picture is.
 * The last case is a low and wide window, three and a half times as wide as high. */
export const sideOf = ({ length, height, depth, under = 1.35 }: Room) => { const tall = height + under + 0.55; return Math.ceil(Math.max(SIDE, 2.35 * tall + 0.92 * (depth + 74) - length / 2, tall + 0.92 * (depth + 74), 1.85 * tall + 1.13 * (depth + 74) - length / 2) + 6); };
const LAND = { temperate: [0x59624a, 0x4a5340], cold: [0x8d9aa2, 0x74818b], hot: [0x8a6c4c, 0x74573c], poison: [0x5f613f, 0x4e5035] } as const;

/** Land behind the deck and at both ends of it, far ridges, a few lamps of the colony.
 * `axis`: the great thing of the place. The ridges are low behind it, so that its shape stays free. */
export function grounds(k: Kit, { length: L, depth: D }: Room, climate: RoomPlan['climate'], axis: number, side = SIDE) {
  const [near, far] = LAND[climate as keyof typeof LAND] ?? LAND.temperate, mid = L / 2, wide = L + side * 2;
  k.part('yard', () => {
    k.box('concrete', near, [mid, -0.12, -D - 37], [wide, 0.12, 74], { bevel: 0 });
    for (const [x0, x1] of [[-side, 0], [L, L + side]] as const) k.box('concrete', near, [(x0 + x1) / 2, -0.12, -D / 2 - 0.1], [x1 - x0, 0.12, D + 0.2], { bevel: 0 });
    // A bank at the far end: the sky begins over the land, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, far], [-66, 1.5, near]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -D + z], [wide, y, 1.4], { bevel: 0.4 });
    for (let i = 0; i < 44; i++) {
      const s = i % 2 ? 1 : -1, off = 6 + (i >> 1) * 6.2 + 4 * chance(i, 1), h = 2.4 + Math.min(4.6, off * 0.06) + 1.8 * chance(i, 2), w = 7 + 6 * chance(i, 3);
      k.add('rock', i % 3 ? far : near, new T.ConeGeometry(w, h, 5, 1).rotateY(chance(i, 4) * 3).scale(1, 1, 0.5).translate(axis + s * off, h / 2 - 0.1, -D - 50 - 12 * chance(i, 5)));
    }
    // Loose stones on the bare land, none on the deck.
    for (let i = 0; i < 46; i++) {
      const r = 0.18 + 0.5 * chance(i, 8) ** 2, aside = i % 3 === 0, x = aside ? (i % 2 ? L + 2 + 16 * chance(i, 9) : -2 - 16 * chance(i, 9)) : mid + (chance(i, 9) - 0.5) * (L + 60), z = aside ? -1.5 - 11 * chance(i, 10) : -D - 2.5 - 24 * chance(i, 10);
      k.add('rock', i % 2 ? far : near, new T.IcosahedronGeometry(r, 0).rotateY(i).scale(1.3, 0.7, 1).translate(x, r * 0.3 - 0.06, z));
    }
    for (let i = 0; i < 14; i++) lamp(k, hue.warm, 2.2, [axis - 19 + i * 2.9 + chance(i, 6), 2.95 + 0.3 * chance(i, 7), -D - 47], [0.34, 0.16, 0.05], 'beacon');
  });
}

/** The sky of the climate, from under the horizon up over the highest line of sight. */
export function tallSky(stage: Stage, { length, height, depth }: Room, side = SIDE) {
  const sky = vista(stage.matter, length, depth, stage, side), made = (sky.geometry as T.PlaneGeometry).parameters.height, top = 14 + height * 3.8;
  sky.scale.y = top / made; sky.position.y = top / 2 - 1.5;
  return { mesh: sky, look: sky.material as T.ShaderMaterial };
}
/** Something of the sky and not of the building: it does not go out with the lamps. */
export const ofTheSky = <O extends T.Object3D>(o: O): O => { o.traverse((c) => { c.userData.sky = true; }); return o; };

/** Stars over the whole place, by night and in no rain. */
export function starField({ length, height, depth }: Room) {
  const n = 1300, mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), n), m = new T.Matrix4(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    const s = 0.06 + 0.15 * chance(i, 3) ** 3;
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(length / 2 + (chance(i, 1) - 0.5) * (length + 170), 7 + chance(i, 2) * height * 3.4, -depth - 66));
    mesh.setColorAt(i, c.setHSL(0.55 + 0.1 * chance(i, 4), 0.4, 0.75).multiplyScalar(0.5 + 1.9 * chance(i, 5)));
  }
  mesh.name = 'Stars'; mesh.frustumCulled = false;
  return ofTheSky(mesh);
}

type Fall = TelescopeFacts['outside']['fall'];
const FALL = { rain: { size: [0.014, 0.55, 0.014], color: 0x9fc4dc, fall: 15, drift: 1.6 }, snow: { size: [0.055, 0.055, 0.055], color: 0xf2f7fb, fall: 1.5, drift: 0.7 }, dust: { size: [0.34, 0.03, 0.03], color: 0xc79a62, fall: 0.35, drift: 6 } } as const;
/** Drops of the heaviest fall. [TUNE] */
const DROPS = 1700, FAR = 12, TOP = 16, BESIDE = 14;
const cycle = (n: number, lap: number) => ((n % lap) + lap) % lap;
/** Rain, snow or dust over the whole place. `roof`: the height that stops a drop at a point,
 * nothing in the open. A roof can use the two half widths to catch the edge of a drop. */
export function weather({ length, depth }: Room, roof: (x: number, z: number, dx: number, dz: number) => number | null,
  { floor = 0, top = TOP }: { floor?: number; top?: number } = {}) {
  const group = new T.Group(), m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), wide = length + 2 * BESIDE;
  group.name = 'Weather';
  const kinds = Object.fromEntries((Object.keys(FALL) as (keyof typeof FALL)[]).map((kind) => {
    const { size, color } = FALL[kind], mesh = new T.InstancedMesh(new T.BoxGeometry(...size), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }), DROPS);
    mesh.name = 'Fall ' + kind; mesh.frustumCulled = false; mesh.visible = false;
    group.add(mesh);
    return [kind, mesh] as const;
  }));
  let now: Fall = null;
  const pose = (seconds: number, driftSeconds = seconds) => {
    if (!now) return;
    const { fall, drift, size } = FALL[now.kind], mesh = kinds[now.kind]!;
    const dx = size[0] / 2, dz = size[2] / 2;
    for (let i = 0; i < mesh.count; i++) {
      const v = 0.8 + 0.4 * chance(i, 4), x = cycle(chance(i, 1) * wide + driftSeconds * drift * v, wide) - BESIDE, z = -0.7 - chance(i, 3) * (depth + FAR), y = cycle(chance(i, 2) * top - seconds * fall * v, top) + floor + size[1] / 2;
      mesh.setMatrixAt(i, y - size[1] / 2 < (roof(x, z, dx, dz) ?? floor) ? none : m.makeTranslation(x, y, z));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    group: ofTheSky(group), pose,
    read(next: Fall, seconds: number, driftSeconds = seconds) {
      now = next;
      for (const [kind, mesh] of Object.entries(kinds)) { mesh.visible = next?.kind === kind; mesh.count = next ? Math.max(1, Math.round(DROPS * Math.min(1, next.strength))) : 0; }
      pose(seconds, driftSeconds);
    },
  };
}
