/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/GAME_BOOK.md §9 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { GEAR, roomCapacity, WAREHOUSE_L1_CAPACITY, type HullSize } from '@atg/shared';
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { buildUnit } from '../colonyModels';
import { shrouded } from '../groundCraft';
import { bake } from './bake';
import { buildGear } from '../props';
import { buildVessel } from '../vessels';
import { cutFrame, hall, highBay, markings, Plates, type Gap } from './frame';
import { Kit, settle, type V3 } from './kit';
import type { Shaft } from './lens';
import { caseKit, containerKit, crane, forklift, hue, lamp, pallet, screen, stand, tug } from './machines';
import { Chorus } from './chorus';
import { crewOf, type Vehicle } from './crew';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { DESK, FORK, GALLERY, HAUL, PILES, STAND_TOP, standsOf, storeShift, forkWay } from './storeCrew';
import { aisleOf, articles, bayOf, levelOf, shelfOf, STORE, storeRoom, vehicles } from './sidePlan';

/** Metres for one unit of the models of the game. */
const UNIT_METRES = { s: 3.7, m: 6, l: 5.6 } as const;
/** How deep a bay goes behind the lane, in metres. */
const DEEP = { s: 7, m: 9.5, l: 12 } as const;

/** Steel racks of one stretch, the frames of the vehicle bays, and their lamps. */
function structure(k: Kit, plates: Plates, s: number, on: number) {
  const o = s * STORE.stretch, r = STORE.rack, zf = STORE.front, top = r.tiers * r.tier;
  const post = (x: number, z: number, h: number) => {
    k.box('paint', hue.upright, [x, h / 2, z], [0.11, h, 0.09], { bevel: 0.012 });
    k.box('paint', hue.hazard, [x, 0.3, z + 0.02], [0.17, 0.6, 0.15], { bevel: 0.02 });
  };
  const brace = (ax: number, az: number, bx: number, bz: number, h: number) => {
    for (let y = 0.25, f = 0; y < h - 1; y += 1.07, f ^= 1) k.rod('paint', hue.upright, f ? [ax, y, az] : [bx, y, bz], f ? [bx, y + 1.07, bz] : [ax, y + 1.07, az], 0.024, 0.024, 5, false);
  };
  const rack = (cx: number, cz: number, cells: number, along: 'x' | 'z') => k.part('rack', () => {
    const X = (u: number, v: number): [number, number] => along === 'x' ? [cx + u, cz + v] : [cx + v, cz + u], w = cells * r.cell;
    for (let i = 0; i <= cells; i++) {
      const u = i * r.cell - w / 2, [ax, az] = X(u, -0.6), [bx, bz] = X(u, 0.6);
      post(ax, az, top + 0.5); post(bx, bz, top + 0.5); brace(ax, az, bx, bz, top + 0.5);
    }
    for (let t = 0; t <= r.tiers; t++) for (const v of [-0.6, 0.6]) {
      if (!t) continue;
      const [ax, az] = X(-w / 2, v), [bx, bz] = X(w / 2, v), y = t * r.tier + 0.02;
      k.box('paint', hue.beam, [(ax + bx) / 2, y, (az + bz) / 2], along === 'x' ? [w - 0.08, 0.15, 0.06] : [0.06, 0.15, w - 0.08], { bevel: 0.012 });
    }
    for (let t = 1; t <= r.tiers; t++) k.box('mesh', 0x7e868b, [cx, t * r.tier + 0.08, cz], along === 'x' ? [w - 0.1, 0.012, 1.14] : [1.14, 0.012, w - 0.1], { bevel: 0 });
    for (let t = 1; t < r.tiers; t++) for (let i = 0; i < cells; i++) {
      const [x, z] = X((i + 0.5) * r.cell - w / 2 - 0.8, along === 'x' ? 0.637 : 0);
      if (along === 'x') k.box('cloth', 0xe6dfc6, [x, t * r.tier + 0.02, z], [0.2, 0.1, 0.01], { bevel: 0 });
    }
  });
  const x0 = o + r.x, xa = x0 + 2 * r.cell, xb = xa + r.aisle;
  rack(x0 + r.cell, zf - 0.75, 2, 'x');
  rack(xb + r.cell, zf - 0.75, 2, 'x');
  rack(xa - 0.75, zf - 1.65 - (r.deep * r.cell) / 2, r.deep, 'z');
  rack(xb + 0.75, zf - 1.65 - (r.deep * r.cell) / 2, r.deep, 'z');
  // The aisle is bridged and carries its sign.
  k.part('aisle sign', () => {
  k.girder('paint', hue.upright, [xa, top + 0.35, zf - 0.2], [xb, top + 0.35, zf - 0.2], 0.3, 0.2);
  k.box('paint', 0x18344f, [(xa + xb) / 2, top - 0.35, zf - 0.12], [2.7, 0.95, 0.09]);
  });
  plates.put(String.fromCharCode(65 + s) + (s + 1), [(xa + xb) / 2, top - 0.35, zf - 0.07], 0.9, { ink: '#f0e6c4' });
  k.part('guard', () => { for (const x of [xa - 1.2, xb + 1.2]) k.box('paint', hue.hazard, [x, 0.22, zf + 0.12], [2.3, 0.3, 0.14], { bevel: 0.04 }); });

  // Vehicle bays: heavy frames, a deck for each tier.
  k.part('bay', () => { for (const size of ['s', 'm', 'l'] as const) {
    const b = STORE[size], left = o + b.x, w = b.cols * b.width, deep = DEEP[size], h = b.tiers * b.tier;
    const mid = zf - deep / 2, color = size === 's' ? 0x4f5b52 : size === 'm' ? 0x55524a : 0x4a5058;
    for (let c = 0; c <= b.cols; c++) for (const z of [zf, zf - deep]) {
      const x = left + c * b.width;
      k.girder('paint', color, [x, 0, z], [x, h + 0.25, z], 0.36, 0.34);
      k.box('steel', hue.dark, [x, 0.06, z], [0.62, 0.12, 0.62]);
      for (let i = 0; i < 6 && z === zf; i++) k.box('paint', i % 2 ? 0x17191b : hue.hazard, [x, 0.3 + i * 0.2, z + 0.19], [0.36, 0.2, 0.02], { bevel: 0 });
    }
    for (let t = 1; t <= b.tiers; t++) {
      const y = t * b.tier;
      k.girder('paint', color, [left - 0.18, y - 0.1, zf], [left + w + 0.18, y - 0.1, zf], 0.44, 0.3);
      k.girder('paint', color, [left, y - 0.1, zf - deep], [left + w, y - 0.1, zf - deep], 0.44, 0.3);
      for (let c = 0; c <= b.cols; c++) k.girder('paint', color, [left + c * b.width, y - 0.12, zf], [left + c * b.width, y - 0.12, zf - deep], 0.36, 0.2);
      k.box('machine', 0x4d555b, [left + w / 2, y + 0.06, mid], [w, 0.07, deep - 0.2], { bevel: 0 });
      for (let i = 0; i < Math.round(w / 0.62); i++) k.box('paint', i % 2 ? 0x17191b : hue.hazard, [left + (i + 0.5) * 0.62, y + 0.05, zf + 0.165], [0.62, 0.1, 0.02], { bevel: 0 });
    }
    // Walls behind and between the bays, with hooks and folded chocks.
    k.ribs('paint', 0x3b464d, [left + w / 2, h / 2, zf - deep + 0.25], w, h, 0.7, 0.08);
    for (let c = 0; c <= b.cols; c++) k.box('mesh', 0x6c757b, [left + c * b.width, h / 2, mid], [0.02, h, deep - 0.5], { bevel: 0 });
    for (let t = 0; t < b.tiers; t++) for (let c = 0; c < b.cols; c++) {
      const x = left + (c + 0.5) * b.width, y = t * b.tier, up = y + b.tier - 0.42;
      for (const q of [zf - 1.1, zf - deep * 0.55]) {
        k.box('machine', 0x59626a, [x, up, q], [b.width * 0.5, 0.09, 0.24]);
        lamp(k, t % 2 ? hue.white : hue.warm, 5.5 * on, [x, up - 0.055, q], [b.width * 0.46, 0.025, 0.12]);
      }
      for (const u of [-1, 1]) {
        k.box('paint', hue.hazard, [x + u * b.width * 0.2, y + 0.16, mid], [0.12, 0.05, deep * 0.72], { bevel: 0.01 });
        k.box('steel', 0x777f85, [x + u * b.width * 0.36, y + 0.2, zf - deep + 0.7], [0.5, 0.22, 0.24], { bevel: 0.04 });
        k.rod('steel', 0x8b9297, [x + u * b.width * 0.3, y + b.tier - 0.45, zf - deep + 1.4], [x + u * b.width * 0.3, y + b.tier - 1.0, zf - deep + 1.4], 0.03, 0.03, 6);
      }
      const n = s * WAREHOUSE_L1_CAPACITY[size] + t * b.cols + c + 1;
      plates.put(size.toUpperCase() + String(n).padStart(2, '0'), [x - b.width / 2 + 1.0, y + b.tier - 0.1, zf + 0.16], 0.34, { ink: '#f0e6c4' });
      plates.put(String(n).padStart(2, '0'), [x, y + b.tier * 0.56, zf - deep + 0.36], b.tier * 0.42, { ink: '#8f9a9c' });
    }
  } });
}

