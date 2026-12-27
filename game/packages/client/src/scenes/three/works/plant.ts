/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/ANIMATION.md §19 | docs/DAT.md §14.142 */
import { Euler, Quaternion, Vector3 } from 'three';
import { paint as p, type Atelier, type XYZ } from '../atelier';

/** Cladding travels flat, in packs. */
export const PACK: XYZ = [0.09, 0.016, 0.044];
export const RUST = 0x9c4a35;
const TIMBER = 0xa87f4c, YELLOW = 0xd69a2b;
/** Every finish of a model is one more picture and one more shadow to draw. The small
 * plant wears the painted finish that a site has anyway: these are plain colours. */
const PANE = 0x1c5b68, WORN = 0x69737d, BALLAST = 0xb9b2a6;

/** Places a machine drawn around its own origin: x forward, z to its left. */
export function set(kit: Atelier, x: number, y: number, z: number, yaw: number, scale = 1) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (a: number, h: number, b: number): XYZ => [x + (a * c + b * s) * scale, y + h * scale, z + (b * c - a * s) * scale];
  return {
    at,
    box: (colour: Parameters<Atelier['box']>[0], pos: XYZ, size: XYZ, pitch = 0) =>
      kit.box(colour, at(...pos), [size[0] * scale, size[1] * scale, size[2] * scale], turn(yaw, pitch)),
    /** Three faces are enough for what is thinner than a pixel. */
    rod: (colour: number, a: XYZ, b: XYZ, r: number, sides = r < 0.003 ? 3 : 4) => kit.bar(colour, at(...a), at(...b), r * scale, sides),
    wheel: (colour: number, pos: XYZ, radius: number, width: number) =>
      kit.beam(colour, at(pos[0], pos[1], pos[2] - width / 2), at(pos[0], pos[1], pos[2] + width / 2), radius * scale, radius * scale, false, 10),
  };
}
function turn(yaw: number, pitch: number): XYZ {
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), pitch));
  const e = new Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

/** Lattice mast of the tower crane, on its ballast. */
export function mast(kit: Atelier, x: number, base: number, z: number, top: number) {
  const m = set(kit, x, 0, z, 0), w = 0.0125, n = Math.max(3, Math.round((top - base) / 0.062));
  m.box(BALLAST, [0, base + 0.011, 0], [0.068, 0.024, 0.068]);
  for (const a of [-w, w]) for (const b of [-w, w]) m.rod(YELLOW, [a, base + 0.012, b], [a, top, b], 0.0032);
  for (let i = 0; i < n; i++) {
    const y0 = base + 0.02 + ((top - base - 0.02) * i) / n, y1 = base + 0.02 + ((top - base - 0.02) * (i + 1)) / n, s = i % 2 ? 1 : -1;
    // Two faces of the mast are laced on even panels, the two others on odd ones.
    for (const e of [-w, w]) {
      if (i % 2) m.rod(YELLOW, [-w * s, y0, e], [w * s, y1, e], 0.0019);
      else m.rod(YELLOW, [e, y0, w * s], [e, y1, -w * s], 0.0019);
    }
  }
}
/** What slews above the mast: cab, jib, counterweight, stays. */
export function jib(kit: Atelier, x: number, y: number, z: number, yaw: number, reach: number) {
  const m = set(kit, x, y, z, yaw), n = Math.max(4, Math.round(reach / 0.07)), peak = 0.075;
  m.box(p.slate, [0, 0.004, 0], [0.036, 0.012, 0.036]);
  m.box(YELLOW, [0.018, 0.016, 0.02], [0.028, 0.026, 0.02]);
  m.box(PANE, [0.0325, 0.018, 0.02], [0.003, 0.016, 0.016]);
  for (const s of [-1, 1]) {
    m.rod(YELLOW, [-0.075, 0.012, s * 0.009], [reach, 0.012, s * 0.009], 0.0026);
    m.rod(YELLOW, [0, 0.01, s * 0.009], [0, peak, 0], 0.0026);
  }
  m.rod(YELLOW, [0.01, 0.03, 0], [reach - 0.03, 0.03, 0], 0.0026);
  for (let i = 0; i < n; i++) {
    const a = 0.01 + ((reach - 0.04) * i) / n, b = 0.01 + ((reach - 0.04) * (i + 0.5)) / n, c = 0.01 + ((reach - 0.04) * (i + 1)) / n;
    for (const s of [-1, 1]) { m.rod(YELLOW, [a, 0.012, s * 0.009], [b, 0.03, 0], 0.0014); m.rod(YELLOW, [b, 0.03, 0], [c, 0.012, s * 0.009], 0.0014); }
  }
  m.rod(WORN, [0, peak, 0], [reach * 0.72, 0.03, 0], 0.0013);
  m.rod(WORN, [0, peak, 0], [-0.068, 0.014, 0], 0.0013);
  m.box(BALLAST, [-0.064, -0.004, 0], [0.026, 0.034, 0.026]);
}
/** Trolley, cable and load, hanging at a distance from the mast. */
export function hook(kit: Atelier, x: number, y: number, z: number, yaw: number, out: number, drop: number, load: 'steel' | 'panel' = 'steel') {
  const m = set(kit, x, y, z, yaw);
  m.box(p.slate, [out, 0.006, 0], [0.024, 0.01, 0.022]);
  for (const s of [-1, 1]) m.rod(p.joint, [out + s * 0.004, 0.004, 0], [out + s * 0.004, -drop + 0.02, 0], 0.0013);
  m.box(p.ochre, [out, -drop + 0.018, 0], [0.013, 0.014, 0.011]);
  for (const s of [-1, 1]) m.rod(p.joint, [out, -drop + 0.013, 0], [out + s * 0.034, -drop, 0], 0.0011);
  if (load === 'panel') m.box(p.pearl, [out, -drop - 0.008, 0], PACK);
  else for (const s of [-1, 1]) m.box(0x9c4a35, [out, -drop - 0.0035, s * 0.006], [0.105, 0.008, 0.009]);
}

