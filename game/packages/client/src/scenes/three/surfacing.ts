/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

interface Cell {
  x: number;
  y: number;
  z: number;
  edge: number;
  top: number;
  r: number;
  g: number;
  b: number;
}
interface Swimmer {
  lane: number;
  spin: number;
  angle: number;
  size: number;
  offset: number;
  key: number;
}
interface Drop {
  x: number;
  z: number;
  up: number;
  size: number;
}
type Row = readonly [z: number, width: number, sweep: number, height: number];

const TAU = Math.PI * 2,
  AIR = 0.6,
  DEEP = 0.12,
  TEASE = -1.75,
  LIFE = 2.3,
  SEGMENTS = 28,
  DROPS = 12;
const SPAN: readonly number[] = [-1, -0.82, -0.5, -0.2, 0, 0.2, 0.5, 0.82, 1];
const HULL: readonly Row[] = [
  [0.5, 0.04, 0, 0],
  [0.44, 0.12, 0.03, 0.05],
  [0.33, 0.3, 0.12, 0.08],
  [0.2, 0.54, 0.26, 0.09],
  [0.08, 0.6, 0.3, 0.08],
  [-0.06, 0.3, 0.06, 0.06],
  [-0.18, 0.1, 0.03, 0.04],
  [-0.32, 0.03, 0, 0.025],
  [-0.38, 0.045, 0.01, 0.015],
  [-0.42, 0.17, 0.08, 0.008],
  [-0.46, 0.03, 0, 0],
];
const CREST: readonly (readonly [number, number])[] = [
  [-2.4, 0],
  [-1.5, 0.45],
  [-0.9, 0.05],
  [0, 1],
  [0.7, 0],
];
const EVENTS: readonly (readonly [number, number])[] = [
  [TEASE, 0.4],
  [-AIR, 0.75],
  [AIR, 1],
];

const noise = (n: number, key: number): number => {
  let h = Math.imul(n ^ key, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const reach = (a: Swimmer, theta: number): number => a.lane + 0.012 * Math.sin(2 * theta + a.offset);
const pathX = (a: Swimmer, t: number): number =>
  reach(a, a.angle + a.spin * t) * Math.cos(a.angle + a.spin * t);
const pathZ = (a: Swimmer, t: number): number =>
  reach(a, a.angle + a.spin * t) * Math.sin(a.angle + a.spin * t);
const altitude = (tau: number, lift: number): number => {
  const outside = Math.abs(tau) - AIR;
  const arc =
    outside < 0 ? lift * (1 - (tau / AIR) ** 2) : DEEP * Math.expm1((-outside * 2 * lift) / (AIR * DEEP));
  return arc + 0.095 * Math.exp(-(((tau - TEASE) / 0.42) ** 2));
};
const buildMesh = (count: number, index: number[], material: T.Material) => {
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  const color = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position).setAttribute('color', color).setIndex(index);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 0.52);
  return { mesh: new T.Mesh(geometry, material), position, color };
};

