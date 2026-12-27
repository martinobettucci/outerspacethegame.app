/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { paint, type Atelier as Kit, type XYZ as V } from '../atelier';
import { PLAIN_FIELD, type Crop } from '../crops';

/** The foods share the four open terraces, in the order of the lines: no roof ever
 * covers them, so each food in service is seen. The second one also grows in the
 * nursery wing and the third under the long vault. */
export function build(level: number, a: Kit, crops: readonly Crop[] = PLAIN_FIELD): void {
  const {
    pearl,
    frost,
    steel,
    slate,
    carbon,
    joint,
    black,
    glass,
    terra,
    mint,
    amber,
    blue,
    red,
    lime,
    ice,
    brass,
    ochre,
  } = paint;

  // @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 — planted once the beds are finished.
  const plant = (c: number, at: V, scale: V) => a.as('detail', () => a.ball(c, at, scale));
  const [first, wing = first, bed = first] = crops as readonly [Crop, Crop?, Crop?];
  /** One plant of a food: ears of grain, a bush with its fruit, or a lit vat.
   * They differ by shape, not only by colour. */
  const grow = (crop: Crop, at: V, scale: V, i: number): void => {
    const [x, y, z] = at, [w, h, d] = scale, foot = y - h;
    if (crop.food === 'food_1')
      a.as('detail', () => {
        for (const [dx, dz, tall] of [[-0.75, 0.3, 2.3], [-0.4, -0.35, 2.8], [0, 0.35, 2.5], [0.4, -0.35, 2.9], [0.75, 0.25, 2.4]] as const) {
          const top = foot + h * tall;
          a.beam(brass, [x + w * dx, foot, z + d * dz], [x + w * dx * 1.1, top, z + d * dz], 0.003, 0.002);
          a.ball(i % 3 === 1 ? amber : ochre, [x + w * dx * 1.1, top, z + d * dz], [0.013, h * 0.7, 0.013]);
        }
      });
    else if (crop.food === 'food_2') {
      plant(i % 3 === 1 ? lime : mint, at, scale);
      a.as('detail', () => {
        for (const [dx, dz] of [[-0.5, 0.75], [0.45, 0.8], [0.05, 0.1]] as const)
          a.ball(terra, [x + w * dx, y + h * (dz < 0.5 ? 0.95 : 0.35), z + d * dz], [0.0115, 0.0115, 0.0115]);
      });
    } else
      a.as('detail', () => {
        const r = Math.min(w, d) * 0.62, tall = h * 2.1;
        a.drum(steel, [x, foot + 0.005, z], r * 1.12, 0.01, r * 1.12, 12);
        a.drum(crop.works ? lime : glass, [x, foot + tall / 2, z], r, tall, r, 12, undefined, crop.works);
        a.drum(pearl, [x, foot + tall + 0.004, z], r * 1.12, 0.01, r * 0.7, 12);
      });
  };
  /** The light of a ground is out while its food stands still. */
  const light = (crop: Crop, c: number, at: V, size: V) => (crop.works ? a.lamp(c, at, size) : a.box(black, at, size));

  // Barrel vault along X or Z; angle 0 is the camera-facing side, left open under a raised vent.
  const vault = (
    alongX: boolean,
    c: number,
    sy: number,
    r: number,
    u0: number,
    u1: number,
    n: number,
    bays: number,
  ): void => {
    const pt = (u: number, w: number, y: number): V => (alongX ? [u, y, c + w] : [c + w, y, u]);
    const at = (u: number, t: number, q: number): V => pt(u, q * Math.cos(t), sy + q * Math.sin(t));
    const size = (l: number, h: number, w: number): V => (alongX ? [l, h, w] : [w, h, l]);
    const rot = (t: number): V => (alongX ? [t, 0, 0] : [0, 0, -t]);
    const step = Math.PI / n,
      len = u1 - u0,
      mid = (u0 + u1) / 2,
      face = u1 + 0.006;
    for (let j = 0; j <= bays; j++) {
      const u = u0 + (len * j) / bays;
      for (let k = 0; k < n; k++) a.beam(pearl, at(u, k * step, r), at(u, (k + 1) * step, r), 0.011);
    }
    for (let k = 1; k < n; k++) {
      const t = (k + 0.5) * step;
      a.box(
        glass,
        at(mid, t, r * Math.cos(step / 2) - 0.004),
        size(len, 0.006, 2 * r * Math.sin(step / 2)),
        rot(Math.PI / 2 - t),
      );
      if (k < n / 2) a.beam(brass, at(u0, k * step, r), at(u1, k * step, r), 0.005);
    }
    const flap = r * 0.28,
      tilt = 0.3;
    a.box(
      glass,
      pt(
        mid,
        r * Math.cos(step) + (flap / 2) * Math.cos(tilt),
        sy + r * Math.sin(step) - (flap / 2) * Math.sin(tilt),
      ),
      size(len - 0.02, 0.006, flap),
      rot(tilt),
    );
    a.box(brass, at(mid, Math.PI / 2, r + 0.006), size(len + 0.01, 0.022, 0.034));
    for (const t of [0, Math.PI])
      a.box(steel, pt(mid, r * Math.cos(t), sy + 0.004), size(len + 0.03, 0.018, 0.024));
    // Glazed end discs: their lower halves are buried in the podium.
    for (const u of [u0, u1])
      a.drum(
        glass,
        pt(u, 0, sy),
        r - 0.004,
        0.008,
        r - 0.004,
        32,
        alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0],
      );
    for (let k = 0; k < 4; k++) {
      const t = (k * Math.PI) / 4;
      a.beam(pearl, at(face, t, r * 0.5), at(face, t + Math.PI / 4, r * 0.5), 0.007);
      if (k > 0) a.beam(pearl, at(face, t, r * 0.5), at(face, t, r), 0.006);
    }
    a.lamp(amber, pt(face, 0, sy + r * 0.17), size(0.006, r * 0.3, r * 0.35));
  };

  // LEVEL 1: main podium with armor, windows, louvres and airlock balcony
  a.box(carbon, [-0.11, 0.245, -0.225], [0.67, 0.33, 0.44]);
  a.box(pearl, [-0.105, 0.415, -0.225], [0.7, 0.02, 0.452]);
  // One hatch by food, in the order of the lines, lit while it works.
  for (const [i, z] of [-0.08, -0.225, -0.37].entries()) {
    a.box(pearl, [0.229, 0.27, z], [0.012, 0.2, 0.12]);
    light(crops[i] ?? { food: 'food_1', works: false }, amber, [0.2365, 0.31, z], [0.005, 0.03, 0.085]);
    a.box(black, [0.236, 0.225, z], [0.006, 0.05, 0.085]);
  }
  a.beam(brass, [0.24, 0.13, -0.43], [0.24, 0.13, -0.03], 0.01);
  a.box(pearl, [0.262, 0.42, -0.225], [0.075, 0.014, 0.16]);
  a.beam(brass, [0.293, 0.465, -0.3], [0.293, 0.465, -0.15], 0.004);
  for (const z of [-0.298, -0.152]) a.beam(carbon, [0.293, 0.425, z], [0.293, 0.465, z], 0.004);

  vault(true, -0.225, 0.425, 0.215, -0.42, 0.2, 8, 4);
  a.box(joint, [-0.11, 0.437, -0.1], [0.56, 0.024, 0.1]);
  light(bed, lime, [-0.11, 0.53, -0.1], [0.54, 0.006, 0.016]);
  for (let i = 0; i < 6; i++)
    grow(bed, [-0.35 + i * 0.096, 0.465, -0.09], [0.044, 0.022, 0.035], i);

  // Cantilevered terraces with planted troughs and cascading irrigation ducts
  for (let i = 0; i < 4; i++) {
    const row = crops[Math.floor((i * crops.length) / 4)]!;
    const y = 0.345 - i * 0.075,
      z = 0.045 + i * 0.11,
      w = 0.37 + i * 0.04,
      left = -0.085,
      right = left + w,
      x = left + w / 2;
    a.box(slate, [x, (y + 0.072) / 2, z - 0.02], [w - 0.08, y - 0.088, 0.05]);
    a.box(pearl, [x, y, z], [w, 0.016, 0.1]);
    a.box(joint, [x, y + 0.016, z - 0.005], [w - 0.03, 0.018, 0.07]);
    a.beam(brass, [left, y - 0.002, z + 0.055], [right, y - 0.002, z + 0.055], 0.008);
    a.beam(brass, [right - 0.04, y + 0.073, z - 0.055], [right, y - 0.002, z + 0.055], 0.008);
    light(row, amber, [x, y - 0.011, z + 0.04], [w - 0.06, 0.006, 0.012]);
    for (let k = 0; k < 4; k++)
      grow(
        row,
        [left + (w * (k + 0.5)) / 4, y + 0.042, z - 0.008],
        [w * 0.115, 0.024 + ((i + k) % 3) * 0.004, 0.036],
        i + k,
      );
    if (row.food === 'food_2') for (let k = 1; k < 4; k++)
      plant(
        lime,
        [left + (w * k) / 4 + (i % 2 ? 0.014 : -0.014), y + 0.018, z + 0.05],
        [0.03, 0.024, 0.02],
      );
  }

  // Open nursery wing, glazed over at level 2
  a.box(carbon, [-0.275, 0.16, 0.205], [0.345, 0.16, 0.43]);
  a.box(pearl, [-0.275, 0.245, 0.205], [0.355, 0.02, 0.44]);
  for (const x of [-0.355, -0.195]) light(wing, amber, [x, 0.18, 0.422], [0.1, 0.03, 0.005]);
  for (const x of [-0.43, -0.275, -0.12]) a.box(pearl, [x, 0.16, 0.423], [0.03, 0.15, 0.012]);
  a.box(joint, [-0.275, 0.265, 0.21], [0.25, 0.02, 0.34]);
  for (let i = 0; i < 6; i++)
    grow(
      wing,
      [i % 2 ? -0.255 : -0.205, 0.292, 0.075 + i * 0.054],
      [0.042, 0.022, 0.036],
      i,
    );

  // LEVEL 2: second vault, grow light and irrigation main
  if (level >= 2) {
    vault(false, -0.275, 0.255, 0.16, 0.02, 0.4, 6, 3);
    light(wing, lime, [-0.2, 0.345, 0.21], [0.015, 0.006, 0.34]);
    a.beam(brass, [-0.44, 0.125, 0.435], [-0.11, 0.125, 0.435], 0.008);
  }

  // LEVEL 3: water and nutrient towers, service gantry, navigation lights
  if (level >= 3) {
    const tower = (x: number, z: number, r: number, top: number, skin: number, glow: number): void => {
      const h = top - 0.11,
        d = (r + 0.004) * Math.SQRT1_2;
      a.drum(carbon, [x, 0.095, z], r * 1.15, 0.03, r * 1.08, 24);
      a.drum(skin, [x, 0.11 + h / 2, z], r, h, r, 24);
      for (const f of [0.12, 0.5, 0.88])
        a.drum(brass, [x, 0.11 + h * f, z], r + 0.004, 0.014, r + 0.004, 24);
      a.ball(frost, [x, top, z], [r * 0.98, r * 0.5, r * 0.98]);
      a.lamp(glow, [x + d, 0.11 + h * 0.69, z + d], [0.014, h * 0.26, 0.008], [0, Math.PI / 4, 0]);
    };
    tower(0.37, -0.335, 0.07, 0.74, pearl, blue);
    tower(0.385, -0.15, 0.048, 0.56, glass, amber);
    a.beam(steel, [0.37, 0.77, -0.335], [0.37, 0.885, -0.335], 0.006, 0.003);
    a.lamp(red, [0.37, 0.893, -0.335], [0.016, 0.02, 0.016]);
    a.box(carbon, [0.378, 0.48, -0.2315], [0.044, 0.01, 0.075]);
    a.beam(brass, [0.4, 0.515, -0.27], [0.4, 0.515, -0.195], 0.004);
    for (const x of [0.356, 0.384]) a.beam(steel, [x, 0.485, -0.257], [x, 0.74, -0.257], 0.003);
    for (let i = 0; i < 4; i++)
      a.beam(steel, [0.356, 0.53 + i * 0.055, -0.257], [0.384, 0.53 + i * 0.055, -0.257], 0.0025);
    a.beam(brass, [0.31, 0.36, -0.335], [0.23, 0.36, -0.335], 0.011);
    a.beam(brass, [0.345, 0.2, -0.15], [0.22, 0.2, -0.15], 0.009);
    a.beam(frost, [0.375, 0.16, -0.28], [0.383, 0.16, -0.19], 0.01);
    a.ball(terra, [0.379, 0.16, -0.235], [0.017, 0.017, 0.017]);
    for (const x of [-0.415, 0.195]) a.lamp(red, [x, 0.664, -0.225], [0.014, 0.014, 0.014]);
    for (const x of [-0.075, 0.395]) a.lamp(lime, [x, 0.134, 0.415], [0.012, 0.012, 0.012]);
    for (const x of [-0.44, -0.11]) a.lamp(ice, [x, 0.261, 0.415], [0.012, 0.012, 0.012]);
  }
}
