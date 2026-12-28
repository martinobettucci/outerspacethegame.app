/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 */
import type { CrystalResource } from '@atg/shared';
import { paint, TAU, type XYZ } from '../atelier';
import { ease, up } from './motionPlan';
import type { ProcessPose, ProductionLine } from './stroke';

/** Every factory repeats its work over sixteen seconds of the drive. The plot
 * and the section read these same moments, so a gate, a pour or a contact
 * happens at one time in both views. */
export const cycle = 16;
export const beat = (q: { time: number }) => q.time % cycle;
/** Whole cycles plus the share of this one. A bearing never turns back at the seam. */
export const wound = (q: { time: number }, share: (t: number) => number) =>
  Math.floor(q.time / cycle) + share(beat(q));
/** Rises from `on` to `full`, holds, then falls from `off` to `end`. */
export const hold = (t: number, on: number, full: number, off: number, end: number) =>
  ease((t - on) / (full - on)) * ease((end - t) / (end - off));
export const passage = (t: number, from: number, to: number) => ease((t - from) / (to - from));

type Read<T> = (q: ProcessPose) => T;
/** A carriage on straight guides. The limits bound its whole run. */
export function slide(line: ProductionLine, name: string, low: XYZ, high: XYZ, at: Read<XYZ>, draw: () => void) {
  line.move(name, { kind: 'travel', low, high }, (joint, q) => joint.shift(...at(q)), draw);
}
/** A tool that turns about its own axis on a sliding carriage. */
export function spin(line: ProductionLine, name: string, pivot: XYZ, axis: XYZ, angle: Read<number>,
  run: { low: XYZ; high: XYZ; at: Read<XYZ> }, draw: () => void) {
  line.move(name, { kind: 'turn', pivot, axis, low: -Math.PI, high: Math.PI, slide: { low: run.low, high: run.high } },
    (joint, q) => joint.carry(pivot, axis, angle(q), ...run.at(q)), draw);
}
/** Matter that arrives, melts or lights up about one point. */
export function grow(line: ProductionLine, name: string, [x, y, z]: XYZ, share: Read<number>, draw: () => void,
  run?: { low: XYZ; high: XYZ; at: Read<XYZ> }) {
  line.move(name, { kind: 'travel', low: run?.low ?? [0, 0, 0], high: run?.high ?? [0, 0, 0] }, (joint, q) => {
    const s = share(q), [u, v, w] = run ? run.at(q) : [0, 0, 0];
    joint.transform(u + x * (1 - s), v + y * (1 - s), w + z * (1 - s), s);
  }, draw);
}
/** A small cooling fan seen from above. One coloured blade shows its pace. */
export function vane(line: ProductionLine, name: string, hub: XYZ, r: number, period: number, blades = 5) {
  const [x, y, z] = hub, a = line.kit;
  line.turn(name, hub, up, 0, TAU, q => TAU * q.time / period, () => {
    a.drum(paint.brass, hub, r * .3, .008, r * .24, 10);
    for (let i = 0; i < blades; i++) {
      const t = i * TAU / blades;
      a.box(i ? paint.frost : paint.ochre, [x + r * .62 * Math.cos(t), y, z - r * .62 * Math.sin(t)], [r * .72, .004, r * .36], [.35, t, 0]);
    }
  });
}
/** A hot length between two rolls. Only its two ends move. */
export function length(line: ProductionLine, name: string, axis: 0 | 1 | 2, from: number, size: number,
  ends: Read<readonly [number, number]>, reach: { low: XYZ; high: XYZ }, draw: () => void) {
  line.move(name, { kind: 'travel', ...reach }, (joint, q) => {
    const [a, b] = ends(q);
    joint.stretch(axis, from, Math.max(0, b - a) / size, a - from);
  }, draw);
}

/** A dose of product on its way along the outside of a pipe. The tint names it. */
export function dose(line: ProductionLine, name: string, from: XYZ, to: XYZ, radius: number, tint: number, late: number, every: number) {
  const run = [0, 1, 2].map(k => to[k]! - from[k]!) as XYZ, long = Math.hypot(...run), part = .034 / long;
  const end = from.map((v, k) => v + run[k]! * part) as XYZ, way = run.map(v => v * (1 - part)) as XYZ;
  const share = (q: { time: number }) => ((q.time + late) % every) / every;
  grow(line, name, from.map((v, k) => (v + end[k]!) / 2) as XYZ, q => q.engaged * hold(share(q), 0, .12, .88, 1), () =>
    line.kit.beam(tint, from, end, radius, radius, true, 8), {
    low: way.map(v => Math.min(0, v)) as XYZ, high: way.map(v => Math.max(0, v)) as XYZ,
    at: q => way.map(v => v * share(q)) as XYZ,
  });
}

/** Smelter. The skip climbs while the burden sinks. The cap opens once the
 * charge has settled. One heat is tapped, cast, then sent along the table. */
