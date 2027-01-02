/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
import * as T from 'three';
import type { HomeFacts } from '../../../interior/homes';
import type { Plates } from './frame';
import { BOARDS, FLOORS, homesRoom, HOUSE, roofAt, SHELVES, TROUBLE, WATER_TANK } from './homesPlan';
import { tone } from './homesRooms';
import { Kit } from './kit';
import { hue, lamp, pallet, screen } from './machines';
import type { Matter } from './matter';
import { barrier, floodlight, scaffold } from './waterWorks';

/** What tells a state at first sight. Nothing here moves, and every place is off the walks. */
export function houseProps(k: Kit, { state, damaged }: HomeFacts, level: number) {
  const { x, z, hx, hz } = TROUBLE, L = homesRoom(level).length;
  if (damaged || state === 'repair') {
    const y = roofAt(x);
    // The hole in the roof under its sheet, and what fell from it.
    k.part('trouble', () => {
      k.box('canvas', 0x5a7f95, [x, y - 0.3, z], [1.5, 0.03, 1.2], { rot: [0, 0, -0.7], bevel: 0 });
      k.box('concrete', 0x6d4a38, [x + 0.14, 0.1, z - 0.18], [0.62, 0.05, 0.42], { rot: [0.05, 0.5, 0.2], bevel: 0.01 });
      k.box('concrete', tone.wood, [x + 0.02, 0.19, z - 0.2], [0.7, 0.07, 0.08], { rot: [0, -0.4, 0.12], bevel: 0.01 });
      k.rod('steel', 0x8d9698, [x - 0.24, 0.005, z + 0.12], [x - 0.24, 0.27, z + 0.12], 0.11, 0.15, 18);
      k.add('glass', 0x7fb6cc, new T.CylinderGeometry(0.36, 0.4, 0.006, 24).scale(1, 1, 0.6).translate(x - 0.1, 0.004, z + 0.14));
    });
    barrier(k, x, z, hx, hz, 7);
    if (state === 'repair') { scaffold(k, 12.7, -2.6, 1, 0.75, [1.9, 3.8, 5.7], 7); floodlight(k, 13.95, -0.75, 7); }
  }
  if (state === 'works') {
    // The site stands outside, where the next wing comes in: people go on living on this side of the wall.
    scaffold(k, L + 1.35, -3.4, 1.5, 1.2, [1.9, 3.8], 7);
    floodlight(k, L + 2.9, -2.4, 7);
    barrier(k, L + 1.5, -1.3, 1.05, 0.5, 7);
    for (const [dx, tall] of [[3.6, 3], [5.2, 2]] as const) k.part('building stores', () => k.at([L + dx, -0.05, -4.6], 0, (a) => {
      pallet(a, 1.4, 1.05);
      for (let i = 0; i < tall; i++) for (const s of [-0.33, 0.33]) a.box('concrete', tone.plaster, [s, 0.3 + i * 0.3, 0], [0.6, 0.28, 0.86]);
    }));
  }
}

/** Both boards of the captain, framed like pictures of the house. */
export function houseBoards(k: Kit, plates: Plates, level: number, lit: boolean, canUpgrade: boolean) {
  const on = Number(lit);
  for (const [id, { x, z }] of Object.entries(BOARDS)) k.part(id + ' board', () => {
    k.box('concrete', tone.wood, [x, 1.62, z - 0.12], [0.94, 0.94, 0.08], { bevel: 0.016 });
    k.box('shade', 0x14191c, [x, 1.62, z - 0.075], [0.8, 0.8, 0.03], { bevel: 0.008 });
    if (id === 'shift') screen(k, 0x5cf1c2, 1.1 * on, [x, 1.62, z - 0.03], 0.66, 0.62);
    else {
      if (canUpgrade) for (const s of [-1, 1]) k.rod('paint', hue.hazard, [x + s * 0.24, 1.76, z - 0.04], [x, 1.94, z - 0.04], 0.03, 0.03, 8);
      plates.put(String(level), [x, canUpgrade ? 1.5 : 1.62, z - 0.055], 0.42);
    }
    lamp(k, hue.warm, 2.4 * on, [x, 2.14, z - 0.06], [0.5, 0.03, 0.05]);
  });
}

/** Lamps over the shelves and on the tank: each burns while its good is short. */
export function vitalLamps(m: Matter, root: T.Group) {
  const lens = (name: string, at: readonly [number, number, number][]) => {
    const k = new Kit(), ink = new T.Color(0xff5a2a).multiplyScalar(7);
    k.part('burning lens', () => at.forEach(([x, y, z]) => k.rod('beacon', ink, [x, y, z], [x, y, z + 0.07], 0.07, 0.055, 16)));
    const o = m.mesh(k, name);
    o.visible = false; root.add(o);
    return o;
  };
  const food = lens('Lamp food', [[SHELVES.x0 + 0.25, 2.66, -HOUSE.depth + 0.06], [SHELVES.x1 - 0.25, 2.66, -HOUSE.depth + 0.06]]);
  const water = lens('Lamp water', [[WATER_TANK.x, WATER_TANK.low + WATER_TANK.height - 0.08, WATER_TANK.z + WATER_TANK.radius + 0.016]]);
  return (short: HomeFacts['short']) => {
    let changed = false;
    for (const [o, on] of [[food, short.includes('food')], [water, short.includes('water')]] as const) if (o.visible !== on) { o.visible = on; changed = true; }
    return changed;
  };
}
/** Metres of sky past each end of the house: no screen, however wide, sees where it stops. */
export const SKY_SIDE = 130;
/** The night over the glass of the house. */
export function stars(L: number) {
  const n = Math.round((L + SKY_SIDE * 2) * 2.4), mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false }), n), m = new T.Matrix4(), c = new T.Color();
  const r = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < n; i++) {
    const s = 0.06 + 0.12 * r(i, 3) ** 3;
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(-SKY_SIDE + r(i, 1) * (L + SKY_SIDE * 2), FLOORS[1] + 1 + r(i, 2) * 26, -HOUSE.depth - 66));
    mesh.setColorAt(i, c.setHSL(0.55 + 0.1 * r(i, 4), 0.4, 0.75).multiplyScalar(0.5 + 1.8 * r(i, 5)));
  }
  mesh.name = 'Stars'; mesh.frustumCulled = false;
  return mesh;
}
