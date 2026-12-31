/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
type P2 = [number, number]; // [axial x, radius]
type Mat = THREE.Material;
const PI = Math.PI;
const ease = THREE.MathUtils.smootherstep;
const mix = THREE.MathUtils.lerp;

/** Collects parts, then emits one merged mesh per material. */
class Kit {
  private bins = new Map<Mat, THREE.BufferGeometry[]>();
  add(m: Mat, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(...p));
    const bin = this.bins.get(m);
    if (bin) bin.push(g);
    else this.bins.set(m, [g]);
    return this;
  }
  box(m: Mat, s: V3, p?: V3, r?: V3) {
    return this.add(m, new THREE.BoxGeometry(...s), p, r);
  }
  rod(m: Mat, a: V3, b: V3, r = 0.005, seg = 8) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    );
    return this.add(m, g, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }
  /** Revolves a profile about +X. Duplicated interior points give crisp edges. */
  axial(m: Mat, pts: P2[], p?: V3, smooth = false, seg = 48) {
    const v = pts.flatMap(([x, r], i) => {
      const q = new THREE.Vector2(r, x);
      return smooth || i === 0 || i === pts.length - 1 ? [q] : [q, q];
    });
    const g = new THREE.LatheGeometry(v, seg);
    g.normalizeNormals();
    return this.add(m, g.rotateZ(-PI / 2), p);
  }
  ring(m: Mat, x: number, w: number, r0: number, r1: number, p?: V3) {
    return this.axial(
      m,
      [
        [x - w / 2, r0],
        [x - w / 2, r1],
        [x + w / 2, r1],
        [x + w / 2, r0],
      ],
      p,
    );
  }
  hose(m: Mat, pts: V3[], r = 0.004) {
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    return this.add(m, new THREE.TubeGeometry(c, 24, r, 7));
  }
  build(parent: THREE.Object3D) {
    this.bins.forEach((list, m) => {
      // Keep primitive ranges for a swept-volume check. With a single
      // material the renderer still submits the complete mesh once.
      const merged = mergeGeometries(list, true);
      if (!merged) throw new Error('Dissimilar parts in probe assembly.');
      for (const source of list) source.dispose();
      const mesh = new THREE.Mesh(merged, m);
      if (m.userData.skin) mesh.userData.skin = m.userData.skin;
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    });
  }
}

