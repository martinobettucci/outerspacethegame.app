/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { ResourceId } from '@atg/shared';
import * as T from 'three';
import type { Chorus } from './chorus';
import type { Plates } from './frame';
import { Kit } from './kit';
import { hue, lamp, screen, shadeless, stand } from './machines';
import type { Matter } from './matter';
import { lookOf, neck } from './mineLooks';
import {
  BELT, BENCH, CAGE, CRUSHER, DESK, DRUM, FACES, galleriesOf, HEAD, LIFT_BELT, onBelt, onLift, PLATE, POCKET, ROSTER, RUN, SHAFT, SKIP, skipAt,
  STACK, STANDS, surfaceOf, TAP, WALL, type Spot,
} from './minePlan';
import { glide } from './standby';
import { STAND_TOP } from './storeCrew';
import { chance, Streaks } from './water';

const iron = 0x4d5a5c, red = 0x8f3b22, grid = 0x59636a;

/** Frame of the wheels over the shaft, and what lines the shaft down to its last floor. */
export function shaft(k: Kit, plates: Plates, level: number, solid: boolean, on: number) {
  const S = surfaceOf(level), { from, to, split } = SHAFT, { sheave, top } = HEAD;
  k.part('shaft', () => {
    for (const x of [from + 0.1, to - 0.1]) { k.box('steel', grid, [x, (S + 2.7) / 2, -3.09], [0.12, S + 2.7, 0.12]); k.box('steel', grid, [x, S / 2, split], [0.12, S, 0.12]); }
    for (let y = 1.3; y < S; y += 2.2) k.box('steel', grid, [(from + to) / 2, y, split], [to - from - 0.2, 0.12, 0.09]);
    // The guides of the skip run behind it, clear of the chutes on its right.
    if (solid) for (const s of [-1, 1]) k.rod('steel', 0x9aa3a6, [SKIP.x + s * 0.5, -0.41, SKIP.z - 0.76], [SKIP.x + s * 0.5, S + 5.35, SKIP.z - 0.76], 0.04, 0.04, 8);
    for (const y of [...galleriesOf(level), S]) {
      k.box('steel', iron, [(from + to) / 2, y + 2.5, -3.02], [to - from - 0.06, 0.2, 0.1]);
      lamp(k, 0x7fe0a0, 2.4 * on, [from + 0.24, y + 2.5, -2.965], [0.12, 0.08, 0.01]);
      // A rail behind the cage keeps the skip apart.
      for (const h of [0.5, 1]) k.rod('steel', hue.hazard, [from + 0.2, y + h, split + 0.1], [to - 0.2, y + h, split + 0.1], 0.02, 0.02, 7);
    }
    // Lamps of the shaft, between two floors.
    for (const y of galleriesOf(level)) lamp(k, hue.warm, 4 * on, [from + 0.05, y + 3.6, -3.4], [0.05, 0.3, 0.08]);
  });
  k.part('headframe', () => {
    for (const x of [1.95, 6.05]) for (const z of [-2.62, -7.62]) {
      k.box('concrete', 0x6a675f, [x, S + 0.1, z], [0.5, 0.2, 0.5]);
      k.girder('paint', red, [x, S + 0.2, z], [x < 4 ? x + 0.5 : x - 0.3, S + top, z < -5 ? z + 0.45 : z], 0.26, 0.24);
    }
    for (const y of [2.95, 5.55, top]) for (const z of [-2.62, -7.3]) { const w = y / top; k.girder('paint', red, [1.95 + 0.5 * w, S + y, z], [6.05 - 0.3 * w, S + y, z], 0.2, 0.18); }
    for (const x of [2.45, 5.75]) k.girder('paint', red, [x, S + top, -2.6], [x, S + top, -7.2], 0.2, 0.18);
    for (const z of [-2.62, -7.62]) { if (z < -5) k.rod('paint', red, [2.05, S + 0.4, -7.55], [5.8, S + 2.8, -7.35], 0.05, 0.05, 8); k.rod('paint', red, [2.2, S + 3.1, z < -5 ? -7.35 : z], [5.75, S + 5.45, z < -5 ? -7.25 : z], 0.05, 0.05, 8); }
    // Bearings of the wheels, then the roof over them.
    for (const z of solid ? [SKIP.z - 0.24, SKIP.z + 0.24] : []) { k.box('machine', iron, [sheave.x, S + sheave.y - 0.02, z], [0.26, 0.24, 0.12]); k.girder('paint', red, [sheave.x, S + sheave.y + 0.1, z], [sheave.x, S + top - 0.08, z], 0.12, 0.1); }
    if (solid) k.girder('paint', red, [2.45, S + top, SKIP.z], [5.75, S + top, SKIP.z], 0.18, 0.6);
    k.box('machine', iron, [CAGE.x, S + 6.1, CAGE.z], [1.1, 0.8, 0.8], { bevel: 0.05 }); k.girder('paint', red, [2.45, S + 6.62, CAGE.z], [5.75, S + 6.62, CAGE.z], 0.22, 0.3);
    for (const x of [2.5, 5.7]) k.girder('paint', red, [x, S + 6.62, -2.6], [x, S + 6.62, -4.2], 0.16, 0.16);
    k.box('panel', 0x5a3b2c, [4.1, S + top + 0.17, -4.95], [4.4, 0.1, 5.7], { bevel: 0.02 });
    lamp(k, 0xff4a2a, 6, [4.1, S + top + 0.28, -2.4], [0.14, 0.12, 0.14], 'beacon');
  });
  galleriesOf(level).forEach((y, i) => plates.put(String(i + 1), [1.2, y + 2.2, -2.93], 0.9, { ink: '#d6c9a4' }));
}