export function surfacing(seed: number): { root: T.Group; tick(seconds: number, still: boolean): void } {
  let state = seed ^ ((seed % 1) * 4294967296);
  const random = (): number => noise((state = (state + 0x6d2b79f5) | 0), 0x51ed270b);
  const count = random() < 0.7 ? 3 : 2,
    period = 10 + random() * 2.5,
    base = random() * period;
  const omega = (TAU * Math.round(period / 1.15)) / period;
  const pod: Swimmer[] = [],
    cells: Cell[] = [],
    drops: Drop[] = [],
    skin: number[] = [],
    foam: number[] = [];
  for (let i = 0; i < count; i++) {
    const lane = 0.34 - i * 0.1075;
    pod.push({
      lane,
      spin: ((random() < 0.5 ? -1 : 1) * (0.075 + 0.15 * lane)) / lane,
      angle: random() * TAU,
      size: 0.082 + random() * 0.018,
      offset: base + (i * period) / count + (random() - 0.5) * 0.6,
      key: Math.floor(random() * 2147483647),
    });
  }
  for (let top = 1; top >= 0; top--)
    for (let r = 0; r < HULL.length; r++)
      for (let c = 0; c < SPAN.length; c++) {
        const row = HULL[r]!,
          s = SPAN[c]!,
          edge = Math.abs(s);
        const dew = top ? 0.4 * edge ** 10 + (r === 2 && edge === 0.5 ? 0.3 : 0) : 1.1 - 0.5 * edge;
        cells.push({
          x: s * row[1],
          y: row[3] * (1 - edge) ** 1.5 * (top ? 1 : -0.6),
          z: row[0] - row[2] * s * s,
          edge,
          top,
          r: 0.003 + 0.58 * dew,
          g: 0.02 + 1.08 * dew,
          b: 0.025 + 1.04 * dew,
        });
      }
  const wide = SPAN.length,
    sheet = wide * HULL.length;
  for (let i = 0; i < count * 2; i++)
    for (let r = 0; r < HULL.length - 1; r++)
      for (let c = 0; c < wide - 1; c++) {
        const a = i * sheet + r * wide + c,
          b = a + 1,
          d = a + wide,
          e = d + 1;
        if (i % 2 === 0) skin.push(a, b, d, b, e, d);
        else skin.push(a, d, b, b, d, e);
      }
  const ringSize = CREST.length * SEGMENTS,
    dropStart = count * EVENTS.length * ringSize;
  for (let i = 0; i < count * EVENTS.length; i++)
    for (let r = 0; r < CREST.length - 1; r++)
      for (let j = 0; j < SEGMENTS; j++) {
        const a = i * ringSize + r * SEGMENTS + j,
          c = i * ringSize + r * SEGMENTS + ((j + 1) % SEGMENTS);
        foam.push(a, c, a + SEGMENTS, a + SEGMENTS, c, c + SEGMENTS);
      }
  for (let i = 0; i < DROPS; i++) {
    const angle = ((i + random() * 0.8) / DROPS) * TAU,
      push = 0.022 + random() * 0.036;
    drops.push({
      x: Math.cos(angle) * push,
      z: Math.sin(angle) * push,
      up: 0.11 + random() * 0.12,
      size: 0.0024 + random() * 0.0014,
    });
  }
  const dropTotal = count * 2 * DROPS;
  for (let i = 0; i < dropTotal; i++) {
    const v = dropStart + i * 4;
    foam.push(v + 2, v + 1, v, v, v + 3, v + 2, v + 1, v + 3, v, v + 2, v + 3, v + 1);
  }
  const body = buildMesh(count * cells.length, skin, new T.MeshBasicMaterial({ vertexColors: true }));
  const spray = buildMesh(
    dropStart + dropTotal * 4,
    foam,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  for (let v = dropStart; v < dropStart + dropTotal * 4; v++) spray.color.setXYZ(v, 1.5, 2.3, 2.4);
  const root = new T.Group();
  root.add(body.mesh, spray.mesh);
  const hero = period / 2 + 0.12 - pod[0]!.offset;
  let last = NaN;

  const tick = (seconds: number, still: boolean): void => {
    const now = still || !Number.isFinite(seconds) ? hero : seconds;
    if (now === last) return;
    last = now;
    let skinAt = 0,
      ringAt = 0,
      dropAt = dropStart;
    for (let i = 0; i < count; i++) {
      const a = pod[i]!,
        local = now + a.offset,
        cycle = Math.floor(local / period),
        tau = local - (cycle + 0.5) * period;
      const lift = 0.078 + 0.028 * noise(cycle, a.key),
        air = Math.max(0, 1 - (tau / AIR) ** 2);
      const x = pathX(a, now),
        y = altitude(tau, lift),
        z = pathZ(a, now);
      const dx = pathX(a, now + 0.02) - pathX(a, now - 0.02),
        dz = pathZ(a, now + 0.02) - pathZ(a, now - 0.02);
      const inverse = 1 / Math.sqrt(dx * dx + dz * dz),
        fx = dx * inverse,
        fz = dz * inverse;
      const pitch = Math.atan2((altitude(tau + 0.02, lift) - altitude(tau - 0.02, lift)) / 0.04, 0.24);
      const roll = 0.95 * air * air * (noise(cycle, ~a.key) < 0.5 ? -1 : 1),
        beat = omega * (tau - TEASE);
      const cp = Math.cos(pitch),
        sp = Math.sin(pitch),
        cr = Math.cos(roll),
        sr = Math.sin(roll);
      const xx = fz * cr - fx * sp * sr,
        xy = cp * sr,
        xz = -fx * cr - fz * sp * sr;
      const ux = -fx * sp * cr - fz * sr,
        uy = cp * cr,
        uz = -fz * sp * cr + fx * sr;
      for (let k = 0; k < cells.length; k++, skinAt++) {
        const v = cells[k]!,
          tail = 0.5 - v.z;
        const flap = (0.12 + 0.58 * Math.cos(beat - 1.1 * v.edge)) * (0.35 + 0.65 * v.edge);
        const px = v.x * Math.cos(flap) * a.size,
          pz = v.z * a.size;
        const py =
          (v.y + Math.abs(v.x) * Math.sin(flap) + 0.07 * tail * tail * Math.sin(beat - 4.5 * tail)) *
          a.size;
        const glint = 1.5 * v.top * air * Math.max(0, Math.sin(v.z * 7 + v.edge * 2.5 - tau * 9)) ** 12;
        body.position.setXYZ(
          skinAt,
          x + xx * px + ux * py + fx * cp * pz,
          y + xy * px + uy * py + sp * pz,
          z + xz * px + uz * py + fz * cp * pz,
        );
        body.color.setXYZ(skinAt, v.r + glint * 0.7, v.g + glint, v.b + glint);
      }
      for (let e = 0; e < EVENTS.length; e++) {
        const event = EVENTS[e]!,
          power = event[1],
          age = tau - event[0],
          k = Math.min(1, Math.max(0, age / LIFE));
        const ex = pathX(a, now - age),
          ez = pathZ(a, now - age),
          spread = 0.012 + 0.075 * power * (1 - (1 - k) ** 2);
        const fade = power * (1 - k) ** 2 * Math.min(1, k * 14);
        for (let r = 0; r < CREST.length; r++)
          for (let j = 0; j < SEGMENTS; j++, ringAt++) {
            const crest = CREST[r]!,
              angle = (j / SEGMENTS) * TAU,
              radius = Math.max(0, spread + crest[0] * 0.009);
            const light = fade * crest[1] * (0.7 + 0.3 * Math.sin(angle * 3 - age * 4));
            spray.position.setXYZ(
              ringAt,
              ex + Math.cos(angle) * radius,
              0.0125,
              ez + Math.sin(angle) * radius,
            );
            spray.color.setXYZ(ringAt, 0.26 * light, 0.72 * light, 0.82 * light);
          }
        for (let j = 0; e > 0 && j < DROPS; j++, dropAt += 4) {
          const d = drops[j]!,
            rise = d.up * power * age - 0.275 * age * age,
            alive = age > 0 && rise > 0;
          const s = alive ? d.size : 0,
            h = alive ? rise : -0.02,
            travel = alive ? age : 0;
          const qx = ex + d.x * travel,
            qz = ez + d.z * travel;
          spray.position.setXYZ(dropAt, qx + s, h + s, qz + s).setXYZ(dropAt + 1, qx - s, h - s, qz + s);
          spray.position
            .setXYZ(dropAt + 2, qx - s, h + s, qz - s)
            .setXYZ(dropAt + 3, qx + s, h - s, qz - s);
        }
      }
    }
    body.position.needsUpdate =
      body.color.needsUpdate =
      spray.position.needsUpdate =
      spray.color.needsUpdate =
        true;
  };
  tick(0, false);
  return { root, tick };
}
