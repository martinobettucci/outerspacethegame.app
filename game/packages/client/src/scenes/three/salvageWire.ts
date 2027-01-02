/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import * as T from 'three';

type Part = readonly [geo: T.BufferGeometry, tone: number];
const TAU = Math.PI * 2,
  Q = Math.PI / 2;
const SEG = 160,
  SIDES = 5,
  TUBES = 7; // 3 + 3 counter-wound strands and a core
const SPREADERS = 7,
  RING_LAMPS = 6,
  LAMPS = SPREADERS + RING_LAMPS,
  JAWS = 4;
// Rig-local layout: +X points at the far craft, hull faces lie at x = 0 and x = span.
const X0 = 0.48,
  FAIRLEAD = 0.95,
  WRAP = 0.21,
  HALF = 0.13,
  REACH = 0.88,
  MIN_SPAN = 3;
const BRAID_R = 0.03,
  STRAND_R = 0.0115,
  CORE_R = 0.014,
  WEAVE = 0.012;
const clamp01 = (x: number): number => (x > 0 ? (x < 1 ? x : 1) : 0); // NaN becomes 0
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const smooth = (a: number, b: number, x: number): number =>
  mix(3, 1, clamp01((x - a) / (b - a))) * clamp01((x - a) / (b - a)) ** 2;

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let q = Math.imul(s ^ (s >>> 15), s | 1);
    q ^= q + Math.imul(q ^ (q >>> 7), q | 61);
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}

const box = (w: number, h: number, d: number): T.BufferGeometry => new T.BoxGeometry(w, h, d);
const rod = (r: number, len: number, n = 12, tip = r): T.BufferGeometry =>
  new T.CylinderGeometry(tip, r, len, n);
const hoop = (r: number, tube: number, n = 28): T.BufferGeometry => new T.TorusGeometry(r, tube, 7, n);
const at = (g: T.BufferGeometry, tone: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): Part => {
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
  return [g, tone];
};

/** Bakes many primitives into one draw, with per-part tint and shifted wear UVs. */
function fuse(parts: readonly Part[], rand: () => number): T.BufferGeometry {
  const flat = parts.map(([g, tone]) => ({ g: g.index ? g.toNonIndexed() : g, tone }));
  const total = flat.reduce((n, p) => n + p.g.getAttribute('position').count, 0);
  const pos = new Float32Array(total * 3),
    nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3),
    uvs = new Float32Array(total * 2);
  let v = 0;
  for (const { g, tone } of flat) {
    const uv = g.getAttribute('uv'),
      n = uv.count,
      du = rand(),
      dv = rand();
    pos.set(g.getAttribute('position').array, v * 3);
    nor.set(g.getAttribute('normal').array, v * 3);
    col.fill(tone * (0.8 + 0.2 * rand()), v * 3, (v + n) * 3);
    for (let i = 0; i < n; i++) uvs.set([uv.getX(i) + du, uv.getY(i) + dv], (v + i) * 2);
    v += n;
  }
  const out = new T.BufferGeometry();
  out
    .setAttribute('position', new T.BufferAttribute(pos, 3))
    .setAttribute('normal', new T.BufferAttribute(nor, 3));
  return out
    .setAttribute('color', new T.BufferAttribute(col, 3))
    .setAttribute('uv', new T.BufferAttribute(uvs, 2));
}