/** The belt at the foot of the faces, and the closed pocket at its end that fills the skip. */
export function belt(k: Kit, y: number, on: number) {
  const { z, half, top, from, to } = BELT, long = from - to, mid = (from + to) / 2;
  k.at([0, y, 0], 0, () => {
    k.part('belt', () => {
      k.box('rubber', 0x24272a, [mid, top - 0.03, z], [long, 0.05, 2 * half - 0.12], { bevel: 0 });
      k.box('rubber', 0x1b1d1f, [mid, top - 0.24, z], [long, 0.03, 2 * half - 0.12], { bevel: 0 });
      for (const s of [-1, 1]) k.box('paint', iron, [mid, top - 0.08, z + s * half], [long, 0.16, 0.05]);
      k.rod('steel', hue.steel, [from, top - 0.13, z - half + 0.04], [from, top - 0.13, z + half - 0.04], 0.12, 0.12, 16);
      for (let x = to + 1.2; x < from; x += 2.4) for (const s of [-1, 1]) k.box('steel', grid, [x, (top - 0.16) / 2, z + s * (half - 0.03)], [0.08, top - 0.16, 0.06]);
      for (let x = to + 0.6; x < from; x += 0.8) k.rod('steel', 0x8d9296, [x, top - 0.1, z - half + 0.05], [x, top - 0.1, z + half - 0.05], 0.04, 0.04, 8);
      k.box('paint', hue.hazard, [from + 0.1, top - 0.1, z], [0.06, 0.34, 0.72]);
    });
    k.part('pocket', () => {
      const { from: a, to: b, front, high } = POCKET, deep = front - WALL - 0.06, c = (front + WALL + 0.06) / 2, x = (a + b) / 2;
      // A mouth is left for the belt.
      k.box('machine', 0x4c5a5e, [x, 0.17, c], [b - a, 0.34, deep], { bevel: 0.03 });
      k.box('machine', 0x4c5a5e, [x, (high + 0.98) / 2, c], [b - a, high - 0.98, deep], { bevel: 0.04 });
      k.box('machine', 0x4c5a5e, [a + 0.16, 0.66, c], [0.32, 0.66, deep]);
      k.box('machine', 0x424f53, [x, 0.66, front - 0.11], [b - a, 0.66, 0.2]);
      k.box('machine', 0x424f53, [x, 0.66, WALL + 0.17], [b - a, 0.66, 0.2]);
      for (let i = 0; i < 6; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [a + 0.15 + i * 0.28, 1.06, front + 0.006], [0.28, 0.1, 0.012], { bevel: 0 });
      // Its chute goes to the side of the skip.
      k.box('machine', 0x5a686c, [5.86, 1.31, SKIP.z], [1.68, 0.44, 0.7], { rot: [0, 0, 0.2] });
      lamp(k, hue.warm, 4 * on, [x, high - 0.16, front + 0.012], [0.7, 0.05, 0.02]);
    });
    k.part('pocket desk', () => {
      k.box('machine', 0x46565a, [7.45, 0.5, -5], [0.62, 1, 0.2]); k.box('paint', 0x24353a, [7.45, 1.02, -4.97], [0.66, 0.04, 0.26]);
      lamp(k, 0x7affbb, 2 * on, [7.3, 0.86, -4.896], [0.16, 0.05, 0.01]); lamp(k, hue.warm, 2 * on, [7.6, 0.86, -4.896], [0.16, 0.05, 0.01]);
    });
  });
}

