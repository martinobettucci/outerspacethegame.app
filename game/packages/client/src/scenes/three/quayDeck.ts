/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/MOVEMENTS.md §32 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import * as T from 'three';
import type { WorksStage } from '@atg/shared';
import { Atelier, coat, disposeTree, paint as p, type Paint, type XYZ } from './atelier';
import { QUAY } from './quay';
import type { SeaSurface } from './sky/swell';
import { siteLamps } from './sky/siteLamps';
import { mast, cabin, pallet, pipes, steelStack } from './works/plant';
import type { Machines } from './works/stages';

/** The deck is drawn once, in plot units, around the centre of its first plot.
 * The colony uses it at full size and the plot-sized picture reduces it. */
export interface Frame { kit: Atelier; scale: number; at: XYZ; foot: number; climate: string }
interface Link { x: number; z0: number; z1: number }
const PRIMER = 0x8c4a3a, HALF = 0.5 + QUAY.rim, SEA = -0.51;
const SERVICE = HALF + QUAY.service / 2;
/** Height of the pump wheels, shared by the fixed casing and the moving part. */
export const PUMP = { x: -0.2, y: 0.118, z: SERVICE + 0.01, radius: .048 } as const;

function tools({ kit, scale: k, at: o }: Frame) {
  const at = (q: XYZ): XYZ => [o[0] + q[0] * k, o[1] + q[1] * k, o[2] + q[2] * k];
  const size = (q: XYZ): XYZ => [q[0] * k, q[1] * k, q[2] * k];
  return {
    at,
    box: (c: Paint, q: XYZ, s: XYZ, turn?: XYZ) => kit.box(c, at(q), size(s), turn),
    lamp: (c: number, q: XYZ, s: XYZ) => kit.lamp(c, at(q), size(s)),
    drum: (c: Paint, q: XYZ, r: number, h: number, top = r, sides = 10, turn?: XYZ) => kit.drum(c, at(q), r * k, h * k, top * k, sides, turn),
    beam: (c: Paint, a: XYZ, b: XYZ, r: number, tip = r) => kit.beam(c, at(a), at(b), r * k, tip * k),
    bar: (c: number, a: XYZ, b: XYZ, r: number) => kit.bar(c, at(a), at(b), r * k),
  };
}
const PILES = [-0.4, 0.4], ROWS = [-0.42, 0.4, 0.8];

