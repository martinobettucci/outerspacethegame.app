/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** The furniture of study, and the instruments that levels two and three add. */
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { lamp, shadeless, stand } from './machines';
import type { Matter } from './matter';
import { COLD, COMPARE, DRAWING, INDEX, MONOLITHS, POLISH, SAMPLES, SEAT, TABLE, TOWER } from './researchPlan';
import { STAND_TOP } from './storeCrew';
import { Pieces, shine, tone } from './workshopLooks';

const WOOD = 0x8d6a45, PAPER = 0xe9e5d8, INKED = 0x2f4f73, BLUE = 0x59deff, TEAL = 0x5fe0cf, TAU = Math.PI * 2;

/** A long arm over a desk, and the place of its lamp. The lamps burn for the share of the service. */
export const deskLamps = (level: number): V3[] => [[SEAT.x[0] + 0.66, 1.62, SEAT.z - 0.38], [DRAWING.x, 1.96, DRAWING.z - 0.06], [POLISH.x, 1.72, POLISH.z - 0.02], ...(level > 2 ? [[COMPARE.x, 2.42, COMPARE.z - 0.02] as V3] : [])];
export function lampHeads(m: Matter, root: T.Group, level: number) {
  const all = deskLamps(level), lit = new Pieces(m, root, 'Desk lights', all.length, (k) => k.rod('lamp', shine(tone.amber, 5), [0, -0.012, 0], [0, 0, 0], 0.13, 0.13, 24));
  let shown = -1;
  return (count: number) => { if (count === shown) return false; shown = count; lit.set((i, p) => { const [x, y, z] = all[i]!; p.set(x, y - 0.002, z); return i < count; }); return true; };
}
function gooseneck(k: Kit, foot: V3, [x, y, z]: V3) {
  k.rod('machine', tone.carbon, foot, [foot[0], foot[1] + 0.03, foot[2]], 0.12, 0.1, 20); k.hose('steel', tone.brass, [[foot[0], foot[1] + 0.03, foot[2]], [foot[0], y - 0.05, foot[2]], [(foot[0] + x) / 2, y + 0.26, (foot[2] + z) / 2], [x, y + 0.13, z]], 0.017, 16, 8);
  k.rod('paint', tone.carbon, [x, y, z], [x, y + 0.14, z], 0.17, 0.05, 24);
}

