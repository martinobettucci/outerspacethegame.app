/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import type { ResourceId } from '@atg/shared';
import * as T from 'three';
import type { Counter } from '../../../interior/market';
import { specimen } from '../stock/specimen';
import { bake } from './bake';
import type { Chorus } from './chorus';
import type { Plates } from './frame';
import { Kit, type V3 } from './kit';
import { hue, lamp } from './machines';
import { isOpen } from './marketCrew';
import { advance, ARCH, COLUMN, COUNTER, goodAt, leanAt, LIFT, platesAt, REST, SCALES, turnsAt, WAIT, WAY } from './marketPlan';
import { arc, awnings, shine, tone } from './marketShell';
import type { Stage } from './stage';
import { glide } from './standby';
import { flangeOf } from './waterLine';
import { Pieces } from './workshopLooks';

/** The counter in front: cobalt under pearl, two brass posts, and a hood with its number. */
export function counter(k: Kit, plates: Plates, S: number, i: number, state: Counter, on: number) {
  const { z, width: w, depth: d, top, hood } = COUNTER, open = isOpen(state), glow = state.kind === 'free' ? 0 : on;
  k.part('counter ' + (i + 1), () => {
    k.box('paint', tone.carbon, [S, 0.06, z], [w - 0.2, 0.12, d - 0.16]);
    k.box('panel', tone.cobalt, [S, 0.55, z], [w - 0.06, 0.86, d - 0.08], { bevel: 0.05 });
    for (let j = 0; j < 4; j++) k.box('panel', 0x3f76c0, [S + (j - 1.5) * 0.56, 0.55, z + d / 2 - 0.035], [0.46, 0.6, 0.03], { bevel: 0.012 });
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) k.rod('steel', tone.brass, [S + (j - 1) * 0.56 + s * 0.012, 0.2, z + d / 2 - 0.02], [S + (j - 1) * 0.56 + s * 0.012, 0.9, z + d / 2 - 0.02], 0.011, 0.011, 6);
    k.box('panel', tone.pearl, [S, top - 0.035, z], [w, 0.07, d], { bevel: 0.025 });
    lamp(k, tone.amber, 2.4 * glow, [S, top - 0.09, z + d / 2 - 0.03], [w - 0.4, 0.025, 0.02]);
  });
  k.part('counter hood ' + (i + 1), () => {
    for (const s of [-1, 1]) { k.rod('steel', tone.brass, [S + s * (w / 2 - 0.07), top, z], [S + s * (w / 2 - 0.07), hood, z], 0.045, 0.045, 14); k.rod('steel', tone.brass, [S + s * (w / 2 - 0.07), top, z], [S + s * (w / 2 - 0.07), top + 0.05, z], 0.08, 0.08, 14); }
    k.box('panel', tone.cobalt, [S, hood + 0.16, z], [w + 0.2, 0.32, d + 0.1], { bevel: 0.07 }); k.box('steel', tone.brass, [S, hood + 0.34, z], [w + 0.26, 0.04, d + 0.16]);
    lamp(k, hue.warm, 5 * glow, [S, hood - 0.012, z + 0.12], [w - 0.5, 0.02, 0.12]);
    // The two lamps of a limit: their glass is there every day, dark.
    for (const s of [-1, 1]) k.rod('machine', tone.carbon, [S + s * 1.02, hood + 0.36, z + 0.1], [S + s * 1.02, hood + 0.41, z + 0.1], 0.13, 0.12, 18);
    k.rod('steel', tone.brass, [S, hood + 0.16, z + d / 2 + 0.05], [S, hood + 0.16, z + d / 2 + 0.065], 0.145, 0.145, 24);
  });
  plates.put(String(i + 1), [S, hood + 0.16, z + d / 2 + 0.075], 0.2, { ink: '#23282d' });
  if (!open) k.part('shutter ' + (i + 1), () => { k.ribs('steel', 0x8a949b, [S, (top + hood) / 2 - 0.015, z + 0.16], w - 0.28, hood - top - 0.05, 0.19, 0.05); k.box('paint', tone.brass, [S, top + 0.05, z + 0.24], [w - 0.3, 0.07, 0.05]); });
}
/** A lot under glass on a counter: a brass foot and its bell. */
export const BELL = { dx: 0.42, r: 0.38, foot: 0.05, wall: 0.42 } as const;
export function smallBell(k: Kit, S: number, i: number) {
  const x = S + BELL.dx, { z, top } = COUNTER, y = top + BELL.foot;
  k.part('counter bell ' + (i + 1), () => {
    k.rod('steel', tone.brass, [x, top, z], [x, y, z], BELL.r + 0.02, BELL.r - 0.01, 32);
    k.add('glass', 0xdfeaf0, new T.CylinderGeometry(BELL.r - 0.02, BELL.r - 0.02, BELL.wall, 32, 1, true).translate(x, y + BELL.wall / 2, z)); k.add('glass', 0xdfeaf0, new T.SphereGeometry(BELL.r - 0.02, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y + BELL.wall, z));
    k.add('steel', tone.brass, new T.SphereGeometry(0.035, 12, 8).translate(x, y + BELL.wall + BELL.r + 0.01, z));
  });
}