/** Office and walkway on the back wall: the far end of the room is lived in. */
function gallery(k: Kit, from: number, to: number, D: number, on: number, a: number) {
  const z = -D + 1.3, y = GALLERY;
  k.box('machine', 0x3f484f, [(from + to) / 2, y, z], [to - from, 0.1, 1.9], { bevel: 0 });
  k.girder('paint', 0x4a5158, [from, y - 0.2, z + 0.95], [to, y - 0.2, z + 0.95], 0.34, 0.16);
  for (const h of [0.55, 1.08]) k.rod('paint', hue.hazard, [from, y + h, z + 0.95], [to, y + h, z + 0.95], 0.03, 0.03, 6);
  for (let x = from + 0.7; x < to; x += 1.8) k.rod('paint', hue.hazard, [x, y, z + 0.95], [x, y + 1.08, z + 0.95], 0.03, 0.03, 6);
  k.box('panel', 0x59656e, [a, y + 1.75, -D + 0.75], [9.4, 3.3, 1.1]);
  for (let i = 0; i < 5; i++) {
    lamp(k, i === 3 ? hue.white : hue.warm, (0.9 + ((i * 7) % 4) * 0.35) * on, [a - 3.6 + i * 1.8, y + 1.95, -D + 1.33], [1.55, 1.35, 0.03]);
    const u = a - 3.6 + i * 1.8;
    // What stands in the office shows against the light: desk, cupboard, blind, lamp.
    k.box('shade', 0x2a2621, [u, y + 1.42, -D + 1.36], [1.55, 0.3, 0.02], { bevel: 0 });
    if (i % 2) k.box('shade', 0x2a2621, [u + 0.42, y + 1.75, -D + 1.36], [0.5, 0.95, 0.02], { bevel: 0 });
    else screen(k, 0x67e8ff, 1.6 * on, [u - 0.25, y + 1.75, -D + 1.37], 0.46, 0.3, i);
    for (let q = 0; q < (i === 2 ? 7 : 2); q++) k.box('shade', 0x4a4030, [u, y + 2.55 - q * 0.09, -D + 1.36], [1.55, 0.05, 0.02], { bevel: 0 });
    k.box('paint', 0x2a3239, [a - 2.7 + i * 1.8, y + 1.95, -D + 1.36], [0.12, 1.5, 0.08]);
  }
  for (const x of [a - 12, a + 13]) lamp(k, hue.warm, 6 * on, [x, y + 2.4, -D + 0.5], [0.6, 0.1, 0.14]);
}
/** Tools of the trade around the racks: ladder, pallet truck, chargers, straps. */
function fittings(k: Kit, a: number, on: number) {
  const f = STORE.front;
  k.part('ladder', () => k.at([a + 3.95, 0, f + 1.1], 0, (n) => {
    for (const s of [-1, 1]) { n.rod('paint', 0xb9bcbc, [s * 0.36, 0.16, 0.45], [s * 0.36, 3.3, -0.35], 0.03, 0.03, 7); n.rod('paint', 0xb9bcbc, [s * 0.36, 0.16, -0.55], [s * 0.36, 4.3, -0.42], 0.03, 0.03, 7); n.rod('rubber', 0x1a1a1b, [s * 0.36 - 0.03, 0.1, 0.45], [s * 0.36 + 0.03, 0.1, 0.45], 0.1, 0.1, 12); }
    for (let i = 0; i < 11; i++) n.box('steel', 0x7c8489, [0, 0.4 + i * 0.29, 0.39 - i * 0.074], [0.7, 0.04, 0.18], { bevel: 0.008 });
    n.box('steel', 0x7c8489, [0, 3.36, -0.38], [0.74, 0.05, 0.5]);
    n.rod('paint', hue.hazard, [-0.36, 4.3, -0.42], [0.36, 4.3, -0.42], 0.03, 0.03, 7);
  }));
  k.part('pallet truck', () => k.at([a - 4.6, 0, f + 0.75], 1.48, (n) => {
    for (const s of [-1, 1]) n.box('paint', 0xa52f1c, [s * 0.2, 0.12, 0.5], [0.16, 0.07, 1.15], { bevel: 0.015 });
    n.box('paint', 0xa52f1c, [0, 0.32, -0.16], [0.42, 0.42, 0.26], { bevel: 0.04 });
    n.rod('paint', 0x202428, [0, 0.5, -0.22], [0, 1.18, -0.5], 0.022, 0.022, 7);
    n.add('rubber', 0x17181a, new T.TorusGeometry(0.13, 0.017, 6, 16).translate(0, 1.27, -0.53));
  }));
  k.part('fire post', () => { for (const [i, x] of [a - 5.2, a + 5.2].entries()) {
    // Fire post on the rack leg.
    k.box('paint', 0xa32718, [x, 1.5, f + 0.03], [0.34, 0.6, 0.14]);
    k.rod('paint', 0xb02a18, [x, 0.55, f + 0.2], [x, 1.05, f + 0.2], 0.09, 0.09, 12);
    k.rod('steel', 0x2b3035, [x, 1.05, f + 0.2], [x, 1.18, f + 0.2], 0.03, 0.02, 8);
    lamp(k, i ? 0xff5a3a : 0x6dffb0, 3 * on, [x, 1.92, f + 0.06], [0.1, 0.06, 0.05]);
  } });
  // Coiled straps and a folded net wait on the cage beside the bays.
  for (const [i, c] of [0xc86a1e, 0x2c557c, 0xc86a1e, 0x8f8a6a].entries()) {
    k.part('straps', () => k.add('cloth', c, new T.TorusGeometry(0.2, 0.055, 7, 16).rotateZ(i).rotateY(Math.PI / 2).translate(a - 8.13, 1.3 + (i % 2) * 0.55, f - 0.3 - i * 0.35)));
  }
}