/** Everything that takes the rock from the skip to the stores, or the gas from the shaft. */
export function crusher(k: Kit, S: number, on: number) {
  const { x, z, wide: w, deep: d, high: h } = CRUSHER, front = z + d / 2;
  k.at([0, S, 0], 0, () => k.part('crusher', () => {
    k.box('machine', 0x55514a, [x, 0.42, z], [w, 0.84, d], { bevel: 0.05 });
    k.box('machine', 0x66553f, [x, (2.05 + h) / 2, z], [w, h - 2.05, d], { bevel: 0.05 });
    for (const s of [-1, 1]) k.box('machine', 0x55514a, [x + s * (w / 2 - 0.09), 1.45, z], [0.18, 1.24, d]);
    k.box('machine', 0x3d3a35, [x, 1.45, z - 0.35], [w, 1.24, d - 0.7]);
    k.box('mesh', 0xb8b2a0, [x, 1.45, front - 0.02], [w - 0.36, 1.2, 0.01], { bevel: 0 });
    k.box('steel', hue.hazard, [x, 2.03, front + 0.01], [w - 0.3, 0.06, 0.03]); k.box('steel', hue.hazard, [x, 0.87, front + 0.01], [w - 0.3, 0.06, 0.03]);
    lamp(k, hue.warm, 5 * on, [x, 1.98, front - 0.12], [w - 0.7, 0.03, 0.06]);
    // From the skip to the crusher, closed all the way.
    k.box('machine', 0x5f5548, [5.32, SKIP.dock + 0.35, SKIP.z], [0.8, 1.1, 1.2]);
    k.box('machine', 0x5f5548, [6.5, SKIP.dock - 0.12, SKIP.z], [2.2, 0.62, 1], { rot: [0, 0, -0.24] });
    k.box('machine', 0x5f5548, [7.7, h + 0.1, SKIP.z], [0.9, 0.4, 1.1]);
    // Its outlet feeds the belt of the hall.
    k.box('machine', 0x5f5548, [8.7, 0.95, -8.05], [1.0, 1.1, 1.52]);
  }));
  pedestal(k, S);
}
/** A separator lies in its cradle: gas goes over the top, water stays below. */
export function separator(k: Kit, S: number, gas: ResourceId, on: number) {
  const { x, z } = CRUSHER, { vein } = lookOf(gas);
  k.at([0, S, 0], 0, () => k.part('gas line', () => {
    for (const s of [-0.75, 0.75]) k.box('steel', iron, [x + s, 0.45, z], [0.2, 0.9, 1.1]);
    k.rod('panel', 0xd3d8d4, [x - 1, 1.45, z], [x + 1, 1.45, z], 0.62, 0.62, 28);
    for (const s of [-1, 1]) k.rod('panel', 0xd3d8d4, [x + s * 1, 1.45, z], [x + s * 1.24, 1.45, z], 0.62, 0.32, 28);
    for (const s of [-0.75, 0.2, 0.75]) k.rod('paint', vein, [x + s, 1.45, z], [x + s + 0.07, 1.45, z], 0.64, 0.64, 28);
    k.box('shade', 0x0f1a1f, [x - 0.28, 1.45, z + 0.62], [0.5, 0.74, 0.06]); lamp(k, 0x54c8e8, 0.5 + 1.1 * on, [x - 0.28, 1.26, z + 0.655], [0.4, 0.28, 0.01], 'gauge'); lamp(k, vein, 0.3 + 0.9 * on, [x - 0.28, 1.6, z + 0.655], [0.4, 0.34, 0.01], 'gauge');
    // From the wellhead, then up to the stores.
    k.hose('steel', 0xaeb9b7, [[4.2, 2.1, z], [5.6, 2.55, z], [7.2, 2.55, z], [7.6, 2.1, z]], 0.13, 24, 12);
    k.hose('steel', 0xaeb9b7, [[x + 0.5, 2.05, z], [x + 0.6, 2.8, z - 0.6], [LIFT_BELT.from.x + 0.5, 3, LIFT_BELT.z], [12, 4.4, LIFT_BELT.z]], 0.13, 24, 12);
  }));
  pedestal(k, S);
}
const pedestal = (k: Kit, S: number) => k.part('gate pedestal', () => { const { x } = CRUSHER; k.box('steel', hue.dark, [x, S + 0.03, -4.66], [0.36, 0.06, 0.36]); k.rod('steel', 0x7e898c, [x, S + 0.06, -4.66], [x, S + 1, -4.66], 0.045, 0.03, 12); });

/** The wellhead over the shaft and the string that goes down to each gallery. */
export function string(k: Kit, level: number, gases: readonly ResourceId[], beside: boolean) {
  const S = surfaceOf(level), all = beside ? gases.slice(0, 3).map((g, i) => ({ g, x: 5.24, z: -6.95 + i * 0.16, r: 0.05 })) : [{ g: gases[0]!, x: SHAFT.x, z: SKIP.z, r: 0.12 }];
  k.part('gas line', () => all.forEach(({ g, x, z, r }, i) => {
    const { vein } = lookOf(g), foot = beside ? galleriesOf(level)[i % level]! : 0, top = beside ? S + 1.9 : S + 0.9;
    k.rod('steel', 0x9aa5a8, [x, foot + 0.5, z], [x, top, z], r, r, 16);
    for (let y = foot + 1.1; y < top - 0.2; y += 1.45) k.rod('paint', vein, [x, y, z], [x, y + 0.08, z], r * 1.5, r * 1.5, 16);
    if (!beside) neck(k, g, x, z, S + 0.9, S + 4.6);
  }));
}
/** The valve trees of one gallery and the pipe that gathers what they give. */
export function trees(k: Kit, y: number, gas: ResourceId, on: number) {
  const { vein } = lookOf(gas), z = BELT.z;
  k.at([0, y, 0], 0, () => k.part('gas line', () => {
    k.rod('steel', 0x9aa5a8, [SHAFT.x, 0.6, z], [FACES[2] + 1.2, 0.6, z], 0.12, 0.12, 16);
    for (let x = 7; x < 25; x += 2.5) { k.box('steel', iron, [x, 0.23, z], [0.14, 0.46, 0.3]); k.rod('paint', vein, [x + 1.2, 0.6, z], [x + 1.28, 0.6, z], 0.18, 0.18, 16); }
    for (const x of FACES) {
      k.rod('steel', 0x9aa5a8, [x, 0.6, z], [x, 1, z], 0.1, 0.1, 14); neck(k, gas, x, z, 0.95, 2.9);
      k.rod('steel', 0x9aa5a8, [x, 1.2, z], [x, 1.2, WALL - 0.05], 0.09, 0.09, 14); k.rod('paint', vein, [x, 1.2, -6.9], [x, 1.2, -6.82], 0.16, 0.16, 16);
      // The spindle of the wheel stands in front.
      k.box('steel', hue.dark, [x, 0.03, -4.78], [0.36, 0.06, 0.36]); k.rod('steel', 0x7e898c, [x, 0.06, -4.78], [x, 1, -4.78], 0.045, 0.03, 12); k.rod('steel', 0x9aa5a8, [x, 0.25, -4.78], [x, 0.6, z], 0.05, 0.05, 10);
      lamp(k, vein, 3 * on, [x + 0.26, 1.2, z + 0.1], [0.1, 0.1, 0.02]); k.box('machine', iron, [x + 0.2, 1.2, z], [0.26, 0.2, 0.16]);
    }
  }));
}
/** The gas that a generic mine taps beside its faces, one in each gallery. */
export function tap(k: Kit, y: number, gas: ResourceId, i: number, on: number) {
  const { vein } = lookOf(gas);
  k.at([0, y, 0], 0, () => k.part('gas line', () => {
    k.rod('steel', 0x9aa5a8, [TAP, 1.4, WALL], [TAP, 1.4, -6.68], 0.08, 0.08, 12); neck(k, gas, TAP, -6.68, 0.9, 2.5);
    k.hose('steel', 0x9aa5a8, [[TAP - 0.1, 1.05, -6.68], [TAP - 0.7, 1.2, -6.75], [TAP - 0.9, 2.4, -6.75], [TAP - 1.4, 3.03, -6.75]], 0.05, 16, 8);
    k.rod('steel', 0x9aa5a8, [TAP - 1.4, 3.03, -6.75], [5.24, 3.03, -6.95 + i * 0.16], 0.05, 0.05, 10);
    for (let x = 8; x < TAP - 2; x += 4) k.rod('paint', vein, [x, 3.03, -6.82 + i * 0.1], [x + 0.08, 3.03, -6.82 + i * 0.1], 0.08, 0.08, 12);
    lamp(k, vein, 3 * on, [TAP + 0.2, 1.4, -6.6], [0.1, 0.1, 0.02]);
  }));
}

