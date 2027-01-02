/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** The two drums, galleries and headers of the colony refinery, opened along their line of centres. */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import { paint as C, TAU } from '../atelier';
import type { Plates } from './frame';
import { onSpiral } from './gait';
import type { Kit, V3 } from './kit';
import { wedge } from './labShell';
import { lamp } from './machines';
import { liquorOf, shine } from './refineryLooks';
import {
  BATH, BELT, BULB, bulbsAt, COLUMN_A, COLUMN_B, COOLERS, DECK, FAN, FLARE, inletAt, PUMP, STAIR, STAIRS, stationsAt, UNIT, UPPER,
} from './refineryPlan';
import { flangeOf, pipe } from './waterLine';

type Drum = typeof COLUMN_A;
const point = (c: Drum, a: number, r: number, y: number): V3 => [c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r];
/** `wedge` counts from the front towards the right. The map counts from the right towards the front. */
const arc = (c: Drum, inner: number, outer: number, a: number, b: number, y: number, thick: number, sides: number) =>
  wedge(c.x, c.z, inner, outer, Math.PI / 2 - b, Math.PI / 2 - a, y, thick, sides);

export function* columns(k: Kit, plates: Plates, kind: Crystal, level: number, on: number) {
  const { deep } = liquorOf(kind);
  for (const [c, letter] of [[COLUMN_A, 'A'], [COLUMN_B, 'B']] as const) {
    const { x, z, radius: r, top, header, beacon } = c, front = z + r, foot = 0.09 * UNIT, band = (top - foot) / 4;
    k.part('column ' + letter, () => {
      // The stair starts in a recess of the octagonal plinth.
      if (c === COLUMN_A) {
        k.add('machine', C.carbon, arc(c, 1.53, r * 1.55, STAIR.landing + 1.1, STAIR.landing + TAU - 0.36, 0.72, 0.72, 7));
        k.rod('machine', C.carbon, [x, 0, z], [x, 0.72, z], 1.57, 1.57, 24);
      } else k.rod('machine', C.carbon, [x, 0, z], [x, 0.72, z], r * 1.55, r * 1.45, 8);
      k.rod('machine', C.slate, [x, 0.72, z], [x, foot, z], r * 1.1, r, 28);
      for (let i = 0; i < 5; i++) {
        const y = foot + i * band;
        if (i < 4) k.rod('panel', i % 2 ? C.terra : C.frost, [x, y, z], [x, y + band, z], r, r, 40);
        k.rod('steel', C.brass, [x, y - 0.144, z], [x, y + 0.144, z], r * 1.08, r * 1.08, 40);
        for (const dy of [-0.108, 0.108]) k.rod('steel', C.slate, [x, y + dy, z], [x, y + dy + 0.024, z], r * 1.09, r * 1.09, 40);
        for (let j = 0; j < 11; j++) {
          const a = (j + 0.5) * Math.PI / 11;
          k.rod('steel', C.steel, point(c, a, r * 1.07, y), point(c, a, r * 1.1, y), 0.035, 0.035, 6);
        }
      }
      k.add('panel', C.pearl, new T.SphereGeometry(r, 36, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, top, z));
      k.rod('steel', C.slate, [x, top + r * 0.55, z], [x, top + r * 0.6 + 0.15, z], 0.38, 0.31, 16);
      // A brass sight glass shows the direction of the liquid against the four bands.
      k.box('steel', C.brass, [x, (1.2 + top - 0.5) / 2, front + 0.055], [0.31, top - 1.7, 0.15]);
      k.box('gauge', shine(deep, 0.12 + 1.1 * on), [x, (1.2 + top - 0.5) / 2, front + 0.136], [0.19, top - 1.86, 0.012], { bevel: 0 });
      if (c === COLUMN_A) {
        // The inspector compares the two taps from the landings of the stair.
        for (const y of [STAIR.mid + 1.36, DECK.y + 1.36]) {
          const tap = (depth: number): V3 => point(c, STAIR.landing, r + depth, y);
          k.rod('steel', C.brass, tap(-0.02), tap(0.06), 0.18, 0.18, 18);
          k.rod('gauge', shine(deep, 0.12 + 1.1 * on), tap(0.06), tap(0.075), 0.125, 0.125, 18);
        }
      }
      plates.put(letter, [x + 0.46, 3.6, front - 0.005], 0.48);
      // The downcomer bends away from the bridge and drops behind the trestle.
      const leg = x + (c === COLUMN_A ? 0.125 : 0.11) * UNIT, rear = z - 2.98;
      pipe(k, c === COLUMN_A ? C.frost : C.brass, [[x, top + r * 0.6 + 0.1, z], [x, header, z], [leg, header, z], [leg, header, rear], [leg, BULB.y + (c === COLUMN_A ? 0.254 : 0.216), rear]], 0.009 * UNIT);
      for (let y = BULB.y + 1; y < header; y += 3.1) flangeOf(k, [leg, y, rear], [0, 1, 0], 0.278);
    });
    if (level > 2) k.part('beacon ' + letter, () => {
      k.rod('steel', C.brass, [x, header + 0.288, z], [x, beacon - 0.14, z], 0.096, 0.096, 12);
      k.rod('machine', C.carbon, [x, beacon - 0.22, z], [x, beacon - 0.16, z], 0.24, 0.24, 16);
      lamp(k, C.red, 6 * on, [x, beacon, z], [0.336, 0.336, 0.336]);
    });
    yield;
  }
}