/** The mast lift that serves the upper decks stands between two groups of bays. */
function hoist(k: Kit, x: number, h: number, on: number) {
  const z = STORE.front + 0.58;
  for (const s of [-1, 1]) k.girder('paint', hue.hazard, [x + s * 0.7, 0, z], [x + s * 0.7, h, z], 0.3, 0.26);
  k.box('machine', 0x565e64, [x, h + 0.2, z], [2, 0.5, 0.8]);
  for (let y = 0.6; y < h; y += 1.4) k.box('steel', 0x3a4046, [x, y, z - 0.1], [1.3, 0.08, 0.08]);
  k.box('machine', 0x4a5258, [x, 1.0, z + 0.45], [1.1, 1.1, 0.4], { bevel: 0.05 });
  lamp(k, 0x74ffc0, 2.2 * on, [x - 0.2, 1.3, z + 0.66], [0.4, 0.22, 0.02]);
  lamp(k, 0xff9b3a, 3 * on, [x + 0.3, 1.25, z + 0.66], [0.08, 0.08, 0.02]);
}

function fit(model: T.Object3D, metres: number, limit: [number, number, number]) {
  const box = new T.Box3().setFromObject(model), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
  // A model wider, higher or longer than its bay is reduced, and only then.
  const scale = Math.min(metres, limit[0] / size.z, limit[1] / size.y, limit[2] / size.x), holder = new T.Group();
  model.scale.setScalar(scale);
  model.position.set(-box.max.x * scale, -box.min.y * scale, -mid.z * scale);
  holder.add(model);
  holder.rotation.y = -Math.PI / 2;
  return holder;
}