/** The legs of one cell. A cold sea freezes around them, a hot one eats steel. */
function piles(f: Frame, x: number, rows: readonly number[], head: number) {
  const t = tools(f), sea = Math.max(f.foot + 0.06, SEA);
  for (const dx of PILES) for (const z of rows) {
    const u = x + dx;
    t.drum(p.slate, [u, (head + f.foot) / 2, z], 0.052, head - f.foot, 0.052);
    t.drum(p.ochre, [u, sea + 0.16, z], 0.058, 0.05);
    if (f.climate === 'cold') t.drum(0x9abdd1, [u, sea + 0.045, z], 0.1, 0.09, 0.064, 8);
    else if (f.climate === 'hot') t.drum(coat.refractory(p.terra), [u, sea + 0.05, z], 0.072, 0.2, 0.066);
    else t.drum(0x4d6a45, [u, sea + 0.05, z], 0.059, 0.09);
  }
}
/** Longitudinal and cross beams under a cell. */
function frame(f: Frame, x: number, colour: number) {
  const t = tools(f), y = (QUAY.under - 0.06) / 2;
  for (const z of [-0.5, -0.25, 0, 0.25, 0.5, 0.84]) t.box(colour, [x, y, z], [1.0, 0.07, 0.034]);
  for (const dx of [-0.48, -0.24, 0, 0.24, 0.48]) t.box(colour, [x + dx, y - 0.02, 0.16], [0.03, 0.05, 1.42]);
}
/** One plot: six concrete plates, the edge beam and the marks of its corners. */
function plates(f: Frame, x: number, count = 6) {
  const t = tools(f), y = QUAY.top - 0.03;
  for (let i = 0; i < count; i++)
    t.box(coat.concrete(i % 2 ? 0xb1aa9f : 0xa7a097), [x - 0.334 + 0.334 * (i % 3), y, i < 3 ? -0.25 : 0.25], [0.328, 0.06, 0.494]);
}
function strip(f: Frame, x: number) {
  const t = tools(f);
  t.box(p.carbon, [x, QUAY.top - 0.035, SERVICE], [1.0, 0.05, QUAY.service]);
  for (let i = 0; i < 12; i++) t.box(p.steel, [x - 0.459 + i * 0.0835, QUAY.top - 0.006, SERVICE], [0.02, 0.012, QUAY.service - 0.03]);
}
function edges(f: Frame, first: number, last: number) {
  const t = tools(f), long = last - first + 1 + 2 * QUAY.rim, mid = (first + last) / 2;
  const sea = HALF + QUAY.service;
  for (const z of [-HALF + 0.022, HALF - 0.022]) {
    t.box(p.slate, [mid, -0.055, z], [long, 0.09, 0.044]);
    t.box(p.ochre, [mid, QUAY.top - 0.004, z], [long - 0.03, 0.008, 0.012]);
  }
  for (const [x, s] of [[first - HALF + 0.022, -1], [last + HALF - 0.022, 1]] as const) {
    t.box(p.slate, [x, -0.055, (sea - HALF) / 2], [0.044, 0.09, sea + HALF]);
    for (let i = 0; i < 6; i++) t.box(i % 2 ? p.pearl : p.ochre, [x + s * 0.023, -0.055, -0.44 + i * 0.176], [0.006, 0.034, 0.088]);
  }
  t.box(p.slate, [mid, -0.055, sea - 0.018], [long, 0.09, 0.036]);
  // Handrail on the sea side only: nothing stands between the eye and a plot.
  const posts = Math.round(long / 0.2);
  for (let i = 0; i <= posts; i++) {
    const x = first - HALF + 0.02 + ((long - 0.04) * i) / posts;
    t.bar(p.frost, [x, QUAY.top, sea - 0.012], [x, 0.075, sea - 0.012], 0.005);
  }
  for (const y of [0.042, 0.075]) t.bar(p.ochre, [first - HALF + 0.02, y, sea - 0.012], [last + HALF - 0.02, y, sea - 0.012], 0.0045);
  for (let i = 0; i <= last - first; i++) for (const dx of [-0.34, 0.34]) {
    // Tyre-black fenders, where a launch may lie.
    t.drum(p.joint, [first + i + dx, -0.12, sea + 0.012], 0.026, 0.17, 0.026, 8);
    t.lamp(p.amber, [first + i + dx, -0.04, sea + 0.002], [0.09, 0.014, 0.006]);
    t.lamp(p.ice, [first + i + dx, QUAY.top + 0.002, HALF - 0.05], [0.05, 0.006, 0.014]);
  }
}
/** Pump casing, its rising main and the cell cabinet of one plot. */
function plant(f: Frame, x: number) {
  const t = tools(f), z = SERVICE + 0.01, u = x + PUMP.x;
  t.box(p.steel, [u, 0.022, z], [0.24, 0.052, 0.15]);
  t.box(p.cobalt, [u - .09, 0.082, z], [.054, .076, .1]);
  for (const s of [-1, 1]) t.box(p.slate, [u,.075,z + s * .044], [.024,.086,.016]);
  t.drum(p.pearl, [u + 0.092, 0.095, z], 0.034, 0.1, 0.034, 12);
  t.beam(p.brass, [u + 0.092, 0.13, z], [u + 0.092, 0.13, HALF - 0.02], 0.014);
  t.beam(p.frost, [u + 0.092, 0.05, z + 0.03], [u + 0.092, -0.3, z + 0.06], 0.02);
  t.lamp(p.lime, [u - .09, 0.1, z + 0.053], [0.04, 0.012, 0.005]);
  t.box(p.pearl, [x + 0.24, 0.085, z], [0.27, 0.17, 0.12]);
  t.box(p.slate, [x + 0.24, 0.176, z], [0.29, 0.014, 0.14]);
  for (const dx of [-0.085, 0, 0.085]) {
    t.box(p.carbon, [x + 0.24 + dx, 0.08, z + 0.062], [0.07, 0.12, 0.006]);
    t.lamp(p.blue, [x + 0.24 + dx, 0.125, z + 0.067], [0.044, 0.012, 0.004]);
  }
  if (f.climate === 'hot') for (const s of [-1, 1]) {
    t.bar(p.steel, [x + 0.24 + s * 0.13, 0.17, z], [x + 0.24 + s * 0.13, 0.245, z], 0.006);
    if (s > 0) t.box(p.frost, [x + 0.24, 0.247, z], [0.33, 0.008, 0.17], [0.12, 0, 0]);
  } else if (f.climate === 'cold') t.box(p.pearl, [x + 0.24, 0.192, z], [0.27, 0.02, 0.13]);
}
/** The control cabin, over the first pile of the strip. */
function controlCabin(f: Frame, x: number) {
  const t = tools(f), u = x - 0.43, z = SERVICE;
  t.box(p.pearl, [u, 0.098, z], [0.14, 0.2, 0.2]);
  for (const s of [-1, 1]) t.box(p.glass, [u, 0.142, z + s * 0.102], [0.104, 0.066, 0.006]);
  t.box(p.glass, [u - 0.072, 0.142, z], [0.006, 0.066, 0.15]);
  t.lamp(p.amber, [u + 0.02, 0.098, z + 0.103], [0.04, 0.012, 0.004]);
  t.box(p.ochre, [u, 0.205, z], [0.17, 0.014, 0.23]);
  t.bar(p.frost, [u, 0.21, z], [u, 0.33, z], 0.006);
}
/** The masts of the two navigation lights. The lights are separate parts. */
export const navLights = (last: number) => [
  { x: -HALF + 0.05, y: 0.33, z: HALF + QUAY.service - 0.06, colour: p.red },
  { x: last + HALF - 0.05, y: 0.33, z: HALF + QUAY.service - 0.06, colour: p.lime },
];
function masts(f: Frame, last: number) {
  const t = tools(f);
  for (const { x, y, z } of navLights(last)) {
    t.box(p.slate, [x, 0.012, z], [0.05, 0.03, 0.05]);
    t.beam(p.frost, [x, 0.02, z], [x, y - 0.02, z], 0.012, 0.007);
    t.box(p.carbon, [x, y - 0.018, z], [0.036, 0.01, 0.036]);
  }
}
function bridge(f: Frame, x: number, z0: number, z1: number, half = false) {
  const t = tools(f), mid = (z0 + z1) / 2, long = z1 - z0 + 0.06, w = QUAY.bridge / 2;
  for (const s of [-1, 1]) t.box(half ? PRIMER : p.slate, [x + s * (w - 0.02), -0.045, mid], [0.034, 0.07, long]);
  const panels = 5;
  for (let i = 0; i < panels; i++) {
    const z = z0 + ((i + 0.5) * (z1 - z0)) / panels;
    if (half && i > 2) { t.box(PRIMER, [x, -0.04, z], [QUAY.bridge - 0.05, 0.03, 0.02]); continue; }
    t.box(coat.concrete(0xb1aa9f), [x, -0.016, z], [QUAY.bridge - 0.02, 0.03, (z1 - z0) / panels - 0.006]);
  }
  if (half) return;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) {
      const z = z0 + (i * (z1 - z0)) / 4;
      t.bar(p.frost, [x + s * w, -0.02, z], [x + s * w, 0.08, z], 0.006);
    }
    t.bar(p.ochre, [x + s * w, 0.08, z0], [x + s * w, 0.08, z1], 0.006);
    t.lamp(p.amber, [x + s * (w - 0.012), 0.004, mid], [0.008, 0.008, 0.16]);
  }
}

