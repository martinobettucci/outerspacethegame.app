/** @spec docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { WAREHOUSE_L1_CAPACITY, type HullSize } from '@atg/shared';
import * as T from 'three';
import {
  SHELF,
  TIER,
  arrivals,
  bay,
  deskPlace,
  families,
  levelTop,
  rack,
  shelfLoad,
  shelfPlace,
} from '../../../interior/roomPlan';
import { coat, paint as p, seedOf, type Atelier } from '../atelier';
import { buildUnit } from '../colonyModels';
import { shrouded } from '../groundCraft';
import { buildGear } from '../props';
import { buildVessel } from '../vessels';
import { console3d, kit, lane } from './shell';
import type { RoomStyle } from './room';

/** Puts a model on its base at a place, as large as the space allows and
 * never larger than the usual size of its class. */
function stand(model: T.Object3D, at: { x: number; y: number; z: number }, yaw: number, limit: [number, number, number], most: number) {
  const box = new T.Box3().setFromObject(model),
    size = box.getSize(new T.Vector3()),
    middle = box.getCenter(new T.Vector3());
  const scale = Math.min(most, limit[0] / size.x, limit[1] / size.y, limit[2] / size.z);
  const holder = new T.Group();
  model.position.set(-middle.x * scale, -box.min.y * scale, -middle.z * scale);
  model.scale.setScalar(scale);
  holder.add(model);
  holder.position.set(at.x, at.y, at.z);
  holder.rotation.y = yaw;
  return holder;
}
/** A bay in shade: a plain block casts the shadow of the vehicle. A full
 * reserve then sends half as many triangles. */