/** Exactly the same walking line, steps and landings as the inspector uses. */
export function stairs(k: Kit, turn: 0 | 1) {
  const { inner, outer, from, step, lap } = STAIR, c = COLUMN_A, start = turn * (lap - 1);
  k.part('flight', () => {
    for (let i = start; i < start + lap - 1; i++) {
      const a = from + step * i, b = a + step, y = onSpiral(STAIRS, i + 1).y, rail = outer - 0.036;
      const rise = onSpiral(STAIRS, i + 2).y - y;
      k.add('steel', C.steel, arc(c, inner, outer, a, b, y, 0.053, 2));
      k.add('paint', C.ochre, arc(c, inner, outer, a, a + 0.016, y + 0.002, 0.04, 1));
      if (i % 3 === 0) k.rod('steel', C.slate, point(c, a, rail, y), point(c, a, rail, y + 1.02), 0.038, 0.038, 8);
      for (const h of [1.02, 0.53, -0.07]) k.rod('steel', h > 0 ? C.brass : C.carbon, point(c, a, rail, y + h), point(c, b, rail, y + h + rise), h > 0 ? 0.032 : 0.071, h > 0 ? 0.032 : 0.071, 7);
    }
  });
}

/** Keep the opening above the last treads clear to head height. The rings meet the
 * bridge on a chord. Rails stop at its edges and at the head of the ladder. */