/** Everything of the finished deck that never moves. */
export function layDeck(f: Frame, cells: number, link: Link | null) {
  const last = cells - 1;
  for (let i = 0; i < cells; i++) {
    f.kit.as('footing', () => piles(f, i, ROWS, -0.09));
    f.kit.as('member', () => frame(f, i, p.steel));
    f.kit.as('deck', () => { plates(f, i); strip(f, i); });
    f.kit.as('plant', () => plant(f, i));
  }
  if (link) f.kit.as('deck', () => bridge(f, link.x, link.z0, link.z1));
  f.kit.as('sheet', () => edges(f, 0, last));
  f.kit.as('plant', () => { controlCabin(f, 0); masts(f, last); });
}

/** Floating rig that drives the first piles. Its hull rides over the highest
 * wave and under the deck to come. */
function barge(f: Frame, x: number) {
  const t = tools(f), y = SEA + 0.05, z = 0.22;
  t.box(PRIMER, [x, y, z], [0.62, 0.12, 0.42]);
  t.box(p.carbon, [x, y + 0.066, z], [0.58, 0.014, 0.38]);
  t.box(p.pearl, [x - 0.2, y + 0.14, z - 0.08], [0.13, 0.14, 0.14]);
  t.box(p.glass, [x - 0.133, y + 0.165, z - 0.08], [0.006, 0.05, 0.1]);
  for (const s of [-1, 1]) t.bar(0xd69a2b, [x + 0.21, y + 0.07, z + s * 0.05], [x + 0.29, 0.52, z + s * 0.028], 0.012);
  for (let i = 0; i < 5; i++) t.bar(0xd69a2b, [x + 0.22 + i * 0.014, y + 0.18 + i * 0.16, z - 0.045], [x + 0.234 + i * 0.014, y + 0.34 + i * 0.14, z + 0.04], 0.007);
  t.box(p.slate, [x + 0.3, 0.34, z], [0.07, 0.16, 0.07]);
}

