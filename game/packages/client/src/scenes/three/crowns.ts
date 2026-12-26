/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

export interface Lot {
  readonly x: number;
  readonly z: number;
  readonly h: number;
}
export interface Crowns {
  root: T.Group;
  tick(t: number, demand: number, still: boolean): void;
}
type RGB = readonly [number, number, number];
interface Batch {
  readonly m: number[];
  readonly c: number[];
}

// Linear-light reflectances, then unit-range emissive hues (HDR gain is applied in tick).
const INK: RGB = [0.022, 0.032, 0.055],
  STEEL: RGB = [0.06, 0.078, 0.11];
const SILVER: RGB = [0.48, 0.52, 0.58],
  ICE: RGB = [0.46, 0.64, 0.78];
const COPPER: RGB = [0.105, 0.042, 0.024],
  BRONZE: RGB = [0.19, 0.115, 0.045];
const GILT: RGB = [1, 0.6, 0.18],
  FLASH: RGB = [0.7, 0.88, 1],
  EMBER: RGB = [1, 0.16, 0.07];
const Q = 0.0029; // centre of each roof quadrant; every part stays inside its own quadrant
const DISH_STRIDE = 8; // x, y, z, radius, tilt, yaw, phase, rate

function mulberry(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let v = Math.imul(a ^ (a >>> 15), a | 1);
    v = (v + Math.imul(v ^ (v >>> 7), v | 61)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rooftop kit for each lot: 15-21 instances per tower, six draw calls in total. Use an integer seed. */
export function crowns(lots: readonly Lot[], seed: number): Crowns {
  const pos = new T.Vector3(),
    scl = new T.Vector3(),
    quat = new T.Quaternion();
  const eul = new T.Euler(0, 0, 0, 'YXZ'),
    mtx = new T.Matrix4();
  const batch = (): Batch => ({ m: [], c: [] });
  const boxes = batch(),
    drums = batch(),
    spires = batch(),
    rails = batch(),
    dishes = batch(),
    glows = batch();
  const dishData: number[] = [],
    glowPhase: number[] = [],
    glowRate: number[] = [];

  for (const lot of lots) {
    // Keyed by position, so reordering or filtering lots never reshuffles a tower.
    const rnd = mulberry(
      seed ^
        Math.imul(Math.round(lot.x * 1e5), 0x9e3779b1) ^
        Math.imul(Math.round(lot.z * 1e5), 0x85ebca6b) ^
        Math.imul(Math.round(lot.h * 1e5), 0xc2b2ae35),
    );
    const span = (a: number, b: number): number => a + (b - a) * rnd();
    const metal = (bright: number): RGB => {
      if (rnd() < bright) return rnd() < 0.65 ? SILVER : ICE;
      if (rnd() < 0.74) return rnd() < 0.6 ? INK : STEEL;
      return rnd() < 0.55 ? COPPER : BRONZE;
    };
    const turn = (Math.floor(rnd() * 4) * Math.PI) / 2,
      mirror = rnd() < 0.5 ? -1 : 1;
    const co = Math.cos(turn),
      si = Math.sin(turn);
    const put = (
      b: Batch,
      lx: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      c: RGB,
      tilt = 0,
    ): void => {
      const x = lx * mirror,
        j = span(0.82, 1.18);
      pos.set(lot.x + x * co + z * si, y, lot.z - x * si + z * co);
      mtx.compose(pos, quat.setFromEuler(eul.set(tilt, turn, 0)), scl.set(sx, sy, sz));
      b.m.push(...mtx.elements);
      b.c.push(c[0] * j, c[1] * j, c[2] * j);
    };

    const roof = 0.08 + lot.h,
      deck = span(0.0006, 0.0022),
      top = roof + deck;
    put(boxes, 0, roof, 0, 0.0122, deck, 0.0122, metal(0.22));

    // Quadrant (+,+): stepped spire cluster with a maintenance strobe on the tallest tip.
    const mast = span(0.012, 0.026),
      count = 1 + Math.floor(rnd() * 3);
    put(drums, Q, top, Q, 0.0028, span(0.0007, 0.0014), 0.0028, metal(0.3));
    for (let k = 0; k < count; k++) {
      const d = k === 0 ? span(0.0013, 0.0018) : span(0.0006, 0.0009);
      const ox = k === 0 ? 0 : k === 1 ? 0.0017 : -0.0015,
        oz = k === 0 ? 0 : k === 1 ? -0.0015 : 0.0017;
      put(spires, Q + ox, top, Q + oz, d, k === 0 ? mast : mast * span(0.3, 0.65), d, metal(0.5));
    }
    put(glows, Q, top + mast, Q, 0.0012, 0.0012, 0.0012, rnd() < 0.72 ? FLASH : EMBER);
    glowPhase.push(rnd());
    glowRate.push(span(0.35, 0.6));

    // Quadrant (-,+): tracking dish. put() leaves its world pivot in pos for the animation record.
    const radius = span(0.0014, 0.0025),
      stem = span(0.0024, 0.005);
    put(drums, -Q, top, Q, 0.0008, stem, 0.0008, metal(0.2));
    put(dishes, -Q, top + stem, Q, radius, radius, radius, rnd() < 0.7 ? SILVER : ICE);
    dishData.push(
      pos.x,
      pos.y,
      pos.z,
      radius,
      span(0.35, 0.85),
      span(0, Math.PI * 2),
      span(0, Math.PI * 2),
      span(0.12, 0.32),
    );

    // Quadrant (-,-): bank of HVAC cabinets, the first one carrying a fan cowl.
    const units = 2 + Math.floor(rnd() * 2),
      pitch = 0.005 / units,
      w = pitch * 0.78;
    for (let k = 0; k < units; k++) {
      const x = -Q - 0.0025 + (k + 0.5) * pitch,
        tall = span(0.0012, 0.0036);
      put(boxes, x, top, -Q, w, tall, span(0.0026, 0.0046), metal(0.28));
      if (k === 0) put(drums, x, top + tall, -Q, w * 0.85, 0.0006, w * 0.85, metal(0.1));
    }

    // Quadrant (+,-): service hatch hinged on its rear edge, and a gilded lamp in the outer corner.
    const open = rnd() < 0.6 ? 0.03 : span(0.4, 0.9),
      hx = Q - 0.0005,
      hz = -Q + 0.0005;
    put(boxes, hx, top, hz, 0.0024, 0.0009, 0.0024, metal(0.12));
    put(
      boxes,
      hx,
      top + 0.0009 + 0.0012 * Math.sin(open),
      hz - 0.0012 + 0.0012 * Math.cos(open),
      0.0024,
      0.0003,
      0.0024,
      metal(0.65),
      -open,
    );
    const post = span(0.003, 0.0045);
    put(drums, Q + 0.0018, top, -Q - 0.0018, 0.0005, post, 0.0005, BRONZE);
    put(glows, Q + 0.0018, top + post, -Q - 0.0018, 0.0009, 0.0009, 0.0009, GILT);
    glowPhase.push(0);
    glowRate.push(0); // rate 0 marks a steady lamp

    // Perimeter: a railed walkway, or a pair of blast screens.
    if (rnd() < 0.62) {
      const tone = metal(0.6);
      put(rails, 0, top + 0.0022, 0, 0.0084, 0.0084, 0.0084, tone);
      for (let k = 0; k < 4; k++) {
        put(boxes, k & 1 ? 0.0058 : -0.0058, top, k & 2 ? 0.0058 : -0.0058, 0.0004, 0.0022, 0.0004, tone);
      }
    } else
      for (const side of [-1, 1]) {
        put(boxes, side * 0.0058, top, 0, 0.0005, span(0.0016, 0.0042), span(0.005, 0.0085), metal(0.3));
      }
  }

  const root = new T.Group();
  root.name = 'crowns';
  const bake = (name: string, b: Batch, geo: T.BufferGeometry, mat: T.Material): T.InstancedMesh => {
    const mesh = new T.InstancedMesh(geo, mat, b.c.length / 3);
    mesh.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(b.m), 16);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(b.c), 3);
    mesh.name = name;
    mesh.frustumCulled = false; // the colony is always framed, and dish bounds change every frame
    geo.addEventListener('dispose', () => mesh.dispose()); // frees instance buffers too
    root.add(mesh);
    return mesh;
  };
  // Partial metalness keeps parts readable under direct lights when there is no environment map.
  const hull = new T.MeshStandardMaterial({ metalness: 0.62, roughness: 0.4, flatShading: true });
  const bowl = new T.MeshStandardMaterial({ metalness: 0.55, roughness: 0.44, side: T.DoubleSide });
  const profile = (
    [
      [0, 0.6],
      [0.09, 0.56],
      [0.05, 0.04],
      [0.4, 0.06],
      [0.75, 0.2],
      [1, 0.36],
    ] as const
  ).map(([r, y]) => new T.Vector2(r, y)); // feed horn and reflector in one lathe
  bake('boxes', boxes, new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), hull);
  bake('drums', drums, new T.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0), hull);
  bake('spires', spires, new T.CylinderGeometry(0.08, 0.5, 1, 6).translate(0, 0.5, 0), hull);
  bake('rails', rails, new T.TorusGeometry(1, 0.04, 4, 4).rotateZ(Math.PI / 4).rotateX(Math.PI / 2), hull);
  const dishMesh = bake('dishes', dishes, new T.LatheGeometry(profile, 14), bowl);
  const glowMesh = bake('glows', glows, new T.OctahedronGeometry(1, 0), new T.MeshBasicMaterial());
  const glowBase = new Float32Array(glows.c),
    glowColor = glowMesh.instanceColor;
  dishMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  glowColor?.setUsage(T.DynamicDrawUsage);

  /** Pure function of its arguments. Demand drives brightness only, so it can never shift a phase. */
  const tick = (t: number, demand: number, still: boolean): void => {
    const time = still || !Number.isFinite(t) ? 0 : t,
      load = demand > 0 ? Math.min(1, demand) : 0;
    for (let i = 0, o = 0; i < dishMesh.count; i++, o += DISH_STRIDE) {
      const yaw = dishData[o + 5]! + 0.55 * Math.sin(time * dishData[o + 7]! + dishData[o + 6]!);
      pos.set(dishData[o]!, dishData[o + 1]!, dishData[o + 2]!);
      quat.setFromEuler(eul.set(dishData[o + 4]!, yaw, 0));
      dishMesh.setMatrixAt(i, mtx.compose(pos, quat, scl.setScalar(dishData[o + 3]!)));
    }
    dishMesh.instanceMatrix.needsUpdate = true;
    if (!glowColor) return;
    for (let i = 0, o = 0; i < glowMesh.count; i++, o += 3) {
      const rate = glowRate[i]!,
        cycle = time * rate + glowPhase[i]!,
        u = cycle - Math.floor(cycle);
      const d = Math.min(u, 1 - u),
        pulse = still ? 0.12 : Math.exp(-400 * d * d);
      const gain = rate === 0 ? 1.2 + 2.4 * load : 0.08 + pulse * (14 + 8 * load);
      glowColor.setXYZ(i, glowBase[o]! * gain, glowBase[o + 1]! * gain, glowBase[o + 2]! * gain);
    }
    glowColor.needsUpdate = true;
  };
  tick(0, 0, true);
  return { root, tick };
}
