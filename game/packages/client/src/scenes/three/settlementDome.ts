/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/ASSET_PIPELINE.md §10 | docs/ANIMATION.md §§1–3 | docs/DAT.md §14.82 */
import * as T from 'three';
import type { SettlementLook } from '../settlement';
import { Atelier, coat, disposeTree, paint as p, randomFrom, TAU, type XYZ } from './atelier';
import type { Climate } from './planetRelief';
import type { SettlementPlot } from './settlementPlot';

/** The model is drawn at a radius of one and scaled to its plot. */
type Look = NonNullable<SettlementLook>;
const RING = 0.23;
const CAP = 0.8;
/** Bearing of the collapsed sector: the side the camera sees at rest. */
const BREACH = 0.62;
/** Bearings of the two porches: towards the parcels, and along the shore. */
const PORCHES = [(-3 * Math.PI) / 4, Math.PI / 4 + 1.72];

const on = (angle: number, r: number, y: number): XYZ => [Math.cos(angle) * r, y, Math.sin(angle) * r];
const turn = (a: number, b: number) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI);
const mix = (a: number, b: number, t: number) => new T.Color(a).lerp(new T.Color(b), t).getHex();
const dusts: Record<Climate, number> = { hot: 0xa9683f, cold: 0xc3d6e0, temperate: 0x6b6552, poison: 0x675a4a };

type Pane = [T.Vector3, T.Vector3, T.Vector3];
/** Upper half of a class I octahedral geodesic sphere: sixty-four triangles
 * whose lowest edges lie flat on the ring wall. */
export function geodesic(frequency = 4) {
  const panes: Pane[] = [];
  const struts = new Map<string, [T.Vector3, T.Vector3]>();
  const nodes = new Map<string, T.Vector3>();
  const name = (v: T.Vector3) => v.toArray().map((n) => Math.round(n * 1e4) || 0).join('/');
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
    const at = (i: number, j: number) => {
      const v = new T.Vector3(sx * i, frequency - i - j, sz * j).normalize();
      nodes.set(name(v), v);
      return v;
    };
    const face = (a: T.Vector3, b: T.Vector3, c: T.Vector3) => {
      panes.push(sx * sz > 0 ? [a, c, b] : [a, b, c]);
      for (const [from, to] of [[a, b], [b, c], [c, a]] as const)
        struts.set([name(from), name(to)].sort().join(' '), [from, to]);
    };
    for (let i = 0; i < frequency; i++)
      for (let j = 0; i + j < frequency; j++) {
        face(at(i, j), at(i + 1, j), at(i, j + 1));
        if (i + j < frequency - 1) face(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
  }
  return { panes, struts: [...struts.values()], nodes: [...nodes.values()] };
}
/** Joints around the breach have sunk and leant in. */
function sag(v: T.Vector3) {
  const near = Math.max(0, 1 - turn(bearing(v), BREACH) / 1.9) * Math.min(1, v.y * 1.6);
  return v.clone().multiply(new T.Vector3(1 - near * 0.05, 1 - near * 0.17, 1 - near * 0.05));
}
const lift = (v: T.Vector3, r = 0.95): XYZ => [v.x * r, RING + v.y * CAP * (r / 0.95), v.z * r];
const bearing = (v: { x: number; z: number }) => Math.atan2(v.z, v.x);
const middle = ([a, b, c]: Pane) => a.clone().add(b).add(c).divideScalar(3);
const breached = (v: T.Vector3) => v.y < 0.93 && turn(bearing(v), BREACH) < 0.86 - v.y * 0.4;

/** Colour, normal and height of the glass itself: rain marks, dust settled in
 * the corners and a slight wave. Drawn once and shared by every pane. */
function glassScan(look: Look, dust: number, seed: number) {
  const n = 64,
    next = randomFrom(seed),
    height = new Float32Array(n * n);
  const waves = Array.from({ length: 7 }, () => [
    1 + Math.floor(next() * 5), 1 + Math.floor(next() * 7), next() * TAU, 0.4 + next(),
  ] as const);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      height[y * n + x] =
        waves.reduce((h, [u, v, phase, gain]) => h + gain * Math.sin((TAU * (u * x + v * y)) / n + phase), 0) / 7 +
        (next() - 0.5) * (look === 'living' ? 0.05 : 0.42);
  const color = new Uint8Array(n * n * 4),
    normal = new Uint8Array(n * n * 4);
  const film = new T.Color(dust).convertLinearToSRGB(),
    pane = new T.Color(look === 'living' ? 0xbfeaf2 : 0x4d6064).convertLinearToSRGB();
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        h = height[i]!;
      const dirt = look === 'living' ? Math.max(0, h - 0.4) * 0.12 : Math.min(1, Math.max(0, 0.5 + h * 0.9));
      const c = pane.clone().lerp(film, dirt);
      color.set([c.r * 255, c.g * 255, c.b * 255, 255 * (look === 'living' ? 0.26 + dirt : 0.58 + dirt * 0.34)], i * 4);
      const slope = look === 'living' ? 0.16 : 0.75;
      const dx = (height[y * n + ((x + n - 1) % n)]! - height[y * n + ((x + 1) % n)]!) * slope,
        dy = (height[((y + n - 1) % n) * n + x]! - height[((y + 1) % n) * n + x]!) * slope;
      const unit = 127 / Math.hypot(dx, dy, 1);
      normal.set([128 + dx * unit, 128 + dy * unit, 128 + unit, 255], i * 4);
    }
  const bake = (data: Uint8Array<ArrayBuffer>, space: T.ColorSpace) => {
    const map = new T.DataTexture(data, n, n);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.colorSpace = space;
    map.needsUpdate = true;
    return map;
  };
  return new T.MeshStandardMaterial({
    map: bake(color, T.SRGBColorSpace),
    normalMap: bake(normal, T.NoColorSpace),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    metalness: look === 'living' ? 0.12 : 0.02,
    roughness: look === 'living' ? 0.07 : 0.62,
    envMapIntensity: look === 'living' ? 2.1 : 0.7,
  });
}