export type DeckWorks = { cell: number; stage: Exclude<WorksStage, 'finished'>; demolishing: boolean };
/** The cell under works beside the finished ones. Each stage keeps what the one
 * before has laid, so a dismantling reads the same pages backwards. */
function layWorks(f: Frame, { cell: x, stage, demolishing }: DeckWorks, link: Link): Machines {
  const machines: Machines = { crane: null, digger: null };
  if (stage === 'grounds') {
    piles(f, x, demolishing ? ROWS.slice(0, 1) : [-0.42, 0.8], 0.05);
    barge(f, x);
    return machines;
  }
  const t = tools(f);
  piles(f, x, ROWS, -0.09);
  frame(f, x, stage === 'semi' ? p.steel : PRIMER);
  if (x === 0) bridge(f, link.x, link.z0, link.z1, stage === 'structure');
  const top = 1.02, at = { x: x + 0.41, z: -0.41 };
  t.box(p.slate, [at.x, -0.0375, at.z], [0.13, 0.075, 0.13]);
  mast(f.kit, at.x, 0, at.z, top);
  if (stage === 'semi') {
    plates(f, x, 4);
    strip(f, x);
    cabin(f.kit, x - 0.3, QUAY.top, SERVICE, 0);
    pallet(f.kit, x - 0.08, QUAY.top, SERVICE, 0, p.pearl);
    pipes(f.kit, x + 0.18, QUAY.top, SERVICE, 0);
  } else {
    plates(f, x, 1);
    cabin(f.kit, x - 0.36, QUAY.top, -0.34, 0);
    steelStack(f.kit, x - 0.36, QUAY.top, -0.17, 0);
  }
  const reach = 0.72, yaw = Math.PI * 1.25;
  machines.crane = { x: at.x, z: at.z, y: top, yaw, reach,
    pick: { yaw: Math.PI, out: 0.62, top: QUAY.top },
    place: { yaw: Math.PI * 1.45, out: 0.6, top: stage === 'semi' ? QUAY.top : -0.075 } };
  return machines;
}

export interface QuayPlan {
  /** Finished cells. */
  plots: number;
  works: DeckWorks | null;
  climate: string;
  /** In an inspection the piles end on the rear pad. */
  foot?: number;
  /** Bridge, from the centre of the first plot. */
  link: Link;
}
type Hold = { still: boolean; shaft?: number; night: number; /** 1 with power, 0 in a cut. */ power: number; sea?: SeaSurface };

/** The same rim, hub and spokes on the shore and at the back of the open site. */
export function pumpWheel(w: Atelier, [x,y,z]: XYZ, k: number) {
  w.hoop(p.ochre, [x,y,z], PUMP.radius*k, .008*k, [0,0,0]);
  for (let i = 0; i < 3; i++)
    w.box(p.steel, [x,y,z], [PUMP.radius*2*k,.012*k,.008*k], [0,0,i*Math.PI/3]);
  w.beam(p.brass, [x,y,z-.036*k], [x,y,z+.036*k], .011*k);
  w.box(p.terra, [x+PUMP.radius*.72*k,y,z+.012*k], [.018*k,.018*k,.012*k]);
}

/** The structure on the shore, with its own moving parts: pump wheels, two
 * navigation lights and the buoys that mark the water of the deck. */
