/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// transmitter.ts: math reviewed by hand only; not compiled, run or profiled.
import * as T from 'three';

type P = readonly [number, number, number];
const TAU = Math.PI * 2;
const HUB = 0.51; // gimbal centre; nested shells: dish .0251 < cradle .0279 < hoop .0319 < ring A .0361 < ring B .0397

const on = (r: number, a: number, y: number): P => [r * Math.cos(a), y, r * Math.sin(a)];
const shade = (g: T.BufferGeometry, v: number): T.BufferGeometry =>
  g.setAttribute(
    'color',
    new T.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(v), 3),
  );
const box = (w: number, h: number, d: number, p: P, v = 1): T.BufferGeometry =>
  shade(new T.BoxGeometry(w, h, d).translate(...p), v);
const ball = (r: number, p: P, v = 1): T.BufferGeometry =>
  shade(new T.SphereGeometry(r, 14, 10).translate(...p), v);
const torus = (r: number, tube: number, v = 1, arc = TAU): T.BufferGeometry =>
  shade(new T.TorusGeometry(r, tube, 8, Math.ceil((64 * arc) / TAU), arc), v);
const rod = (a: P, b: P, r: number, v = 1, rEnd = r, sides = 8): T.BufferGeometry => {
  const d = new T.Vector3(...b).sub(new T.Vector3(...a));
  const len = d.length();
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(len));
  return shade(
    new T.CylinderGeometry(rEnd, r, len, sides)
      .translate(0, len / 2, 0)
      .applyQuaternion(q)
      .translate(...a),
    v,
  );
};
const wrap = (a: P, b: P, r: number, turns: number): T.BufferGeometry => {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b),
    n = turns * 8;
  const points = Array.from({ length: n + 1 }, (_, i) =>
    new T.Vector3().lerpVectors(from, to, i / n).add(new T.Vector3(...on(r, (i * TAU) / 8, 0))),
  );
  return shade(new T.TubeGeometry(new T.CatmullRomCurve3(points), n, 0.0005, 4), 1);
};
const merge = (parts: T.BufferGeometry[]): T.BufferGeometry => {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const size = flat.reduce((sum, g) => sum + g.getAttribute('position').count * 3, 0);
  const out = new T.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const data = new Float32Array(size);
    let offset = 0;
    for (const g of flat) {
      const source = g.getAttribute(name).array;
      data.set(source, offset);
      offset += source.length;
    }
    out.setAttribute(name, new T.BufferAttribute(data, 3));
  }
  out.computeBoundingSphere();
  return out;
};
const add = (parent: T.Object3D, name: string, mat: T.Material, parts: T.BufferGeometry[]): T.Mesh => {
  const mesh = new T.Mesh(merge(parts), mat);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
};
const group = (parent: T.Object3D, name: string, y = 0): T.Group => {
  const g = new T.Group();
  g.name = name;
  g.position.y = y;
  parent.add(g);
  return g;
};