/** Undercarriage of the digger. Its upper part turns on it. */
export function tracks(kit: Atelier, x: number, y: number, z: number, yaw: number, scale = 1) {
  const m = set(kit, x, y, z, yaw, scale);
  for (const s of [-1, 1]) {
    m.box(p.carbon, [0, 0.0125, s * 0.0255], [0.086, 0.021, 0.018]);
    for (const e of [-1, 1]) m.wheel(p.joint, [e * 0.043, 0.0125, s * 0.0255], 0.0105, 0.018);
    for (let i = -3; i <= 3; i++) m.box(WORN, [i * 0.0125, 0.0238, s * 0.0255], [0.006, 0.0022, 0.0195]);
  }
  m.box(p.slate, [0, 0.018, 0], [0.042, 0.012, 0.036]);
}
/** The digger above its tracks, in three rigid parts drawn at rest around the
 * same origin. A view turns the arm at its foot and the stick at its elbow. */
export const ARM: XYZ = [0.012, 0.045, -0.009], ELBOW: XYZ = [0.062, 0.098, -0.009], WRIST: XYZ = [0.118, 0.046, -0.009];
export const digger = {
  body(m: ReturnType<typeof set>) {
    m.box(YELLOW, [-0.014, 0.041, 0], [0.066, 0.026, 0.05]);
    m.box(p.carbon, [-0.043, 0.04, 0], [0.014, 0.03, 0.05]);
    m.box(p.joint, [-0.012, 0.0265, 0], [0.05, 0.006, 0.042]);
    m.box(PANE, [0.009, 0.066, 0.0145], [0.026, 0.026, 0.019]);
    m.box(YELLOW, [0.008, 0.081, 0.0145], [0.031, 0.004, 0.023]);
  },
  arm(m: ReturnType<typeof set>) {
    m.rod(YELLOW, ARM, ELBOW, 0.0075);
    m.rod(p.frost, [0.018, 0.034, -0.009], [ELBOW[0] - 0.02, ELBOW[1] - 0.02, -0.009], 0.003);
    m.rod(p.slate, [ELBOW[0], ELBOW[1], -0.018], [ELBOW[0], ELBOW[1], 0], 0.0062, 8);
  },
  stick(m: ReturnType<typeof set>) {
    m.rod(YELLOW, ELBOW, WRIST, 0.0055);
    m.rod(p.frost, [ELBOW[0] - 0.012, ELBOW[1] + 0.008, -0.009], [(ELBOW[0] + WRIST[0]) / 2, (ELBOW[1] + WRIST[1]) / 2 + 0.007, -0.009], 0.0026);
    m.box(p.slate, [WRIST[0] - 0.004, WRIST[1] - 0.013, -0.009], [0.026, 0.024, 0.032], 0.36);
  },
};

