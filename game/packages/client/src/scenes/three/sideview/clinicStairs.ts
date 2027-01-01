/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §38 */
/** How people go up in the clinic: two flights of steps, and the lift behind the storeys. */
import * as T from 'three';
import type { Chorus } from './chorus';
import { DECK, FLIGHT, flightHead, FLOORS, HOLE, HUB_Z, hubOf, landingsOf, LIFT, LIP, WELL } from './clinicPlan';
import { rail, shine, tone } from './clinicShell';
import { Kit } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';

/** Steps on two stringers, from the middle of the lowest edge towards +z, with a rail on each side. */
export function steps(k: Kit, { count: n, run, rise, half }: { count: number; run: number; rise: number; half: number }, on: number) {
  const a = Math.atan2(rise, run), long = Math.hypot(n * run, n * rise), post = [...new Set([0, 1, 2, 3, 4].map((i) => Math.round((i * (n - 1)) / 4)))];
  k.part('flight', () => {
    for (let i = 0; i < n; i++) { k.box('concrete', i % 2 ? tone.floor : tone.warm, [0, (i + 1) * rise - 0.02, (i + 0.5) * run], [half * 2, 0.04, run], { bevel: 0.008 }); k.box('steel', tone.brass, [0, (i + 1) * rise - 0.012, i * run + 0.004], [half * 2 - 0.02, 0.022, 0.012], { bevel: 0 }); }
    for (const s of [-1, 1]) {
      k.box('panel', tone.pearl, [s * (half - 0.04), (n * rise) / 2 - 0.05, (n * run) / 2], [0.07, 0.2, long - 0.5], { rot: [-a, 0, 0], bevel: 0.015 });
      const x = s * (half + 0.045);
      for (const i of post) k.rod('steel', tone.brass, [x, (i + 1) * rise - 0.05, (i + 0.5) * run], [x, (i + 1) * rise + 0.95, (i + 0.5) * run], 0.016, 0.016, 7);
      k.rod('steel', tone.brass, [x, rise + 0.95, 0.5 * run], [x, n * rise + 0.95, (n - 0.5) * run], 0.03, 0.03, 9);
    }
    // A small light under every third step.
    for (let i = 1; i < n; i += 3) lamp(k, 0xffc27a, 2.4 * on, [0, (i + 1) * rise - 0.055, i * run + 0.014], [half, 0.018, 0.012]);
  });
}
/** The flight of the forecourt, drawn from the hub, with the rails of the opening over the other one and of the edge. */
export function forecourtStairs(k: Kit, level: number, on: number) {
  k.at([FLIGHT.u, 0, FLIGHT.foot], Math.PI, (q) => steps(q, FLIGHT, on));
  k.part('house', () => k.box('concrete', tone.floor, [FLIGHT.u, FLOORS[2] - DECK - 0.048, flightHead - 0.13], [FLIGHT.half * 2 + 0.1, 0.1, 0.32], { bevel: 0 }));
  const a = HOLE.from + 0.1, b = HOLE.to + 0.06, f = HOLE.front - HUB_Z + 0.06, d = HOLE.back - HUB_Z - 0.06, hub = hubOf(level), edge = LIP - HUB_Z - 0.08, far = 21.4 - 0.25;
  rail(k, [[a, 0, f], [(a + b) / 2, 0, f], [b, 0, f], [b, 0, d], [(a + b) / 2, 0, d], [a, 0, d]]);
  const n = Math.round((hub + far) / 1.9);
  rail(k, Array.from({ length: n + 1 }, (_, i) => [-hub + 0.25 + ((hub + far - 0.25) * i) / n, 0, edge] as const));
}
/** The flight of the lane, drawn in the room. */
export const laneStairs = (k: Kit, level: number, on: number) => { k.at([hubOf(level) + WELL.foot, 0, WELL.z], -Math.PI / 2, (q) => steps(q, WELL, on)); };