/** Integer seed. Pose is a closed form of seconds; still holds the current pose with a steady beacon. */
export const transmitter = (
  seed: number,
): { root: T.Group; tick(seconds: number, still: boolean): void } => {
  let s = seed >>> 0;
  const phase = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return (((x ^ (x >>> 14)) >>> 0) / 4294967296) * TAU;
  };
  const pYaw = phase(),
    pPitch = phase(),
    pRoll = phase(),
    pA = phase(),
    pB = phase(),
    pFlash = phase() / TAU;
  const vertexColors = true;
  const iron = new T.MeshStandardMaterial({
    color: new T.Color(0.028, 0.043, 0.078),
    metalness: 0.45,
    roughness: 0.42,
    vertexColors,
  });
  const gold = new T.MeshStandardMaterial({
    color: new T.Color(0.83, 0.49, 0.14),
    metalness: 0.65,
    roughness: 0.3,
    vertexColors,
  });
  const bone = new T.MeshStandardMaterial({
    color: new T.Color(0.78, 0.73, 0.63),
    metalness: 0,
    roughness: 0.55,
    vertexColors,
  });
  const pearl = new T.MeshPhysicalMaterial({
    color: new T.Color(0.76, 0.75, 0.8),
    roughness: 0.28,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18,
    iridescence: 0.35,
    vertexColors,
  });
  const glow = new T.MeshBasicMaterial({ vertexColors });
  const red = new T.MeshBasicMaterial();

  // Fixed lattice tower, y .38 to .4745
  const leg = (i: number, t: number): P => on(0.028 - 0.017 * t, ((i + 0.5) * TAU) / 4, 0.387 + 0.079 * t);
  const frame = [
    rod([0, 0.38, 0], [0, 0.385, 0], 0.037, 0.7, 0.0355, 8),
    rod([0, 0.385, 0], [0, 0.3875, 0], 0.032, 1.1, 0.031, 8),
    rod([0, 0.387, 0], [0, 0.467, 0], 0.0022, 0.75),
    rod([0, 0.466, 0], [0, 0.4685, 0], 0.0165, 1.1, 0.0175, 16),
    torus(0.0165, 0.0005, 1.5)
      .rotateX(Math.PI / 2)
      .translate(0, 0.4735, 0),
  ];
  const wire: T.BufferGeometry[] = [];
  const shell = [
    rod([0, 0.4685, 0], [0, 0.4715, 0], 0.0105, 1, 0.0105, 32),
    rod([0, 0.4715, 0], [0, 0.4745, 0], 0.0092, 0.85, 0.0085, 32),
  ];
  for (let i = 0; i < 4; i++) {
    frame.push(rod(leg(i, 0), leg(i, 1), 0.0016, 0.9), rod(leg(i, -0.02), leg(i, 0.03), 0.0034, 1.3));
    wire.push(wrap(leg(i, 0.04), leg(i, 0.97), 0.0017, 9));
    for (let b = 0; b < 3; b++) {
      frame.push(
        rod(leg(i, (b + 1) / 3), leg(i + 1, (b + 1) / 3), 0.0009, 1.3),
        rod(leg(i, b / 3), leg(i + 1, (b + 1) / 3), 0.0007),
      );
      wire.push(rod(leg(i + 1, b / 3), leg(i, (b + 1) / 3), 0.0007, 0.9));
    }
  }
  for (let i = 0; i < 8; i++)
    frame.push(rod(on(0.0165, (i * TAU) / 8, 0.468), on(0.0165, (i * TAU) / 8, 0.4735), 0.0004, 1.4));
  for (const z of [-0.0235, 0.0235]) {
    frame.push(box(0.013, 0.011, 0.006, [0, 0.393, z], 1.6));
    for (let k = 0; k < 4; k++) frame.push(box(0.01, 0.0007, 0.0068, [0, 0.3895 + k * 0.0023, z], 0.5));
  }
  for (const z of [-0.002, 0.002]) frame.push(rod([0.0212, 0.388, z], [0.0092, 0.466, z], 0.0004, 1.4));
  for (let k = 1; k < 15; k++) {
    const x = 0.0212 - 0.0008 * k,
      y = 0.388 + 0.0052 * k;
    frame.push(rod([x, y, -0.002], [x, y, 0.002], 0.0003, 1.4));
  }
  for (let i = 1; i < 4; i++) {
    const a = ((i + 0.5) * TAU) / 4,
      t = 0.3 + 0.15 * i,
      r = 0.028 - 0.017 * t,
      y = 0.387 + 0.079 * t;
    shell.push(rod(on(r + 0.0012, a, y), on(r + 0.0065, a, y), 0.0036, 0.9, 0.0042, 20));
  }

  // Azimuth hoop, then elevation cradle, then polarisation roll; dish boresight is local +Z
  const root = new T.Group();
  root.name = 'transmitter';
  const yaw = group(root, 'yaw', HUB),
    pitch = group(yaw, 'pitch'),
    roll = group(pitch, 'roll');
  add(root, 'tower', iron, frame);
  add(root, 'wrap', gold, wire);
  add(root, 'bearing', pearl, shell);
  add(yaw, 'hoop', iron, [
    torus(0.0305, 0.0014),
    rod([0, -0.0355, 0], [0, -0.0295, 0], 0.008, 0.8, 0.0035, 20),
    rod([0, 0.0365, 0], [0, 0.0478, 0], 0.0009, 1.2),
  ]);
  add(yaw, 'trunnions', pearl, [
    rod([0.0275, 0, 0], [0.0325, 0, 0], 0.0028, 1, 0.0028, 20),
    rod([-0.0275, 0, 0], [-0.0325, 0, 0], 0.0028, 1, 0.0028, 20),
    rod([0, 0.031, 0], [0, 0.0375, 0], 0.0022, 0.9, 0.0014, 16),
    rod([0, 0.0335, 0], [0, 0.0345, 0], 0.0031, 1, 0.0031, 20),
  ]);
  add(yaw, 'strobe', red, [ball(0.0038, [0, 0.0512, 0])]);
  add(pitch, 'cradle', iron, [
    torus(0.0268, 0.0011, 1.1, Math.PI).rotateX(-Math.PI / 2),
    rod([0, 0, -0.0268], [0, 0, -0.0165], 0.0042, 1.3, 0.0032, 16),
  ]);
  const bowl = (r: number): number => -0.016 + (r * r) / 0.072; // z = r^2 / 4f, f = .018
  const profile: T.Vector2[] = [];
  for (let i = 0; i <= 10; i++) profile.push(new T.Vector2(0.0023 * i, bowl(0.0023 * i) - 0.0009));
  for (let i = 10; i >= 0; i--) profile.push(new T.Vector2(0.0023 * i, bowl(0.0023 * i)));
  add(roll, 'dish', bone, [
    shade(new T.LatheGeometry(profile, 48).rotateX(Math.PI / 2), 1),
    torus(0.023, 0.0005, 1.1).translate(0, 0, bowl(0.023)),
    torus(0.0125, 0.0002, 0.5).translate(0, 0, bowl(0.0125)),
    rod([0, 0, 0.0005], [0, 0, 0.002], 0.0035, 0.95, 0.0024, 20),
  ]);
  const feed = [rod([0, 0, -0.0162], [0, 0, -0.009], 0.0024, 0.9, 0.0013, 16)];
  const radial = (r: number, a: number, z: number): P => [r * Math.cos(a), r * Math.sin(a), z];
  for (let i = 0; i < 3; i++)
    feed.push(
      rod(radial(0.019, (i * TAU) / 3, bowl(0.019)), radial(0.0025, (i * TAU) / 3, 0.001), 0.0005),
    );
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    feed.push(
      rod(radial(0.004, a, bowl(0.004) - 0.0022), radial(0.0215, a, bowl(0.0215) - 0.0022), 0.0004, 0.8),
    );
  }
  add(roll, 'feed', gold, feed);
  const orbit = (name: string, r: number): T.Mesh => {
    const parts: T.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3,
        arc = TAU * 0.27;
      parts.push(
        torus(r, 0.0009, 0.65, arc).rotateZ(a),
        ball(0.0016, radial(r, a, 0), 1.3),
        ball(0.0012, radial(r, a + arc, 0)),
      );
    }
    const mesh = add(root, name, glow, parts);
    mesh.position.y = HUB;
    mesh.rotation.order = 'YXZ'; // precession * inclination * spin about the ring normal
    return mesh;
  };
  const ringA = orbit('ringA', 0.0345),
    ringB = orbit('ringB', 0.0381);

  const pose = (t: number): void => {
    yaw.rotation.y = pYaw + 0.16 * t;
    pitch.rotation.x = -0.55 + 0.2 * Math.sin(0.23 * t + pPitch);
    roll.rotation.z = 0.35 * Math.sin(0.17 * t + pRoll);
    ringA.rotation.set(Math.PI / 2 + 0.66, pA + 0.07 * t, 0.21 * t);
    ringB.rotation.set(Math.PI / 2 - 0.42, pB - 0.05 * t, -0.16 * t);
    const g = 1 + 0.12 * Math.sin(0.9 * t + pA);
    glow.color.setRGB(0.3 * g, 1.25 * g, 1.9 * g);
    const cycle = t / 2 + pFlash,
      p = cycle - Math.floor(cycle); // double flash every 2 s
    const k = 0.5 + 5 * Math.exp(-(((p - 0.15) / 0.03) ** 2)) + 3 * Math.exp(-(((p - 0.35) / 0.03) ** 2));
    red.color.setRGB(k, 0.05 * k, 0.025 * k);
  };
  let posed = false;
  pose(0);
  return {
    root,
    tick(seconds, still) {
      if (!still || !posed) pose(Number.isFinite(seconds) ? seconds : 0);
      posed = true;
      if (still) red.color.setRGB(1.6, 0.08, 0.04);
    },
  };
};