export const heat = {
  skip: (t: number) => passage(t, 1, 6) - passage(t, 9, 14),
  /** Load aboard the skip, before it slides to the throat. */
  aboard: (t: number) => t < 8 ? passage(t, 0.2, 0.9) : 0,
  tip: (t: number) => passage(t, 6.2, 7.6),
  sink: (t: number) => passage(t, 0, 10.5),
  bell: (t: number) => hold(t, 11, 11.6, 13.6, 14.4),
  fall: (t: number) => passage(t, 11.6, 12.8),
  gate: (t: number) => hold(t, 1, 1.8, 6.6, 7.4),
  pour: (t: number) => hold(t, 1.9, 2.6, 6, 6.5),
  /** Metal standing in the mould until the length is drawn out. */
  cast: (t: number) => passage(t, 2.6, 6.4) - passage(t, 8.4, 10.2),
  draw: (t: number) => passage(t, 8.2, 15.6),
};
export const steels = {
  steel_l: { fuel: 0x27323d, spark: 0x51677b, share: 2 / 3, heavy: false },
  steel_h: { fuel: 0x426837, spark: 0xaffc46, share: 3 / 4, heavy: true },
} as const;
export const steelOf = (recipe?: string | null) => steels[recipe === 'steel_h' ? 'steel_h' : 'steel_l'];

/** Refinery. A crystal dissolves while the columns work. The tray leaves only
 * after the filling heads have lifted. */
export const batch = {
  dip: (t: number) => hold(t, .8, 2.8, 10.6, 12.6),
  dissolved: (t: number) => t < 13 ? passage(t, 3, 10) : 1 - passage(t, 13, 14),
  tray: (t: number) => 1 - passage(t, .2, 2) + passage(t, 12, 14.2),
  fill: (t: number) => hold(t, 2.4, 3.6, 10, 11.2),
  charge: (t: number) => passage(t, 4, 9.6),
  /** Liquid held for the cells. It drains into them, then the columns refill it. */
  stock: (t: number) => 1 - .62 * passage(t, 4, 9.6) + .62 * passage(t, 10, 16),
};
export const cellsOf = (crystal: CrystalResource) => crystal === 'crystal_nox' ? 4 : 2;

/** Crystal extractor. The lift brings one crystal up. The discs work in turn,
 * each between the closing and the opening of the jaws. */
export const dig = {
  lift: (t: number) => passage(t, 0, 1.8) - passage(t, 14, 15.8),
  jaws: (t: number) => hold(t, 2, 2.6, 13.2, 13.9),
  tongue: (t: number) => hold(t, 2, 2.7, 13.2, 13.9),
  shake: (t: number) => hold(t, .2, 1, 14.6, 15.8),
  one: (t: number) => hold(t, 2.8, 4, 5.2, 6),
  two: (t: number) => hold(t, 5.6, 6.8, 8, 8.8),
  three: (t: number) => hold(t, 8.6, 9.8, 11, 11.8),
} as const;
/** The bite lasts as long as the disc stands in the cut. */
export const biting = (stroke: number) => ease((stroke - .86) / .1);

/** Fuel cells. The three cores fire in turn, the cells take their charge, then
 * the table turns by a third while every head is clear. */
export const pile = {
  press: (t: number, core: number) => hold(t, 4 * core + .1, 4 * core + .8, 4 * core + 3.2, 4 * core + 3.9),
  climb: (t: number, core: number, share: number) => hold(t, 4 * core + .9 + 1.6 * share, 4 * core + 1.1 + 1.6 * share, 4 * core + 2.9, 4 * core + 3.15),
  contact: (t: number) => hold(t, .2, .8, 11.9, 12.5),
  charge: (t: number) => passage(t, 1, 11.8),
  belt: (t: number) => passage(t, .3, 3),
  turn: (t: number) => passage(t, 12.7, 15.2),
  blade: (t: number) => hold(t, 0, .5, 12, 12.6),
} as const;

/** Workshop. The part turns by half while both tools are clear, then they
 * follow its seams. The press, the hoist and the overhead tool keep the same time. */
export const repair = {
  turn: (t: number) => (passage(t, .1, 2) + passage(t, 8.1, 10)) / 2,
  contact: (t: number) => hold(t, 2.1, 2.7, 7.4, 8) + hold(t, 10.1, 10.7, 15.4, 16),
  /** Place along the seam, from one end at -1 to the other at 1. */
  along: (t: number) => 2 * (passage(t, 2.8, 7.3) - passage(t, 10.8, 15.3)) - 1,
  ram: (t: number) => hold(t, .8, 2.4, 2.9, 3.6),
  out: (t: number) => passage(t, 3.7, 5),
  hook: (t: number) => hold(t, 5, 5.8, 6, 7) + hold(t, 9.6, 10.6, 10.9, 11.8),
  carry: (t: number) => passage(t, 7, 9.5) - passage(t, 11.9, 15),
  /** The plate follows the hook from one hand-over to the other. */
  lifted: (t: number) => passage(t, 6, 7) - passage(t, 9.6, 10.6),
} as const;

/** Facets and proportions of a crystal, with the colours of its cargo. */
export type Cut = { body: number; tip: number; sides: number; cap: number; slim: number; twist: number };
export const cuts: Record<CrystalResource, Cut> = {
  crystal_hot: { body: 0xcf301e, tip: 0xff9632, sides: 5, cap: 0.52, slim: 0.78, twist: 0.3 },
  crystal_cold: { body: 0x0577be, tip: 0x89faff, sides: 6, cap: 0.3, slim: 1.08, twist: 0 },
  crystal_temperate: { body: 0x098350, tip: 0x52ffa6, sides: 8, cap: 0.4, slim: 0.94, twist: 0.2 },
  crystal_nox: { body: 0x742ab8, tip: 0xff69fa, sides: 4, cap: 0.62, slim: 0.86, twist: 0.78 },
};
/** The crystal of an extraction or of a batch of cells. */
export function crystalOf(recipe?: string | null): CrystalResource {
  const id = recipe?.replace('extract:', '').replace('cells_from_', 'crystal_');
  return id && id in cuts ? id as CrystalResource : 'crystal_cold';
}
