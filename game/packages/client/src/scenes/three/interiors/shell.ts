/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ASSET_PIPELINE.md §10 */
import * as T from 'three';
import { HALF } from '../../../interior/roomPlan';
import { Atelier, coat, paint as p } from '../atelier';

/** Materials keep a physical panel size: one map covers about two units. */
export const kit = (sides = 14) => new Atelier(sides, 0.52);
export const FLOOR = 0;
const WALL = 0.42;
const CUT = -1.9;

export interface ShellLook {
  height: number;
  /** One colour per building, on the skirting line and the lamps of the wall. */
  accent: number;
  floor: number;
  lit: boolean;
}

/** The cut shell that every interior shares: a floor on a visible service
 * deck, two far walls with a clean section, and the start of the roof. */
export function roomShell({ height: h, accent, floor, lit }: ShellLook) {
  const a = kit();
  const glow = (c: number, at: [number, number, number], size: [number, number, number]) =>
    lit ? a.lamp(c, at, size) : a.box(p.joint, at, size);
  // Floor plates with open joints on a dark bed.
  a.box(p.joint, [0, -0.17, 0], [HALF * 2, 0.2, HALF * 2]);
  const span = 2.8;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const tone = new T.Color(floor).multiplyScalar(0.93 + 0.07 * (((i * 7 + j * 3) % 5) / 2)).getHex();
      a.box(coat.concrete(tone), [(i - 2) * span, -0.05, (j - 2) * span], [span - 0.05, 0.1, span - 0.05]);
    }
  // The section of the floor, then the service deck under it.
  for (const side of [0, 1]) {
    const put = (c: Parameters<Atelier['box']>[0], along: number, y: number, out: number, size: [number, number, number]) =>
      side
        ? a.box(c, [along, y, HALF + out], size)
        : a.box(c, [HALF + out, y, along], [size[2], size[1], size[0]]);
    const pipe = (c: number, y: number, out: number, r: number) =>
      side
        ? a.beam(c, [-HALF, y, HALF + out], [HALF, y, HALF + out], r, r, false, 10)
        : a.beam(c, [HALF + out, y, -HALF], [HALF + out, y, HALF], r, r, false, 10);
    put(p.pearl, 0, -0.14, 0.02, [HALF * 2 + 0.1, 0.24, 0.1]);
    put(accent, 0, -0.29, 0.03, [HALF * 2 + 0.1, 0.05, 0.1]);
    put(coat.armour(p.slate), 0, -0.42, -0.06, [HALF * 2, 0.22, 0.12]);
    put(p.joint, 0, -1.1, -0.85, [HALF * 2, 1.3, 0.1]);
    pipe(p.steel, -0.72, -0.35, 0.085);
    pipe(p.terra, -0.95, -0.42, 0.055);
    pipe(p.brass, -1.12, -0.3, 0.04);
    for (let i = -3; i <= 3; i++) {
      put(coat.armour(p.steel), i * 2.3, -1.05, -0.12, [0.16, 1.2, 0.24]);
      if (i < 3) {
        put(i % 2 ? p.slate : p.carbon, i * 2.3 + 1.15, -1.36, -0.45, [1.15, 0.5, 0.5]);
        put(p.frost, i * 2.3 + 1.15, -1.34, -0.19, [0.5, 0.26, 0.02]);
        const at: [number, number, number] = side
          ? [i * 2.3 + 1.15, -0.58, HALF - 0.5]
          : [HALF - 0.5, -0.58, i * 2.3 + 1.15];
        glow(p.ice, at, side ? [0.8, 0.03, 0.06] : [0.06, 0.03, 0.8]);
      }
    }
    put(coat.armour(p.slate), 0, CUT + 0.13, -0.06, [HALF * 2 + 0.1, 0.26, 0.3]);
  }
  a.box(p.joint, [0, CUT + 0.05, 0], [HALF * 2, 0.1, HALF * 2]);
  // Two far walls. Their section is one clean pale line.
  for (const side of [0, 1]) {
    const at = (along: number, y: number, out: number): [number, number, number] =>
      side ? [along, y, -HALF - out] : [-HALF - out, y, along];
    const size = (along: number, y: number, thick: number): [number, number, number] =>
      side ? [along, y, thick] : [thick, y, along];
    a.box(p.slate, at(-WALL / 2, h / 2 - 0.1, WALL / 2), size(HALF * 2 + WALL, h + 0.2, WALL));
    a.box(p.pearl, at(-WALL / 2, h + 0.03, WALL / 2), size(HALF * 2 + WALL, 0.07, WALL + 0.04));
    a.box(p.joint, at(-WALL / 2, h + 0.07, WALL / 2), size(HALF * 2 + WALL - 0.2, 0.03, WALL - 0.2));
    for (let i = 0; i < 5; i++) {
      const along = (i - 2) * span;
      a.box(coat.cladding(i % 2 ? 0x8f9aa3 : 0x98a2a9), at(along, h * 0.56, -0.03), size(span - 0.34, h * 0.62, 0.08));
      a.box(coat.armour(0x56626d), at(along, h * 0.13, -0.05), size(span - 0.34, h * 0.2, 0.1));
      a.box(accent, at(along, h * 0.245, -0.06), size(span - 0.34, 0.035, 0.05));
      glow(p.ice, at(along, h * 0.91, -0.1), size(span - 0.9, 0.045, 0.07));
      a.box(p.carbon, at(along, h * 0.94, -0.09), size(span - 0.7, 0.05, 0.16));
    }
    for (let i = 0; i < 6; i++) {
      const along = Math.min(HALF - 0.1, Math.max(-HALF + 0.1, (i - 2.5) * span));
      a.box(coat.armour(p.steel), at(along, h / 2, -0.1), size(0.2, h, 0.2));
      // Roof beams, cut where the roof was opened.
      if (i > 0) {
        a.box(p.steel, at(along, h - 0.12, -0.62), size(0.12, 0.2, 1.1));
        a.box(p.pearl, at(along, h - 0.12, -1.18), size(0.13, 0.21, 0.03));
        const [x1, y1, z1] = at(along, h - 0.75, -0.16),
          [x2, y2, z2] = at(along, h - 0.2, -0.85);
        a.beam(p.steel, [x1, y1, z1], [x2, y2, z2], 0.035);
      }
    }
  }
  return a.finish('Room shell');
}

