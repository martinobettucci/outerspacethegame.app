/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { WorkshopFacts } from '../../../interior/workshop';
import { buildGear } from '../props';
import { bake } from './bake';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { hue, lamp, shadeless, stand } from './machines';
import type { Stage } from './stage';
import { glide } from './standby';
import { STAND_TOP } from './storeCrew';
import { chance, Streaks } from './water';
import { armOf, armPost } from './workshopArm';
import { Pieces, shine, tone } from './workshopLooks';
import {
  bayEnd, BENCH, benchAt, benchesAt, CATWALK, CELLS, CHEST, CONSOLE, CRANE, craneAt, ROUND, standsAt, STEEL, tailOf, TOOL_ARM, workshopRoom,
} from './workshopPlan';

/** Racks of the bars and of the cells, the tool chest and the stands of the small cases. */
export function stores(k: Kit, level: number, on: number) {
  for (const [name, r] of [['steel rack', STEEL], ['cell shelf', CELLS]] as const) k.part(name, () => {
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.box('paint', tone.carbon, [r.x + s * (r.width / 2 - 0.04), r.top / 2, r.z + b * (r.depth / 2 - 0.04)], [0.08, r.top, 0.08]);
    for (const y of r.tiers) { k.box('steel', 0x7a858a, [r.x, y - 0.025, r.z], [r.width - 0.18, 0.04, r.depth - 0.02], { bevel: 0.01 }); k.box('paint', tone.ochre, [r.x, y - 0.07, r.z + r.depth / 2 - 0.02], [r.width - 0.17, 0.09, 0.05]); lamp(k, hue.white, 2.2 * on, [r.x, y + 0.72, r.z + r.depth / 2 - 0.06], [r.width - 0.3, 0.025, 0.03]); }
    k.box('paint', tone.carbon, [r.x, r.top + 0.04, r.z], [r.width + 0.04, 0.08, r.depth + 0.04]);
  });
  k.part('tool chest', () => k.at([CHEST.x, 0, CHEST.z], 0, (a) => {
    a.box('paint', tone.red, [0, 0.5, 0], [0.86, 0.84, 0.46], { bevel: 0.04 }); a.box('steel', 0x9aa3a6, [0, 0.935, 0], [0.8, 0.03, 0.42]);
    for (const y of [0.24, 0.44, 0.64, 0.82]) a.box('steel', tone.brass, [0, y, 0.236], [0.6, 0.02, 0.02], { bevel: 0 });
    for (const s of [-1, 1]) for (const b of [-1, 1]) a.rod('machine', tone.carbon, [s * 0.34 - 0.02, 0.045, b * 0.16], [s * 0.34 + 0.02, 0.045, b * 0.16], 0.045, 0.045, 12);
  }));
  standsAt(level).flat().forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
  // Shelves of small parts along the back wall, for those who work behind the arms.
  const from = 10.9, to = level > 2 ? 24.9 : level > 1 ? 19.5 : 16.7, count = Math.round((to - from) / 1.4);
  for (let i = 0; i < count; i++) k.part('parts shelf ' + i, () => k.at([from + (i + 0.5) * ((to - from) / count), 0, -14.1], 0, (a) => {
    a.box('machine', i % 2 ? 0x525e63 : 0x5d696e, [0, 0.56, 0], [1.28, 1.1, 0.5], { bevel: 0.03 }); a.box('panel', tone.pearl, [0, 1.13, 0], [1.32, 0.04, 0.54]);
    for (let j = 0; j < 9; j++) a.box('paint', [tone.pearl, tone.ochre, tone.mint, tone.carbon][(i * 3 + j) % 4]!, [(j % 3 - 1) * 0.4, 0.24 + Math.floor(j / 3) * 0.32, 0.256], [0.34, 0.24, 0.02], { bevel: 0.006 });
  }));
}