/** Bed and bearings of the drum. Its desk stands in front. */
export function winder(k: Kit, S: number, on: number) {
  const { x, y, z, r } = DRUM;
  k.at([0, S, 0], 0, () => {
    k.part('winder', () => {
      k.box('concrete', 0x5e5b54, [x, 0.12, z], [2.6, 0.24, 1.7]);
      for (const s of [-1, 1]) { k.box('machine', iron, [x, (y - 0.12) / 2 + 0.12, z + s * 0.72], [0.62, y - 0.12, 0.16]); k.box('machine', 0x3a4548, [x, y, z + s * 0.72], [0.34, 0.34, 0.2]); }
      k.box('machine', 0x66553f, [x + 1.45, 0.62, z - 0.2], [0.7, 0.76, 1.1], { bevel: 0.05 });
      for (let i = 0; i < 6; i++) k.box('paint', i % 2 ? hue.hazard : hue.dark, [x - 1.17 + i * 0.4, 0.2, z + 0.856], [0.4, 0.1, 0.012], { bevel: 0 });
      void r;
    });
    k.part('desk', () => k.at([DESK.x, 0, DESK.z], 0, (a) => {
      a.box('machine', 0x46565a, [0, 0.45, -0.03], [1.9, 0.9, 0.56], { bevel: 0.05 }); a.box('paint', 0x24353a, [0, DESK.top - 0.035, 0.02], [2.1, 0.07, 0.8]);
      for (const s of [-0.5, 0.5]) { screen(a, s < 0 ? hue.cool : 0x7affbb, 1.4 * on, [s, 1.3, -0.2], 0.56, 0.36, s * 3); a.box('steel', 0x6d777b, [s, 1.03, -0.26], [0.07, 0.2, 0.05]); }
      for (let i = 0; i < 7; i++) a.box('paint', i % 3 ? 0x7b868a : hue.hazard, [-0.84 + i * 0.28, DESK.top + 0.012, 0.34], [0.06, 0.02, 0.05], { bevel: 0 });
      a.rod('machine', hue.dark, [STACK.x, 0.9, STACK.z], [STACK.x, STACK.y + 4 * STACK.step, STACK.z], 0.03, 0.03, 8);
      for (let i = 0; i <= 4; i++) a.rod('machine', hue.dark, [STACK.x, STACK.y + i * STACK.step - 0.012, STACK.z], [STACK.x, STACK.y + i * STACK.step + 0.012, STACK.z], 0.085, 0.085, 16);
    }));
  });
}

