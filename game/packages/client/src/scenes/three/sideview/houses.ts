/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.226, 14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237 */
import type { Kit } from './kit';
import { lamp } from './machines';

/** A window of the back wall, from its corners. `open`: a gate down to the floor, with nothing in it. */
export interface Pane { x0: number; x1: number; y0: number; y1: number; open?: boolean }
/** A low house of a place in the open, cut at the front: from where to where, how deep, how high.
 * `under` and `over`: both faces of its roof. */
export interface LowHouse { from: number; to: number; back: number; front: number; under: number; over: number; wall: number }
export interface HouseLook { wall: number; frame: number; roof: number; dark: number; trim: number; light: number; on: number }
/** An end of the house: a full wall, glass on a low wall, or nothing but its posts. */
export type HouseEnd = 'wall' | 'glass' | 'open';

/** Back wall with its windows, both ends, roof, ceiling lamps, and the lit edge over the viewer.
 * All of it is one part, `house`: its pieces are let into each other. */
export function lowHouse(k: Kit, h: LowHouse, look: HouseLook, panes: readonly Pane[], ends: readonly [HouseEnd, HouseEnd]) {
  const { from, to, back, front, under, over, wall } = h, mid = (from + to) / 2, wide = to - from, z = back + wall / 2, deep = front - back, middle = (front + back) / 2;
  k.part('house', () => {
    const piece = (x0: number, x1: number, y0: number, y1: number) => { if (x1 - x0 > 0.03 && y1 - y0 > 0.03) k.box('panel', look.wall, [(x0 + x1) / 2, (y0 + y1) / 2, z], [x1 - x0, y1 - y0, wall], { bevel: 0.012 }); };
    let x = from;
    for (const p of [...panes].sort((a, b) => a.x0 - b.x0)) {
      piece(x, p.x0, 0, under); piece(p.x0, p.x1, 0, p.y0); piece(p.x0, p.x1, p.y1, under); x = p.x1;
      if (p.open) continue;
      const cx = (p.x0 + p.x1) / 2, cy = (p.y0 + p.y1) / 2, w = p.x1 - p.x0, high = p.y1 - p.y0;
      k.box('glass', 0xbfdcea, [cx, cy, z], [w, high, 0.02], { bevel: 0 });
      for (const y of [p.y0, p.y1]) k.box('steel', look.dark, [cx, y, z], [w + 0.08, 0.07, wall + 0.06], { bevel: 0.01 });
      for (let i = 0, n = Math.max(1, Math.round(w / 1.3)); i <= n; i++) k.box('steel', look.dark, [p.x0 + (i * w) / n, cy, z], [0.07, high, wall + 0.05], { bevel: 0.01 });
    }
    piece(x, to, 0, under);
    // A dark base and a rail of brass along the wall, from gate to gate.
    let start = from;
    for (const stop of [...panes.filter((p) => p.open).sort((a, b) => a.x0 - b.x0).map((p) => [p.x0, p.x1] as const), [to, to] as const]) {
      const cx = (start + stop[0]) / 2, w = stop[0] - start;
      start = stop[1];
      if (w < 0.05) continue;
      k.box('machine', look.dark, [cx, 0.14, back + wall + 0.02], [w, 0.28, 0.04], { bevel: 0.01 });
      k.box('steel', look.trim, [cx, 1.02, back + wall + 0.012], [w, 0.035, 0.025], { bevel: 0 });
    }
    ends.forEach((end, i) => {
      const at = i ? to - wall / 2 : from + wall / 2, low = end === 'wall' ? under : 0.62;
      if (end !== 'open') k.box('panel', look.frame, [at, low / 2, middle], [wall, low, deep], { bevel: 0.012 });
      if (end === 'glass') {
        k.box('glass', 0xa9cfe0, [at, (low + under) / 2, middle], [0.02, under - low, deep], { bevel: 0 });
        for (let j = 0, n = Math.round(deep / 2.4); j <= n; j++) k.box('steel', look.dark, [at, (low + under) / 2, back + 0.05 + (j * (deep - 0.1)) / n], [wall * 0.7, under - low, 0.09], { bevel: 0.012 });
        k.box('steel', look.trim, [at, low + 0.02, middle], [wall + 0.05, 0.04, deep], { bevel: 0.01 });
      }
      // The post of the cut, in the light matter of the walls: the frame of the picture that the house is.
      k.box('panel', look.frame, [at + (i ? -0.03 : 0.03), under / 2, front - 0.16], [0.3, under, 0.3], { bevel: 0.03 });
    });
    // Roof, its lighter soffit, the beams that carry it, the edge over the viewer with its lamps.
    k.box('panel', look.roof, [mid, (under + over) / 2, middle], [wide + 0.36, over - under, deep + 0.3], { bevel: 0.03 });
    k.box('panel', look.frame, [mid, under - 0.012, middle], [wide - 0.1, 0.03, deep - 0.1], { bevel: 0 });
    for (let i = 1, n = Math.max(2, Math.round(wide / 2.7)); i < n; i++) k.box('steel', look.dark, [from + (i * wide) / n, under - 0.09, middle], [0.1, 0.14, deep - 0.2], { bevel: 0.012 });
    k.box('steel', look.trim, [mid, over - 0.03, front + 0.17], [wide + 0.38, 0.05, 0.03], { bevel: 0 });
    for (let i = 0, n = Math.max(2, Math.round(wide / 2.7)); i < n; i++) {
      const cx = from + ((i + 0.5) * wide) / n;
      lamp(k, look.light, 3.2 * look.on, [cx, under - 0.05, front - 2.6], [1.3, 0.035, 0.1]); lamp(k, look.light, 2.2 * look.on, [cx, under - 0.05, back + 2.6], [1.3, 0.035, 0.1]);
      if (i % 2 === 0) lamp(k, look.light, 2.6 * look.on, [cx, (under + over) / 2 - 0.01, front + 0.165], [1.5, 0.09, 0.02]);
    }
  });
}