/** A low bench, the console of its maker and the post of its arm. */
export function bench(k: Kit, x: number, i: number) {
  const n = i + 1, { z, top, width: w, depth: d } = BENCH;
  k.part('bench ' + n, () => {
    for (const s of [-1, 1]) k.box('machine', tone.carbon, [x + s * (w / 2 - 0.3), (top - 0.07) / 2, z], [0.44, top - 0.07, d - 0.24], { bevel: 0.03 });
    k.box('steel', 0x8a9498, [x, top - 0.035, z], [w, 0.07, d], { bevel: 0.015 });
    for (const s of [-1, 1]) k.box('steel', tone.brass, [x, top - 0.035, z + s * (d / 2 + 0.006)], [w - 0.1, 0.03, 0.012], { bevel: 0 });
  });
  k.part('console bench ' + n, () => {
    const { top: h, depth: e } = CONSOLE;
    for (const s of [-1, 1]) k.box('machine', 0x46565a, [x + s * 0.72, (h - 0.05) / 2, CONSOLE.z - 0.02], [0.16, h - 0.05, e - 0.1]);
    k.box('paint', tone.carbon, [x, h - 0.025, CONSOLE.z], [1.7, 0.05, e]); k.box('steel', tone.brass, [x, h - 0.1, CONSOLE.z + e / 2 - 0.06], [1.3, 0.03, 0.02], { bevel: 0 });
  });
  armPost(k, 'tool post ' + n, x, TOOL_ARM);
}
/** Its lamp, on the wall side of the bench: out when nothing is made there. */
const benchLight = (k: Kit, x: number, on: number) => { const { z, top, width: w, depth: d } = BENCH; k.box('lamp', shine(tone.amber, 3.4 * on), [x, top - 0.12, z + d / 2 - 0.1], [w - 1, 0.05, 0.02], { bevel: 0 }); };