/** Bundles of steel on timber bearers. */
export function steelStack(kit: Atelier, x: number, y: number, z: number, yaw: number) {
  const m = set(kit, x, y, z, yaw);
  for (const e of [-1, 1]) m.box(TIMBER, [e * 0.045, 0.004, 0], [0.01, 0.009, 0.05]);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4 - row; i++)
    m.box(row ? 0x9c4a35 : i % 2 ? 0x9c4a35 : WORN, [0.004 * row, 0.0125 + row * 0.0085, (i - (3 - row) / 2) * 0.0125], [0.135, 0.0085, 0.0095]);
}
/** Cladding panels of the building itself, strapped on a pallet. */
export function pallet(kit: Atelier, x: number, y: number, z: number, yaw: number, colour: number) {
  const m = set(kit, x, y, z, yaw);
  m.box(TIMBER, [0, 0.004, 0], [0.062, 0.009, 0.05]);
  for (let i = 0; i < 3; i++) m.box(i % 2 ? p.frost : colour, [0, 0.0135 + i * 0.0105, 0], [0.056 - 0.003 * i, 0.0095, 0.044]);
}
export function pipes(kit: Atelier, x: number, y: number, z: number, yaw: number) {
  const m = set(kit, x, y, z, yaw);
  m.box(TIMBER, [0, 0.003, 0], [0.012, 0.007, 0.056]);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 3 - row; i++)
    kit.beam(p.frost, m.at(-0.05, 0.0145 + row * 0.0145, (i - (2 - row) / 2) * 0.017), m.at(0.05, 0.0145 + row * 0.0145, (i - (2 - row) / 2) * 0.017), 0.0082, 0.0082, false, 8);
}
/** The office of the site: a used container with one window. */
export function cabin(kit: Atelier, x: number, y: number, z: number, yaw: number) {
  const m = set(kit, x, y, z, yaw);
  m.box(p.cobalt, [0, 0.026, 0], [0.098, 0.05, 0.042]);
  m.box(p.frost, [0, 0.0525, 0], [0.102, 0.004, 0.046]);
  m.box(PANE, [0.02, 0.031, 0.0215], [0.03, 0.015, 0.002]);
  m.box(p.slate, [-0.027, 0.023, 0.0215], [0.018, 0.036, 0.002]);
}

/** Tube scaffold along one face: standards, ledgers, braces, decks and rails.
 * It starts at (x, base, z), runs along `yaw` and leans away from the wall. */
export function scaffold(kit: Atelier, x: number, base: number, z: number, yaw: number, length: number, height: number, depth: number) {
  const m = set(kit, x, base, z, yaw), n = Math.max(1, Math.round(length / 0.085)), lifts = Math.max(1, Math.round(height / 0.08));
  const w = length / n, h = height / lifts;
  for (let i = 0; i <= n; i++) for (const b of [0, depth]) m.rod(p.frost, [i * w, 0, b], [i * w, height + (b ? 0.026 : 0), b], 0.0025);
  for (let k = 1; k <= lifts; k++) {
    for (const b of [0, depth]) m.rod(p.frost, [0, k * h, b], [length, k * h, b], 0.002);
    for (let i = 0; i <= n; i++) m.rod(p.frost, [i * w, k * h, 0], [i * w, k * h, depth], 0.002);
    m.box(TIMBER, [length / 2, k * h + 0.004, depth / 2], [length, 0.005, depth * 0.86]);
    m.rod(YELLOW, [0, k * h + 0.026, depth], [length, k * h + 0.026, depth], 0.0019);
    const i = (k * 2) % n;
    m.rod(p.frost, [i * w, (k - 1) * h, depth], [(i + 1) * w, k * h, depth], 0.0018);
  }
}