export function galleries(k: Kit, level: number, on: number) {
  const { y, width, rail } = DECK, a = COLUMN_A, b = COLUMN_B;
  const rails = (c: Drum, high: number, start: number, end: number) => {
    const count = Math.ceil((end - start) * 3.6), at = (i: number, h: number) => point(c, start + (end - start) * i / count, c.ring - 0.04, high + h);
    for (let i = 0; i <= count; i++) {
      if (!(i % 2) || i === count) k.rod('steel', C.slate, at(i, 0), at(i, rail), 0.038, 0.038, 8);
      if (i) for (const h of [rail, rail / 2]) k.rod('steel', C.brass, at(i - 1, h), at(i, h), 0.034, 0.034, 8);
    }
  };
  const throat = (c: Drum) => Math.asin((width / 2) / c.ring);
  const gap = STAIR.landing - STAIR.gap;
  k.part('main gallery', () => {
    k.add('machine', C.carbon, arc(a, STAIR.inner, a.ring, STAIR.landing - STAIR.step, TAU + gap, y, 0.24, 40));
    k.add('steel', C.steel, arc(a, STAIR.inner, a.ring, STAIR.landing - STAIR.step, TAU + gap, y, 0.035, 40));
    const begin = STAIR.landing - STAIR.step;
    if (level === 1) rails(a, y, begin, TAU + gap);
    else { rails(a, y, begin, TAU - throat(a)); rails(a, y, throat(a), gap); }
    // Guard the drop beside the last few stairs.
    k.rod('steel', C.brass, point(a, gap, STAIR.inner + 0.04, y + rail), point(a, gap, a.ring, y + rail), 0.035, 0.035, 8);
    k.rod('steel', C.slate, point(a, gap, STAIR.inner + 0.04, y), point(a, gap, STAIR.inner + 0.04, y + rail), 0.035, 0.035, 8);
  });
  if (level < 2) return;
  k.part('second gallery', () => {
    k.add('machine', C.carbon, arc(b, b.radius + 0.16, b.ring, 0, TAU, y, 0.24, 48));
    rails(b, y, Math.PI + throat(b), 3 * Math.PI - throat(b));
  });
  const from = a.x + a.ring, to = b.x - b.ring, mid = (from + to) / 2, z = a.z;
  k.part('catwalk', () => {
    k.box('machine', C.carbon, [mid, y - 0.12, z], [to - from, 0.24, width], { bevel: 0 });
    for (const s of [-1, 1]) {
      const edge = z + s * (width / 2 - 0.04);
      for (const high of [rail, rail / 2]) k.rod('steel', C.brass, [from - 0.078, y + high, edge], [to + 0.11, y + high, edge], 0.034, 0.034, 8);
      k.rod('steel', C.slate, [mid, y, edge], [mid, y + rail, edge], 0.04, 0.04, 8);
      lamp(k, C.amber, 3 * on, [mid, y - 0.15, edge + s * 0.047], [0.56, 0.068, 0.012]);
    }
  });
  k.part('trestle', () => {
    const node = (s: number, i: number): V3 => [mid, 0.018 + (y - 0.269) * i / 4, z + s * (1.2 - 0.132 * i)];
    for (const s of [-1, 1]) k.rod('machine', C.carbon, node(s, 0), node(s, 4), 0.144, 0.144, 10);
    for (let i = 0; i < 4; i++) k.rod('steel', C.slate, node(i % 2 ? 1 : -1, i), node(i % 2 ? -1 : 1, i + 1), 0.084, 0.084, 8);
  });
  if (level < 3) return;
  const { y: high, ladder } = UPPER;
  k.part('upper deck', () => {
    k.add('machine', C.carbon, arc(a, STAIR.inner, a.ring, ladder + 0.24, ladder + TAU - 0.24, high, 0.24, 44));
    rails(a, high, ladder + 0.24, ladder + TAU - 0.24);
  });
  k.part('ladder', () => {
    const rung = (s: number, h: number) => point(a, ladder + s * 0.16, 0.076 * UNIT, h);
    for (const s of [-1, 1]) k.rod('steel', C.brass, rung(s, y), rung(s, high + rail), 0.043, 0.043, 9);
    for (let i = 1; i <= 10; i++) k.rod('steel', C.steel, rung(-1, y + i * 0.288), rung(1, y + i * 0.288), 0.034, 0.034, 8);
  });
}

/** A cut in the pearl shell over the sight glass. The real liquor and bubbles are visible
 * through the cut. The other side and the five braces keep the round silhouette. */