/** The large sheet that two people talk over: the outline of this building, never a technology. */
export function drawingTable(k: Kit) {
  const { x, z, width: w, depth: d, top } = DRAWING;
  k.part('drawing table', () => k.at([x, 0, z], 0, (a) => {
    for (const s of [-1, 1]) { a.box('steel', tone.brass, [s * (w / 2 - 0.24), 0.03, 0], [0.1, 0.06, d - 0.2], { bevel: 0.012 }); a.box('paint', tone.carbon, [s * (w / 2 - 0.24), (top - 0.06) / 2 + 0.03, 0], [0.09, top - 0.12, 0.3], { bevel: 0.02 }); }
    a.box('concrete', WOOD, [0, top - 0.03, 0], [w, 0.06, d], { bevel: 0.015 }); a.box('panel', PAPER, [0, top + 0.004, 0.04], [1.36, 0.008, 0.84], { bevel: 0 });
    // The crescent from above, and the pyramid from the front.
    for (let i = -5; i < 5; i++) { const p = (j: number): V3 => [-0.32 + Math.sin(j * 0.3) * 0.26, top + 0.009, 0.08 - Math.cos(j * 0.3) * 0.26]; a.rod('paint', INKED, p(i), p(i + 1), 0.006, 0.006, 5); }
    for (const s of [-1, 1]) a.rod('paint', INKED, [0.34, top + 0.009, 0.3], [0.34 + s * 0.2, top + 0.009, -0.2], 0.006, 0.006, 5);
    for (const [y, l] of [[-0.2, 0.2], [-0.04, 0.136], [0.12, 0.072]] as const) a.rod('paint', INKED, [0.34 - l, top + 0.009, y], [0.34 + l, top + 0.009, y], 0.006, 0.006, 5);
    for (const [u, v, r] of [[-0.6, -0.44, 0.032], [0.05, -0.46, 0.026]] as const) a.rod('panel', PAPER, [u, top + r, v], [u + 0.5, top + r, v], r, r, 14);
    a.box('steel', tone.brass, [0.8, top + 0.02, 0.28], [0.16, 0.04, 0.1], { bevel: 0.01 });
    gooseneck(a, [0, top, -d / 2 + 0.09], [0, deskLamps(1)[1]![1], -0.06]);
  }));
}
/** Two soft seats that look at the hall, a low table with a lamp and books between them. */
export function readingSeats(k: Kit) {
  SEAT.x.forEach((x, i) => k.part('seat', () => k.at([x, 0, SEAT.z], 0, (a) => {
    const h = SEAT.height, cloth = i ? 0x4f6f86 : 0x9a6a4a;
    a.box('cloth', cloth, [0, h - 0.05, -0.035], [0.54, 0.1, 0.45], { bevel: 0.035 }); a.box('concrete', WOOD, [0, h - 0.13, -0.05], [0.6, 0.06, 0.44], { bevel: 0.02 });
    for (const s of [-1, 1]) for (const d of [-1, 1]) a.rod('steel', tone.brass, [s * 0.25, 0, -0.05 + d * 0.18], [s * 0.25, h - 0.16, -0.05 + d * 0.18], 0.018, 0.024, 10);
    a.box('cloth', cloth, [0, 0.8, -0.37], [0.54, 0.6, 0.08], { rot: [-0.14, 0, 0], bevel: 0.035 }); a.box('concrete', WOOD, [0, 0.77, -0.44], [0.6, 0.7, 0.05], { rot: [-0.14, 0, 0], bevel: 0.02 });
  })));
  const x = SEAT.x[0] + 0.66, z = SEAT.z - 0.34;
  k.part('book table', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.03, z], 0.18, 0.16, 24); k.rod('steel', tone.brass, [x, 0.03, z], [x, 0.5, z], 0.025, 0.025, 12); k.rod('concrete', WOOD, [x, 0.5, z], [x, 0.54, z], 0.25, 0.25, 32);
    [0x7c3b2e, 0x355a6e, 0xb9a06a].forEach((c, i) => k.box('cloth', c, [x + 0.05, 0.56 + i * 0.045, z + 0.09], [0.22 - i * 0.02, 0.042, 0.16], { rot: [0, i * 0.3, 0], bevel: 0.006 }));
    k.rod('steel', tone.brass, [x - 0.13, 0.54, z - 0.16], [x - 0.13, 1.7, z - 0.16], 0.016, 0.016, 10); k.rod('steel', tone.brass, [x - 0.13, 1.7, z - 0.16], [x, 1.77, z - 0.04], 0.016, 0.016, 10); k.rod('paint', tone.carbon, [x, 1.62, z - 0.04], [x, 1.78, z - 0.04], 0.17, 0.06, 24);
  });
}
/** One lens lies in its cradle under the cloth. Three others wait on their edge behind it. */
export function lensBench(k: Kit) {
  const { x, z, width: w, depth: d, top } = POLISH;
  k.part('lens bench', () => k.at([x, 0, z], 0, (a) => {
    for (const s of [-1, 1]) a.box('panel', tone.pearl, [s * (w / 2 - 0.26), (top - 0.06) / 2, -0.03], [0.44, top - 0.06, d - 0.16], { bevel: 0.03 });
    a.box('concrete', WOOD, [0, top - 0.03, 0], [w, 0.06, d], { bevel: 0.015 });
    a.rod('steel', tone.brass, [0, top, 0.02], [0, top + 0.03, 0.02], 0.31, 0.31, 40); a.rod('panel', 0xbfe2ec, [0, top + 0.03, 0.02], [0, top + 0.056, 0.02], 0.29, 0.27, 40);
    for (const [u, r] of [[-0.6, 0.17], [0.58, 0.2]] as const) { a.box('paint', tone.carbon, [u, top + 0.03, -0.16], [r * 1.3, 0.06, 0.14], { bevel: 0.01 }); a.add('steel', tone.brass, new T.TorusGeometry(r, 0.02, 8, 36).translate(u, top + 0.06 + r, -0.16)); a.rod('panel', 0xbfe2ec, [u, top + 0.06 + r, -0.175], [u, top + 0.06 + r, -0.145], r - 0.015, r - 0.015, 36); }
    gooseneck(a, [0, top, -d / 2 + 0.09], [0, deskLamps(1)[2]![1], -0.02]);
  }));
}
export function sampleStands(k: Kit) { for (const s of SAMPLES) k.part('case stand', () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))); }