export function quayDeck({ plots, works, climate, link, foot = -1.5 }: QuayPlan) {
  const group = new T.Group();
  group.name = 'artificial-land';
  const kit = new Atelier(12, 3.55, climate);
  const f: Frame = { kit, scale: 1, at: [0, 0, 0], foot, climate };
  if (plots) layDeck(f, plots, link);
  const machines = works ? layWorks(f, works, link) : null;
  const deck = kit.finish('deck');
  group.add(deck);
  if (machines) group.userData.machines = machines;
  const cells = plots + (works ? 1 : 0), sea = HALF + QUAY.service;

  const wheels: T.Object3D[] = [];
  if (plots) {
    const w = new Atelier(12, 3.55, climate);
    pumpWheel(w,[0,0,0],1);
    const wheel = w.finish('pump-wheel');
    for (let i = 0; i < plots; i++) {
      const part = i ? wheel.clone() : wheel;
      part.position.set(i + PUMP.x, PUMP.y, PUMP.z);
      wheels.push(part);
      group.add(part);
    }
  }
  const bulbs: { material: T.MeshBasicMaterial; colour: T.Color; phase: number }[] = [];
  const bulb = (parent: T.Object3D, colour: number, at: XYZ, radius: number, phase: number) => {
    const material = new T.MeshBasicMaterial({ color: 0, toneMapped: false });
    const mesh = new T.Mesh(new T.SphereGeometry(radius, 10, 6), material);
    mesh.position.set(...at);
    parent.add(mesh);
    bulbs.push({ material, colour: new T.Color(colour), phase });
  };
  if (plots) navLights(plots - 1).forEach(({ x, y, z, colour }, i) => bulb(group, colour, [x, y, z], 0.024, i * 1.5));
  const buoys: { root: T.Group; x: number; z: number }[] = [];
  for (const [i, [x, z]] of ([[-HALF - 0.16, sea + 0.14], [cells - 1 + HALF + 0.16, sea + 0.14]] as const).entries()) {
    const b = new Atelier(12, 3.55, climate);
    b.drum(i ? 0x2c7a45 : p.terra, [0, 0.01, 0], 0.06, 0.075, 0.05, 12);
    b.drum(p.carbon, [0, -0.045, 0], 0.036, 0.05, 0.056, 12);
    for (let k = 0; k < 3; k++) {
      const q = (k * Math.PI * 2) / 3;
      b.bar(p.frost, [0.038 * Math.cos(q), 0.04, 0.038 * Math.sin(q)], [0.01 * Math.cos(q), 0.135, 0.01 * Math.sin(q)], 0.004);
    }
    const root = b.finish('buoy');
    root.position.set(x, SEA, z);
    bulb(root, i ? p.lime : p.red, [0, 0.146, 0], 0.014, 0.8 + i * 1.5);
    buoys.push({ root, x, z });
    group.add(root);
  }
  const lamps = siteLamps(deck, true);
  // A site has no power line of its own yet. Its lights belong to the works.
  let turned = 0, last: number | undefined;
  return {
    group,
    deck,
    buoys: buoys.map(({ root }) => root),
    tick(seconds: number, { still, night, power, shaft, sea }: Hold) {
      const dt = last === undefined ? 0 : Math.min(0.2, Math.max(0, seconds - last));
      last = seconds;
      if (shaft !== undefined) turned = 2.1 * shaft;
      else if (!still) turned += dt * power * 2.1;
      for (const [i, wheel] of wheels.entries()) wheel.rotation.z = -(turned + i * 0.9);
      lamps(night, power);
      for (const { material, colour, phase } of bulbs) {
        // One flash in three seconds. A calm picture keeps a steady light.
        const beat = still ? 0.55 : ((seconds + phase) % 3) < 0.45 ? 1 : 0.12;
        material.color.copy(colour).multiplyScalar(power * beat * (0.75 + 0.75 * night));
      }
      const { x: ox, z: oz } = group.position;
      for (const { root, x, z } of buoys) {
        const at = (dx: number, dz: number) => sea?.height(ox + x + dx, oz + z + dz) ?? 0;
        const y = at(0, 0);
        root.position.y = SEA + y;
        root.rotation.set(Math.atan2(at(0, 0.06) - y, 0.06) * 0.7, 0, -Math.atan2(at(0.06, 0) - y, 0.06) * 0.7);
      }
    },
    dispose() { disposeTree(group); },
  };
}
export type QuayDeck = ReturnType<typeof quayDeck>;