/** Painted lane on the floor, from one point to another. */
export function lane(a: Atelier, c: number, from: [number, number], to: [number, number], width = 0.05, dash = 0) {
  const dx = to[0] - from[0],
    dz = to[1] - from[1],
    length = Math.hypot(dx, dz),
    yaw = -Math.atan2(dz, dx);
  const n = dash ? Math.max(1, Math.round(length / (dash * 2))) : 1;
  for (let i = 0; i < n; i++) {
    const t = dash ? (i + 0.5) / n : 0.5;
    a.box(c, [from[0] + dx * t, 0.006, from[1] + dz * t], [dash || length, 0.012, width], [0, yaw, 0]);
  }
}

/** Work station with a screen: the same object in every room. */
export function console3d(a: Atelier, x: number, z: number, yaw: number, accent: number, lit: boolean, width = 1.3) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  // Local axes: u along the desk, v towards the operator.
  const put = (tint: Parameters<Atelier['box']>[0], u: number, y: number, v: number, size: [number, number, number], tilt = 0, lamp = false) => {
    const q = new T.Euler().setFromQuaternion(
      new T.Quaternion()
        .setFromAxisAngle(new T.Vector3(0, 1, 0), yaw)
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), tilt)),
    );
    a.box(tint, [x + u * c + v * s, y, z - u * s + v * c], size, [q.x, q.y, q.z], lamp);
  };
  put(p.carbon, 0, 0.05, 0, [width + 0.3, 0.1, 0.9]);
  put(coat.armour(p.slate), 0, 0.3, 0, [width, 0.42, 0.4]);
  put(p.pearl, 0, 0.53, 0.06, [width + 0.12, 0.05, 0.56]);
  for (const i of [-1, 0, 1]) {
    put(p.carbon, i * width * 0.31, 0.76, -0.14, [width * 0.29, 0.34, 0.04], -0.18);
    put(i ? accent : p.ice, i * width * 0.31, 0.765, -0.112, [width * 0.25, 0.27, 0.012], -0.18, lit);
  }
  put(lit ? p.amber : p.joint, 0, 0.562, 0.16, [width * 0.7, 0.012, 0.12], 0, lit);
}