/** The way from the crusher or the separator to the lids of the stores. */
export function risers(k: Kit, S: number, spots: readonly Spot[], well: boolean) {
  const { z, half, from, bend, y } = LIFT_BELT, end = Math.max(...spots.map((s) => s.x)) + 0.3, angle = Math.atan2(y - from.y, bend - from.x), climb = Math.hypot(bend - from.x, y - from.y), part = well ? 'gas line' : 'lift belt';
  k.at([0, S, 0], 0, () => {
    k.part(part, () => {
      if (well) k.rod('steel', 0xaeb9b7, [12, 4.4, z], [bend, y, z], 0.13, 0.13, 14).rod('steel', 0xaeb9b7, [bend, y, z], [end, y, z], 0.13, 0.13, 14);
      else {
        k.box('rubber', 0x24272a, [(from.x + bend) / 2, (from.y + y) / 2 - 0.03, z], [climb, 0.05, 2 * half - 0.1], { rot: [0, 0, angle], bevel: 0 }); k.box('rubber', 0x24272a, [(bend + end) / 2, y - 0.03, z], [end - bend, 0.05, 2 * half - 0.1], { bevel: 0 });
        for (const s of [-1, 1]) { k.girder('paint', red, [from.x, from.y - 0.14, z + s * half], [bend, y - 0.14, z + s * half], 0.2, 0.05); k.girder('paint', red, [bend, y - 0.14, z + s * half], [end, y - 0.14, z + s * half], 0.2, 0.05); }
        k.box('machine', 0x5f5548, [end + 0.2, y + 0.05, z], [0.5, 0.6, 0.6]);
      }
      for (const x of [12.2, bend, ...(end > 20 ? [21.6] : [])]) { const h = x < bend ? from.y + ((x - from.x) / (bend - from.x)) * (y - from.y) : y; for (const s of [-1, 1]) k.rod('steel', grid, [x, 0, z + s * 0.22], [x, h - 0.2, z + s * 0.22], 0.045, 0.045, 8); }
      // A closed spout over each store.
      for (const s of spots) {
        const lid = s.y + s.height * 0.995;
        if (s.y > 0 || spots.length < 6) { k.box('machine', 0x5f5548, [s.x, y - 0.2, z + 0.35], [0.34, 0.5, 0.28]); k.rod('steel', 0x8d9296, [s.x, y - 0.3, z + 0.4], [s.x, lid + 0.12, s.z], 0.11, 0.11, 14); k.rod('steel', 0x8d9296, [s.x, lid + 0.14, s.z], [s.x, lid + 0.005, s.z], 0.13, 0.13, 14); }
      }
    });
    if (spots.length > 6) k.part('store shelf', () => {
      const [a, b] = [spots[0]!.x - 0.86, spots[5]!.x + 0.86], q = spots[0]!.z, base = spots[6]!.y;
      k.box('steel', grid, [(a + b) / 2, base - 0.06, q], [b - a, 0.12, 1.66]);
      for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) k.box('paint', iron, [a + (i * (b - a)) / 6, (base - 0.12) / 2, q + s * 0.76], [0.09, base - 0.12, 0.09]);
    });
  });
}

/** Duty board, level plate, sample bench and the stands of the small cases. */
export function posts(k: Kit, plates: Plates, S: number, level: number, on: number, canUpgrade: boolean, staffed: boolean) {
  k.at([0, S, 0], 0, () => {
    const boards = [[ROSTER, true], [PLATE, false]] as const;
    for (const [post, roster] of boards) if (staffed || !roster) k.part(roster ? 'duty board' : 'level board', () => k.at([post.x, 0, post.z], 0, (a) => {
      a.box('steel', hue.dark, [0, 0.06, 0], [0.86, 0.12, 0.6]); a.girder('paint', iron, [0, 0.12, 0], [0, 1.3, 0], 0.2, 0.2);
      a.box('paint', 0x5f5a4a, [0, 1.56, 0], [1.08, 1.14, 0.22]); a.box('shade', 0x15181a, [0, 1.56, 0.12], [0.93, 0.98, 0.04]); lamp(a, hue.warm, 3 * on, [0, 2.08, 0.15], [0.89, 0.032, 0.047]);
      if (roster) screen(a, 0x5cf1c2, 1.3 * on, [0, 1.54, 0.19], 0.76, 0.74);
      else {
        if (canUpgrade) for (const s of [-1, 1]) a.rod('paint', hue.hazard, [s * 0.31, 1.72, 0.17], [0, 1.95, 0.17], 0.04);
        plates.put(String(level), [post.x, S + (canUpgrade ? 1.39 : 1.56), post.z + 0.15], 0.48);
      }
    }));
    k.part('sample bench', () => k.at([BENCH.x, 0, BENCH.z], 0, (a) => {
      for (const s of [-0.86, 0.86]) for (const d of [-0.28, 0.28]) a.box('steel', 0x7d878a, [s, (BENCH.top - 0.05) / 2, d], [0.06, BENCH.top - 0.05, 0.06]);
      a.box('tiles', 0xd9ddd6, [0, BENCH.top - 0.03, 0.02], [1.94, 0.06, 0.8]); a.box('machine', 0x56645f, [0.55, 1.12, -0.2], [0.5, 0.34, 0.3]); lamp(a, 0x7affbb, 1.6 * on, [0.55, 1.16, -0.045], [0.34, 0.16, 0.01]);
      // Cores drawn from the rock, side by side.
      for (let i = 0; i < 5; i++) a.rod('rock', [0x6d6660, 0x8a7a66, 0x554f4b][i % 3]!, [-0.86, BENCH.top + 0.035, -0.28 + i * 0.085], [0.1, BENCH.top + 0.035, -0.28 + i * 0.085], 0.034, 0.034, 10);
    }));
    STANDS.forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
  });
}

