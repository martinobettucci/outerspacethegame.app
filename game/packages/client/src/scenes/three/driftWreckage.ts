/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import * as T from 'three';
import type { DebrisFamily } from '../debrisField';
import { wreckage } from './debrisFamilies';
import { paintSurface } from './surfaces';
import type { Plate } from './wreckForge';

/** Radius of the whole field in model units, fragments included. */
export const FIELD_REACH = 5.96;
/** Most pieces in one field, centrepiece included. */
export const FIELD_PIECES = 60;
const TAU = Math.PI * 2;
const ORBIT_RATE = 0.03,
  ORBIT_TILT = 0.14,
  FLATTEN = 0.78;

/** Maps a place along (radians from the middle), across and above the orbit
 * to the field's own axes. All in model units but the angle. */
export type OrbitPlace = (turn: number, across: number, height: number) => T.Vector3;
export interface OrbitSpread {
  /** Half angle and half thickness that the fragments may use. */
  half: number;
  band: number;
  place: OrbitPlace;
}

interface Piece {
  meshes: readonly T.InstancedMesh[];
  slot: number;
  size: number;
  cloud: T.Vector3;
  /** Share of the arc, thickness and height, from -1 to 1. */
  berth: readonly [number, number, number];
  home: T.Vector3;
  scale: T.Vector3;
  axis: T.Vector3;
  sway: number;
  phase: number;
  drift: number;
  turn: number;
  precess: number;
  roll: number;
  spin: number;
}

