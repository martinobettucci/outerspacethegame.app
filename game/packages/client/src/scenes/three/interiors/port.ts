/** @spec docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §14 | docs/DAT.md §§14.77, 14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { HALF, PAD_DECK, PORT_SCALE, deskPlace, type RoomObject } from '../../../interior/roomPlan';
import { coat, paint as p, type Atelier } from '../atelier';
import { berthSpots } from '../berths';
import { hullScale, shrouded } from '../groundCraft';
import { buildVessel } from '../vessels';
import { console3d, kit, lane } from './shell';
import type { RoomStyle } from './room';

type BerthObject = Extract<RoomObject, { kind: 'berth' }>;

function pad(a: Atelier, { at: { x, z }, radius: r, hull }: BerthObject, lit: boolean) {
  a.drum(p.joint, [x, 0.03, z], r * 1.1, 0.06, r * 1.1, 32);
  a.drum(coat.armour(p.slate), [x, PAD_DECK / 2, z], r * 1.03, PAD_DECK, r, 32);
  a.drum(coat.refractory(0x3a444d), [x, PAD_DECK + 0.004, z], r * 0.8, 0.02, r * 0.8, 32);
  a.hoop(p.ochre, [x, PAD_DECK, z], r * 0.9, 0.02);
  // Blue lamps: taken. Green lamps: a free place. The sign says it in words.
  const c = !lit ? p.joint : hull ? p.blue : p.lime;
  for (let i = 0; i < 12; i++) {
    const q = (i * Math.PI) / 6;
    a.box(c, [x + Math.cos(q) * r * 0.99, PAD_DECK + 0.02, z + Math.sin(q) * r * 0.99], [0.09, 0.03, 0.09], [0, -q, 0], lit);
  }
}

function hullOn({ at, yaw, radius, size, hull }: BerthObject) {
  const own = hull!.size === size ? radius : berthSpots(3).find((s) => s.size === hull!.size)!.radius * PORT_SCALE;
  const model = hull!.ship ? buildVessel(hull!.ship, true) : shrouded(hull!.size);
  const scale = hullScale(own);
  const box = new T.Box3().setFromObject(model),
    middle = box.getCenter(new T.Vector3());
  // The surface shows the same hull on the same axis. Here its length is
  // centred on the pad, because the ends are visible at this size.
  model.scale.setScalar(scale);
  model.position.set(-middle.x * scale, at.y + 0.02 - box.min.y * scale, 0);
  const holder = new T.Group();
  holder.add(model);
  holder.position.set(at.x, 0, at.z);
  holder.rotation.y = yaw;
  return holder;
}

function tug(a: Atelier, x: number, z: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const at = (u: number, y: number, v: number): [number, number, number] => [x + u * c + v * s, y, z - u * s + v * c];
  a.box(coat.armour(p.ochre), at(0, 0.17, 0), [0.72, 0.18, 0.4], [0, yaw, 0]);
  a.box(p.carbon, at(-0.17, 0.33, 0), [0.3, 0.16, 0.32], [0, yaw, 0]);
  a.box(p.glass, at(-0.01, 0.34, 0), [0.03, 0.12, 0.28], [0, yaw, 0]);
  for (const u of [-0.23, 0.23]) a.box(p.joint, at(u, 0.075, 0), [0.16, 0.15, 0.46], [0, yaw, 0]);
  a.lamp(p.ice, at(0.365, 0.18, 0), [0.015, 0.04, 0.28], [0, yaw, 0]);
}

function furniture(level: number, lit: boolean) {
  const a = kit();
  const screen = (c: number, at: [number, number, number], size: [number, number, number]) =>
    a.box(lit ? c : p.joint, at, size, undefined, lit);
  // Traffic control in the far corner, two decks high.
  a.box(coat.armour(p.slate), [-5.2, 0.75, -5.2], [3.5, 1.5, 3.5]);
  a.box(p.pearl, [-5.2, 1.55, -5.2], [3.8, 0.12, 3.8]);
  a.box(p.ochre, [-5.2, 1.46, -3.33], [3.8, 0.07, 0.04]);
  a.box(p.ochre, [-3.33, 1.46, -5.2], [0.04, 0.07, 3.8]);
  a.box(p.slate, [-5.55, 2.15, -5.55], [2.5, 1.1, 2.5]);
  a.box(p.glass, [-5.5, 2.2, -4.28], [2.35, 0.62, 0.05]);
  a.box(p.glass, [-4.28, 2.2, -5.5], [0.05, 0.62, 2.35]);
  for (let i = 0; i < 4; i++) {
    a.box(p.frost, [-6.6 + i * 0.78, 2.2, -4.26], [0.06, 0.7, 0.07]);
    a.box(p.frost, [-4.26, 2.2, -6.6 + i * 0.78], [0.07, 0.7, 0.06]);
  }
  screen(p.amber, [-5.5, 2.56, -4.27], [2.2, 0.05, 0.05]);
  screen(p.amber, [-4.27, 2.56, -5.5], [0.05, 0.05, 2.2]);
  a.box(p.pearl, [-5.5, 2.75, -5.5], [2.75, 0.12, 2.75]);
  for (let i = 0; i < 3; i++) a.box(p.steel, [-6.35 + i * 0.5, 2.9, -4.75], [0.34, 0.2, 0.34]);
  for (let i = 0; i < 3; i++) a.box(p.joint, [-6.35 + i * 0.5, 3.005, -4.75], [0.24, 0.02, 0.24]);
  a.box(coat.armour(p.slate), [-4.75, 2.9, -5.9], [0.5, 0.2, 1.1]);
  a.box(p.joint, [-5.5, 2.82, -5.5], [2.5, 0.02, 0.04]);
  a.drum(p.steel, [-5.9, 3.2, -5.9], 0.05, 0.85, 0.03);
  a.box(p.frost, [-5.9, 3.45, -5.9], [0.8, 0.14, 0.05], [0, Math.PI / 4, 0]);
  // Doors and stairs of the terminal.
  for (const u of [-6, -4.6]) {
    a.box(p.carbon, [u, 0.55, -3.42], [0.8, 1.1, 0.06]);
    screen(p.ice, [u, 1.16, -3.4], [0.6, 0.05, 0.05]);
    a.box(p.carbon, [-3.42, 0.55, u], [0.06, 1.1, 0.8]);
    screen(p.ice, [-3.4, 1.16, u], [0.05, 0.05, 0.6]);
  }
  for (let i = 0; i < 8; i++) a.box(p.steel, [-3.05 + i * 0.22, 1.4 - i * 0.18, -6.2], [0.24, 0.05, 0.8]);
  for (const z of [-6.6, -5.8]) a.beam(p.ochre, [-3.1, 1.95, z], [-1.5, 0.65, z], 0.02);

  // Landing control: the station of the landing rules.
  const d = deskPlace.spaceport;
  a.drum(p.joint, [-2.3, 0.02, -2.3], 1.15, 0.04, 1.15, 32);
  console3d(a, d.landing!.x, d.landing!.z, Math.PI / 4, p.blue, lit, 1.5);
  // The plan press: a roller bed under a print head.
  const { x, z } = d.press!;
  a.box(coat.armour(p.slate), [x, 0.35, z - 0.35], [2.2, 0.7, 1.1]);
  a.box(p.pearl, [x, 0.73, z - 0.35], [2.3, 0.06, 1.2]);
  a.box(0xd4dfe0, [x + 0.15, 0.77, z - 0.35], [1.5, 0.02, 0.8]);
  screen(p.blue, [x + 0.15, 0.785, z - 0.35], [1.1, 0.012, 0.5]);
  for (const s of [-1, 1]) a.drum(p.steel, [x + s * 1, 0.84, z - 0.35], 0.12, 1.15, 0.12, 16, [Math.PI / 2, 0, 0]);
  a.box(p.ochre, [x - 0.35, 1.06, z - 0.35], [0.3, 0.3, 1.3]);
  for (const s of [-1, 1]) a.box(p.steel, [x - 0.35, 0.88, z - 0.35 + s * 0.6], [0.16, 0.5, 0.1]);
  screen(p.amber, [x - 0.19, 1.04, z - 0.35], [0.02, 0.06, 0.9]);
  for (let i = 0; i < 4; i++) a.drum(0xc9d6da, [x + 1.55, 0.42, z - 0.8 + i * 0.26], 0.1, 0.84, 0.1, 12);
  a.box(p.carbon, [x + 1.55, 0.05, z - 0.4], [0.4, 0.1, 1.2]);
  // Crew station: lockers and the duty board on the left wall.
  const c = d.shift!;
  for (let i = 0; i < 6; i++) {
    a.box(coat.cladding(i % 3 ? 0x7f8e98 : p.cobalt), [-6.62, 0.7, c.z - 1.3 + i * 0.5], [0.5, 1.4, 0.46]);
    a.box(p.joint, [-6.36, 0.95, c.z - 1.16 + i * 0.5], [0.02, 0.2, 0.04]);
  }
  a.box(p.carbon, [-6.8, 1.85, c.z], [0.08, 0.7, 2.4]);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++)
      screen(j ? p.mint : p.amber, [-6.75, 2.05 - j * 0.18, c.z - 0.95 + i * 0.38], [0.02, 0.07, 0.24]);
  a.box(p.brass, [-5.75, 0.28, c.z], [0.36, 0.08, 2]);
  for (const s of [-1, 1]) a.box(p.steel, [-5.75, 0.12, c.z + s * 0.8], [0.3, 0.24, 0.08]);

  // Propellant tanks and feed lines along the far wall.
  for (let i = 0; i < 1 + level; i++) {
    const u = 6.2 - i * 0.95;
    a.drum(coat.cladding(0xc3c9c6), [u, 0.95, -6.25], 0.4, 1.5, 0.4, 20);
    a.ball(0xc3c9c6, [u, 1.7, -6.25], [0.4, 0.2, 0.4]);
    a.hoop(p.ochre, [u, 1.35, -6.25], 0.405, 0.02);
    a.drum(p.carbon, [u, 0.1, -6.25], 0.45, 0.2, 0.42, 20);
    a.beam(p.steel, [u, 0.3, -5.85], [u, 0.3, -5.5], 0.05);
  }
  a.beam(p.steel, [6.7, 0.3, -5.5], [6.2 - level * 0.95, 0.3, -5.5], 0.06);
  // Taxi lines: from the control desk to the open side of the hall.
  const spots = berthSpots(level);
  for (const s of spots) {
    const far = Math.hypot(s.x, s.z) * PORT_SCALE,
      r = s.radius * PORT_SCALE * 1.12;
    const k = (far - r) / far;
    lane(a, 0xb9a24c, [0, 0], [s.x * PORT_SCALE * k, s.z * PORT_SCALE * k], 0.06, 0.26);
  }
  // Worn outlines keep the ground of the berths that a higher level adds.
  for (const s of berthSpots(3)) {
    if (spots.some((own) => own.x === s.x && own.z === s.z)) continue;
    const u = s.x * PORT_SCALE, v = s.z * PORT_SCALE, r = s.radius * PORT_SCALE;
    a.hoop(0x565f63, [u, 0.004, v], r, 0.018);
    a.hoop(0x565f63, [u, 0.004, v], r * 0.82, 0.01);
    for (let i = 0; i < 4; i++) {
      const q = s.yaw + (i * Math.PI) / 2;
      a.box(0x565f63, [u + Math.cos(q) * r * 0.91, 0.006, v - Math.sin(q) * r * 0.91], [r * 0.16, 0.012, 0.05], [0, q, 0]);
    }
  }
  a.hoop(0xb9a24c, [0, 0.004, 0], 0.62, 0.02);
  a.drum(p.carbon, [0, 0.008, 0], 0.55, 0.016, 0.55, 24);
  for (let i = 0; i < 9; i++)
    screen(p.ice, [6.8, 0.01, -5.6 + i * 1.4], [0.07, 0.03, 0.16]);
  for (let i = 0; i < 8; i++) screen(p.ice, [-4.2 + i * 1.4, 0.01, 6.8], [0.16, 0.03, 0.07]);
  tug(a, -5.6, 5.4, 0.5);
  if (level > 1) tug(a, 6, -4.6, 2.2);
  // Tool carts stand where no berth will ever be.
  for (const [u, v, q] of [[-4.6, 3.1, 0.3], [1.1, -3.1, 1.2], [-0.4, -4.2, 0.1]] as const) {
    a.box(p.terra, [u, 0.3, v], [0.5, 0.34, 0.32], [0, q, 0]);
    a.box(p.steel, [u, 0.49, v], [0.54, 0.04, 0.36], [0, q, 0]);
    a.box(p.joint, [u, 0.07, v], [0.42, 0.14, 0.26], [0, q, 0]);
  }
  if (level > 2) {
    // The great port has a wall crane over its service side.
    for (const s of [-1, 1]) a.box(p.ochre, [-1.1 + s * 0.17, 3.2, -4.9], [0.08, 0.16, 4]);
    a.box(p.ochre, [-1.1, 3.2, -2.92], [0.5, 0.2, 0.08]);
    a.box(coat.armour(p.steel), [-1.1, 3.2, -6.8], [0.8, 0.7, 0.3]);
    a.beam(p.steel, [-1.1, 4.05, -6.8], [-1.1, 3.3, -3.6], 0.03);
    a.box(p.carbon, [-1.1, 3.06, -3.7], [0.56, 0.22, 0.5]);
    a.beam(p.joint, [-1.1, 3, -3.7], [-1.1, 2, -3.7], 0.016);
    a.box(p.ochre, [-1.1, 1.95, -3.7], [0.18, 0.16, 0.18]);
  }
  return a.finish('Port furniture');
}

export const portRoom: RoomStyle = {
  accent: p.cobalt,
  floor: 0x7d858a,
  suit: 0xc56a2c,
  height: (level) => 3.5 + 0.35 * Math.min(3, level),
  furniture,
  contents(plan) {
    const models = new Map<string, T.Object3D>();
    for (const o of plan.objects) {
      if (o.kind !== 'berth') continue;
      const a = kit();
      pad(a, o, plan.active);
      const group = new T.Group();
      group.add(a.finish('Berth ' + o.n));
      if (o.hull) group.add(hullOn(o));
      models.set(o.id, group);
    }
    return models;
  },
  /** Service lines: a hull at its berth is fed and unloaded. */
  dressing(plan) {
    const a = kit(12);
    for (const o of plan.objects) {
      if (o.kind !== 'berth') continue;
      const { x, z } = o.at,
        r = o.radius,
        q = Math.atan2(z, x) + 2.1;
      const px = x + Math.cos(q) * r * 1.18,
        pz = z + Math.sin(q) * r * 1.18;
      if (Math.abs(px) > HALF - 0.3 || Math.abs(pz) > HALF - 0.3) continue;
      a.box(p.steel, [px, 0.28, pz], [0.2, 0.56, 0.2], [0, -q, 0]);
      a.box(p.ochre, [px, 0.58, pz], [0.24, 0.06, 0.24], [0, -q, 0]);
      if (!o.hull) continue;
      const mx = x + Math.cos(q) * r * 0.32,
        mz = z + Math.sin(q) * r * 0.32;
      a.beam(p.joint, [px, 0.5, pz], [(px + mx) / 2, 0.36, (pz + mz) / 2], 0.035);
      a.beam(p.joint, [(px + mx) / 2, 0.36, (pz + mz) / 2], [mx, 0.46, mz], 0.035);
    }
    return a.finish('Berth services');
  },
  rounds: () => [
    [{ x: -1.85, z: -1.85, face: -Math.PI * 0.75 }, { x: -0.7, z: -0.7 }],
    [{ x: 1.7, z: -4.6, face: Math.PI }, { x: 3, z: -4.45, face: Math.PI }],
    [{ x: 4.05, z: 5.95 }, { x: 5.95, z: 4.75, face: Math.PI }, { x: 6.6, z: 6.2 }, { x: 4.75, z: 6.4, face: -2.4 }],
    [{ x: -5.2, z: 1.2, face: -Math.PI / 2 }, { x: -4.8, z: 2.9, face: 0.4 }, { x: -4.4, z: 0.4 }],
    [{ x: 0, z: 0.85, face: 2.6 }, { x: -1.7, z: 1.4 }, { x: -1.3, z: 0.2 }],
    [{ x: 1.4, z: -1.6, face: 0.9 }, { x: 0.6, z: -3, face: 1.4 }, { x: 2.4, z: -2.6 }],
  ],
};