/** What stands behind a counter: the column of the scales, the two short roller tables of each pan, the wells of the lifts, the arch and its awning. */
export function scales(k: Kit, S: number, i: number, on: number) {
  const { z, beam, arm, pan, half } = SCALES, n = i + 1;
  k.part('scales ' + n, () => {
    for (const [r, y, h, c] of [[0.58, 0, 0.1, tone.slate], [0.5, 0.1, 0.06, tone.brass], [0.36, 0.16, 0.14, tone.cobalt]] as const) k.rod('panel', c, [S, y, z], [S, y + h, z], r, r, 32);
    k.rod('steel', tone.brass, [S, 0.3, z], [S, beam - 0.12, z], 0.13, 0.09, 20);
    for (const y of [0.9, 1.7, 3]) k.rod('steel', 0x8d6a2a, [S, y, z], [S, y + 0.07, z], 0.17, 0.17, 20);
    // The fork that holds the beam, and the ball over it.
    for (const s of [-1, 1]) k.box('steel', tone.brass, [S, beam + 0.02, z + s * 0.13], [0.16, 0.36, 0.05]);
    k.box('steel', tone.brass, [S, beam + 0.23, z], [0.18, 0.06, 0.34]); k.add('steel', tone.brass, new T.SphereGeometry(0.13, 18, 12).translate(S, beam + 0.37, z));
    k.rod('panel', tone.pearl, [S, 2.45, z + 0.1], [S, 2.45, z + 0.16], 0.34, 0.34, 32); k.rod('steel', tone.brass, [S, 2.45, z + 0.09], [S, 2.45, z + 0.13], 0.38, 0.38, 32); k.box('paint', tone.terra, [S, 2.56, z + 0.17], [0.025, 0.24, 0.015], { bevel: 0 });
  });
  for (const s of [-1, 1]) {
    const x = S + s * arm;
    for (const [a, b] of [[z + half + 0.09, LIFT.front - LIFT.z - 0.09], [LIFT.back + LIFT.z + 0.09, z - half - 0.09]] as const) k.part('roller table ' + n, () => {
      for (const e of [-0.68, 0.68]) { k.box('paint', tone.cobalt, [x + e, pan - 0.09, (a + b) / 2], [0.05, 0.13, b - a]); for (const q of [a + 0.05, b - 0.05]) k.box('steel', hue.dark, [x + e, (pan - 0.15) / 2, q], [0.06, pan - 0.15, 0.06]); }
      const many = Math.max(2, Math.round((b - a) / 0.13)); for (let j = 0; j < many; j++) { const q = a + ((j + 0.5) * (b - a)) / many; k.rod('steel', 0x9aa3a8, [x - 0.65, pan - 0.045, q], [x + 0.65, pan - 0.045, q], 0.04, 0.04, 10); }
    });
    for (const at of [LIFT.front, LIFT.back]) k.part('lift well ' + n, () => {
      const w = LIFT.x + 0.09, d = LIFT.z + 0.07;
      for (const e of [-1, 1]) { k.box('paint', hue.hazard, [x + e * w, 0.03, at], [0.09, 0.06, 2 * d + 0.09]); k.box('paint', hue.hazard, [x, 0.03, at + e * d], [2 * w - 0.09, 0.06, 0.09]); }
    });
  }
  const { radius: r, middle: m, foot } = ARCH, low = Math.asin(foot / r) - Math.PI / 2, foots = m + Math.sin(low) * r;
  k.part('arch ' + n, () => {
    arc(k, 'panel', tone.pearl, [S, m, ARCH.z], r, 0.17, low, Math.PI - low, 26); arc(k, 'steel', tone.brass, [S, m, ARCH.z + 0.16], r - 0.1, 0.05, low, Math.PI - low, 26);
    for (const s of [-1, 1]) { k.rod('panel', tone.pearl, [S + s * foot, 0.3, ARCH.z], [S + s * foot, foots + 0.05, ARCH.z], 0.17, 0.17, 20); k.rod('steel', tone.brass, [S + s * foot, 0, ARCH.z], [S + s * foot, 0.3, ARCH.z], 0.3, 0.24, 24); k.rod('steel', tone.brass, [S + s * foot, foots - 0.1, ARCH.z], [S + s * foot, foots + 0.08, ARCH.z], 0.23, 0.23, 20); }
    for (let j = 0; j < 7; j++) { const a = (Math.PI * (j + 0.5)) / 7; lamp(k, tone.amber, 5 * on, [S + Math.cos(a) * (r - 0.2), m + Math.sin(a) * (r - 0.2), ARCH.z + 0.2], [0.1, 0.1, 0.05]); }
  });
  // Cloth in seven bands: the colour of the counter, then pearl.
  k.part('awning ' + n, () => { for (let j = 0; j < 7; j++) { const a = 0.32 + ((j + 0.5) * (Math.PI - 0.64)) / 7, R = r + 0.02; k.box('cloth', j % 2 ? tone.pearl : awnings[i]!, [S + Math.cos(a) * R, m + Math.sin(a) * R, ARCH.z + 0.86], [1.06, 0.05, 1.3], { rot: [0, 0, a - Math.PI / 2], bevel: 0 }); k.box('cloth', j % 2 ? tone.pearl : awnings[i]!, [S + Math.cos(a) * (R + 0.2), m + Math.sin(a) * (R + 0.2), ARCH.z + 1.54], [1.13, 0.44, 0.04], { rot: [0, 0, a - Math.PI / 2], bevel: 0 }); } });
}
/** The two glasses of a pool. Without one they are empty and dark. */
export function columns(k: Kit, S: number, i: number, pool: boolean, on: number) {
  const { dx, z, radius: r, foot, height: h } = COLUMN, top = foot + h;
  k.part('pool columns ' + (i + 1), () => {
    for (const s of [-1, 1]) {
      const x = S + s * dx;
      k.rod('panel', tone.slate, [x, 0, z], [x, foot - 0.06, z], r + 0.14, r + 0.08, 28); k.rod('steel', tone.brass, [x, foot - 0.06, z], [x, foot, z], r + 0.06, r + 0.06, 28);
      k.add('glass', 0xdcebf2, new T.CylinderGeometry(r, r, h, 32, 1, true).translate(x, foot + h / 2, z));
      k.rod('steel', tone.brass, [x, top, z], [x, top + 0.12, z], r + 0.06, r - 0.1, 28);
      k.rod('steel', tone.brass, [x, top + 0.12, z], [x, top + 0.36, z], 0.075, 0.075, 14); k.add('steel', tone.brass, new T.SphereGeometry(0.1, 14, 10).translate(x, top + 0.36, z));
      lamp(k, tone.ice, pool ? 4 * on : 0, [x, foot - 0.16, z + r + 0.115], [0.34, 0.05, 0.03]);
    }
    k.rod('steel', tone.brass, [S - dx, top + 0.36, z], [S + dx, top + 0.36, z], 0.075, 0.075, 14); for (const s of [-1, 1]) flangeOf(k, [S + s * 1.4, top + 0.36, z], [1, 0, 0], 0.13);
  });
}