/** One independent mulberry32 stream per piece, so changing the count never reshuffles earlier pieces. */
function stream(seed: number, index: number): () => number {
  let a = (seed ^ ((seed % 1) * 0x100000000) ^ Math.imul(index + 1, 0x9e3779b1)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pieceCount = (tonnes: number) =>
  tonnes > 0 ? Math.min(FIELD_PIECES, Math.round(0.877 + 2.9078 * Math.sqrt(tonnes))) : 0;

export function driftWreckage(seed: number, tonnes: number, family: DebrisFamily, mark?: 'debris' | 'containers') {
  // A reported field keeps a visible centre even after the last scoop.
  // Its ordinary family is the only shape the distant viewer can read.
  const loaded = mark === 'containers';
  const total = Math.max(mark ? 1 : 0, pieceCount(tonnes));
  const root = new T.Group(),
    orbit = new T.Group(),
    pieces: Piece[] = [];
  const models = wreckage(family, loaded);
  const eye = new T.Quaternion(), lid = new T.Euler();
  const batch = ({ skin, geometry }: Plate, count: number, name: string) => {
    const material = new T.MeshStandardMaterial({ vertexColors: true });
    const mesh = new T.InstancedMesh(geometry, material, count);
    paintSurface(mesh, skin);
    mesh.name = name;
    mesh.visible = count > 0;
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), FIELD_REACH * 1.6); // fixed bound: culling never goes stale
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    orbit.add(mesh);
    return mesh;
  };
  const small = Math.max(0, total - 1),
    kinds = models.pieces.length;
  const centre = models.centre.map((plate) => batch(plate, Math.min(1, total), 'centre'));
  const shards = models.pieces.map((plate, kind) =>
    batch(plate, Math.floor((small - kind + kinds - 1) / kinds), 'piece-' + kind),
  );
  const at = new T.Vector3(),
    q = new T.Quaternion(),
    r = new T.Quaternion(),
    m = new T.Matrix4(),
    tint = new T.Color();
  const xAxis = new T.Vector3(1, 0, 0),
    orbitPhase = stream(seed, -1)() * TAU;
  for (let i = 0; i < total; i++) {
    const rnd = stream(seed, i),
      kind = (i - 1) % kinds,
      meshes = i ? [shards[kind]!] : centre,
      slot = i ? Math.floor((i - 1) / kinds) : 0;
    // The centrepiece grows with the field, up to a full load of sixty tonnes.
    const s = i ? 0.42 + 0.68 * rnd() ** 1.6 : loaded ? 1 : 0.62 + 0.38 * Math.min(1, Math.sqrt(tonnes / 60)),
      sway = i ? 0.05 + 0.07 * rnd() : 0.03;
    const radius = Math.max(...meshes.map((mesh) => {
      const ball = mesh.geometry.boundingSphere!;
      return ball.radius + ball.center.length();
    }));
    const size = radius * s + sway,
      rate = (lo: number, hi: number) => (rnd() < 0.5 ? -1 : 1) * (lo + (hi - lo) * rnd());
    const scale = i
      ? new T.Vector3(1 - 0.15 * rnd(), 1 - 0.2 * rnd(), 1 - 0.15 * rnd()).multiplyScalar(s)
      : new T.Vector3(s, s, s);
    const axis = new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScalar(1e-4).normalize();
    // A heavy wreck turns much more slowly than its fragments.
    const calm = i ? 1 : 0.35;
    const motion = {
      phase: rnd() * TAU,
      drift: 0.08 + 0.07 * rnd(),
      turn: rnd() * TAU,
      precess: rate(0.05, 0.15) * calm,
      roll: rnd() * TAU,
      spin: rate(0.04, 0.18) * calm,
    };
    const wear = 0.7 + 0.3 * rnd(),
      warm = (rnd() - 0.5) * 0.08;
    for (const mesh of meshes) mesh.setColorAt(slot, i ? tint.setRGB(wear + warm, wear, wear - warm) : tint.setRGB(1, 1, 1));
    const cloud = new T.Vector3();
    let berth: Piece['berth'] = [0, 0, 0];
    for (let n = 0, best = -Infinity; i && n < 400 && best < 0; n++) {
      // first free berth, otherwise the widest gap found
      const y = rnd() * 2 - 1,
        a = rnd() * TAU,
        d = (FIELD_REACH - size) * Math.cbrt(rnd()),
        ring = Math.sqrt(1 - y * y) * d;
      at.set(Math.cos(a) * ring, y * d * FLATTEN, Math.sin(a) * ring);
      let gap = Infinity;
      for (const o of pieces) gap = Math.min(gap, at.distanceTo(o.cloud) - o.size - size);
      if (gap > best) {
        best = gap;
        cloud.copy(at);
      }
    }
    if (i) {
      // Denser near the large wreck, thinner toward both ends of the arc.
      const along = 0.2 + 0.8 * rnd() ** 1.25;
      berth = [rnd() < 0.5 ? -along : along, (rnd() * 2 - 1) * (1 - 0.5 * along), rnd() * 2 - 1];
    }
    pieces.push({ meshes, slot, size, cloud, berth, home: cloud, scale, axis, sway, ...motion });
  }
  let spread = false,
    clock = 0,
    held = 0,
    started = false;
  const pose = (t: number): void => {
    orbit.rotation.set(spread ? 0 : ORBIT_TILT, spread ? 0 : (orbitPhase + ORBIT_RATE * t) % TAU, 0);
    for (const p of pieces) {
      const a = p.phase + p.drift * t;
      at.set(p.home.x + Math.cos(a) * p.sway, p.home.y, p.home.z - Math.sin(a) * p.sway);
      if (loaded && p === pieces[0]) {
        // Keep the paired outline and doors in view as the chart turns.
        lid.set(0.25, -0.42 + 0.08 * Math.cos(a), 0.12 + 0.04 * Math.sin(a));
        q.copy(orbit.quaternion).invert().multiply(eye).multiply(r.setFromEuler(lid));
      } else {
        q.setFromAxisAngle(p.axis, p.turn + p.precess * t).multiply(
          r.setFromAxisAngle(xAxis, p.roll + p.spin * t),
        );
      }
      m.compose(at, q, p.scale);
      for (const mesh of p.meshes) mesh.setMatrixAt(p.slot, m);
    }
    for (const mesh of [...centre, ...shards]) mesh.instanceMatrix.needsUpdate = true;
  };
  root.name = 'driftWreckage';
  root.userData.family = family;
  root.add(orbit);
  pose(0);
  return {
    root,
    /** Lay the fragments along an orbit, or back in their cloud. */
    settle(orbitSpread?: OrbitSpread, heading?: T.Quaternion) {
      if (heading) eye.copy(heading);
      spread = !!orbitSpread;
      for (const p of pieces) {
        if (!orbitSpread) {
          p.home = p.cloud;
          continue;
        }
        const { half, band, place } = orbitSpread,
          free = Math.max(0, band - p.size);
        const [along, across, height] = p.berth;
        p.home = place(along * half, across * free, height * free);
      }
      pose(clock);
    },
    tick(seconds: number, still: boolean) {
      if (!Number.isFinite(seconds)) return;
      if (still && started) {
        held = seconds - clock;
        return;
      } // absorb paused time so resuming never jumps
      clock = seconds - held;
      started = true;
      pose(clock);
    },
  };
}
