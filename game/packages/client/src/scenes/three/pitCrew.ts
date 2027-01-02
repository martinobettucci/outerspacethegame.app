/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

const PERIOD = 36,
  WALL = 0.37,
  GAP = 0.07,
  GROUND = 0.024,
  LINK = 0.032,
  PARTS = 17;
const QUARTER = 2 * WALL + (GAP * Math.PI) / 2; // one wall plus one rounded corner
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number): number => {
  const x = clamp((v - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const fract = (v: number): number => v - Math.floor(v);
const pulse = (f: number): number => smooth(0, 0.07, f) * (1 - smooth(0.4, 0.85, f));
const hash = (a: number, b: number): number => {
  let h = Math.imul(a ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function pitCrew(seed: number): {
  root: T.Group;
  tick(seconds: number, progress: number, still: boolean): void;
} {
  const root = new T.Group(),
    m = new T.Matrix4(),
    col = new T.Color(),
    view = new T.Vector2();
  root.name = 'pitCrew';
  const key = Math.floor(seed * 8191) | 0,
    phase = hash(key, 0) * PERIOD * 2;
  const home = Math.floor(hash(key, 1) * 4) * QUARTER + WALL + (hash(key, 2) - 0.5) * 0.3;
  let ppu = 105,
    cs = 1,
    sn = 0,
    cx = 0,
    cz = 0;

  const batch = (name: string, geo: T.BufferGeometry, mat: T.Material, count: number) => {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 0.95);
    geo.addEventListener('dispose', () => mesh.dispose()); // also frees instance buffers
    root.add(mesh);
    return mesh;
  };
  const solid = batch(
    'solid',
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.55, metalness: 0.3 }),
    PARTS * 2,
  );
  solid.castShadow = true;
  const bulbs = batch('bulbs', new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 6);
  const disc = new T.RingGeometry(0, 1, 24, 4),
    pos = disc.getAttribute('position');
  const fade: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const f = Math.max(0, 1 - Math.hypot(pos.getX(i), pos.getY(i))) ** 2;
    fade.push(f, f, f);
  }
  disc.setAttribute('color', new T.Float32BufferAttribute(fade, 3));
  const spill = batch(
    'spill',
    disc,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    4,
  );
  // Body, cap, pods, legs, three arm links, then eight umbilical segments.
  [
    0xb87a22,
    0x24272a,
    0x70777b,
    0x70777b,
    0x303436,
    0x303436,
    0xb87a22,
    0x858b8e,
    0x3a3e40,
    ...new Array<number>(8).fill(0x0b0b0c),
  ].forEach((hex, k) => {
    solid.setColorAt(k, col.setHex(hex));
    solid.setColorAt(k + PARTS, col);
  });
  // Measures device pixels per world unit; the next tick uses it to size thin details.
  bulbs.onBeforeRender = (renderer, _scene, camera) => {
    if (!(camera instanceof T.OrthographicCamera)) return;
    const height = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(view).y;
    const span = Math.abs(camera.top - camera.bottom) / camera.zoom;
    const next = (height / span) * root.matrixWorld.getMaxScaleOnAxis();
    if (Number.isFinite(next)) ppu = clamp(next, 50, 420);
  };

  // Path is the building outline offset by GAP, so wall clearance is constant around corners.
  const place = (s: number): void => {
    const loop = 4 * QUARTER,
      w = ((s % loop) + loop) % loop,
      face = Math.floor(w / QUARTER);
    const r = w - face * QUARTER,
      a = (face * Math.PI) / 2,
      along = Math.min(r, 2 * WALL) - WALL;
    const angle = a + Math.max(0, r - 2 * WALL) / GAP;
    cs = Math.cos(angle);
    sn = Math.sin(angle);
    cx = Math.cos(a) * WALL - Math.sin(a) * along + cs * GAP;
    cz = Math.sin(a) * WALL + Math.cos(a) * along + sn * GAP;
  };
  // Box between two points in the right-handed local frame (tangent, up, outward).
  const beam = (
    mesh: T.InstancedMesh,
    i: number,
    t0: number,
    y0: number,
    o0: number,
    t1: number,
    y1: number,
    o1: number,
    h: number,
    w: number,
  ): void => {
    const dt = t1 - t0,
      dy = y1 - y0,
      dq = o1 - o0;
    const len = Math.max(1e-6, Math.sqrt(dt * dt + dy * dy + dq * dq));
    const a = dt / len,
      b = dy / len,
      c = dq / len,
      flat = Math.abs(a) > 0.9,
      d = flat ? c : a;
    let e = (flat ? 0 : 1) - d * a,
      f = -d * b,
      g = (flat ? 1 : 0) - d * c;
    const n = 1 / Math.max(1e-6, Math.sqrt(e * e + f * f + g * g));
    e *= n;
    f *= n;
    g *= n;
    const p = f * c - g * b,
      q = g * a - e * c,
      r = e * b - f * a;
    const t = (t0 + t1) / 2,
      o = (o0 + o1) / 2;
    m.set(
      (a * sn + c * cs) * len,
      (p * sn + r * cs) * h,
      (e * sn + g * cs) * w,
      cx + t * sn + o * cs,
      b * len,
      q * h,
      f * w,
      (y0 + y1) / 2,
      (c * sn - a * cs) * len,
      (r * sn - p * cs) * h,
      (g * sn - e * cs) * w,
      cz - t * cs + o * sn,
      0,
      0,
      0,
      1,
    );
    mesh.setMatrixAt(i, m);
  };
  const bulb = (i: number, y: number, o: number, s: number, r: number, g: number, b: number): void => {
    beam(bulbs, i, -s / 2, y, o, s / 2, y, o, s, s);
    bulbs.setColorAt(i, col.setRGB(r, g, b));
  };

  const tick = (seconds: number, progress: number, still: boolean): void => {
    const p = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0,
      px = 1 / ppu;
    const clock = still ? PERIOD * 0.19 : (Number.isFinite(seconds) ? seconds : 0) + phase;
    const cycle = Math.floor(clock / PERIOD),
      u = clock / PERIOD - cycle,
      odd = (cycle & 1) === 1;
    const on = smooth(0, 0.08, p) * (1 - smooth(0.92, 1, p)),
      ready = smooth(0.9, 1, on);
    const move = smooth(0.72, 0.96, u),
      x = clamp((u - 0.72) / 0.24, 0, 1);
    const swap = (odd ? 1 - move : move) * on,
      lean = (odd ? -4 : 4) * x * (1 - x) * on;
    const hop = smooth(0.68, 0.73, u) * (1 - smooth(0.95, 1, u));
    for (let i = 0; i < 2; i++) {
      const w = u - i * 0.3,
        lift = smooth(0, 0.08, w) * (1 - smooth(0.3, 0.38, w));
      const arm = smooth(0.08, 0.1, w) * (1 - smooth(0.28, 0.3, w)) * ready;
      const heat =
        smooth(0.1, 0.11, w) *
        (1 - smooth(0.265, 0.28, w)) *
        ready *
        (still ? 0.3 : pulse(fract(clock * 1.3)));
      const air = on * (1 - (1 - lift) * (1 - hop)),
        tilt = lean * 0.003;
      const work = 0.16 + 0.58 * p + (hash(key + i, cycle + 9) - 0.5) * 0.1; // changes only while landed
      const y =
        GROUND +
        on * lift * (work - GROUND) +
        0.13 * (on * hop + 4 * on * (1 - on)) +
        0.003 * Math.sin(clock * 1.9 + i * 2) * air;
      place(home + (i + swap) * 2 * QUARTER + 0.045 * Math.sin(clock * 0.7 + i * 2) * arm);
      let k = i * PARTS;
      beam(solid, k++, -0.0185, y - tilt, 0, 0.0185, y + tilt, 0, 0.018, 0.028);
      beam(solid, k++, -0.011, y + 0.013, 0, 0.011, y + 0.013, 0, 0.009, 0.018);
      for (let g = -1; g < 2; g += 2)
        beam(
          solid,
          k++,
          g * 0.0225,
          y - 0.007 + g * tilt,
          0,
          g * 0.0225 - lean * 0.003,
          y + 0.013 + g * tilt,
          0,
          0.028,
          0.01,
        );
      for (let g = -1; g < 2; g += 2)
        beam(
          solid,
          k++,
          g * 0.012,
          y - 0.008,
          0,
          g * (0.016 - 0.004 * air),
          y - 0.022 + 0.01 * air,
          0,
          0.022,
          0.003,
        );
      // Equal-link IK: shoulder and wrist are never further apart than two links.
      const sy = y + 0.002,
        wo = -0.024 - 0.032 * arm;
      const wy = y - 0.006 + arm * (0.002 + 0.006 * Math.sin(clock * 1.3));
      const ro = wo + 0.012,
        ry = wy - sy,
        reach = Math.sqrt(ro * ro + ry * ry);
      const bend = Math.sqrt(Math.max(0, LINK * LINK - (reach * reach) / 4)) / reach;
      const eo = -0.012 + ro / 2 + ry * bend,
        ey = sy + ry / 2 - ro * bend;
      const tipO = wo - 0.011 * arm,
        tipY = wy - 0.008 * (1 - arm);
      beam(solid, k++, 0, sy, -0.012, 0, ey, eo, 0.007, 0.009);
      beam(solid, k++, 0, ey, eo, 0, wy, wo, 0.005, 0.006);
      beam(solid, k++, 0, wy, wo, 0, tipY, tipO, 0.004, 0.004);
      const thick = clamp(0.8 * px, 0.0035, 0.01);
      for (let c = 0; c < 2; c++) {
        const side = c * 2 - 1,
          length = 0.105 - 0.022 * c,
          top = y - 0.01;
        const drop = Math.min(length, top - 0.008),
          slack = length - drop;
        let pt = side * 0.012,
          py = top,
          po = 0.006;
        for (let j = 1; j < 5; j++) {
          const f = j / 4,
            ff = f * f;
          const nt =
            side * (0.012 + Math.sin(f * 4.5) * slack * 0.3) +
            (lean * 0.014 + 0.005 * Math.sin(clock * 1.1 + c + i) * air) * ff;
          const no = 0.006 + slack * 0.12 * f + 0.004 * Math.sin(clock * 0.8 + c) * air * ff;
          const ny = top - drop * f;
          beam(solid, k++, pt, py, po, nt, ny, no, thick, thick);
          pt = nt;
          py = ny;
          po = no;
        }
      }
      const nav = 0.12 + on * (0.5 + 2.4 * (still ? 0.5 : pulse(fract(clock * 0.8 + i * 0.5))));
      const navSize = Math.max(0.007, 1.4 * px),
        lamp = 0.08 + 1.1 * air;
      bulb(i * 3, y + 0.018 + navSize / 2, 0.004, navSize, nav, nav * 0.42, nav * 0.05);
      bulb(i * 3 + 1, y - 0.004, -0.015, Math.max(0.006, px), lamp, lamp * 0.72, lamp * 0.42);
      const wide = Math.max(0.008, 2 * px),
        hot = 9 * Math.sqrt(0.008 / wide);
      bulb(
        i * 3 + 2,
        tipY,
        tipO,
        0.005 + (wide - 0.005) * heat,
        0.03 + hot * heat,
        0.03 + hot * 0.92 * heat ** 1.4,
        0.03 + hot * 0.82 * heat * heat,
      );
      // Keep the weld pool on the wall as the heads park at street level.
      const r = Math.min(0.063 + 0.027 * heat, Math.max(0, tipY - 0.001), 1.049 - tipY),
        o = -GAP + 0.003,
        pool = 0.042; // light on wall, then on street
      m.set(sn * r, 0, cs, cx + o * cs, 0, r, 0, tipY, -cs * r, 0, sn, cz + o * sn, 0, 0, 0, 1);
      spill.setMatrixAt(i * 2, m);
      spill.setColorAt(i * 2, col.setRGB(1.1 * heat, 0.95 * heat, 0.77 * heat));
      m.set(sn * pool, -cs * pool, 0, cx, 0, 0, 1, 0.003, -cs * pool, -sn * pool, 0, cz, 0, 0, 0, 1);
      spill.setMatrixAt(i * 2 + 1, m);
      const near = 0.12 * nav * on * clamp(1 - y / 0.35, 0, 1);
      spill.setColorAt(i * 2 + 1, col.setRGB(near, near * 0.5, near * 0.12));
    }
    solid.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    spill.instanceMatrix.needsUpdate = true;
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    if (spill.instanceColor) spill.instanceColor.needsUpdate = true;
  };
  tick(0, 0, true);
  return { root, tick };
}