/** Brushed grain, polished scratches and dull grime: G is roughness, B is metalness. */
function wearMap(rand: () => number): T.DataTexture {
  const N = 128,
    data = new Uint8Array(N * N * 4),
    p = rand() * TAU,
    q = rand() * TAU;
  for (let y = 0; y < N; y++) {
    let streak = rand(),
      cut = 0;
    for (let x = 0; x < N; x++) {
      streak = mix(streak, rand(), 0.3);
      cut = rand() < 0.012 ? 1 : cut * 0.9;
      const grime =
        0.5 + 0.25 * Math.sin((TAU * (2 * x + y)) / N + p) + 0.25 * Math.sin((TAU * (x - 3 * y)) / N + q);
      data.set(
        [
          255,
          255 * clamp01(0.3 + 0.35 * grime + 0.25 * streak - 0.25 * cut),
          255 * (1 - 0.3 * grime),
          255,
        ],
        (y * N + x) * 4,
      );
    }
  }
  const tex = new T.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Powered mooring line between hull points in root-local space. 13 draws. Cleanup: root.userData['dispose'](). */
export function salvageWire(seed: number): {
  root: T.Group;
  tick(t: number, from: T.Vector3, to: T.Vector3, progress: number, still: boolean): void;
} {
  const rand = random(seed),
    wear = wearMap(rand),
    ph0 = rand() * TAU,
    ph1 = rand() * TAU,
    ph2 = rand() * TAU;
  const worn = { metalness: 1, vertexColors: true, roughnessMap: wear, metalnessMap: wear };
  const titanium = new T.MeshStandardMaterial({ ...worn, color: 0xa9abb0, roughness: 0.95 });
  const gold = new T.MeshStandardMaterial({ ...worn, color: 0xffc45a, roughness: 0.6 });
  const steel = new T.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.38,
    vertexColors: true,
  });
  const amber = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const root = new T.Group(),
    rig = new T.Group();
  root.add(rig);
  const group = (name: string, x = 0, z = 0): T.Group => {
    const g = Object.assign(new T.Group(), { name });
    g.position.set(x, 0, z);
    rig.add(g);
    return g;
  };
  const solid = (parent: T.Object3D, mat: T.Material, parts: readonly Part[]): T.Object3D =>
    parent.add(new T.Mesh(fuse(parts, rand), mat));
  const many = (
    name: string,
    parent: T.Object3D,
    mat: T.Material,
    n: number,
    geo: T.BufferGeometry,
  ): T.InstancedMesh => {
    const m = Object.assign(new T.InstancedMesh(geo, mat, n), { name, frustumCulled: false });
    parent.add(m);
    return m;
  };
  const around = (n: number, f: (a: number) => Part): Part[] =>
    Array.from({ length: n }, (_, i) => f((i / n) * TAU));

  // Reel frame: hull plate, cheeks, worm-drive motor and roller fairlead.
  const frameTi: Part[] = [
    at(box(0.06, 1.15, 1.1), 0.7, 0.03, -0.05),
    at(rod(0.065, 0.26, 16), 0.6, 0.2, -0.405, 0.3, 0, 0, Q),
    at(rod(0.035, 0.7), 0.95, FAIRLEAD, WRAP + 0.1, 0, Q),
    at(rod(0.035, 0.7), 0.95, FAIRLEAD, WRAP - 0.1, 0, Q),
  ];
  const frameAu: Part[] = [
    at(rod(0.05, 0.92), 0.9, X0, 0, 0, Q),
    at(rod(0.04, 0.24, 16), 0.9, X0, -0.405, 0.325, 0, 0, Q),
  ];
  for (const s of [-1, 1]) {
    frameTi.push(
      at(box(0.72, 0.95, 0.05), 0.85, 0.38, -0.06, s * 0.4),
      at(box(0.62, 0.05, 0.08), 1, 0.36, 0.38, s * 0.4),
      at(box(0.36, 0.1, 0.06), 0.8, 0.83, WRAP, s * 0.37),
      at(box(0.09, 0.32, 0.06), 0.9, FAIRLEAD, WRAP, s * 0.33),
    );
    for (let i = 0; i < 4; i++)
      frameAu.push(at(rod(0.028, 0.04, 6), 1, 0.075, -0.53 + i * 0.32, s * 0.49, 0, 0, Q));
  }
  for (let i = 0; i < 16; i++) {
    // seeded greebles on the free face of the cheek
    const x = 0.12 + rand() * 0.52,
      y = 0.02 + rand() * 0.28,
      h = 0.025 + rand() * 0.04,
      z = 0.425 + h / 2;
    frameAu.push(
      i & 1
        ? at(box(0.03 + rand() * 0.07, 0.045, h), 0.8, x, y, z)
        : at(rod(0.012 + rand() * 0.02, h), 0.95, x, y, z, Q),
    );
  }
  solid(rig, titanium, frameTi);
  solid(rig, gold, frameAu);
  // Drum with cable wraps and ring gear, plus the outboard gold flywheel.
  const drum = group('drum', X0),
    whirl = group('whirl', X0, -0.48);
  solid(drum, titanium, [
    at(rod(0.17, 0.56, 20), 0.6, 0, 0, 0, Q),
    at(rod(0.3, 0.035, 36), 0.95, 0, 0, -0.28, Q),
    at(rod(0.3, 0.035, 36), 0.95, 0, 0, 0.28, Q),
    ...Array.from({ length: 6 }, (_, i) => at(hoop(WRAP, 0.042, 32), 0.5, 0, 0, (i - 2.5) * 0.0867)),
  ]);
  solid(drum, gold, [
    at(rod(0.335, 0.03, 40), 0.75, 0, 0, 0.325, Q),
    ...around(40, (a) =>
      at(box(0.03, 0.022, 0.03), 1, 0.35 * Math.cos(a), 0.35 * Math.sin(a), 0.325, 0, 0, a),
    ),
    ...around(8, (a) =>
      at(box(0.12, 0.02, 0.03), 0.95, 0.22 * Math.cos(a), 0.22 * Math.sin(a), -0.305, 0, 0, a + 0.5),
    ),
  ]);
  solid(whirl, gold, [
    at(hoop(0.17, 0.018, 36), 1),
    at(rod(0.045, 0.07), 0.8, 0, 0, 0, Q),
    ...around(5, (a) =>
      at(box(0.15, 0.018, 0.022), 0.9, 0.09 * Math.cos(a), 0.09 * Math.sin(a), 0, 0, 0, a + 0.35),
    ),
    ...around(5, (a) => at(new T.SphereGeometry(0.03, 10, 8), 1, 0.17 * Math.cos(a), 0.17 * Math.sin(a))),
  ]);
  // Travelling clamp head; its four jaws hook behind the bollard cap.
  const head = group('head');
  solid(head, titanium, [
    at(box(0.24, 0.17, 0.38), 0.8, 0.12),
    at(rod(0.17, 0.07, 24), 1, 0.245, 0, 0, 0, 0, Q),
  ]);
  solid(head, gold, [
    at(rod(0.07, 0.14, 18, 0.055), 0.95, 0.35, 0, 0, 0, 0, -Q),
    at(hoop(0.172, 0.01), 1, 0.225, 0, 0, 0, Q),
    ...around(JAWS, (a) =>
      at(rod(0.03, 0.11), 1, 0.24, 0.15 * Math.cos(a + Q / 2), 0.15 * Math.sin(a + Q / 2), Q + a + Q / 2),
    ),
    ...[-1, 1].map((s) => at(rod(0.055, 0.1, 14, 0.075), 1, -0.02, 0, s * HALF, 0, 0, -Q)),
  ]);
  const jaws = many(
    'jaws',
    head,
    titanium,
    JAWS,
    fuse(
      [
        at(box(0.3, 0.045, 0.075), 0.95, 0.15, 0.012),
        at(box(0.06, 0.12, 0.075), 0.8, 0.31, -0.03),
        at(box(0.12, 0.03, 0.05), 0.7, 0.1, 0.045),
      ],
      rand,
    ),
  );
  // Receiving bollard on the derelict, built back from its hull plane.
  const anchor = group('anchor');
  solid(anchor, titanium, [
    at(rod(0.47, 0.06, 8), 0.65, -0.03, 0, 0, 0, 0, Q),
    at(rod(0.27, 0.07, 24, 0.2), 0.85, -0.09, 0, 0, 0, 0, Q),
    at(rod(0.055, 0.3, 16), 1, -0.24, 0, 0, 0, 0, Q),
    at(rod(0.11, 0.08, 24), 0.95, -0.42, 0, 0, 0, 0, Q),
  ]);
  solid(anchor, gold, [
    at(hoop(0.31, 0.014, 36), 1, -0.065, 0, 0, 0, Q),
    at(hoop(0.075, 0.018), 0.9, -0.14, 0, 0, 0, Q),
    ...around(8, (a) =>
      at(rod(0.026, 0.04, 6), 1, -0.07, 0.425 * Math.cos(a), 0.425 * Math.sin(a), 0, 0, Q),
    ),
  ]);
  // Both cables share one fixed-topology buffer.
  const verts = 2 * TUBES * (SEG + 1) * SIDES,
    index = new Uint16Array(2 * TUBES * SEG * SIDES * 6);
  const pos = new Float32Array(verts * 3),
    nor = new Float32Array(verts * 3),
    col = new Float32Array(verts * 3);
  const ringC = Float32Array.from({ length: SIDES }, (_, k) => Math.cos((k / SIDES) * TAU));
  const ringS = Float32Array.from({ length: SIDES }, (_, k) => Math.sin((k / SIDES) * TAU));
  for (let tube = 0, w = 0; tube < 2 * TUBES; tube++) {
    const s = tube % TUBES,
      base = tube * (SEG + 1) * SIDES;
    const tint =
      s === 6
        ? [0.05, 0.05, 0.055]
        : s === 0
          ? [0.95, 0.6, 0.2]
          : [0.5 + s * 0.02, 0.52 + s * 0.02, 0.55 + s * 0.02];
    for (let v = 0; v < (SEG + 1) * SIDES; v++) col.set(tint, (base + v) * 3);
    for (let i = 0; i < SEG; i++)
      for (let k = 0; k < SIDES; k++, w += 6) {
        const a = base + i * SIDES + k,
          b = base + i * SIDES + ((k + 1) % SIDES);
        index.set([a, b, a + SIDES, b, b + SIDES, a + SIDES], w);
      }
  }
  const posAttr = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
  const norAttr = new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage);
  const cableGeo = new T.BufferGeometry()
    .setAttribute('position', posAttr)
    .setAttribute('normal', norAttr);
  cableGeo.setAttribute('color', new T.BufferAttribute(col, 3)).setIndex(new T.BufferAttribute(index, 1));
  rig.add(Object.assign(new T.Mesh(cableGeo, steel), { name: 'cable', frustumCulled: false }));
  const spreaders = many(
    'spreaders',
    rig,
    titanium,
    SPREADERS,
    fuse(
      [
        at(box(0.045, 0.03, 0.2), 0.8),
        at(box(0.055, 0.05, 0.07), 0.65, 0, 0.035),
        at(rod(0.064, 0.07, 14), 1, 0, 0, -HALF, 0, 0, Q),
        at(rod(0.064, 0.07, 14), 1, 0, 0, HALF, 0, 0, Q),
      ],
      rand,
    ),
  );
  const lamps = many('lamps', rig, amber, LAMPS, new T.SphereGeometry(0.027, 12, 8));
  const glow = new Float32Array(LAMPS * 3),
    glowAttr = new T.InstancedBufferAttribute(glow, 3);
  lamps.instanceColor = glowAttr;
  const dynamic = [
    posAttr,
    norAttr,
    glowAttr,
    jaws.instanceMatrix,
    spreaders.instanceMatrix,
    lamps.instanceMatrix,
  ];

  // Scratch objects and curve parameters, reused so tick allocates no buffers or scene objects.
  const Y = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    up = new T.Vector3(),
    side = new T.Vector3();
  const c = new T.Vector3(),
    c2 = new T.Vector3(),
    tan = new T.Vector3(),
    nU = new T.Vector3(),
    nW = new T.Vector3();
  const m = new T.Matrix4(),
    m2 = new T.Matrix4();
  let xt = 1,
    yt = 0,
    zt = 0,
    sag = 0,
    a1 = 0,
    a2 = 0,
    a3 = 0,
    b2 = 0,
    twist = 0;
  /** Centreline: every term has zero slope at both ends, like a stiff, clamped hawser. Returns torsion. */
  const centre = (x: number, out: T.Vector3): number => {
    const v = clamp01((x - FAIRLEAD) / (xt - FAIRLEAD)),
      s = smooth(0, 1, v),
      e = Math.sin(Math.PI * v);
    const s2 = Math.sin(TAU * v),
      s3 = Math.sin(3 * Math.PI * v);
    out.set(x, mix(WRAP, yt, s) - e * ((sag + a1) * e + a2 * s2 + a3 * s3), zt * s + e * b2 * s2);
    return e * twist;
  };
  /** Fills c, tan, nU and nW: an orthonormal frame rolled by the local torsion. */
  const frameAt = (x: number): void => {
    centre(x + 0.004, tan);
    centre(x - 0.004, c2);
    tan.sub(c2).normalize();
    const roll = centre(x, c),
      cr = Math.cos(roll),
      sr = Math.sin(roll);
    nW.set(-tan.z, 0, tan.x).normalize();
    c2.crossVectors(nW, tan);
    nU.copy(c2).multiplyScalar(cr).addScaledVector(nW, sr);
    nW.multiplyScalar(cr).addScaledVector(c2, -sr);
  };

  function tick(t: number, from: T.Vector3, to: T.Vector3, progress: number, still: boolean): void {
    const len = dir.subVectors(to, from).length();
    rig.visible = Number.isFinite(len);
    if (!rig.visible) return;
    // Short gaps shrink the whole rig, so the local span never drops below MIN_SPAN.
    const scale = Math.min(1, Math.max(1e-3, len / MIN_SPAN)),
      span = Math.max(MIN_SPAN, len / scale);
    if (len > 1e-9) dir.divideScalar(len);
    else dir.set(1, 0, 0);
    if (side.crossVectors(dir, Y).lengthSq() < 1e-8) side.set(0, 0, 1);
    up.crossVectors(side.normalize(), dir).normalize();
    rig.quaternion.setFromRotationMatrix(m.makeBasis(dir, up, side.crossVectors(dir, up)));
    rig.position.copy(from);
    rig.scale.setScalar(scale);
    const p = clamp01(progress),
      frozen = still || !Number.isFinite(t),
      tt = frozen ? 0 : t;
    const pay = smooth(0, 0.7, p),
      open = smooth(0.08, 0.3, p) * (1 - smooth(0.7, 0.84, p)),
      drift = 0.2 * pay * (1 - pay);
    const k = clamp01((p - 0.84) / 0.16),
      taut = smooth(0, 1, k),
      lit = smooth(0.8, 1, p);
    xt = mix(FAIRLEAD + 0.07, span - REACH, pay);
    yt = mix(WRAP, 0, pay) + drift * Math.sin(0.9 * tt + ph0);
    zt = drift * Math.sin(0.7 * tt + ph1);
    const free = xt - FAIRLEAD;
    // Frequencies stay fixed: a progress-dependent rate times absolute t would sweep the phase.
    sag = free * mix(0.1, 0.014, taut);
    a1 = sag * 0.3 * Math.cos(1.7 * tt + ph0);
    a2 =
      sag * 0.18 * Math.cos(3.4 * tt + ph1) +
      (frozen ? 0 : free * 0.03 * (1 - k) ** 2 * Math.sin(3 * TAU * k));
    a3 = sag * 0.08 * Math.cos(5.1 * tt + ph2);
    b2 = sag * 0.16 * Math.cos(3.4 * tt + ph2);
    twist = 0.25 * (1 - 0.9 * taut) * Math.min(1, free) * Math.cos(1.1 * tt + ph1);
    drum.rotation.z = -(xt - X0 + (Math.PI * sag) ** 2 / (4 * free)) / WRAP; // paid length plus sag excess
    whirl.rotation.z = 2.5 * drum.rotation.z + 1.3 * tt;
    head.position.set(xt, yt, zt);
    anchor.position.x = span;
    for (let j = 0; j < JAWS; j++) {
      m.makeRotationX(((j + 0.5) / JAWS) * TAU).multiply(m2.makeTranslation(0.24, 0.15, 0));
      jaws.setMatrixAt(j, m.multiply(m2.makeRotationZ(0.75 * open)));
    }
    // Maypole braid: at each crossing the two strand families sit at +WEAVE and -WEAVE.
    const pitch = Math.max(0.42, span / 13),
      gap = (span - REACH - FAIRLEAD) / SPREADERS;
    for (let i = 0; i <= SEG; i++) {
      frameAt(mix(X0, xt, i / SEG));
      for (let w = 0; w < 2; w++) {
        const sgn = w === 0 ? -1 : 1,
          a = (sgn * TAU * (c.x - xt)) / pitch,
          weave = WEAVE * Math.cos(3 * a);
        for (let s = 0; s < TUBES; s++) {
          const d = s < 3 ? 1 : -1,
            r = s === 6 ? 0 : BRAID_R + d * weave,
            rad = s === 6 ? CORE_R : STRAND_R;
          const phi = d * a + (s * TAU) / 3,
            ru = r * Math.cos(phi),
            rw = r * Math.sin(phi) + sgn * HALF;
          let o = ((w * TUBES + s) * (SEG + 1) + i) * SIDES * 3;
          for (let q = 0; q < SIDES; q++, o += 3) {
            const u = ringC[q] ?? 0,
              v = ringS[q] ?? 0,
              pu = ru + rad * u,
              pw = rw + rad * v;
            nor[o] = nU.x * u + nW.x * v;
            nor[o + 1] = nU.y * u + nW.y * v;
            nor[o + 2] = nU.z * u + nW.z * v;
            pos[o] = c.x + nU.x * pu + nW.x * pw;
            pos[o + 1] = c.y + nU.y * pu + nW.y * pw;
            pos[o + 2] = c.z + nU.z * pu + nW.z * pw;
          }
        }
      }
    }
    for (let i = 0; i < LAMPS; i++) {
      const turn = (i - SPREADERS) / RING_LAMPS,
        x = xt - gap * (i + 0.5);
      if (turn < 0) {
        // spreaders are fixed to the cable and unfold past the fairlead
        frameAt(Math.max(x, FAIRLEAD));
        const grow = Math.max(1e-4, smooth(FAIRLEAD, FAIRLEAD + Math.min(0.15, gap * 0.5), x));
        spreaders.setMatrixAt(i, m.makeBasis(tan, nU, nW).scale(c2.setScalar(grow)).setPosition(c));
        m.multiply(m2.makeTranslation(0, 0.07, 0));
      } else m.makeTranslation(span - 0.075, 0.37 * Math.cos(turn * TAU), 0.37 * Math.sin(turn * TAU));
      lamps.setMatrixAt(i, m);
      const lag = 0.55 * tt - (turn < 0 ? (1.6 * x) / span : 1.6 + turn),
        f = lag - Math.floor(lag); // 0 at the crest
      const level = 0.04 + lit * (frozen ? 0.7 : 0.12 + 0.84 * smooth(0, 0.08, f) * (1 - f) ** 2);
      glow[i * 3] = level;
      glow[i * 3 + 1] = level * 0.42;
      glow[i * 3 + 2] = level * 0.03;
    }
    for (const a of dynamic) a.needsUpdate = true;
  }
  root.userData['dispose'] = (): void => {
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    for (const r of [titanium, gold, steel, amber, wear]) r.dispose();
  };
  tick(0, new T.Vector3(), new T.Vector3(6, 0, 0), 0, true);
  return { root, tick };
}