/** The wings follow free service. The tanker has an independent coupling. */
export function buildTracker(level: 1 | 2 | 3): THREE.Group {
  // L length, R tube radius, B bus half-size, W bus length, Z hinge offset, C chord, n panels/wing
  const { L, R, B, W, Z, C, n, nx, nz } = {
    1: { L: 1.2, R: 0.1, B: 0.14, W: 0.28, Z: 0.2, C: 0.34, n: 2, nx: 5, nz: 10 },
    2: { L: 1.45, R: 0.23, B: 0.27, W: 0.42, Z: 0.33, C: 0.6, n: 3, nx: 10, nz: 8 },
    3: { L: 1.65, R: 0.25, B: 0.29, W: 0.5, Z: 0.4, C: 0.78, n: 3, nx: 12, nz: 8 },
  }[level];
  const std = (color: number, metalness: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const ivory = std(0xe9e2d0, 0, 0.85),
    slate = std(0x343d47, 0.35, 0.6);
  const alu = std(0xcbbfae, 1, 0.34),
    gold = std(0xdf9d2e, 0.9, 0.28);
  ivory.userData.skin = 'ceramic';
  slate.userData.skin = 'service';
  alu.userData.skin = 'alloy';
  gold.userData.skin = 'alloy';
  const lens = new THREE.MeshPhysicalMaterial({
    color: 0x080612,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1,
    iridescence: 0.7,
    iridescenceIOR: 1.7,
  });
  const cellMat = new THREE.MeshPhysicalMaterial({
    metalness: 0.56,
    roughness: 0.28,
    clearcoat: 0.67,
    iridescence: 0.36,
    iridescenceIOR: 1.9,
    iridescenceThicknessRange: [180, 420],
  });

  const root = new THREE.Group();
  root.name = `tracker-L${level}`;
  const rigs: ((t: number, o: number, coupling: number) => void)[] = [];
  const pivot = (parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const body = new Kit(),
    xb = -L / 2 + 0.1,
    xf = L / 2 - 0.03;

  // Refracting photometer: L1 main instrument, and the guide scope on L2/L3
  const photometer = (x0: number, x1: number, r: number, p?: V3) => {
    body
      .axial(
        ivory,
        [
          [x0, 0],
          [x0, r],
          [x1, r],
          [x1, r * 0.86],
        ],
        p,
      )
      .axial(
        slate,
        [
          [x1, r * 0.86],
          [x1 - 0.04, r * 0.86],
        ],
        p,
      )
      .axial(
        lens,
        Array.from(
          { length: 9 },
          (_, i): P2 => [x1 - 0.04 + 0.02 * (1 - (1 - i / 8) ** 2), r * 0.86 * (1 - i / 8)],
        ),
        p,
        true,
      )
      .ring(slate, x1 - 0.03, 0.05, r, r * 1.1, p)
      .ring(alu, x0 + 0.05, 0.02, r, r * 1.08, p);
  };

  // Bus: slate core, gold foil quilts, aluminium edges, ivory louvres
  body.box(slate, [W, 2 * B, 2 * B]);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) body.rod(alu, [-W / 2, s * B, e * B], [W / 2, s * B, e * B], 0.01);
    for (let i = 0; i < 6; i++)
      body.box(
        gold,
        [W / 3 - 0.02, B * 0.86, 0.014],
        [(((i % 3) - 1) * W) / 3, (i < 3 ? 1 : -1) * B * 0.47, s * B],
      );
    body.rod(slate, [0, 0, s * B], [0, 0, s * (Z - 0.014)], 0.035, 20);
  }
  for (let i = 0; i < 7; i++)
    body.box(ivory, [W / 10, 0.005, B * 1.6], [((i - 3) * W) / 8, B + 0.008, 0], [0, 0, 0.3]);

  // Aft engine bell
  body
    .axial(alu, [
      [-L / 2, R * 0.38],
      [xb, R * 0.16],
    ])
    .axial(slate, [
      [xb, R * 0.13],
      [-L / 2, R * 0.35],
    ]);

  if (level === 1) photometer(xb, xf, R);
  else {
    const r = R - 0.018,
      xm = W / 2 + 0.02,
      xs = xf - 0.07;
    body
      .axial(ivory, [
        [xb, 0],
        [xb, R],
        [xf, R],
        [xf, r],
      ])
      .axial(slate, [
        [xf, r],
        [xm, r],
      ]);
    for (const x of [xb + 0.04, -W / 2 - 0.05, xm + 0.03, (xm + xf) / 2, xf - 0.02])
      body.ring(alu, x, 0.018, R, R + 0.009);
    for (let i = 0; i < 12; i++) {
      const y = R * Math.cos((i * PI) / 6),
        z = R * Math.sin((i * PI) / 6);
      body.rod(alu, [xb, y, z], [xf, y, z], 0.003, 6);
    }
    for (let i = 1; i < 6; i++) {
      // glare baffles
      const x = mix(xm + 0.06, xf, i / 6);
      body.axial(slate, [
        [x, r],
        [x, r - 0.022],
      ]);
    }
    // Concave gold primary, central baffle, secondary mirror on a four-vane spider
    body
      .axial(
        gold,
        Array.from({ length: 13 }, (_, i): P2 => {
          const t = 1 - i / 14;
          return [xm + 0.05 * t * t, r * t];
        }),
        undefined,
        true,
      )
      .ring(slate, xm + 0.1, 0.2, 0, 0.036)
      .axial(alu, [
        [xs - 0.06, 0],
        [xs - 0.04, 0.05],
        [xs + 0.02, 0.05],
        [xs + 0.02, 0.036],
      ])
      .axial(
        lens,
        [
          [xs + 0.02, 0.036],
          [xs + 0.032, 0.02],
          [xs + 0.036, 0],
        ],
        undefined,
        true,
      );
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2,
        mid = (r + 0.045) / 2;
      body.box(alu, [0.03, r - 0.045, 0.005], [xs, Math.cos(a) * mid, Math.sin(a) * mid], [a, 0, 0]);
    }
    const gy = 0.77 * (R + 0.06),
      gz = 0.64 * (R + 0.06);
    photometer(W / 2 + 0.03, xf - 0.08, 0.045, [0, gy, gz]);
    for (const x of [W / 2 + 0.1, xf - 0.16]) body.rod(slate, [x, gy * 0.7, gz * 0.7], [x, gy, gz], 0.014);

    // Aperture door, hinged on the lower lip
    for (const s of [-1, 1]) {
      const knee: V3 = [xf - 0.012, -(R + 0.043), 0.055 * s];
      body.rod(alu, [xf - 0.04, -R, 0.055 * s], knee, 0.012, 14);
      body.rod(alu, knee, [xf + 0.026, -(R + 0.043), 0.055 * s], 0.012, 14);
      body.rod(
        slate,
        [xf + 0.026, -(R + 0.043), 0.039 * s],
        [xf + 0.026, -(R + 0.043), 0.062 * s],
        0.019,
        16,
      );
    }
    const door = pivot(root, 'aperture-door-hinge', xf + 0.026, -(R + 0.043), 0);
    const at: V3 = [0, R + 0.043, 0];
    new Kit()
      .axial(
        ivory,
        [
          [-0.008, 0],
          [-0.008, R],
          [0.008, R],
          [0.008, 0],
        ],
        at,
      )
      .axial(
        gold,
        [
          [-0.012, 0],
          [-0.012, r - 0.02],
          [-0.008, r - 0.02],
        ],
        at,
      )
      .box(slate, [0.023, 0.063, 0.071], [0, 0.021, 0])
      .rod(alu, [0, 0, -0.039], [0, 0, 0.039], 0.012, 14)
      .rod(gold, [0, 0, -0.031], [0, 0, 0.031], 0.016, 14)
      .build(door);
    rigs.push((_, o) => {
      door.rotation.z = -1.08 * PI * ease(o, 0.65, 1);
    });

    // High-gain dish on a two-axis gimbal
    const dx = -0.3 * L,
      dy = R + 0.306,
      D = level === 3 ? 0.17 : 0.15;
    body.rod(slate, [dx, R - 0.01, 0], [dx, dy - 0.036, 0], 0.014, 12);
    for (const s of [-1, 1]) body.rod(alu, [dx + 0.08, R - 0.01, s * 0.05], [dx, dy - 0.2, 0]);
    const dish = pivot(root, 'dish-gimbal', dx, dy, 0),
      dk = new Kit();
    const bowl = (off: number) =>
      Array.from({ length: 13 }, (_, i): P2 => [0.025 + off + 0.05 * (i / 12) ** 2, (D * i) / 12]);
    dk.add(slate, new THREE.SphereGeometry(0.036, 16, 10)).axial(ivory, bowl(0).reverse(), undefined, true)
      .axial(ivory, bowl(-0.007), undefined, true)
      .ring(alu, 0.072, 0.009, D - 0.003, D + 0.003)
      .ring(slate, 0.15, 0.035, 0, 0.016)
      .ring(slate, 0.005, 0.04, 0, 0.03);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3;
      dk.rod(alu, [0.06, D * 0.8 * Math.cos(a), D * 0.8 * Math.sin(a)], [0.15, 0, 0], 0.003);
    }
    dk.build(dish);
    rigs.push((t, o) => {
      const e = ease(o, 0.4, 0.8);
      dish.rotation.set(
        0,
        e * (-0.5 + 0.35 * Math.sin(t * 0.4)),
        mix(PI / 2, 0.5 + 0.08 * Math.sin(t * 0.7), e),
      );
    });
  }

  // Solar wings: accordion hinges, each axis lying on alternate panel faces
  const yoke = 0.16,
    h = 0.026,
    Lp = (1.8 - Z - yoke) / n;
  const px = C / nx,
    d = Lp - 0.032,
    pz = d / nz;
  const cellGeo = new THREE.BoxGeometry(px - 0.01, 0.004, pz - 0.01);
  const m4 = new THREE.Matrix4(),
    tint = new THREE.Color();
  for (const s of [1, -1]) {
    const mount = pivot(root, `wing-${s > 0 ? 'port' : 'starboard'}`, 0, 0, s * Z);
    if (s < 0) mount.rotation.y = PI;
    const drive = pivot(mount, 'sun-drive');
    let hinge = pivot(drive, 'root-hinge'),
      y = 0,
      z0 = yoke;
    const base = hinge;
    rigs.push((t, o) => {
      base.rotation.x = (PI / 2) * (1 - ease(o, 0, 0.3));
      drive.rotation.z = s * 0.16 * Math.sin(t * 0.25) * ease(o, 0.93, 1);
    });
    for (let i = 0; i < n; i++) {
      const k = new Kit(),
        a = z0 + 0.016,
        b = a + d,
        zc = (a + b) / 2,
        e = C / 2;
      if (i === 0) {
        const w = C * 0.327;
        k.rod(alu, [-0.07, 0, 0], [0.07, 0, 0], 0.014, 14).rod(alu, [-w, 0, a], [w, 0, a], 0.008);
        for (const q of [-1, 1]) {
          k.rod(alu, [q * 0.05, 0, 0], [q * w, 0, a], 0.008);
          if (level > 1) k.rod(alu, [q * 0.05, 0, 0.01], [-q * w * 0.7, 0, a], 0.004);
          k.hose(slate, [
            [q * 0.03, 0.02, 0],
            [q * 0.06, 0.028, a * 0.5],
            [q * w * 0.76, 0.012, a],
          ]);
        }
      } else
        for (const q of [-0.38, 0, 0.38])
          k.rod(alu, [q * C - 0.035, 0, 0], [q * C + 0.035, 0, 0], 0.009, 12).box(
            slate,
            [0.04, 0.008, 0.03],
            [q * C, y / 2, 0.012],
          );
      k.box(gold, [C, 0.012, d], [0, y, zc]);
      for (
        let j = 0;
        j < 3;
        j++ // stepped Kapton film stack
      )
        k.box(
          j % 2 ? alu : gold,
          [C + 0.012 * (j + 1), 0.0015, d - 0.012 * j],
          [0, y - 0.008 - 0.003 * j, zc],
        );
      for (let j = 0; j <= nx; j++) k.box(gold, [0.005, 0.008, d], [j * px - e, y + 0.009, zc]);
      for (let j = 0; j <= nz; j++) k.box(gold, [C, 0.008, 0.005], [0, y + 0.009, a + j * pz]);
      for (
        let j = 0;
        j < nx * 2;
        j++ // silver busbars
      )
        k.box(alu, [0.0018, 0.001, d], [((j + 0.5) * px) / 2 - e, y + 0.0104, zc]);
      if (level > 1)
        for (const q of [-1, 1])
          k.rod(alu, [-e, y - 0.0155, q > 0 ? a : b], [e, y - 0.0155, q > 0 ? b : a], 0.003);
      k.hose(
        slate,
        [
          [e + 0.004, y + 0.01, a],
          [e + 0.016, y + 0.006, zc],
          [e + 0.004, y + 0.01, b],
        ],
        0.003,
      );
      k.build(hinge);

      const cells = new THREE.InstancedMesh(cellGeo, cellMat, nx * nz);
      for (let c = 0; c < nx * nz; c++) {
        const u = c % nx,
          v = Math.floor(c / nx);
        cells.setMatrixAt(c, m4.makeTranslation((u + 0.5) * px - e, y + 0.008, a + (v + 0.5) * pz));
        cells.setColorAt(
          c,
          tint.setHSL(
            0.6 + 0.035 * Math.sin(u * 1.7 + v * 2.3 + i),
            0.68,
            0.18 + 0.04 * Math.sin(u * 2.9 - v),
          ),
        );
      }
      cells.castShadow = cells.receiveShadow = true;
      hinge.add(cells);

      if (i < n - 1) {
        const side = i % 2 ? -1 : 1,
          from = 0.3 + 0.3 * i;
        const next = pivot(hinge, `panel-hinge-${i + 1}`, 0, y + side * h, z0 + Lp);
        rigs.push((_, o) => {
          next.rotation.x = -side * PI * (1 - ease(o, from, from + 0.3));
        });
        hinge = next;
        y = -side * h;
        z0 = 0;
      }
    }
  }

  if (level === 3) {
    // Gold cryogenic tanks, cradles, vents and feed lines
    for (const s of [-1, 1]) {
      const p: V3 = [-0.53, 0.17, s * 0.36];
      body.add(gold, new THREE.CapsuleGeometry(0.13, 0.24, 8, 28), p, [0, 0, PI / 2]);
      for (const x of [-0.1, 0.1]) {
        body
          .ring(alu, x, 0.016, 0.128, 0.137, p)
          .rod(slate, [p[0] + x, 0.02, s * 0.22], [p[0] + x, 0.1, s * 0.3], 0.012)
          .rod(slate, [p[0] + x, 0.2, s * 0.13], [p[0] + x, 0.25, s * 0.3], 0.01);
      }
      body
        .hose(
          alu,
          [
            [-0.58, 0.29, s * 0.36],
            [-0.6, 0.37, s * 0.37],
            [-0.68, 0.41, s * 0.39],
            [-0.76, 0.41, s * 0.4],
          ],
          0.011,
        )
        .axial(
          alu,
          [
            [-0.8, 0.024],
            [-0.755, 0.011],
          ],
          [0, 0.41, s * 0.4],
        )
        .axial(
          slate,
          [
            [-0.755, 0.008],
            [-0.8, 0.021],
          ],
          [0, 0.41, s * 0.4],
        )
        .hose(
          slate,
          [
            [-0.42, 0.29, s * 0.35],
            [-0.3, 0.37, s * 0.27],
            [-0.17, 0.37, s * 0.13],
            [-0.08, 0.35, s * 0.06],
          ],
          0.011,
        )
        .rod(alu, [-0.03, 0.35, s * 0.08], [-0.03, 0.35, s * 0.15], 0.04, 20);
    }
    // Pump unit and two-link cantilever; the forearm stows beside the upper arm
    body.box(slate, [0.2, 0.1, 0.17], [0.02, 0.34, 0]).box(ivory, [0.1, 0.02, 0.1], [-0.04, 0.395, 0]);
    const A = 0.42,
      zo = 0.078;
    body.rod(alu, [0.06, 0.38, 0], [0.06, 0.531, 0], 0.025, 16);
    const shoulder = pivot(root, 'boom-shoulder', 0.06, 0.56, 0);
    const elbow = pivot(shoulder, 'boom-elbow', A, 0, zo);
    for (const g of [shoulder, elbow]) {
      const k = new Kit().rod(slate, [0, 0, -0.024], [0, 0, 0.024], 0.028, 20);
      for (const q of [-1, 1]) k.rod(alu, [0, q * 0.016, 0], [A, q * 0.016, 0], 0.005);
      for (let i = 0; i < 8; i++) {
        const q = i % 2 ? 1 : -1;
        k.rod(alu, [(i * A) / 8, q * 0.016, 0], [((i + 1) * A) / 8, -q * 0.016, 0], 0.003, 6);
      }
      k.hose(
        slate,
        [
          [0, 0.028, 0],
          [A * 0.3, 0.036, 0.008],
          [A * 0.7, 0.03, -0.008],
          [A, 0.02, 0],
        ],
        0.009,
      );
      if (g === elbow)
        k.axial(gold, [
          [A, 0],
          [A, 0.016],
          [A + 0.05, 0.03],
          [A + 0.07, 0.03],
          [A + 0.07, 0],
        ]);
      k.build(g);
    }
    new Kit().rod(alu, [A, 0, 0], [A, 0, zo - 0.024], 0.016, 14).build(shoulder);
    rigs.push((t, _, coupling) => {
      // Raise the folded truss first. Opening both links together would
      // send the socket straight through the bus on the way out and back.
      const lift = ease(coupling, 0, 0.5), extend = ease(coupling, 0.5, 1);
      const sway = 0.03 * Math.sin(t * 0.8) * extend;
      shoulder.rotation.z = 1.15 * lift + sway;
      elbow.rotation.z = mix(-PI, -1.3, extend) - sway * 1.5;
    });
  }

  body.build(root);
  root.userData.pose = (seconds: number, open = 1, coupling = 0): void => {
    const o = THREE.MathUtils.clamp(open, 0, 1);
    rigs.forEach((f) => f(seconds, o, coupling));
  };
  root.userData.pose(0, 1);
  // Spin lights are part of the assembly. It must remain legible on
  // the chart even with the instrument tipped away from the sun.
  for (const direction of [-1, 1]) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 10, 7),
      new THREE.MeshBasicMaterial({ color: direction > 0 ? 0x62dbff : 0xff5d47 }),
    );
    lamp.name = 'lamps';
    lamp.material.color.multiplyScalar(3.2);
    lamp.position.set(0.5 * W, B + 0.01, direction * B);
    root.add(lamp);
  }
  return root;
}