export const storePlace = (level: number): Place => ({ room: storeRoom(level), start: aisleOf(0), narrow: aisleOf(0) - 4.2 });
export function* buildStore(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m, library } = stage;
  const level = levelOf(plan.level), { room } = storePlace(level), { length: L, height: H, depth: D } = room, lit = plan.active, on = lit ? 1 : 0.02;
  const plates = new Plates(), stretches = Array.from({ length: level }, (_, i) => i);
  const gaps: Gap[] = stretches.map((s) => ({ x: aisleOf(s), width: 5.0, height: 5.4 }));
  const marks = markings(room, (g) => {
    const y = '#c99a24', w = '#cfcab8';
    for (const z of [-1.6, -6.7]) g.line(y, [0, z], [L, z], 0.14);
    g.line(w, [0, -3.1], [L, -3.1], 0.09, [0.9, 0.7]);
    stretches.forEach((s) => {
      const o = s * STORE.stretch, a = aisleOf(s);
      for (const u of [-1, 1]) g.line(y, [a + u * 2.35, -6.7], [a + u * 2.35, -D], 0.12);
      g.hatch(y, a - 2.3, -6.65, 4.6, 1.0, 0.8);
      g.text(w, String.fromCharCode(65 + s), a, -10.4, 1.7);
      for (const size of ['s', 'm', 'l'] as const) {
        const b = STORE[size];
        for (let c = 0; c < b.cols; c++) {
          g.frame(w, o + b.x + c * b.width + 0.45, STORE.front - 6.2, b.width - 0.9, 6, 0.1);
          g.text(w, size.toUpperCase() + (c + 1), o + b.x + (c + 0.5) * b.width, -5.75, 0.62);
        }
      }
      // Receiving floor in front of the racks.
      for (const u of [-6.4, 6.4]) { g.frame(y, a + u - 2.2, -5.9, 4.4, 2.2, 0.1); g.hatch('#8d7430', a + u - 2.1, -5.8, 4.2, 2.0, 1.1); }
    });
    for (let x = 4; x < L; x += 14) { g.line(w, [x, -3.9], [x + 1.6, -3.9], 0.1); for (const u of [-1, 1]) g.line(w, [x + 1.7, -3.9], [x + 1.1, -3.9 + u * 0.5], 0.1); }
  });
  yield;
  yield* hall(root, m, room, gaps, marks, undefined, STORE.front + 0.35);
  yield* cutFrame(root, m, room, stretches.flatMap((s) => [s * STORE.stretch + 11.9 + 0.1, s * STORE.stretch + 29.4, s * STORE.stretch + STORE.stretch]).filter((x) => x < L - 1), lit, 2);
  yield 'walls';

  const shafts: Shaft[] = [], pools: T.Vector3[] = [], glows: Scene['glows'] = [];
  for (const s of stretches) {
    const k = new Kit(), o = s * STORE.stretch, a = aisleOf(s);
    structure(k, plates, s, on);
    yield;
    k.part('mast lift', () => hoist(k, o + STORE.m.x + 2 * STORE.m.width + 0.3, H - 1.5, on));
    for (const [at, z, c] of [[o + 6.5, -4.4, hue.warm], [a - 6.4, -4.4, hue.warm], [a, -4.4, hue.white], [a + 6.4, -4.4, hue.warm], [o + 33.6, -4.4, hue.warm], [o + 41.2, -4.4, hue.white], [o + 50.4, -4.4, hue.warm], [a, -12.6, hue.cool], [a, -19, hue.cool]] as const) {
      // A lamp never hangs through a main beam.
      const y = H - 2.0, off = ((at + 2.8) % 5.6) - 2.8, x = Math.abs(off) < 0.4 ? at + 0.45 - off : at;
      k.part('hanging lamp', () => highBay(k, x, y, z, H - 0.25, c, 11 * on));
      if (z === -4.4) pools.push(new T.Vector3(x, y - 0.3, z));
      shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(c), power: lit ? 1 : 0, spread: 0.3 });
    }
    // Loading door at the end of the aisle: frame, raised shutter, dock and daylight.
    k.part('dock door', () => { for (const u of [-1, 1]) {
      k.box('paint', hue.hazard, [a + u * 2.68, 2.7, -D + 0.3], [0.4, 5.4, 0.5], { bevel: 0.03 });
      for (let i = 0; i < 9; i++) k.box('paint', i % 2 ? 0x17191b : hue.hazard, [a + u * 2.68, 0.3 + i * 0.6, -D + 0.56], [0.4, 0.6, 0.02], { bevel: 0 });
      k.box('rubber', 0x1b1b1c, [a + u * 2.3, 0.35, -D + 0.6], [0.3, 0.7, 0.3]);
      lamp(k, lit ? 0x6dffb0 : 0xff3a20, 5, [a + u * 2.68, 5.75, -D + 0.6], [0.24, 0.24, 0.06]);
    }
    k.rod('machine', 0x6a7278, [a - 2.7, 5.9, -D + 0.5], [a + 2.7, 5.9, -D + 0.5], 0.42, 0.42, 18);
    if (!lit) k.ribs('steel', 0x6d757a, [a, 2.7, -D + 0.2], 5.0, 5.4, 0.3, 0.06); });
    for (const size of ['s', 'm', 'l'] as const) for (let c = 0; c < STORE[size].cols; c++) {
      const b = STORE[size];
      glows.push({ at: new T.Vector3(o + b.x + (c + 0.5) * b.width, b.tiers * b.tier * 0.5 + 0.3, STORE.front + 1.5), color: 0xffe0b4, power: size === 's' ? 34 : 48 });
    }
    k.part('gallery', () => gallery(k, o, o + STORE.stretch, D, on, a));
    fittings(k, a, on);
    yield;
    root.add(m.mesh(k, 'Stretch ' + (s + 1)));
    yield;
  }
  if (lit) {
    // Outside: the apron in full sun. It is only seen through the doors.
    const out = new Kit();
    out.box('concrete', 0xb9b2a2, [L / 2, -0.08, -D - 30], [L + 40, 0.1, 60], { bevel: 0 });
    // Other sheds, a stack of containers and a mast stand in the yard.
    stretches.forEach((s) => {
      const a = aisleOf(s);
      for (const [x, y, z, c] of [[-4.5, 0, -15, 0x8d3c1d], [-4.5, 2.62, -15, 0x2c557c], [3.6, 0, -19, 0x2c557c]] as const) out.box('paint', c, [a + x, y + 1.3, -D + z], [6, 2.6, 2.4]);
      out.box('concrete', 0x8b8a84, [a + 6, 4, -D - 40], [30, 8, 6]);
      out.box('concrete', 0x9a978e, [a - 13, 6.5, -D - 48], [12, 13, 6]);
      out.rod('paint', 0x6a6f73, [a + 1, 0, -D - 30], [a + 1, 14, -D - 30], 0.16, 0.08, 8);
    });
    root.add(m.mesh(out, 'Yard'));
    const sky = new T.Mesh(new T.PlaneGeometry(L + 60, 46), new T.ShaderMaterial({
      vertexShader: 'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float h;void main(){float k=clamp((h+23.)/30.,0.,1.);gl_FragColor=vec4(mix(vec3(2.1,1.75,1.35),vec3(.62,1.02,1.65),pow(k,.6)),1.);}',
    }));
    sky.position.set(L / 2, 21, -D - 60);
    root.add(sky);
  }

  const spots = new Map<string, Mark>(), spot = (id: string, min: V3, max: V3, pin: V3, behind = 0) => {
    const known = spots.get(id) ?? { boxes: [], pins: [], behind };
    known.boxes.push(new T.Box3(new T.Vector3(...min), new T.Vector3(...max)));
    known.pins.push(new T.Vector3(...pin));
    spots.set(id, known);
  };
  stretches.forEach((s) => {
    const o = s * STORE.stretch, a = aisleOf(s), r = STORE.rack, up = r.tiers * r.tier + 0.5, f = STORE.front, x0 = o + r.x;
    for (const size of ['s', 'm', 'l'] as const) {
      const b = STORE[size], w = b.cols * b.width, deep = size === 's' ? 7 : size === 'm' ? 9.5 : 12;
      spot('bank-' + size, [o + b.x, 0, f - deep], [o + b.x + w, b.tiers * b.tier, f], [o + b.x + w / 2, b.tier - 0.1, f + 0.2], 5);
    }
    for (const x of [x0, x0 + 2 * r.cell + r.aisle]) spot('bank-items', [x, 0, f - 1.5], [x + 2 * r.cell, up, f], [a, 5, f + 0.2], 5);
  });

  // Articles: the first of each kind stands open on its pallet, the copies are closed.
  const all = articles(plan.objects, roomCapacity('items', level)), places = all.map((_, i) => shelfOf(i)), put = (i: number, y = 0) => {
    const p = places[i]!;
    return new T.Matrix4().makeRotationY(p.yaw + (((i * 37) % 7) - 3) * 0.012).setPosition(p.x, p.y + y, p.z);
  };
  all.forEach((x, i) => {
    const p = places[i]!, turned = Math.abs(p.yaw) > 0.1, hx = turned ? 0.62 : 0.95, hz = turned ? 0.95 : 0.62;
    spot('item-' + x.itemKey, [p.x - hx, p.y, p.z - hz], [p.x + hx, p.y + 1.6, p.z + hz], [p.x, p.y + 1.1, p.z + hz]);
  });
  // One draw group for each stretch: what is out of the picture costs nothing.
  const opened = stretches.map(() => Object.assign(new T.Group(), { name: 'Gear' })), per = WAREHOUSE_L1_CAPACITY.items;
  for (const s of stretches) {
    const mine = all.flatMap((_, i) => (Math.floor(i / per) === s ? [i] : []));
    root.add(m.copies(caseKit(3), 'Pallets', mine.map((i) => put(i))));
    for (const kind of [0, 1, 2]) {
      const own = mine.filter((i) => !all[i]!.first && (all[i]!.family === 'fuel' ? 2 : (i * 7 + all[i]!.itemKey.length) % 2) === kind);
      root.add(m.copies(caseKit(kind), 'Cases ' + kind, own.map((i) => put(i)), own.map((i) => new T.Color(hue.crate[all[i]!.family] ?? 0x7a7a72).offsetHSL(0, 0, (((i * 13) % 9) - 4) * 0.012).getHex())));
    }
    yield;
  }
  for (const [i, x] of all.entries()) {
    if (!x.first || !GEAR[x.itemKey]) continue;
    const g = buildGear(x.itemKey), box = new T.Box3().setFromObject(g), h = new T.Group();
    g.position.y = -box.min.y;
    h.add(g);
    h.applyMatrix4(put(i, 0.16));
    opened[Math.floor(i / per)]!.add(h);
    yield;
  }
  for (const g of opened) { g.updateMatrixWorld(true); yield* bake(g); root.add(g); library.finish(g); }

  // Vehicles in their bays, one draw group for each stretch.
  const seen: Record<HullSize, number> = { s: 0, m: 0, l: 0 }, groups = stretches.map(() => Object.assign(new T.Group(), { name: 'Vehicles' }));
  for (const v of vehicles(plan)) {
    const i = seen[v.size]++, at = bayOf(v.size, i), model = v.ship ? buildVessel(v.ship, true) : v.unit ? buildUnit(v.unit.key, v.unit.level) : shrouded(v.size);
    const metres = v.unit ? UNIT_METRES[v.size] : { s: 2.4, m: 3.8, l: 6 }[v.size];
    const h = fit(model, metres, [at.width - 0.5, at.height - 0.75, DEEP[v.size] - 1.2]);
    h.position.set(at.x, at.y, at.z - 0.55 - ((i * 5) % 3) * 0.12);
    groups[Math.floor(i / WAREHOUSE_L1_CAPACITY[v.size])]!.add(h);
    const { min, max } = new T.Box3().setFromObject(h);
    spot(v.id, [min.x, min.y, min.z], [max.x, max.y, max.z], [(min.x + max.x) / 2, (min.y + max.y) / 2, max.z]);
    yield;
  }
  for (const g of groups) { g.updateMatrixWorld(true); yield* bake(g); root.add(g); library.finish(g); }
  root.add(plates.mesh(m.noise));

  // Things left on the lane stand there in every state of the building.
  const rest = new Kit(), a0 = aisleOf(0);
  rest.part('desk', () => rest.at([DESK.x, 0, DESK.z], 0, (k) => {
    k.box('paint', 0x5a666e, [0, 0.5, 0], [1.9, 1.0, 0.7], { bevel: 0.05 });
    for (const x of [-0.6, 0, 0.6]) k.box('paint', 0x414b53, [x, 0.52, 0.352], [0.54, 0.8, 0.02]);
    k.box('paint', 0x2c343b, [0, 1.04, 0.05], [2.0, 0.08, 0.86]);
    for (const [x, c] of [[-0.55, 0x67e8ff], [0.1, 0x74ffc0], [0.7, 0xffb14a]] as const) { screen(k, c, 1.4 * on, [x, 1.38, -0.08], 0.52, 0.4, x); }
    k.rod('steel', 0x2b3035, [1.05, 0, -0.2], [1.05, 2.5, -0.2], 0.03, 0.03, 8);
    k.rod('paint', 0x39424a, [1.05, 2.5, -0.2], [0.75, 2.6, 0.1], 0.03, 0.09, 10);
    lamp(k, hue.warm, 8 * on, [0.75, 2.56, 0.12], [0.14, 0.03, 0.14]);
  }));
  spot('desk-store', [DESK.x - 1, 0, DESK.z - 0.4], [DESK.x + 1.1, 1.7, DESK.z + 0.45], [DESK.x, 2.05, DESK.z]);
  // Shift board: a post with its roster, between the small bays and the racks.
  const board0 = STORE.rack.x - 0.32;
  rest.part('shift board', () => rest.at([board0, 0, STORE.front + 0.66], 0, (k) => {
    k.box('steel', hue.dark, [0, 0.05, 0], [0.7, 0.1, 0.4], { bevel: 0.03 });
    k.rod('paint', 0x2c343b, [0, 0.1, 0], [0, 1.05, 0], 0.05, 0.05, 10);
    k.box('paint', 0x2c343b, [0, 1.62, 0], [0.96, 1.2, 0.12], { bevel: 0.03 });
    screen(k, 0x74ffc0, 1.4 * on, [0, 1.72, 0.09], 0.78, 0.82, 5);
    k.box('paint', hue.hazard, [0, 1.12, 0.08], [0.78, 0.12, 0.06], { bevel: 0.01 });
  }));
  spot('desk-shift', [board0 - 0.5, 0, STORE.front + 0.4], [board0 + 0.5, 2.3, STORE.front + 0.9], [board0, 2.4, STORE.front + 0.5]);
  for (const { x, z, yaw: q } of PILES) rest.part('empty pallets', () => rest.at([x, 0, z], q, (k) => {
    for (let i = 0; i < 4; i++) k.at([0, i * 0.155, 0], (i % 3) * 0.05, (n) => pallet(n));
  }));
  const small = plan.objects.some((o) => o.kind === 'item' || o.kind === 'vehicle');
  if (small) for (const s of stretches) for (const p of standsOf(s)) rest.part('stand', () => rest.at([p.x, 0, p.z], 0, (k) => stand(k, STAND_TOP)));
  root.add(m.mesh(rest, 'Lane'));
  yield;
  // Finished printings that find no place wait on the receiving floor.
  spot('arrivals', [a0 - 8.6, 0, -5.9], [a0 - 4.2, 0.12, -3.7], [a0 - 6.4, 0.5, -3.7], 2);
  const waiting = plan.objects.flatMap((o) => (o.kind === 'arrivals' ? o.waiting : [])).slice(0, 4).map((itemKey, i) => ({
    at: new T.Matrix4().makeRotationY(i * 0.03).setPosition(a0 - 5.45 - (i % 2) * 2.1, Math.floor(i / 2) * 1.42, -5.0),
    tint: hue.crate[GEAR[itemKey]?.slot ?? 'accessory'] ?? 0x7a7a72,
  }));
  if (waiting.length) {
    root.add(m.copies(caseKit(3), 'Arrival pallets', waiting.map((w) => w.at)), m.copies(caseKit(1), 'Arrivals', waiting.map((w) => w.at), waiting.map((w) => w.tint)));
    spot('arrivals', [a0 - 8.2, 0, -5.7], [a0 - 4.1, 1.5 * Math.ceil(waiting.length / 2), -4.3], [a0 - 6.2, 1.9, -4.2]);
  }
  // Up to here nothing moves: the building, the goods, the hulls and the sky.
  settle(root);
  const board = crane(m, H - 3.1, -1.3, -7.0, 'corners');
  root.add(board.root);

  yield;

  // An empty warehouse has nothing to carry: its crane is parked and its machines run empty.
  const stocked = all.length > 0 || vehicles(plan).length > 0;
  let tick: Scene['tick'] = () => undefined;
  const heard = new Chorus();
  if (!plan.crew || !stocked) board.pose(a0 + 11, -4.2, H - 4.6);
  if (!plan.crew) {
    const f = forklift(m), t = tug(m);
    f.root.position.set(a0 + 11.4, 0, -4.6); f.root.rotation.y = 1.35; f.fork(0);
    t.root.position.set(a0 - 14, 0, -5.4); t.root.rotation.y = 1.5;
    root.add(f.root, t.root);
  } else {
    const load = (kind: number, family: string) => {
      const g = m.copies(caseKit(kind), 'Load', [new T.Matrix4()], [hue.crate[family]!]);
      g.add(m.copies(caseKit(3), 'Load pallet', [new T.Matrix4()]));
      return g;
    };
    const vehicle = (id: string): Vehicle => {
      const [kind, n] = id.split('-') as [string, string], s = Number(n);
      if (kind === 'cart') {
        const machine = tug(m);
        if (stocked) machine.bed.add(load(s % 2, (['engine', 'cargo'] as const)[s % 2]!));
        return { machine, motor: 'room/cart' };
      }
      // Forklift: brings a case from the door to the foot of the racks, then takes the same one back.
      const f = forklift(m), goods = load(s % 2, (['cargo', 'engine', 'obs'] as const)[s % 3]!), way = forkWay(s), tags = way.tags;
      const places = tags.map((tag, n) => { if (tag !== 'take' && tag !== 'put') return undefined; const p = way.pose(n); return { x: p.x + Math.sin(p.yaw) * FORK.load, z: p.z + Math.cos(p.yaw) * FORK.load, yaw: p.yaw + Math.PI }; });
      // What the last gesture before each stop left behind: a load on the forks, or one on the floor.
      const last = (n: number) => { for (let i = n; ; i--) { const at = (i + tags.length) % tags.length; if (places[at]) return at; } };
      root.add(goods);
      goods.visible = stocked;
      const forks = { height: 0.02, held: false };
      return {
        machine: f, motor: 'room/forklift', forks,
        tick(w) {
          const n = last(w.stop), here = w.stop === n, tag = tags[n]!, up = tag === 'take' ? (here ? T.MathUtils.smootherstep(w.since, 0.6, 1.9) : 1) : here ? 1 - T.MathUtils.smootherstep(w.since, 0.6, 2.1) : 0;
          // The forks go into the pallet low, meet its deck, then lift it.
          const h = 0.02 + 0.2 * up, high = Math.max(0, h - 0.0525), on = stocked && high > 0;
          f.fork(h);
          Object.assign(forks, { height: h, held: on });
          if (on) { goods.position.set(w.x + Math.sin(w.yaw) * FORK.load, high, w.z + Math.cos(w.yaw) * FORK.load); goods.rotation.y = w.yaw + Math.PI; }
          else { const p = places[n]!; goods.position.set(p.x, 0, p.z); goods.rotation.y = p.yaw; }
        },
      };
    };
    const crew = yield* crewOf(stage, root, storeShift(level, stocked, plan.id), crewShown(plan.crew, level), plan.folk, vehicle, heard);
    // Crane: takes the container of a carrier on the left, sets it down on the right, and back.
    if (stocked) { const freight = m.mesh(containerKit(0x8d3c1d), 'Container'); crew.haul(board, freight, HAUL, 6.4, 2.6); root.add(freight); }
    tick = crew.tick;
  }
  return {
    shafts, pools, glows, tick, heard, marks: spots,
    openings: lit ? stretches.map((s) => ({ at: new T.Vector3(aisleOf(s), 2.7, -D), half: new T.Vector2(2.4, 2.6), way: new T.Vector3(0.12, -0.16, 1), color: new T.Color(0xdcebff), power: 1.25 })) : [],
  };
}