export function bulb(k: Kit, x: number, n: number, kind: Crystal, on: number) {
  const { z, y, radius: r } = BULB, { deep, clear } = liquorOf(kind);
  const leg = (i: number, h: number): V3 => [x + Math.cos(i * TAU / 5 + 0.3) * r, h, z + Math.sin(i * TAU / 5 + 0.3) * r];
  k.part('bulb ' + n, () => {
    const opening = 0.41;
    k.add('panel', C.pearl, new T.SphereGeometry(r, 36, 24, Math.PI / 2 + opening, TAU - 2 * opening).translate(x, y, z));
    k.add('glass', 0xd8ecf2, new T.SphereGeometry(r, 8, 24, Math.PI / 2 - opening, opening * 2).translate(x, y, z));
    k.add('gauge', shine(deep, 0.12 + 0.95 * on), new T.SphereGeometry(r * 0.85, 24, 16).translate(x, y, z));
    k.add('gauge', shine(clear, 0.1 + 0.9 * on), new T.SphereGeometry(r * 0.86, 24, 5, 0, TAU, 0, 0.62).translate(x, y, z));
    for (const s of [-1, 1]) {
      const curve: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = i * Math.PI / 16;
        curve.push([x + s * r * Math.sin(a) * Math.sin(opening), y + r * Math.cos(a), z + r * Math.sin(a) * Math.cos(opening)]);
      }
      k.hose('steel', C.steel, curve, 0.033, 26, 6);
    }
    k.rod('steel', C.brass, [x, y - 0.12, z], [x, y + 0.12, z], r * 1.03, r * 1.03, 40);
    k.rod('steel', C.steel, [x, y + r - 0.05, z], [x, y + r + 0.28, z], 0.432, 0.336, 16);
    for (let i = 0; i < 5; i++) {
      k.rod('machine', C.slate, leg(i, 0), leg(i, y), 0.144, 0.144, 10);
      k.rod('machine', C.joint, leg(i, 0.24), leg(i + 1, y - 0.72), 0.072, 0.072, 8);
      k.rod('steel', C.carbon, leg(i, 0), leg(i, 0.12), 0.27, 0.27, 10);
    }
    k.box('machine', C.joint, [x, y, z + r + 0.11], [0.528, 2.4, 0.19]);
    for (let i = -4; i <= 4; i++) k.box('paint', C.pearl, [x + 0.19, y + i * 0.23, z + r + 0.229], [i % 2 ? 0.1 : 0.19, 0.022, 0.008], { bevel: 0 });
  });
}

/** The two downcomers meet the brass and mint mains behind the trestle. Their branches
 * stop at the last tank. The feed reaches the heads from the back, below the belt. */
export function manifold(k: Kit, level: number, kind: Crystal) {
  const { deep } = liquorOf(kind), y = BULB.y, back = COLUMN_A.z - 2.98, { fill } = stationsAt(level);
  const tanks = bulbsAt(level), x = PUMP.x + 0.75;
  k.part('column links', () => {
    pipe(k, deep, [[BATH.x + 1.2, 0.85, -9.75], [COLUMN_A.x, 0.85, -9.75], [COLUMN_A.x, 0.85, COLUMN_A.z + 1.58]], 0.1);
    pipe(k, C.brass, [[COLUMN_B.x + 0.11 * UNIT, y, back], [inletAt(tanks.at(-1)!).x, y, back]], 0.216);
    pipe(k, C.mint, [[COLUMN_A.x + 0.125 * UNIT, y, back], [COLUMN_A.x + 0.125 * UNIT, y, back + 0.62], [37.59, y, back + 0.62], [37.59, y, -10.35], [x, y, -10.35], [x, PUMP.y, -10.35], [x, PUMP.y, PUMP.z - 0.195]], 0.192);
    // Three spans on pairs of steel legs. Carry the low return behind the cell rack.
    for (const xx of [28.85, 32.65, 36.3]) {
      for (const zz of [back - 0.39, back + 1.05]) k.rod('machine', C.carbon, [xx, 0, zz], [xx, y - 0.34, zz], 0.10, 0.10, 10);
      k.rod('machine', C.carbon, [xx, y - 0.34, back - 0.5], [xx, y - 0.34, back + 1.15], 0.15, 0.15, 10);
    }
    for (const centre of tanks) {
      const inlet = inletAt(centre), branch = inlet.x;
      pipe(k, C.brass, [[branch, y, back], [branch, y, BULB.z], [centre - BULB.radius * 1.03, y, BULB.z]], 0.155);
      k.rod('steel', C.steel, [branch, y, inlet.z], [branch, inlet.y - 0.003 * UNIT, inlet.z], 0.067, 0.067, 10);
    }
    pipe(k, C.brass, [[37.59, y, -10.35], [37.59, 0.48, -10.35], [fill, 0.48, -10.35], [fill, 0.48, -9.1], [fill, 2.9, -9.1], [fill, 2.9, BELT.z - 0.78]], 0.1);
    if (level > 2) pipe(k, C.brass, [[FLARE.x + 0.455, y, back - 0.216], [FLARE.x + 0.455, y, FLARE.z], [FLARE.x + 0.266, y, FLARE.z]], 0.14);
  });
  const { x: wheel, y: axis, z } = PUMP;
  k.part('return pump', () => {
    k.box('machine', C.slate, [wheel - 0.3, 0.24, z], [2.77, 0.48, 1.42]);
    k.box('steel', C.steel, [wheel - 0.84, 0.67, z], [1.01, 0.38, 0.82]);
    k.rod('paint', C.cobalt, [wheel - 1.53, axis, z], [wheel - 0.13, axis, z], 0.432, 0.432, 22);
    for (let i = 0; i < 12; i++) {
      const a = TAU * i / 12;
      k.box('paint', C.cobalt, [wheel - 0.85, axis + Math.cos(a) * 0.46, z + Math.sin(a) * 0.46], [0.96, 0.11, 0.075], { rot: [a, 0, 0], bevel: 0.01 });
    }
    k.rod('steel', C.steel, [wheel + 0.11, axis, z], [x, axis, z], 0.19, 0.19, 14);
    if (level > 1) pipe(k, C.mint, [[x, axis, z], [42.52, axis, z], [42.52, COOLERS.y, COOLERS.rows[0]!], [COOLERS.from, COOLERS.y, COOLERS.rows[0]!]], 0.165);
  });
}

