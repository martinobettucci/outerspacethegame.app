/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

type P = readonly [r: number, z: number, flute?: number];
type XY = readonly [x: number, y: number];

/** Revolved profile about +Z: welded around (no seam), crisp between bands, optional radial flutes. */
function loft(pts: readonly P[], seg = 128, flutes = 0): T.BufferGeometry {
  const pos: number[] = [],
    idx: number[] = [];
  pts.slice(1).forEach((b, k) => {
    const a = pts[k];
    if (!a) return;
    const o = pos.length / 3;
    for (const [r, z, f = 0] of [a, b]) {
      for (let i = 0; i < seg; i++) {
        const t = (i / seg) * Math.PI * 2,
          s = 0.5 - 0.5 * Math.cos(t * flutes),
          q = r - f * s * s;
        pos.push(q * Math.cos(t), q * Math.sin(t), z);
      }
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      idx.push(o + i, o + j, o + seg + j, o + i, o + seg + j, o + seg + i);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Chamfered plate from an XY outline, spanning exactly z0..z1. */
function plate(outline: readonly XY[], z0: number, z1: number, b: number): T.BufferGeometry {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
  return new T.ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * b,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, z0 + b);
}

export function rotary(): { base: T.Group; moving: T.Group } {
  const base = new T.Group(),
    moving = new T.Group(),
    crank = new T.Group(),
    tmp = new T.Object3D();
  const mat = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const gun = mat(0x3b4654, 0.55, 0.4),
    dial = mat(0x12161c, 0.3, 0.68),
    alu = mat(0xc3cbd2, 0.5, 0.3);
  const face = mat(0x7f8c99, 0.55, 0.36),
    brass = mat(0xc99c4c, 0.55, 0.3);
  const rubber = mat(0x1b1d1f, 0, 0.74),
    ivory = mat(0xf0e2c0, 0, 0.5),
    amber = mat(0xff9a20, 0, 0.35);
  amber.emissive.setHex(0xff7a00);
  amber.emissiveIntensity = 1.1;
  const add = (to: T.Group, g: T.BufferGeometry, m: T.Material) => {
    to.add(new T.Mesh(g, m));
  };
  // Instances placed by [clockwise degrees from 12 o'clock, radius].
  const ring = (to: T.Group, g: T.BufferGeometry, m: T.Material, at: readonly XY[], z: number, s = 1) => {
    const mesh = new T.InstancedMesh(g, m, at.length);
    at.forEach(([deg, r], i) => {
      const a = T.MathUtils.degToRad(deg);
      tmp.position.set(r * Math.sin(a), r * Math.cos(a), z);
      tmp.rotation.z = -a;
      tmp.scale.setScalar(s);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    });
    mesh.frustumCulled = false;
    to.add(mesh);
  };
  const bar = (w: number, l: number) =>
    plate(
      [
        [-w, -l],
        [w, -l],
        [w, l],
        [-w, l],
      ],
      0,
      0.02,
      0.004,
    );
  const screw = loft(
    [
      [1, -0.3],
      [1, 0.35],
      [0.82, 0.55],
      [0.55, 0.55],
      [0.45, 0.2],
      [0, 0.2],
    ],
    24,
  );
  // Base: coin-edged housing, recessed dial, brass and ivory trim, 21-mark scale.
  add(
    base,
    loft(
      [
        [0, 0],
        [0.985, 0],
        [0.985, 0.11],
        [0.965, 0.135, 0.012],
        [0.928, 0.135],
        [0.912, 0.08],
      ],
      240,
      60,
    ),
    gun,
  );
  add(
    base,
    loft([
      [0.905, 0.04],
      [0.905, 0.09],
      [0.3, 0.09],
      [0.28, 0.2],
      [0, 0.2],
    ]),
    dial,
  );
  add(
    base,
    loft([
      [0.918, 0.08],
      [0.918, 0.126],
      [0.91, 0.134],
      [0.898, 0.134],
      [0.888, 0.122],
      [0.888, 0.08],
    ]),
    brass,
  );
  add(
    base,
    loft([
      [0.678, 0.08],
      [0.678, 0.1],
      [0.672, 0.106],
      [0.654, 0.106],
      [0.648, 0.1],
      [0.648, 0.08],
    ]),
    ivory,
  );
  const marks = Array.from({ length: 21 }, (_, i) => i),
    deg = (i: number) => -135 + 13.5 * i;
  ring(
    base,
    bar(0.019, 0.082),
    ivory,
    marks.filter((i) => i % 5 === 0).map((i): XY => [deg(i), 0.788]),
    0.082,
  );
  ring(
    base,
    bar(0.011, 0.052),
    ivory,
    marks.filter((i) => i % 5 !== 0).map((i): XY => [deg(i), 0.818]),
    0.082,
  );
  ring(
    base,
    screw,
    alu,
    [
      [160, 0.785],
      [200, 0.785],
    ],
    0.09,
    0.05,
  );
  // Moving: fluted, cross-cut rubber grip, polished rim, lathe-turned face.
  add(
    moving,
    loft(
      [
        [0.6, 0.11, 0.03],
        [0.63, 0.14, 0.045],
        [0.63, 0.25, 0.045],
        [0.615, 0.285, 0.045],
        [0.588, 0.312, 0.04],
        [0.58, 0.3, 0.04],
        [0.57, 0.322, 0.036],
        [0.545, 0.338, 0.028],
        [0.537, 0.326, 0.026],
        [0.527, 0.343, 0.02],
        [0.5, 0.35],
        [0.46, 0.35],
      ],
      240,
      30,
    ),
    rubber,
  );
  add(
    moving,
    loft([
      [0.505, 0.33],
      [0.505, 0.375],
      [0.49, 0.39],
      [0.45, 0.39],
      [0.43, 0.355],
    ]),
    alu,
  );
  add(
    moving,
    loft(Array.from({ length: 19 }, (_, i): P => [0.445 - 0.0225 * i, i % 2 ? 0.364 : 0.37])),
    face,
  );
  ring(
    moving,
    screw,
    gun,
    [
      [70, 0.33],
      [-70, 0.33],
      [-145, 0.33],
    ],
    0.37,
    0.036,
  );
  add(
    moving,
    plate(
      [
        [-0.05, 0.2],
        [0.05, 0.2],
        [0.05, 0.5],
        [0.028, 0.545],
        [-0.028, 0.545],
        [-0.05, 0.5],
      ],
      0.3,
      0.406,
      0.012,
    ),
    gun,
  );
  add(
    moving,
    plate(
      [
        [-0.024, 0.23],
        [0.024, 0.23],
        [0.024, 0.485],
        [0, 0.53],
        [-0.024, 0.485],
      ],
      0.38,
      0.42,
      0.006,
    ),
    amber,
  );
  // Crank: arm from the hub to a freely spinning finger handle.
  const reach = 0.285,
    swing = 0.7,
    arm = Array.from({ length: 32 }, (_, i): XY => {
      const a = (Math.PI * (i < 16 ? i : i - 1)) / 15;
      return [0.085 * Math.cos(a), 0.085 * Math.sin(a) - (i < 16 ? 0 : reach)];
    });
  add(moving, plate(arm, 0.35, 0.4, 0.012).rotateZ(swing), gun);
  ring(moving, screw, brass, [[0, 0]], 0.4, 0.066);
  crank.position.set(reach * Math.sin(swing), -reach * Math.cos(swing), 0);
  add(
    crank,
    loft(
      [
        [0.125, 0.36],
        [0.125, 0.412],
        [0.115, 0.422],
        [0.08, 0.422],
      ],
      64,
    ),
    brass,
  );
  add(
    crank,
    loft(
      [
        [0.1, 0.41],
        [0.108, 0.43, 0.014],
        [0.108, 0.56, 0.014],
        [0.09, 0.585, 0.01],
        [0.07, 0.592],
        [0.06, 0.592],
      ],
      96,
      12,
    ),
    rubber,
  );
  add(
    crank,
    loft(
      [
        [0.074, 0.57],
        [0.074, 0.598],
        [0.066, 0.606],
        [0.052, 0.606],
        [0.03, 0.596],
        [0, 0.592],
      ],
      64,
    ),
    ivory,
  );
  add(
    crank,
    loft(
      [
        [0.022, 0.58],
        [0.022, 0.604],
        [0.016, 0.61],
        [0, 0.61],
      ],
      32,
    ),
    brass,
  );
  moving.add(crank);
  return { base, moving };
}