function shadeOf(model: T.Object3D) {
  const box = new T.Box3().setFromObject(model), size = box.getSize(new T.Vector3());
  model.traverse((part) => { part.castShadow = false; });
  const block = new T.Mesh(
    new T.BoxGeometry(size.x * 0.84, size.y * 0.6, size.z * 0.7),
    new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  box.getCenter(block.position);
  block.castShadow = true;
  return new T.Group().add(model, block);
}
const usual: Record<HullSize, number> = { s: 0.4, m: 0.5, l: 0.72 };

function sealedCase(a: Atelier, at: { x: number; y: number; z: number }, seed: number) {
  const c = [0x6f7d85, 0x54697a, 0x7d6f58][seed % 3]!;
  a.box(coat.armour(c), [at.x, at.y + 0.17, at.z], [0.5, 0.34, 0.34]);
  a.box(p.carbon, [at.x, at.y + 0.35, at.z], [0.52, 0.03, 0.36]);
  for (const s of [-1, 1]) a.box(p.ochre, [at.x + 0.255, at.y + 0.2, at.z + s * 0.1], [0.012, 0.1, 0.04]);
}

function furniture(level: number, lit: boolean) {
  const a = kit();
  const lamp = (c: number, at: [number, number, number], size: [number, number, number]) =>
    a.box(lit ? c : p.joint, at, size, undefined, lit);
  const tiers = Math.min(3, level),
    top = levelTop(level);
  // Vehicle bays: one tier for each level of the building.
  const post = (x: number, z: number) => a.box(coat.armour(p.ochre), [x, top / 2, z], [0.09, top, 0.09]);
  for (const size of ['s', 'm'] as const) {
    const n = WAREHOUSE_L1_CAPACITY[size],
      { x, z, pitch, depth } = bay[size];
    const left = x(0) - pitch / 2,
      width = n * pitch;
    for (let i = 0; i <= n; i++) {
      if (size === 'm' && i === 0) continue;
      post(left + i * pitch, z + depth / 2);
      post(left + i * pitch, z - depth / 2);
    }
    for (let t = 0; t < tiers; t++) {
      const y = 0.16 + t * TIER;
      a.box(coat.armour(p.slate), [left + width / 2, y - 0.05, z], [width, 0.08, depth]);
      a.box(p.steel, [left + width / 2, y - 0.05, z + depth / 2 + 0.03], [width, 0.12, 0.05]);
      for (let i = 0; i < n; i++) {
        lamp(size === 's' ? p.ice : p.blue, [x(i), y - 0.045, z + depth / 2 + 0.06], [pitch * 0.4, 0.035, 0.015]);
        for (const s of [-1, 1]) a.box(p.carbon, [x(i) + s * 0.2, y + 0.01, z], [0.07, 0.04, depth * 0.86]);
        a.box(p.joint, [x(i), y + TIER * 0.42, z - depth / 2 + 0.03], [pitch * 0.82, TIER * 0.72, 0.03]);
      }
    }
    a.box(p.steel, [left + width / 2, top, z + depth / 2], [width, 0.1, 0.1]);
  }
  {
    const { x, z, pitch, depth } = bay.l,
      n = WAREHOUSE_L1_CAPACITY.l,
      near = z(0) - pitch / 2;
    for (let i = 0; i <= n; i++) {
      post(x + depth / 2, near + i * pitch);
      post(x - depth / 2, near + i * pitch);
    }
    for (let t = 0; t < tiers; t++) {
      const y = 0.16 + t * TIER;
      a.box(coat.armour(p.slate), [x, y - 0.05, near + (n * pitch) / 2], [depth, 0.08, n * pitch]);
      a.box(p.steel, [x + depth / 2 + 0.03, y - 0.05, near + (n * pitch) / 2], [0.05, 0.12, n * pitch]);
      for (let i = 0; i < n; i++) {
        lamp(p.amber, [x + depth / 2 + 0.06, y - 0.045, z(i)], [0.015, 0.035, pitch * 0.4]);
        for (const s of [-1, 1]) a.box(p.carbon, [x, y + 0.01, z(i) + s * 0.42], [depth * 0.86, 0.04, 0.09]);
      }
    }
    a.box(p.steel, [x + depth / 2, top, near + (n * pitch) / 2], [0.1, 0.1, n * pitch]);
  }
  // The hoist tower in the corner serves both rows of bays.
  a.box(coat.armour(p.slate), [-5.75, 0.12, -5.75], [2.3, 0.24, 2.3]);
  for (const u of [-6.75, -4.75]) for (const v of [-6.75, -4.75]) a.box(p.steel, [u, top / 2 + 0.3, v], [0.14, top + 0.6, 0.14]);
  a.box(p.ochre, [-5.75, 0.45, -5.75], [1.9, 0.14, 1.9]);
  a.box(p.carbon, [-5.75, 0.53, -5.75], [1.6, 0.03, 1.6]);
  a.box(p.steel, [-5.75, top + 0.62, -5.75], [2.3, 0.16, 2.3]);
  a.drum(p.brass, [-5.75, top + 0.8, -5.75], 0.24, 0.9, 0.24, 18, [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) a.beam(p.joint, [-5.75 + s * 0.6, 0.5, -5.75], [-5.75 + s * 0.6, top + 0.6, -5.75], 0.018);
  // Racks for the seven families of articles.
  families.forEach((_, f) => {
    const z = rack.z(f);
    for (let k = 0; k < 3; k++) {
      const y = SHELF.first + k * SHELF.step;
      a.box(p.steel, [rack.x, y - 0.03, z], [rack.depth, 0.05, rack.pitch - 0.06]);
      lamp(p.ice, [rack.x + rack.depth / 2 + 0.008, y - 0.03, z], [0.012, 0.018, rack.pitch * 0.5]);
    }
    a.box(p.carbon, [rack.x - 0.47, 1.15, z], [0.05, 2.2, rack.pitch - 0.06]);
  });
  for (let f = 0; f <= families.length; f++)
    for (const s of [-1, 1])
      a.box(coat.armour(p.cobalt), [rack.x + s * 0.46, 1.17, rack.z(0) + (f - 0.5) * rack.pitch], [0.07, 2.34, 0.06]);
  a.box(p.pearl, [rack.x, 2.36, rack.z(3)], [rack.depth + 0.1, 0.05, rack.pitch * 7 + 0.1]);
  // Receiving floor: nine marked places for what still waits for a shelf.
  const { x, z } = arrivals;
  for (const s of [-1, 1]) {
    lane(a, 0xb9a24c, [x - 1.75, z + s * 1.75], [x + 1.75, z + s * 1.75], 0.07);
    lane(a, 0xb9a24c, [x + s * 1.75, z - 1.75], [x + s * 1.75, z + 1.75], 0.07);
  }
  for (let i = 0; i < arrivals.places; i++) {
    const at = arrivalPlace(i);
    a.box(p.carbon, [at.x, 0.03, at.z], [0.86, 0.06, 0.72]);
    for (const s of [-1, 1]) a.box(p.steel, [at.x, 0.075, at.z + s * 0.24], [0.86, 0.04, 0.12]);
  }
  // Reserve desk, duty board, and the lanes between them.
  const desk = deskPlace.warehouse.store!,
    duty = deskPlace.warehouse.shift!;
  a.drum(p.joint, [desk.x, 0.02, desk.z], 1.1, 0.04, 1.1, 32);
  console3d(a, desk.x, desk.z, Math.PI / 4, p.mint, lit, 1.4);
  a.box(p.carbon, [duty.x, 0.06, duty.z], [1.7, 0.12, 0.5], [0, Math.PI / 4, 0]);
  a.box(coat.armour(p.slate), [duty.x, 0.62, duty.z], [1.5, 1, 0.12], [0, Math.PI / 4, 0]);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const u = (i - 2) * 0.27;
      a.box(lit ? (j ? p.mint : p.amber) : p.joint,
        [duty.x + u * Math.SQRT1_2 + 0.05, 0.9 - j * 0.17, duty.z - u * Math.SQRT1_2 + 0.05],
        [0.19, 0.07, 0.02], [0, Math.PI / 4, 0], lit);
    }
  for (const s of [-1, 1]) lane(a, 0xaeb6b4, [-3.55 + (s > 0 ? 0 : -0.6), -3.9], [-3.55 + (s > 0 ? 0 : -0.6), 6.8], 0.05, 0.3);
  lane(a, 0xaeb6b4, [-3.55, -3.9], [6.8, -3.9], 0.05, 0.3);
  // Lifters at rest beside the receiving floor.
  for (const [u, v] of [[6.1, -1.6], [6.1, -0.4]] as const) {
    a.box(coat.armour(p.ochre), [u, 0.27, v], [0.72, 0.3, 0.5]);
    a.box(p.carbon, [u + 0.12, 0.62, v], [0.36, 0.4, 0.44]);
    a.box(p.steel, [u - 0.4, 0.75, v], [0.06, 1.3, 0.4]);
    for (const s of [-1, 1]) {
      a.box(p.steel, [u - 0.7, 0.07, v + s * 0.13], [0.6, 0.04, 0.08]);
      a.box(p.joint, [u + s * 0.24, 0.1, v], [0.2, 0.2, 0.54]);
    }
    lamp(p.amber, [u + 0.12, 0.85, v], [0.14, 0.05, 0.14]);
  }
  return a.finish('Warehouse furniture');
}
const arrivalPlace = (i: number) => ({
  x: arrivals.x + ((i % 3) - 1) * 1.08,
  y: 0.095,
  z: arrivals.z + (Math.floor(i / 3) - 1) * 1.08,
});

export const storeRoom: RoomStyle = {
  accent: p.ochre,
  floor: 0x757c7f,
  suit: 0x3f6f8e,
  height: (level) => levelTop(level) + 1.35,
  furniture,
  contents(plan) {
    const models = new Map<string, T.Object3D>();
    for (const o of plan.objects) {
      if (o.kind === 'vehicle') {
        const model = o.ship ? buildVessel(o.ship, true) : o.unit ? buildUnit(o.unit.key, o.unit.level) : shrouded(o.size);
        const { pitch, depth } = bay[o.size];
        models.set(o.id, stand(shadeOf(model), o.at, o.size === 'l' ? 0 : -Math.PI / 2,
          [depth * 0.94, TIER * 0.74, pitch * 0.84], o.unit ? 1.9 : usual[o.size]));
      } else if (o.kind === 'item') {
        const model = buildGear(o.itemKey);
        // Under a shelf, the shadow of an article is never seen.
        model.traverse((part) => { part.castShadow = false; });
        models.set(o.id, stand(model, o.at, Math.PI / 2, [0.38, 0.52, 0.72], 0.34));
      }
      else if (o.kind === 'arrivals' && o.waiting.length) {
        const group = new T.Group();
        o.waiting.slice(0, arrivals.places).forEach((key, i) =>
          group.add(stand(buildGear(key), arrivalPlace(i), Math.PI / 4, [0.7, 0.62, 0.7], 0.42)));
        models.set(o.id, group);
      }
    }
    return models;
  },
  dressing(plan) {
    const a = kit(12);
    plan.objects.forEach((o) => {
      if (o.kind !== 'rack') return;
      const { shown, cases } = shelfLoad(o.items);
      const f = families.indexOf(o.family);
      for (let i = 0; i < cases; i++) sealedCase(a, shelfPlace(f, shown.length + i), seedOf(o.family) + i);
    });
    return a.finish('Closed cases');
  },
  rounds: () => [
    [{ x: 0.85, z: 0.85, face: -Math.PI * 0.75 }, { x: 0.6, z: 2.4 }, { x: 1.9, z: 1.2 }],
    [{ x: -5.15, z: 1.9, face: -Math.PI / 2 }, { x: -5.15, z: 4.4, face: -Math.PI / 2 }, { x: -4, z: 3 }],
    [{ x: -1.5, z: -4.2, face: Math.PI }, { x: 2.8, z: -4.1, face: Math.PI }, { x: 1, z: -3.2 }],
    [{ x: 5.4, z: 2.6, face: -Math.PI / 2 }, { x: 5.3, z: 4.1 }, { x: 3.2, z: 4.9, face: Math.PI }],
    [{ x: -3.4, z: -1.8, face: -Math.PI / 2 }, { x: -2.6, z: 0.4 }],
    [{ x: 5.9, z: 5.6, face: -Math.PI * 0.75 }, { x: 4.6, z: 5.9 }],
  ],
};