/** One good in the container of the stock window, at the size of its own parts, its foot at 0.
 * Two counters that trade the same good share its shapes. */
export function* goodOf(stage: Stage, key: ResourceId, made: Map<ResourceId, T.Group>): Generator<void, T.Group> {
  const was = made.get(key);
  if (was) return was.clone(true);
  const { group } = specimen(key), out = new T.Group();
  // The stock window enlarges its sample to fill its frame.
  group.scale.setScalar(1);
  const box = new T.Box3().setFromObject(group);
  group.position.set(-(box.min.x + box.max.x) / 2, 0.004 - box.min.y, -(box.min.z + box.max.z) / 2);
  out.add(group);
  out.updateMatrixWorld(true);
  yield;
  yield* bake(out);
  stage.library.finish(out);
  made.set(key, out);
  return out;
}

interface Works { root: T.Group; heard: Chorus; X: readonly number[]; counters: readonly Counter[]; lit: boolean }
/** Beams, pans, plates, goods and reserves: all that moves behind the counters, each counter on a clock of its own. */
export function* trade(stage: Stage, { root, heard, X, counters, lit }: Works) {
  const { matter: m } = stage, { z, beam, arm, pan, yoke, half } = SCALES, made = new Map<ResourceId, T.Group>();
  const beams = X.map((x, i) => {
    const k = new Kit();
    k.part('scale beam', () => {
      for (const s of [-1, 1]) { k.rod('steel', tone.brass, [0, 0, 0], [s * (arm - 0.05), 0, 0], 0.075, 0.045, 14); k.add('steel', tone.brass, new T.SphereGeometry(0.075, 14, 10).translate(s * arm, 0, 0)); k.rod('steel', 0x8d6a2a, [s * 1.1, 0, 0], [s * 1.18, 0, 0], 0.095, 0.095, 16); }
    });
    const o = m.mesh(k, 'Beam ' + (i + 1));
    o.position.set(x, beam, z); root.add(o);
    return o;
  });
  yield;
  const pans = new Pieces(m, root, 'Scale pan', X.length * 2, (k) => {
    k.box('steel', tone.brass, [0, -0.03, 0], [2 * half, 0.06, 2 * half - 0.02], { bevel: 0.02 });
    for (const s of [-1, 1]) k.rod('steel', 0xc9a45c, [s * 0.725, 0, 0], [s * 0.725, yoke, 0], 0.018, 0.018, 8);
    k.rod('steel', tone.brass, [-0.76, yoke, 0], [0.76, yoke, 0], 0.03, 0.03, 10); k.rod('steel', 0xc9a45c, [0, yoke, 0], [0, beam - pan - 0.08, 0], 0.02, 0.02, 8);
  });
  const plates = new Pieces(m, root, 'Lift plate', X.length * 4, (k) => {
    k.box('machine', 0x59646b, [0, -0.035, 0], [2 * LIFT.x, 0.06, 2 * LIFT.z], { bevel: 0.012 }); k.rod('steel', 0xa9b1b5, [0, -0.065, 0], [0, -2.15, 0], 0.09, 0.09, 16);
  });
  yield;
  // Both pans, both goods: 0 is what the counter takes, 1 what it hands out.
  const goods: (T.Group | undefined)[][] = [];
  for (const [i, c] of counters.entries()) {
    const pair: (T.Group | undefined)[] = [undefined, undefined];
    if (c.kind === 'pair' || c.kind === 'pool') for (const [side, key] of [c.give, c.get].entries()) {
      if (side && c.stop === 'bare') continue;
      const g = yield* goodOf(stage, key as ResourceId, made);
      g.name = `Good ${i + 1} ${side ? 'out' : 'in'}`;
      root.add(g); pair[side] = g;
      yield;
    }
    goods.push(pair);
  }
  /** The two reserves of each pool, one metre high before they are stretched. */
  const fills = counters.map((c, i) => (c.kind !== 'pool' ? [] : [tone.ochre, 0x4fa8e0].map((color, side) => {
    const k = new Kit();
    k.part('pool reserve', () => { k.rod('gauge', shine(color, lit ? 1.5 : 0.05), [0, 0, 0], [0, 1, 0], COLUMN.radius - 0.05, COLUMN.radius - 0.05, 26); });
    const o = m.mesh(k, `Reserve ${i + 1} ${side ? 'out' : 'in'}`);
    o.position.set(X[i]! + (side ? 1 : -1) * COLUMN.dx, COLUMN.foot + 0.005, COLUMN.z); root.add(o);
    return o;
  })));

  /** A counter with nothing to hand out keeps its other good at the front. */
  const waits = counters.map((c) => (c.kind === 'pair' && c.stop === 'bare'));
  const clocks = counters.map((c, i) => (waits[i] ? WAIT : REST + ('pace' in c && c.pace > 0 ? i * 0.27 : 0))), speeds = counters.map((c) => ('pace' in c ? c.pace : 0));
  const paces = [...speeds];
  function place() {
    counters.forEach((c, i) => {
      const t = clocks[i]!, turns = turnsAt(t, c.kind === 'pool'), lean = leanAt(t);
      beams[i]!.rotation.z = lean;
      for (const [side, u] of [turns.give, turns.get].entries()) {
        const g = goods[i]![side], at = goodAt(u), s = side ? 1 : -1;
        if (g) g.position.set(X[i]! + s * arm * (at.on ? Math.cos(lean) : 1), at.y + (at.on ? s * Math.sin(lean) * arm : 0), at.z);
      }
    });
    pans.set((n, p) => { const i = n >> 1, s = n % 2 ? 1 : -1, lean = leanAt(clocks[i]!); p.set(X[i]! + s * arm * Math.cos(lean), pan + s * Math.sin(lean) * arm, z); return true; });
    plates.set((n, p) => {
      const i = n >> 2, side = (n >> 1) % 2, back = n % 2 > 0, turns = turnsAt(clocks[i]!, counters[i]!.kind === 'pool'), y = platesAt(side ? turns.get : turns.give);
      // A counter with no good keeps its floor closed.
      p.set(X[i]! + (side ? 1 : -1) * arm, goods[i]![side] ? (back ? y.back : y.front) : pan, back ? LIFT.back : LIFT.front);
      return true;
    });
  }
  function level(next: readonly Counter[]) {
    let changed = false;
    next.forEach((c, i) => {
      if ('pace' in c) paces[i] = c.pace;
      if (c.kind === 'pool') fills[i]!.forEach((o, side) => { const y = Math.max(1e-3, c.shares[side]!) * (COLUMN.height - 0.03); if (Math.abs(o.scale.y - y) > 1e-4 || o.visible !== c.shares[side]! > 0) { o.scale.y = y; o.visible = c.shares[side]! > 0; o.updateMatrix(); changed = true; } });
    });
    return changed;
  }
  level(counters);
  place();
  return {
    goods, beams, clocks,
    /** The reserves of the pools and the paces: `true` when the picture is another one. */
    level,
    /** How much is traded now, from 0 to 1, all counters together. */
    busy: () => Math.max(0, ...speeds),
    tick(dt: number) {
      counters.forEach((c, i) => {
        if (waits[i] || !('pace' in c)) return;
        const was = clocks[i]!, x = X[i]!;
        speeds[i] = glide(speeds[i]!, paces[i]!, dt);
        clocks[i] = advance(was, speeds[i]!, dt);
        const u = clocks[i]! - Math.floor(clocks[i]!), { front, back } = platesAt(u), slides = u > WAY.up && u < WAY.out && dt > 0 ? (goodAt(u).z - goodAt(was).z) / dt : 0;
        heard.motor('lift ' + i, 'room/hoist', [x, 0.6, LIFT.front], heard.speed('front ' + i, front) + heard.speed('back ' + i, back), 0.4, 0.3);
        heard.motor('good ' + i, 'slide', [x, 0.8, z], slides, 0.5, 0.32);
        // The goods come down on their pans, the beam settles, and they are let go.
        for (const [id, mark, hit] of [['lands', WAY.on, 'rest'], ['swings', 1 - WAY.off, 'scale'], ['leaves', WAY.off, 'release']] as const) if (heard.passes(id + i, u, mark)) heard.strike(hit, [x, 1.2, z], 0.4);
      });
      place();
    },
  };
}
/** Where the good of a counter can be picked: the whole way over the floor of its pan. */
export const goodBox = (S: number, side: 0 | 1): [V3, V3, V3] => { const x = S + (side ? 1 : -1) * SCALES.arm; return [[x - 0.78, 0, SCALES.z - 0.8], [x + 0.78, 2.35, LIFT.front + LIFT.z], [x, 2.2, SCALES.z]]; };