/** Pieces of what the mine digs, on a belt. They begin and end inside something closed. */
export class Lumps {
  readonly mesh: T.InstancedMesh;
  private m = new T.Matrix4(); private q = new T.Quaternion(); private e = new T.Euler(); private p = new T.Vector3(); private s = new T.Vector3();
  constructor(m: Matter, readonly count: number, color: (i: number) => number, private size: number) {
    this.mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), m.of('rock'), count);
    // The matter of the room asks each corner for its colour and its edge: white, and none.
    const g = this.mesh.geometry, n = g.getAttribute('position').count;
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('edge', new T.BufferAttribute(new Float32Array(n), 1));
    this.mesh.name = 'Lumps'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, new T.Color(color(i)));
  }
  set(place: (i: number, p: T.Vector3) => number) {
    for (let i = 0; i < this.count; i++) {
      const k = place(i, this.p) * this.size * (0.7 + 0.6 * chance(i, 6));
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q.setFromEuler(this.e.set(chance(i, 7) * 6, chance(i, 8) * 6, chance(i, 9) * 6)), this.s.set(k, k * 0.8, k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** What moves with the output: skip, ropes, wheels, crusher and belts on one clock. A well has a
 * compressor and gas in its pipes instead. */
export function moving(m: Matter, root: T.Group, heard: Chorus, level: number, seams: readonly ResourceId[], spots: readonly Spot[], { solid, well }: { solid: boolean; well: boolean }) {
  const S = surfaceOf(level), floors = galleriesOf(level), { sheave } = HEAD, make = (name: string, part: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(part, () => draw(k)); const o = shadeless(m.mesh(k, name)); root.add(o); return o; };
  const drum = make('Drum', 'drum', (k) => {
    const { r } = DRUM;
    if (solid) {
      k.rod('machine', 0x6b706e, [0, 0, -0.42], [0, 0, 0.42], r - 0.1, r - 0.1, 30);
      for (const s of [-1, 1]) { k.rod('paint', red, [0, 0, s * 0.44], [0, 0, s * 0.52], r, r, 30); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.box('steel', 0xc9b27a, [Math.cos(a) * 0.45, Math.sin(a) * 0.45, s * 0.535], [0.6, 0.09, 0.03], { rot: [0, 0, a], bevel: 0 }); } }
      for (let i = -4; i <= 4; i++) k.rod('steel', 0x2b2e30, [0, 0, i * 0.09 - 0.03], [0, 0, i * 0.09 + 0.03], r - 0.07, r - 0.07, 30);
    } else {
      k.add('paint', red, new T.TorusGeometry(r - 0.08, 0.08, 10, 36)); k.rod('steel', 0x9aa3a6, [0, 0, -0.55], [0, 0, 0.55], 0.1, 0.1, 16);
      for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; k.box('paint', red, [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], [0.7, 0.1, 0.07], { rot: [0, 0, a] }); }
    }
  });
  drum.position.set(DRUM.x, S + DRUM.y, DRUM.z);
  let skip: T.Group | undefined, rope: T.Group | undefined, wheel: T.Group | undefined, rolls: T.Group[] = [];
  if (solid) {
    skip = make('Skip', 'skip', (k) => {
      const { half, deep, high } = SKIP;
      k.box('machine', 0x7d5a34, [0, high / 2, 0], [2 * half, high - 0.1, 2 * deep], { bevel: 0.05 });
      for (const s of [-1, 1]) { k.box('steel', hue.steel, [s * (half - 0.03), high / 2, 0], [0.08, high, 2 * deep + 0.06]); k.box('paint', hue.hazard, [0, high / 2 + s * 0.6, deep + 0.01], [2 * half - 0.2, 0.1, 0.02], { bevel: 0 }); }
      k.box('steel', iron, [0, high + 0.03, 0], [2 * half + 0.04, 0.08, 2 * deep]); k.rod('steel', hue.steel, [0, high + 0.06, 0], [0, high + 0.28, 0], 0.07, 0.04, 12);
    });
    skip.position.set(SKIP.x, 0, SKIP.z);
    rope = make('Rope', 'rope', (k) => k.rod('steel', 0x26292b, [0, 0, 0], [0, 1, 0], 0.022, 0.022, 7));
    rope.position.set(SKIP.x - 0.02, 0, SKIP.z);
    wheel = make('Sheave', 'sheave', (k) => {
      k.add('paint', red, new T.TorusGeometry(sheave.r - 0.05, 0.045, 8, 32)); k.rod('steel', hue.steel, [0, 0, -0.17], [0, 0, 0.17], 0.07, 0.07, 14);
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.rod('paint', red, [0, 0, 0], [Math.cos(a) * (sheave.r - 0.07), Math.sin(a) * (sheave.r - 0.07), 0], 0.02, 0.02, 7); }
    });
    wheel.position.set(sheave.x, S + sheave.y, SKIP.z);
    // Over the wheel and down to the drum: it runs along itself, so it never seems to move.
    make('Winder rope', 'rope', (k) => {
      const a = [sheave.x, S + sheave.y], b = [DRUM.x, S + DRUM.y], dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, far = Math.hypot(dx, dy), tilt = Math.atan2(dy, dx) + Math.acos((sheave.r - DRUM.r) / far);
      k.rod('steel', 0x26292b, [a[0]! + Math.cos(tilt) * (sheave.r + 0.02), a[1]! + Math.sin(tilt) * (sheave.r + 0.02), SKIP.z], [b[0]! + Math.cos(tilt) * (DRUM.r + 0.02), b[1]! + Math.sin(tilt) * (DRUM.r + 0.02), DRUM.z], 0.022, 0.022, 7);
    });
    rolls = [-1, 1].map((s) => {
      const o = make('Roll', 'roll', (k) => { k.rod('machine', 0x74706a, [0, 0, -0.26], [0, 0, 0.26], 0.27, 0.27, 20); for (let i = 0; i < 9; i++) { const a = (i * Math.PI * 2) / 9; k.box('steel', 0xa8a49c, [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0], [0.12, 0.07, 0.5], { rot: [0, 0, a], bevel: 0 }); } });
      o.position.set(CRUSHER.x + s * 0.4, S + 1.42, CRUSHER.z + 0.64);
      return o;
    });
  }
  // Rock on the belts, one kind for each face.
  const solids = seams.filter((_, i) => i < 9), far = BELT.from - 0.2 - (POCKET.to - 0.75), all = floors.flatMap((y, g) => (solid ? FACES.map((x, i) => ({ y, x, look: lookOf(solids[(g * 3 + i) % solids.length]!) })) : []));
  const EACH = 14, dug = all.length ? new Lumps(m, all.length * EACH, (i) => { const l = all[Math.floor(i / EACH)]!.look; return i % 3 ? l.stone : l.vein; }, 0.1) : undefined;
  const end = Math.max(...spots.map((s) => s.x)) + 0.25, ways = LIFT_BELT, climb = Math.hypot(ways.bend - ways.from.x, ways.y - ways.from.y) + end - ways.bend;
  const lifted = solid ? new Lumps(m, 60, (i) => { const l = lookOf(solids[i % solids.length]!); return i % 3 ? l.stone : l.vein; }, 0.085) : undefined;
  const gas = well || seams.length > 9 ? new Streaks(90, lookOf(seams.at(-1)!).vein, [0.05, 0.16, 0.05]) : undefined;
  for (const o of [dug, lifted, gas]) if (o) root.add(o.mesh);
  let clock = 3, now = 0, first = true;
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false) {
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += dt * now;
    if (skip && rope && wheel) {
      const s = skipAt(clock, level), low = S + sheave.y - (s.y + SKIP.high + 0.27);
      skip.position.y = s.y; rope.position.y = s.y + SKIP.high + 0.27; rope.scale.y = low;
      wheel.rotation.z = -s.y / sheave.r; drum.rotation.z = -s.y / DRUM.r;
      const run = heard.speed('winder', s.y);
      heard.motor('winder', 'cable', [DRUM.x, S + DRUM.y, DRUM.z], run, 1.35, 0.5);
      if (heard.passes('load', s.load, 0.08)) heard.strike('tip', [SKIP.x, s.y + 1, SKIP.z], 0.5);
      if (heard.passes('tip', s.tip, 0.12)) heard.strike('tip', [SKIP.x + 1, s.y + 1, SKIP.z], 0.8);
      rolls.forEach((r, i) => { r.rotation.z = (i ? 1 : -1) * clock * 1.3 + i * 0.35; });
      heard.motor('crusher', 'crusher', [CRUSHER.x, S + 1.4, CRUSHER.z], heard.speed('crusher', clock), 1, 0.5);
      heard.motor('lift belt', 'belt', [ways.bend, S + ways.y, ways.z], heard.speed('lift belt', clock), 1, 0.26);
      floors.forEach((y, i) => heard.motor('belt ' + i, 'belt', [16, y + 0.6, BELT.z], heard.speed('belt ' + i, clock), 1, 0.34));
    } else {
      drum.rotation.z = clock * 2.4;
      heard.motor('compressor', 'compressor', [DRUM.x, S + DRUM.y, DRUM.z], heard.speed('compressor', clock), 1, 0.5);
      heard.motor('separator', 'separator', [CRUSHER.x, S + 1.4, CRUSHER.z], heard.speed('separator', clock), 1, 0.36);
    }
    dug?.set((i, p) => {
      const w = all[Math.floor(i / EACH)]!, u = ((i % EACH) / EACH + chance(i, 1) * 0.04 + (clock * RUN) / (far + 1.2)) % 1, s = u * (far + 1.2), side = (chance(i, 2) - 0.5) * 0.34;
      // It falls from the foot of its face, then rides into the pocket. Whatever is through waits inside, unseen.
      const fall = Math.min(1, s / 0.6), x = w.x + (chance(i, 3) - 0.5) * 2.4, at = onBelt(1 - (x - (POCKET.to - 0.75)) / far);
      p.set(at.x - Math.max(0, s - 0.6), w.y + at.y + 0.42 * (1 - fall * fall), BELT.z + side - 0.62 * (1 - fall));
      return p.x < POCKET.to - 0.7 ? 0 : Math.min(1, s / 0.16);
    });
    lifted?.set((i, p) => {
      const u = ((i + chance(i, 1) * 0.5) / 60 + (clock * RUN) / climb) % 1, at = onLift(u, end);
      p.set(at.x, S + at.y, ways.z + (chance(i, 2) - 0.5) * 0.3);
      return 1;
    });
    if (gas && now > 0) heard.voice({
      id: 'riser', clip: 'bottle', at: [solid ? 5.24 : SHAFT.x, 0.7 + (S - 0.2) / 2, solid ? -6.8 : SKIP.z],
      power: 0.32 * Math.sqrt(now),
    });
    gas?.set((i, p, q) => {
      q.identity();
      const u = (chance(i, 1) + clock * 0.16 * (0.8 + 0.4 * chance(i, 2))) % 1, a = chance(i, 3) * 6.28, r = solid ? 0.09 : 0.17;
      p.set((solid ? 5.24 : SHAFT.x) + Math.cos(a) * r, 0.7 + u * (S - 0.2), (solid ? -6.8 : SKIP.z) + Math.abs(Math.sin(a)) * r);
      return now > 0 && chance(i, 4) < 0.25 + 0.75 * now ? 1 : 0;
    });
  };
}