export function coolers(k: Kit, level: number, on: number) {
  const { from, to, rows, y, z, radius: r } = COOLERS, mid = (from + to) / 2, base = 0.014 * UNIT;
  k.part('exchanger bed', () => {
    k.box('machine', C.slate, [mid, base / 2, z], [0.32 * UNIT, base, 0.15 * UNIT]);
    for (const x of [mid - 1.68, mid + 1.68]) k.box('machine', C.carbon, [x, (base + y - r) / 2, z], [0.48, y - r - base, 3.12]);
    if (level > 2) lamp(k, C.blue, on * 2.6, [mid, 0.19, z + 1.85], [5.76, 0.144, 0.096]);
  });
  rows.forEach((at, i) => k.part('cooler ' + (i + 1), () => {
    k.rod('panel', i ? C.pearl : C.steel, [from, y, at], [to, y, at], r, r, 30);
    for (const x of [from + 0.36, to - 0.36]) {
      k.rod('steel', C.brass, [x - 0.168, y, at], [x + 0.168, y, at], 0.888, 0.888, 30);
      flangeOf(k, [x, y, at], [1, 0, 0], 0.895);
    }
  }));
  k.part('cooler cap', () => {
    pipe(k, C.mint, [[to - 0.96, y + r, rows[0]!], [to - 0.96, 2.56, rows[0]!], [to - 0.96, 2.56, rows[1]!], [to - 0.96, y + r, rows[1]!]], 0.14);
    k.rod('machine', C.slate, [FAN.x, y + r, z], [FAN.x, FAN.y - 0.18, z], 1.08, 1.08, 26);
  });
}

export function stack(k: Kit) {
  const { x, z, brace, height } = FLARE;
  const truss = (sx: number, sz: number, y: number): V3 => {
    const w = (0.04 - 0.027 * y / brace) * UNIT;
    return [x + sx * w, y, z + sz * w];
  };
  k.part('flare stack', () => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) k.rod('machine', C.carbon, truss(i, j, 0), truss(i, j, brace), 0.12, 0.096, 10);
    for (let i = 0; i < 3; i++) {
      const lo = brace * i / 3, hi = brace * (i + 1) / 3;
      k.rod('steel', C.slate, truss(-1, 1, lo), truss(1, 1, hi), 0.072, 0.072, 8);
      k.rod('steel', C.slate, truss(1, -1, lo), truss(1, 1, hi), 0.072, 0.072, 8);
    }
    k.rod('panel', C.frost, [x, 0, z], [x, 0.75 * UNIT, z], 0.264, 0.264, 18);
    k.rod('machine', C.joint, [x, 0.745 * UNIT, z], [x, height - 0.036, z], 0.312, 0.48, 18);
    for (let y = 1.6; y < height; y += 3.25) flangeOf(k, [x, y, z], [0, 1, 0], 0.325);
  });
}