function glazing(panes: readonly Pane[], look: Look, seed: number) {
  const next = randomFrom(seed),
    xyz: number[] = [],
    uv: number[] = [];
  const cut = (...points: T.Vector3[]) => {
    for (const v of points) {
      xyz.push(...lift(look === 'living' ? v : sag(v), 0.945));
      uv.push(v.x * 1.7 + v.y * 0.6, v.z * 1.7 - v.y * 0.6);
    }
  };
  for (const pane of panes) {
    const [a, b, c] = pane;
    const fate = next();
    if (look === 'living') cut(a, b, c);
    else if (breached(middle(pane)) || fate < 0.3) continue;
    else if (fate < 0.62) {
      // A broken pane keeps two or three teeth along its edges.
      const heart = middle(pane);
      for (const [from, to] of [[a, b], [b, c], [c, a]] as const) {
        if (next() < 0.3) continue;
        const start = from.clone().lerp(to, next() * 0.3),
          end = from.clone().lerp(to, 0.62 + next() * 0.38);
        cut(start, end, start.clone().lerp(end, 0.2 + next() * 0.6).lerp(heart, 0.35 + next() * 0.5));
      }
    } else cut(a, b, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Ring wall, porches and geodesic frame. */
function shell(look: Look, climate: Climate, seed: number, fine: boolean) {
  const derelict = look === 'derelict',
    dust = dusts[climate],
    next = randomFrom(seed + 71);
  const a = new Atelier(fine ? 16 : 12, 2.4, climate);
  const worn = (color: number, t = 0.5) => (derelict ? mix(mix(color, 0x2e2721, Math.min(0.86, 0.3 + t * 0.7)), dust, 0.12 + t * 0.26) : color);
  const round = fine ? 40 : 24;
  a.drum(coat.concrete(worn(p.frost, 0.6)), [0, 0.012, 0], 1.2, 0.06, 1.16, round);
  a.drum(coat.concrete(worn(p.pearl, 0.5)), [0, 0.056, 0], 1.08, 0.04, 1.06, round);
  if (fine) a.hoop(worn(p.ochre), [0, 0.044, 0], 1.115, 0.009);
  // The wall is laid in panels: a lost one leaves a real gap.
  const panels = 20;
  for (let i = 0; i < panels; i++) {
    const angle = ((i + 0.5) / panels) * TAU,
      yaw: XYZ = [0, -angle, 0];
    if (PORCHES.some((q) => turn(q, angle) < 0.17)) continue;
    const gap = derelict && turn(angle, BREACH) < 0.36;
    if (gap) {
      a.box(worn(p.slate), on(angle, 0.985, 0.1), [0.1, 0.05 + next() * 0.05, 0.27], [next() * 0.24, -angle, 0]);
      continue;
    }
    const slack = derelict ? (next() - 0.5) * 0.1 : 0;
    a.box(coat.cladding(worn(p.pearl, 0.35 + next() * 0.4)), on(angle, 0.985, 0.152), [0.092, 0.17, 0.292], [0, -angle, slack]);
    a.box(p.carbon, on(angle, 1.032, 0.158), [0.016, 0.062, 0.2], yaw);
    if (!derelict) a.lamp(i % 5 ? p.amber : p.ice, on(angle, 1.042, 0.158), [0.008, 0.04, 0.17], yaw);
    else if (fine && next() < 0.7)
      // Stains run down from the gutter.
      a.box(0x2c211a, on(angle + (next() - 0.5) * 0.2, 1.0335, 0.1), [0.004, 0.056, 0.02 + next() * 0.06], yaw);
    if (fine) {
      const rib = (i / panels) * TAU;
      a.box(worn(p.steel), on(rib, 1.015, 0.15), [0.075, 0.2, 0.035], [0, -rib, 0]);
    }
  }
  const sweep = derelict ? TAU - 1.02 : TAU;
  a.hoop(worn(p.frost, 0.4), [0, RING + 0.012, 0], 0.97, 0.028, [Math.PI / 2, 0, derelict ? BREACH + 0.51 : 0], false, sweep);
  for (const [i, q] of PORCHES.entries()) {
    const yaw: XYZ = [0, -q, 0];
    a.box(coat.cladding(worn(i ? p.pearl : p.frost)), on(q, 1.06, 0.14), [0.3, 0.17, 0.3], yaw);
    a.drum(coat.cladding(worn(p.frost)), on(q, 1.06, 0.215), 0.15, 0.3, 0.15, 16, [Math.PI / 2, 0, q - Math.PI / 2]);
    a.box(p.carbon, on(q, 1.213, 0.13), [0.012, 0.15, 0.17], yaw);
    a.box(worn(p.ochre), on(q, 1.216, 0.215), [0.014, 0.018, 0.23], yaw);
    if (!derelict) {
      a.lamp(p.amber, on(q, 1.219, 0.135), [0.008, 0.12, 0.05], yaw);
      a.lamp(i ? p.lime : p.ice, on(q, 1.222, 0.237), [0.012, 0.02, 0.17], yaw);
    }
    if (fine) for (const s of [-1, 1]) a.box(worn(p.steel), on(q + s * 0.125, 1.215, 0.12), [0.03, 0.19, 0.025], yaw);
  }
  const { struts, nodes } = geodesic();
  const joint = (v: T.Vector3) => (derelict ? sag(v) : v);
  const main = (v: T.Vector3) => Math.abs(v.x) < 1e-6 || Math.abs(v.z) < 1e-6;
  for (const [from, to] of struts) {
    if (from.y < 1e-6 && to.y < 1e-6) continue;
    const heavy = main(from) && main(to);
    const radius = heavy ? 0.024 : 0.0145;
    const color = worn(heavy ? p.pearl : p.frost, 0.45);
    if (derelict && (breached(from) || breached(to))) {
      if (breached(from) && breached(to)) continue;
      // Torn members hang from the last sound joint.
      const [sound, lost] = breached(from) ? [to, from] : [from, to];
      const start = new T.Vector3(...lift(joint(sound))),
        end = start.clone().lerp(new T.Vector3(...lift(lost, 0.88)), 0.3 + next() * 0.4);
      end.y = Math.max(0.1, end.y - 0.06 - next() * 0.16);
      a.beam(color, start.toArray(), end.toArray(), radius, radius * 0.5, false, fine ? 6 : 4);
      continue;
    }
    a.beam(color, lift(joint(from)), lift(joint(to)), radius, radius, false, fine ? 6 : 4);
  }
  if (fine)
    for (const v of nodes)
      if (!derelict || !breached(v)) a.drum(worn(p.steel), lift(joint(v), 0.957), 0.03, 0.03, 0.03, 8);
  if (derelict) {
    // What fell lies inside the breach and on the steps.
    for (let i = 0; i < (fine ? 15 : 7); i++) {
      const q = BREACH + (next() - 0.5) * 0.95,
        r = 0.62 + next() * 0.55,
        size = 0.03 + next() * 0.06;
      a.rock(mix(0x6d6a62, dust, 0.45), on(q, r, 0.07 + size * 0.4), [size * 1.5, size * 0.55, size], [next(), next() * 6, next()]);
    }
    for (let i = 0; i < 6; i++) {
      const q = BREACH + (next() - 0.5) * 0.8,
        r = 0.74 + next() * 0.34,
        spin = next() * TAU,
        l = 0.1 + next() * 0.13;
      const [x, , z] = on(q, r, 0);
      a.beam(worn(p.frost), [x - Math.cos(spin) * l, 0.09, z - Math.sin(spin) * l], [x + Math.cos(spin) * l, 0.1 + next() * 0.12, z + Math.sin(spin) * l], 0.015, 0.015, false, 5);
    }
    a.box(coat.cladding(worn(p.pearl)), on(BREACH - 0.2, 1.12, 0.09), [0.17, 0.05, 0.29], [0.16, 0.7, 0.24]);
    // Drifts of dust against the wall.
    for (let i = 0; i < 9; i++) {
      const q = next() * TAU;
      a.ball(mix(dust, 0x40382f, 0.3), on(q, 1.07, 0.04), [0.1 + next() * 0.15, 0.025 + next() * 0.04, 0.1 + next() * 0.15]);
    }
  } else if (fine) {
    for (let i = 0; i < 12; i++) a.lamp(i % 3 ? p.ice : p.amber, on((i / 12) * TAU + 0.1, 1.135, 0.048), [0.02, 0.012, 0.045], [0, -(i / 12) * TAU - 0.1, 0]);
  }
  return a.finish('Settlement shell');
}

/** Homes around a common garden, seen through the glass. */
function homes(look: Look, climate: Climate, seed: number, fine: boolean) {
  const derelict = look === 'derelict',
    next = randomFrom(seed + 5),
    dust = dusts[climate];
  const a = new Atelier(fine ? 14 : 12, 2.9);
  const worn = (color: number, t = 0.55) => (derelict ? mix(mix(color, 0x241f1b, t + 0.1), dust, 0.2) : color);
  a.drum(derelict ? mix(0x4a4136, dust, 0.45) : 0x3f7a3c, [0, 0.082, 0], 0.93, 0.02, 0.93, 28);
  a.drum(coat.concrete(worn(p.pearl)), [0, 0.092, 0], 0.37, 0.016, 0.37, 20);
  for (let i = 0; i < 3; i++) a.box(coat.concrete(worn(p.pearl)), [0, 0.092, 0], [1.76, 0.012, 0.09], [0, -(i * TAU) / 6 - 0.26, 0]);
  const window = (at: XYZ, size: XYZ, yaw: XYZ) => {
    if (derelict) a.box(0x11151a, at, size, yaw);
    else a.lamp(next() < 0.82 ? p.amber : p.ice, at, size, yaw);
  };
  const lots = 7;
  for (let i = 0; i < lots; i++) {
    const angle = ((i + 0.5) / lots) * TAU - 0.26,
      tall = 0.2 + next() * 0.17,
      fallen = derelict && turn(angle, BREACH) < 0.7;
    const h = fallen ? tall * 0.45 : tall,
      lean = derelict ? (next() - 0.5) * 0.16 : 0,
      yaw: XYZ = [0, -angle, lean];
    const color = [p.pearl, p.frost, 0xc9b79a][i % 3]!;
    a.box(worn(color), on(angle, 0.6, 0.09 + h / 2), [0.2, h, 0.25], yaw);
    if (!fallen) a.box(worn([p.terra, p.cobalt, p.mint][i % 3]!, 0.6), on(angle, 0.6, 0.1 + h), [0.215, 0.022, 0.265], yaw);
    const floors = Math.max(1, Math.floor(h / 0.075));
    for (let f = 0; f < floors; f++)
      for (const face of [1, -1])
        for (const s of fine ? [-0.07, 0, 0.07] : [0]) {
          if (next() < 0.2) continue;
          const y = 0.135 + f * 0.075;
          const [x, , z] = on(angle, 0.6 + face * 0.102, y);
          window([x - Math.sin(angle) * s, y, z + Math.cos(angle) * s], [0.008, 0.032, fine ? 0.036 : 0.16], yaw);
        }
  }
  // The common tower holds the lift and carries the crown of the dome.
  const top = derelict ? 0.46 : 0.78;
  const tilt: XYZ = derelict ? [0.13, 0, -0.1] : [0, 0, 0];
  a.drum(coat.cladding(worn(p.frost)), [0, 0.09 + top / 2, 0], 0.13, top, 0.1, 12, tilt);
  for (let i = 0; i < (derelict ? 2 : 4); i++) {
    const y = 0.21 + i * 0.165;
    a.drum(worn(p.pearl), [0, y, 0], 0.19 - i * 0.017, 0.032, 0.2 - i * 0.017, 16, tilt);
    if (derelict) a.drum(0x11151a, [0, y + 0.034, 0], 0.142, 0.036, 0.142, 12, tilt);
    else a.drum(p.amber, [0, y + 0.034, 0], 0.142 - i * 0.008, 0.036, 0.142 - i * 0.008, 12, undefined, true);
  }
  for (let i = 0; i < (fine ? 16 : 8); i++) {
    const angle = (i / (fine ? 16 : 8)) * TAU + next() * 0.2,
      r = i % 2 ? 0.82 : 0.4 + next() * 0.05,
      h = 0.07 + next() * 0.06;
    if (derelict) {
      if (fine && i % 3) a.beam(0x3d3128, on(angle, r, 0.09), on(angle + 0.07, r, 0.1 + h), 0.009, 0.004, false, 4);
      continue;
    }
    a.ball([0x3e8a3f, 0x6aa348, 0x2f6e46][i % 3]!, on(angle, r, 0.09 + h * 0.8), [0.05, h * 0.75, 0.05]);
  }
  return a.finish('Settlement homes');
}

function beacon() {
  const a = new Atelier(12, 3);
  a.drum(p.steel, [0, 0, 0], 0.05, 0.05, 0.035, 10);
  a.beam(p.frost, [0, 0.02, 0], [0, 0.1, 0], 0.011);
  a.box(p.pearl, [0.045, 0.115, 0], [0.018, 0.07, 0.17], [0, 0, 0.22]);
  a.box(p.steel, [-0.03, 0.11, 0], [0.05, 0.025, 0.03]);
  return a.finish('Settlement radar');
}

/** Both levels of detail use the same material for the same finish. */
function pool(root: T.Object3D) {
  const shared = new Map<string, T.Material>();
  root.traverse((part) => {
    if (!(part instanceof T.Mesh) || !part.userData.skin) return;
    const own = part.material as T.Material,
      first = shared.get(part.userData.skin as string);
    if (!first) shared.set(part.userData.skin as string, own);
    else if (first !== own) {
      part.material = first;
      own.dispose();
    }
  });
}

export function buildSettlement(look: Look, climate: Climate, seed: number) {
  const root = new T.Group();
  root.name = 'Settlement · ' + look;
  const near = new T.Group(),
    far = new T.Group(),
    moving = new T.Group();
  near.add(shell(look, climate, seed, true), homes(look, climate, seed, true));
  far.add(shell(look, climate, seed, false), homes(look, climate, seed, false));
  root.add(near, far, moving);
  const glass = new T.Mesh(glazing(geodesic().panes, look, seed + 19), glassScan(look, dusts[climate], seed + 23));
  glass.name = 'Settlement glass';
  glass.receiveShadow = false;
  glass.renderOrder = 2;
  root.add(glass);
  let dish: T.Group | undefined, cabin: T.Group | undefined, pulse: T.Mesh | undefined;
  if (look === 'living') {
    dish = beacon();
    dish.position.y = RING + CAP + 0.02;
    const capsule = new Atelier(12, 3);
    for (const s of [-1, 1]) capsule.lamp(p.ice, [s * 0.128, 0, 0], [0.035, 0.05, 0.045]);
    cabin = capsule.finish('Settlement lift');
    pulse = new T.Mesh(new T.SphereGeometry(0.02, 8, 6), new T.MeshBasicMaterial({ color: p.red, toneMapped: false }));
    pulse.position.y = RING + CAP + 0.15;
    moving.add(dish, cabin, pulse);
  }
  pool(root);
  root.traverse((part) => {
    part.userData.settlement = true;
  });
  function detail(close: boolean) {
    near.visible = close;
    far.visible = !close;
  }
  detail(false);
  return {
    root,
    detail,
    /** Small signs of life. A still picture keeps one lit position. */
    tick(time: number, still: boolean) {
      const t = still ? 0 : time;
      if (dish) dish.rotation.y = t * 0.55;
      if (cabin) cabin.position.y = 0.42 + 0.25 * Math.sin(t * 0.37);
      if (pulse) (pulse.material as T.MeshBasicMaterial).color.setRGB(0.6 + 2.4 * Math.max(0, Math.cos(t * 2.1)) ** 6, 0.12, 0.08);
    },
  };
}

/** One dome in one scene. It is rebuilt only when its look changes. */
export function settlementDome(
  scene: T.Object3D,
  plot: SettlementPlot,
  climate: Climate,
  seed: number,
  finish: (root: T.Group) => void = () => {},
) {
  let current: Look | null = null,
    model: ReturnType<typeof buildSettlement> | undefined,
    close = false;
  function clear() {
    if (model) disposeTree(model.root);
    model = undefined;
  }
  return {
    get root() {
      return model?.root;
    },
    /** True when the dome appeared, changed or left. */
    reconcile(look: SettlementLook) {
      if (look === current) return false;
      current = look;
      clear();
      if (look) {
        model = buildSettlement(look, climate, seed);
        model.root.position.set(plot.x, 0, plot.z);
        model.root.scale.setScalar(plot.radius);
        model.detail(close);
        scene.add(model.root);
        finish(model.root);
      }
      return true;
    },
    detail(pixels: number) {
      const next = pixels * plot.radius * 2 > 104;
      if (next === close) return;
      close = next;
      model?.detail(close);
    },
    tick(t: number, still: boolean) {
      model?.tick(t, still);
    },
    dispose() {
      clear();
      current = null;
    },
  };
}