/** The A-frame crane, its two racks and the blue tank of the second level; the walk, the lime and the mint tanks of the third. */
export function annex(k: Kit, level: number, on: number) {
  const e = bayEnd(level), { height: H } = workshopRoom(level);
  if (level > 1) {
    const { from, to, y, z, racks, rim } = CRANE;
    k.part('crane frame', () => {
      for (const x of [e + from, e + to]) { for (const s of [-1, 1]) k.rod('paint', tone.cobalt, [x, 0, z + s * 0.62], [x, y - 0.1, z + s * 0.1], 0.07, 0.055, 14); k.rod('paint', tone.cobalt, [x, 1.6, z - 0.42], [x, 1.6, z + 0.42], 0.035, 0.035, 10); }
      for (const s of [-1, 1]) k.box('paint', tone.cobalt, [e + (from + to) / 2, y, z + s * 0.13], [to - from + 0.5, 0.26, 0.07], { bevel: 0.012 });
    });
    for (const [i, dx] of racks.entries()) k.part('plate rack ' + (i + 1), () => {
      const x = e + dx;
      for (const s of [-1, 1]) { k.box('machine', tone.carbon, [x, rim / 2, z + s * 0.24], [1.24, rim, 0.05]); k.box('paint', tone.ochre, [x + s * 0.6, rim / 2, z], [0.05, rim, 0.42]); }
      k.box('paint', tone.ochre, [x, rim - 0.06, z + 0.275], [1.24, 0.08, 0.02], { bevel: 0 });
      // Those that wait there already, a hand apart.
      for (const s of [-0.14, 0.14]) k.box('steel', tone.cobalt, [x, 0.68, z + s], [0.9, 1.2, 0.03]);
    });
    k.part('gas tank', () => {
      const x = e + 12.4 - (level > 2 ? 0 : 0.6), at = -12.6;
      k.rod('panel', 0x3f74b5, [x, 0.35, at], [x, 2.9, at], 0.5, 0.5, 30); for (const [y, s] of [[2.9, 1], [0.35, -1]] as const) k.add('panel', 0x3f74b5, new T.SphereGeometry(0.5, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5 * s, 1).translate(x, y, at));
      for (const y of [0.8, 2.4]) k.rod('steel', tone.brass, [x, y, at], [x, y + 0.08, at], 0.515, 0.515, 30);
      for (const s of [-0.3, 0.3]) k.rod('paint', tone.carbon, [x + s, 0, at], [x + s, 0.3, at], 0.05, 0.05, 10);
      k.box('gauge', shine(tone.ice, 0.2 + 1.2 * on), [x, 1.6, at + 0.505], [0.07, 1.2, 0.012], { bevel: 0 });
    });
  }
  if (level > 2) {
    const { y, z, deep } = CATWALK, a = e + 3.4, b = tailOf(level) - 0.4;
    k.part('catwalk', () => {
      k.box('steel', 0x59646a, [(a + b) / 2, y - 0.05, z], [b - a, 0.08, deep], { bevel: 0.01 });
      for (const h of [0.5, 1.05]) k.rod('paint', tone.cobalt, [a, y + h, z + deep / 2 - 0.05], [b, y + h, z + deep / 2 - 0.05], 0.025, 0.025, 10);
      for (let x = a + 0.05; x <= b + 0.01; x += (b - a - 0.1) / 9) { k.rod('paint', tone.cobalt, [x, y, z + deep / 2 - 0.05], [x, y + 1.05, z + deep / 2 - 0.05], 0.022, 0.022, 8); k.box('paint', tone.carbon, [x, y - 0.16, z - 0.35], [0.08, 0.14, deep + 0.5]); }
    });
    k.part('lime tank', () => { const x = e + 14.9; k.rod('machine', tone.carbon, [x, 0, -12.4], [x, 0.3, -12.4], 0.72, 0.66, 30); k.rod('panel', tone.lime, [x, 0.3, -12.4], [x, 3.7, -12.4], 0.62, 0.62, 32); k.add('panel', tone.lime, new T.SphereGeometry(0.62, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(x, 3.7, -12.4)); for (const h of [1.2, 2.6]) k.rod('steel', tone.brass, [x, h, -12.4], [x, h + 0.08, -12.4], 0.64, 0.64, 32); });
    k.part('mint tank', () => { const x = e + 7.6; k.rod('panel', tone.mint, [x - 1.7, 1.1, -13.6], [x + 1.7, 1.1, -13.6], 0.6, 0.6, 30); for (const s of [-1, 1]) { k.add('panel', tone.mint, new T.SphereGeometry(0.6, 24, 16).scale(0.4, 1, 1).translate(x + s * 1.7, 1.1, -13.6)); k.box('paint', tone.carbon, [x + s * 1.1, 0.28, -13.6], [0.2, 0.56, 0.9]); k.rod('steel', tone.brass, [x + s * 1.1 - 0.04, 1.1, -13.6], [x + s * 1.1 + 0.04, 1.1, -13.6], 0.62, 0.62, 30); } });
  }
  // The brass rail of the building, high on the back wall, from the stocks to the gate.
  k.part('brass rail', () => { k.rod('steel', tone.brass, [0.02, 6.9, -14.37], [workshopRoom(level).length - 0.02, 6.9, -14.37], 0.07, 0.07, 14); k.rod('panel', 0x8a9296, [6.3, 4.75, -9.3], [6.3, H - 2.1, -9.3], 0.17, 0.17, 18); });
}

/** The articles in their own shape and size, the arms that go over them, and the crane. */
export function* workbenches(stage: Stage, root: T.Group, heard: Chorus, level: number, benches: WorkshopFacts['benches'], on: number) {
  const { matter: m, library } = stage, X = benchesAt(level), e = bayEnd(level), tops: number[] = [];
  for (const [i, { item }] of benches.entries()) {
    if (!item) { tops.push(1.2); continue; }
    // One unit of the model is one metre, as on the shelves of the warehouse.
    const g = buildGear(item), box = new T.Box3().setFromObject(g), h = new T.Group();
    g.position.y = -box.min.y;
    h.add(g); h.name = 'Article ' + (i + 1); h.position.set(X[i]!, BENCH.top + 0.002, BENCH.z);
    tops.push(BENCH.top + box.max.y - box.min.y);
    h.updateMatrixWorld(true);
    yield;
    yield* bake(h);
    root.add(h); library.finish(h);
  }
  const arms = X.map((x, i) => armOf(m, root, x, TOOL_ARM, benches[i]!.item ? on : 0, 'Tool arm ' + (i + 1), 'lens'));
  const lights = X.map((x, i) => { const k = new Kit(); k.part('bench light', () => benchLight(k, x, on)); const o = m.mesh(k, 'Light bench ' + (i + 1)); root.add(o); return o; });
  yield;
  const make = (name: string, part: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(part, () => draw(k)); const o = shadeless(m.mesh(k, name)); root.add(o); return o; };
  const { y, z, plate } = CRANE, crane = level > 1 ? {
    trolley: make('Trolley', 'crane trolley', (k) => { k.box('paint', tone.ochre, [0, 0.24, 0], [0.7, 0.2, 0.5], { bevel: 0.03 }); for (const s of [-1, 1]) for (const b of [-1, 1]) k.rod('steel', hue.dark, [s * 0.22, 0.185, b * 0.13 - 0.025], [s * 0.22, 0.185, b * 0.13 + 0.025], 0.05, 0.05, 14); k.rod('machine', tone.carbon, [-0.2, 0.42, 0], [0.2, 0.42, 0], 0.09, 0.09, 16); }),
    rope: make('Rope', 'rope', (k) => k.rod('steel', 0x26292b, [0, 0, 0], [0, -1, 0], 0.012, 0.012, 6)),
    hook: make('Hook', 'crane hook', (k) => { k.box('paint', tone.ochre, [0, 0.03, 0], [0.5, 0.06, 0.06], { bevel: 0.01 }); k.rod('steel', 0xb9c1c4, [0, 0.06, 0], [0, 0.14, 0], 0.03, 0.03, 10); }),
    plate: new Pieces(m, root, 'Crane plate', 1, (k) => k.box('steel', tone.cobalt, [0, -plate.height / 2, 0], [plate.width, plate.height, 0.035], { bevel: 0.006 })),
  } : undefined;
  const gleam = benches.some((b) => b.item) ? new Streaks(20 * X.length, 0xffd9a0, [0.011, 0.011, 0.011]) : undefined;
  if (gleam) root.add(gleam.mesh);
  const clocks = X.map((_, i) => 4 + i * 7), speeds = X.map(() => 0), still = new T.Quaternion();
  let first = true, haul = 7, hauls = 0;
  const pose = (dt: number, paces: readonly number[], direct = false) => {
    const step = (now: number, goal: number) => (first || direct ? goal : glide(now, goal, dt));
    X.forEach((x, i) => {
      const { item } = benches[i]!, id = 'bench ' + i;
      speeds[i] = step(speeds[i]!, item ? paces[i]! : 0);
      clocks[i]! += dt * speeds[i]!;
      if (!item) { arms[i]!([0, 2.1, -8.75]); return; }
      const a = benchAt(clocks[i]!), tip = [a.x, tops[i]! + ROUND.gap, BENCH.z + a.z] as const;
      arms[i]!(tip);
      heard.motor(id + ' arm', 'room/finish', [x + a.x, tip[1], tip[2]], Math.hypot(heard.speed(id + ' x', a.x), heard.speed(id + ' z', a.z)), 0.2, 0.2);
    });
    gleam?.set((q, p, r) => {
      r.copy(still);
      const i = q % X.length, live = !!benches[i]!.item && speeds[i]! > 0.02, u = (chance(q, 1) + clocks[i]! * 0.8) % 1, a = chance(q, 2) * 6.28, at = benchAt(clocks[i]!);
      p.set(X[i]! + at.x + Math.cos(a) * 0.09 * u, tops[i]! + ROUND.gap - 0.02 - (ROUND.gap - 0.04) * u * u, BENCH.z + at.z + Math.sin(a) * 0.09 * u);
      return live ? 1 - 0.6 * u : 0;
    });
    if (crane) {
      // It serves the benches: it goes as fast as the one that works.
      hauls = step(hauls, Math.max(0, ...X.map((_, i) => (benches[i]!.item ? paces[i]! : 0))));
      haul += dt * hauls;
      const c = craneAt(haul), x = e + c.x, top = 3.6 - 2.5 * c.drop;
      crane.trolley.position.set(x, y, z); crane.rope.position.set(x, y + 0.138, z); crane.rope.scale.y = y - top;
      crane.hook.position.set(x, top, z); crane.plate.set((_, p) => { p.set(x, top, z); return c.full; });
      heard.motor('crane', 'room/crane', [x, y, z], heard.speed('crane', c.x), 0.8, 0.3); heard.motor('hoist', 'room/hoist', [x, y, z], heard.speed('hoist', top), 0.9, 0.26);
      if (heard.passes('plate', c.drop, 0.99)) heard.strike('hook', [x, top, z], 0.3);
    }
    first = false;
  };
  const light = (going: readonly boolean[]) => lights.reduce((changed, o, i) => { const was = o.visible; o.visible = !!on && going[i]!; return changed || was !== o.visible; }, false);
  return { pose, light };
}