/** The glass shaft, open at each landing. */
export function shaft(k: Kit, level: number, on: number) {
  const stops = landingsOf(level);
  if (!stops.length) return;
  const { v, half: w, deep: d, front } = LIFT, tops = FLOORS[stops.at(-1)!]! - DECK + 2.36;
  k.part('lift shaft', () => {
    for (const s of [-1, 1]) for (const q of [v - d + 0.03, front - 0.09]) k.box('steel', tone.brass, [s * (w - 0.03), tops / 2 + 0.002, q], [0.05, tops, 0.05], { bevel: 0.008 });
    for (const s of [-1, 1]) k.box('glass', 0xc2e2e6, [s * (w - 0.012), tops / 2 + 0.002, v - 0.03], [0.012, tops, 2 * d - 0.2], { bevel: 0 });
    for (const i of stops) { const y = FLOORS[i]! - DECK; k.box('steel', tone.carbon, [0, y + 2.29, front - 0.09], [2 * w - 0.12, 0.12, 0.05], { bevel: 0.01 }); lamp(k, tone.mint, 2.4 * on, [w - 0.03, y + 1.15, front - 0.06], [0.03, 0.09, 0.012]); }
  });
}
/** The cabin and its doors. The cabin goes with the feet of its rider, and a door opens only while the cabin is behind it. */
export function lift(m: Matter, root: T.Group, heard: Chorus, level: number, on: number) {
  const { half, deep, front } = LIFT, x = hubOf(level), z = HUB_Z + LIFT.v, floors = landingsOf(level).map((i) => FLOORS[i]!), w = half - 0.08, cab = new Kit(), leaf = new Kit(), face = HUB_Z + front;
  cab.part('cabin', () => {
    cab.box('concrete', tone.wood, [0, -0.03, -0.05], [2 * w - 0.02, 0.06, 2 * deep - 0.32], { bevel: 0.01 }); cab.box('steel', 0x59646a, [0, 2.24, -0.05], [2 * w - 0.02, 0.06, 2 * deep - 0.32], { bevel: 0.01 });
    cab.box('lamp', shine(hue.warm, 2.6 * on), [0, 2.2, -0.05], [0.6, 0.015, 0.6], { bevel: 0 });
    for (const s of [-1, 1]) { cab.box('glass', 0xc6dfe6, [s * (w - 0.02), 1.1, -0.05], [0.012, 2.16, 2 * deep - 0.36], { bevel: 0 }); cab.rod('steel', tone.brass, [s * (w - 0.05), 0.95, -deep + 0.2], [s * (w - 0.05), 0.95, deep - 0.36], 0.018, 0.018, 7); }
    cab.box('glass', 0xc6dfe6, [0, 1.1, -deep + 0.13], [2 * w - 0.08, 2.16, 0.012], { bevel: 0 });
  });
  leaf.part('door', () => {
    leaf.box('glass', 0xb5dde2, [0, 1.15, 0], [half - 0.04, 2.2, 0.014], { bevel: 0 });
    for (const s of [-1, 1]) leaf.box('steel', tone.brass, [s * (half / 2 - 0.035), 1.15, 0], [0.035, 2.24, 0.022], { bevel: 0.004 });
    for (const y of [0.04, 2.26]) leaf.box('steel', tone.brass, [0, y, 0], [half - 0.04, 0.04, 0.022], { bevel: 0.004 });
  });
  const cabin = shadeless(m.mesh(cab, 'Lift')), doors = floors.map((y) => [-1, 1].map((s) => { const d = shadeless(m.mesh(leaf, 'Lift door')); d.position.set(x + (s * half) / 2, y + 0.005, face - 0.03); root.add(d); return d; }));
  cabin.position.set(x, floors[0]!, z);
  root.add(cabin);
  let high = floors[0]!;
  const open = floors.map(() => 0);
  return (dt: number, rider?: { x: number; y: number; z: number; still: boolean; next: number }) => {
    // In the shaft, or about to go in.
    const near = !!rider && Math.abs(rider.x - x) < 0.35 && rider.z < face + 1.2, inside = near && rider!.z < face - 0.2;
    // It waits where its rider got out.
    if (rider) high = inside ? rider.y : floors.reduce((a, y) => (Math.abs(y - rider.y) < Math.abs(a - rider.y) ? y : a));
    cabin.position.y = high;
    const floor = floors.findIndex((y) => Math.abs(y - high) < 0.02), leaves = inside && rider!.still && Math.abs(rider!.next - high) > 0.1;
    doors.forEach((pair, i) => {
      const goal = near && i === floor && Math.abs(rider!.y - high) < 0.05 && !leaves ? 1 : 0;
      open[i] = dt > 0 ? open[i]! + T.MathUtils.clamp(goal - open[i]!, -dt / 1.1, dt / 1.1) : goal;
      const slide = T.MathUtils.smootherstep(open[i]!, 0, 1) * (half - 0.06);
      pair.forEach((d, n) => { d.position.x = x + (n ? 1 : -1) * (half / 2 + slide); });
      heard.motor('lift-door-' + i, 'slide', [x, floors[i]! + 1.2, face], heard.speed('lift-door-' + i, slide), 0.7, 0.2);
    });
    heard.motor('lift', 'slide', [x, high + 1.2, z], heard.speed('lift', high), 1.6, 0.3);
  };
}