/** The cage of the people and its gates. It goes with the feet of whoever rides it, and a gate opens
 * only while the cage is behind it. */
export function cage(m: Matter, root: T.Group, heard: Chorus, level: number) {
  const S = surfaceOf(level), floors = [S, ...galleriesOf(level)], { x, z, half, deep, front, high: tall } = CAGE, cab = new Kit(), leaf = new Kit(), w = half - 0.08;
  cab.part('cage', () => {
    cab.box('steel', 0x7c8488, [0, -0.035, -0.02], [2 * w, 0.06, 2 * deep - 0.24]); cab.box('paint', hue.hazard, [0, tall, -0.02], [2 * w, 0.07, 2 * deep - 0.24]);
    for (const s of [-1, 1]) { for (const d of [-1, 1]) cab.box('paint', hue.hazard, [s * (w - 0.03), tall / 2, d * (deep - 0.2)], [0.05, tall, 0.05]); cab.box('mesh', 0xb8b2a0, [s * (w - 0.03), tall / 2, 0], [0.01, tall - 0.1, 2 * deep - 0.4], { bevel: 0 }); }
    cab.box('mesh', 0xb8b2a0, [0, tall / 2, -deep + 0.2], [2 * w - 0.1, tall - 0.1, 0.01], { bevel: 0 });
    cab.box('lamp', new T.Color(hue.warm).multiplyScalar(4), [0, tall - 0.05, 0], [0.5, 0.02, 0.3], { bevel: 0 }); cab.rod('steel', hue.steel, [0, tall + 0.03, 0], [0, tall + 0.2, 0], 0.07, 0.03, 10);
  });
  leaf.part('gate', () => {
    for (const s of [-1, 1]) leaf.box('steel', hue.hazard, [s * (half / 2 - 0.04), 1.06, 0], [0.035, 2.06, 0.022], { bevel: 0.004 });
    for (const y of [0.05, 1.05, 2.07]) leaf.box('steel', hue.hazard, [0, y, 0], [half - 0.06, 0.035, 0.022], { bevel: 0.004 });
    leaf.box('mesh', 0xd2ccb8, [0, 1.06, 0], [half - 0.1, 2, 0.008], { bevel: 0 });
  });
  const cabin = shadeless(m.mesh(cab, 'Cage')), line = new Kit();
  line.part('rope', () => line.rod('steel', 0x26292b, [0, 0, 0], [0, 1, 0], 0.018, 0.018, 7));
  const rope = shadeless(m.mesh(line, 'Cage rope')), gates = floors.map((y) => [-1, 1].map((s) => { const d = shadeless(m.mesh(leaf, 'Gate')); d.position.set(x + (s * half) / 2, y + 0.005, front); root.add(d); return d; }));
  cabin.position.set(x, S, z); rope.position.set(x, 0, z);
  root.add(cabin, rope);
  let high = S;
  const open = floors.map(() => 0);
  return (dt: number, rider?: { x: number; y: number; z: number; still: boolean; next: number }) => {
    const near = !!rider && Math.abs(rider.x - x) < 0.35 && rider.z < SHAFT.wait + 0.08, inside = near && rider!.z < front - 0.2;
    if (rider && near) high = inside ? rider.y : floors.reduce((a, y) => (Math.abs(y - rider.y) < Math.abs(a - rider.y) ? y : a));
    cabin.position.y = high;
    rope.position.y = high + tall + 0.19; rope.scale.y = S + 5.69 - rope.position.y;
    const floor = floors.findIndex((y) => Math.abs(y - high) < 0.02), leaves = inside && rider!.still && Math.abs(rider!.next - high) > 0.1;
    floors.forEach((y, i) => {
      const goal = near && i === floor && Math.abs(rider!.y - high) < 0.05 && !leaves ? 1 : 0;
      open[i] = dt > 0 ? open[i]! + T.MathUtils.clamp(goal - open[i]!, -dt / 1.1, dt / 1.1) : goal;
      const slide = T.MathUtils.smootherstep(open[i]!, 0, 1) * (half - 0.08);
      gates[i]!.forEach((d, k) => { d.position.x = x + (k ? 1 : -1) * (half / 2 + slide); });
      heard.motor('gate-' + i, 'room/cage', [x, y + 1.2, front], heard.speed('gate-' + i, slide), 0.7, 0.25);
    });
    heard.motor('cage', 'cable', [x, high + 1.2, z], heard.speed('cage', high), 1.4, 0.3);
  };
}