const drawerY = (row: number) => TOWER.foot + TOWER.pitch * (row + 0.5);
/** Level two: the towers of drawers. One drawer of each is a hole in the front: its body moves. */
export function towers(k: Kit, on: number) {
  const { z, width: w, depth: d, height: h, rows, pitch, foot, drawer } = TOWER, half = (w - 0.16) / 2;
  for (const x of TOWER.x) k.part('archive tower', () => k.at([x, 0, z], 0, (a) => {
    a.box('machine', tone.carbon, [0, foot / 2, 0], [w, foot, d], { bevel: 0.03 }); a.box('steel', tone.brass, [0, h + 0.03, 0], [w + 0.06, 0.08, d + 0.06], { bevel: 0.015 }); a.box('panel', tone.pearl, [0, (h + foot) / 2, -d / 2 + 0.04], [w, h - foot, 0.08], { bevel: 0.01 });
    for (const s of [-1, 0, 1]) a.box('panel', tone.pearl, [s * (w / 2 - 0.04), (h + foot) / 2, 0.04], [0.08, h - foot, d - 0.08], { bevel: 0.012 });
    for (let i = 0; i <= rows; i++) a.box('paint', 0x5b666e, [0, foot + pitch * i + (i ? -0.015 : 0.015) * (i === rows ? 1 : 0) + (i === 0 ? 0.015 : 0), 0.03], [w - 0.1, 0.03, d - 0.1], { bevel: 0.006 });
    for (let i = 0; i < rows; i++) for (const s of [-1, 1]) {
      if (i === drawer.row && s === 1) continue;
      const u = (s * half) / 2, y = drawerY(i);
      a.box('panel', (i + s) % 3 ? 0xc6c3ba : 0xa9b0b2, [u, y, d / 2 - 0.045], [half - 0.1, pitch - 0.09, 0.05], { bevel: 0.012 }); a.box('steel', tone.brass, [u, y - 0.1, d / 2 + 0.005], [0.24, 0.035, 0.03], { bevel: 0.006 }); lamp(a, tone.ice, 0.1 + 0.9 * on, [u, y + 0.16, d / 2 - 0.017], [0.3, 0.03, 0.008], 'gauge');
    }
  }));
}
/** The drawers that slide: files on edge between two brass sides. */
export function slidingDrawers(m: Matter, root: T.Group, on: number) {
  const { x: X, z, width: w, depth: d, pitch, drawer } = TOWER, half = (w - 0.16) / 2, wide = half - 0.1, y = drawerY(drawer.row);
  const all = X.map((x) => {
    const k = new Kit();
    k.part('file drawer', () => {
      k.box('panel', 0xc6c3ba, [0, 0, d / 2 - 0.045], [wide, pitch - 0.09, 0.05], { bevel: 0.012 }); k.box('steel', tone.brass, [0, -0.1, d / 2 + 0.005], [0.24, 0.035, 0.03], { bevel: 0.006 }); lamp(k, tone.ice, 0.1 + 1.6 * on, [0, 0.16, d / 2 - 0.017], [0.3, 0.03, 0.008], 'gauge');
      k.box('paint', 0x5b666e, [0, -pitch / 2 + 0.07, -0.03], [wide - 0.02, 0.03, d - 0.24], { bevel: 0.006 }); for (const s of [-1, 1]) k.box('steel', tone.brass, [s * (wide / 2 - 0.02), -0.14, -0.03], [0.02, 0.28, d - 0.24], { bevel: 0.005 });
      for (let i = 0; i < 9; i++) k.box('cloth', [0x7c3b2e, 0x355a6e, 0xb9a06a, 0x5d6b45][i % 4]!, [0, -0.09, -0.38 + i * 0.085], [wide - 0.1, 0.34 + (i % 3) * 0.02, 0.05], { bevel: 0.006 });
    });
    const o = shadeless(m.mesh(k, 'File drawer'));
    o.position.set(x + half / 2, y, z); root.add(o);
    return o;
  });
  return (out: (i: number) => number) => all.map((o, i) => (o.position.z = z + drawer.travel * out(i)));
}
/** Two cold stores: frost cubes on three rings, round a column of teal light. */
export function coldStores(k: Kit, on: number) {
  const { z, radius: r, height: h } = COLD;
  for (const x of COLD.x) k.part('cold store', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.42, z], r + 0.1, r + 0.02, 40); k.rod('steel', tone.brass, [x, 0.42, z], [x, 0.48, z], r, r, 40); k.rod('glass', 0xbfe5ef, [x, 0.48, z], [x, h - 0.4, z], r - 0.06, r - 0.06, 40, false);
    k.rod('panel', tone.pearl, [x, h - 0.4, z], [x, h - 0.18, z], r, r - 0.06, 40); k.rod('steel', tone.brass, [x, h - 0.18, z], [x, h, z], 0.32, 0.14, 28);
    k.rod('gauge', shine(TEAL, 0.12 + 1.5 * on), [x, 0.48, z], [x, h - 0.4, z], 0.1, 0.1, 20);
    [0.86, 1.42, 1.98].forEach((y, row) => { k.rod('panel', 0xdfe8ea, [x, y - 0.03, z], [x, y, z], r - 0.16, r - 0.16, 36); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + row * 0.4; k.box('panel', i % 3 ? 0xcfe6ec : 0x8fc9c0, [x + Math.sin(a) * 0.42, y + 0.11, z + Math.cos(a) * 0.42], [0.17, 0.22, 0.17], { rot: [0, a, 0], bevel: 0.02 }); } });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; k.rod('steel', tone.brass, [x + Math.sin(a) * (r - 0.03), 0.48, z + Math.cos(a) * (r - 0.03)], [x + Math.sin(a) * (r - 0.03), h - 0.4, z + Math.cos(a) * (r - 0.03)], 0.02, 0.02, 8); }
  });
}
/** Level three: five dark monoliths with a slit of amber, and the desk where three heads are compared. */
export function monoliths(k: Kit, on: number) {
  for (const { x, z, height: h } of MONOLITHS) k.part('monolith', () => {
    k.box('steel', tone.brass, [x, 0.09, z], [0.86, 0.18, 1], { bevel: 0.02 }); k.box('paint', 0x20262b, [x, h / 2 + 0.09, z], [0.72, h - 0.18, 0.86], { bevel: 0.04 });
    lamp(k, tone.amber, 0.12 + 2.6 * on, [x, h - 1.25, z + 0.434], [0.12, 1.5, 0.012]); for (let i = 0; i < 4; i++) k.box('panel', 0x39424a, [x, 0.9 + i * 0.62, z + 0.436], [0.5, 0.42, 0.02], { bevel: 0.008 });
  });
}
/** The four samples again, flat, as the heads see them: a hexagon, a cube and a cone. */
export function compareDesk(k: Kit, on: number) {
  const { x, z, width: w, depth: d, top, screens, radius: r } = COMPARE;
  k.part('comparison desk', () => k.at([x, 0, z], 0, (a) => {
    a.box('machine', 0x3c474f, [0, (top - 0.06) / 2, -0.04], [w - 0.24, top - 0.06, d - 0.22], { bevel: 0.05 }); a.box('steel', tone.brass, [0, 0.12, d / 2 - 0.14], [w - 0.3, 0.05, 0.02], { bevel: 0 }); a.box('paint', tone.carbon, [0, top - 0.03, 0], [w, 0.06, d], { bevel: 0.015 });
    for (let i = 0; i < 16; i++) lamp(a, i % 4 ? tone.ice : tone.amber, 0.15 + 1.2 * on, [-1.2 + i * 0.16, top + 0.002, 0.1], [0.08, 0.006, 0.05], 'gauge');
    screens.forEach((u, i) => {
      const y = top + 0.16 + r, c = i ? BLUE : tone.amber, front = -0.2;
      a.rod('steel', tone.brass, [u, top, front - 0.06], [u, y - r, front - 0.06], 0.03, 0.03, 12); a.rod('machine', tone.carbon, [u, y, front - 0.12], [u, y, front], r + 0.05, r + 0.05, 48); a.rod('steel', tone.brass, [u, y, front], [u, y, front + 0.02], r + 0.03, r + 0.03, 48); a.rod('gauge', shine(c, 0.05 + 0.16 * on), [u, y, front + 0.02], [u, y, front + 0.026], r, r, 48);
      const edge = i === 1 ? 4 : i === 2 ? 3 : 6, turn = i === 1 ? Math.PI / 4 : Math.PI / 2, at = (j: number): V3 => [u + Math.cos(turn + (j / edge) * TAU) * r * 0.56, y + Math.sin(turn + (j / edge) * TAU) * r * 0.56, front + 0.032];
      for (let j = 0; j < edge; j++) a.rod('gauge', shine(c, 0.2 + 2 * on), at(j), at(j + 1), 0.011, 0.011, 6);
    });
    gooseneck(a, [0, top, -d / 2 + 0.07], [0, deskLamps(3)[3]![1], -0.02]);
  }));
}
/** The table and its index are the widest things of the floor: the marks go round them. */
export const FLOOR_RING = { radius: TABLE.radius + 0.42, front: INDEX.z + INDEX.depth / 2 } as const;
