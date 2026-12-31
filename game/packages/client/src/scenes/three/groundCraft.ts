/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14.2 */
/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 */
/** @spec docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§14, 17 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import * as T from 'three';
import type { HullSize } from '@atg/shared';
import type { ShipView } from '../../api';
import type { ColonyCraft } from '../colonyCraft';
import { Atelier, disposeTree, paint as p } from './atelier';
import { joined, measured } from './corners';
import { BERTH_DECK, berthSpots } from './berths';
import type { Field } from './planetRelief';
import type { Standing } from './settlementPlot';
import { clearOf, type Rect } from './quay';
import { siteLamps } from './sky/siteLamps';
import { buildVessel, hullSignature } from './vessels';

type Point = { x: number; z: number };
export interface Apron extends Point {
  id: string;
  radius: number;
  yaw: number;
}
export const APRON_DECK = 0.134;
const radii: Record<HullSize, number> = { s: 0.15, m: 0.18, l: 0.21 };
export const apronRadius = (ship: Pick<ShipView, 'hullSize'>) =>
  radii[(ship.hullSize as HullSize | null) ?? 's'];
/** A hull model is about four units long: this keeps it inside its pad. */
export const hullScale = (radius: number) => radius / 2.15;

/** Aprons start at the corner nearest the camera and follow the edge of the
 * parcels. Guards and piers keep their places. Belts fill outwards. */
export function groundAprons(
  grid: Pick<Field, 'cols' | 'rows'>,
  ships: readonly Pick<ShipView, 'id' | 'hullSize' | 'hullCategory'>[],
  guards: readonly Point[] = [],
  piers: readonly Point[] = [],
  dome?: Standing,
  shore: readonly Rect[] = [],
): Apron[] {
  const w = grid.cols / 2,
    d = grid.rows / 2;
  const queue = [...ships].sort(
    (a, b) =>
      Number(b.hullCategory === 'personal') - Number(a.hullCategory === 'personal') ||
      (a.id < b.id ? -1 : 1),
  );
  const placed: Apron[] = [];
  const step = 0.09;
  for (const ship of queue) {
    const radius = apronRadius(ship);
    const free = (x: number, z: number) =>
      guards.every((g) => Math.hypot(g.x - x, g.z - z) > radius + 0.22) &&
      piers.every((q) => Math.hypot(q.x - x, q.z - z) > radius + 0.6) &&
      (!dome || Math.hypot(dome.x - x, dome.z - z) > radius + dome.reach + 0.05) &&
      clearOf(shore, x, z, radius + 0.04) &&
      placed.every((q) => Math.hypot(q.x - x, q.z - z) > radius + q.radius + 0.14);
    let spot = undefined as Apron | undefined;
    for (let ring = 0; !spot; ring++) {
      const shift = 0.27 + ring * 0.4;
      const cols = Math.floor((2 * w) / step),
        rows = Math.floor((2 * d) / step);
      const put = (ok: boolean, x: number, z: number, yaw: number) => {
        if (!spot && ok && free(x, z)) spot = { id: ship.id, x, z, radius, yaw: yaw + 0.5 };
      };
      // The two edges facing the camera fill before the far ones.
      for (let j = 1; j <= Math.max(cols, rows); j++) {
        put(j <= cols, w - j * step, d + shift, -Math.PI / 2);
        put(j <= rows, w + shift, d - j * step, 0);
      }
      for (let j = 1; j <= Math.max(cols, rows); j++) {
        put(j <= cols, j * step - w, -d - shift, Math.PI / 2);
        put(j <= rows, -w - shift, j * step - d, Math.PI);
      }
    }
    placed.push(spot!);
  }
  return placed;
}

export function apronPads(aprons: readonly Apron[]) {
  const pads = new Atelier(16, 3.8);
  for (const { x, z, radius } of aprons) {
    pads.drum(p.joint, [x, APRON_DECK - 0.61, z], radius * 0.85, 1.15, radius * 0.7, 12);
    pads.drum(p.slate, [x, APRON_DECK - 0.02, z], radius * 1.02, 0.036, radius, 20);
    pads.hoop(p.ochre, [x, APRON_DECK, z], radius * 0.86, 0.005);
    for (let i = 0; i < 4; i++) {
      const q = Math.PI / 4 + (i * Math.PI) / 2;
      pads.lamp(
        p.ice,
        [x + Math.cos(q) * radius * 0.94, APRON_DECK, z + Math.sin(q) * radius * 0.94],
        [0.016, 0.01, 0.016],
      );
    }
  }
  return pads.finish('Aprons');
}

/** A visiting hull under its cover: the port counts it and knows no more. */
export function shrouded(size: HullSize) {
  const a = new Atelier(12, 3.55);
  const k = size === 'l' ? 0.72 : size === 'm' ? 0.6 : 0.5;
  a.hull(p.slate, [
    [-1.7, 0, 0.2, k * 0.8],
    [-0.9, 0.05, 0.42, k],
    [0.8, 0, 0.36, k * 0.86],
    [1.75, -0.05, 0.12, k * 0.4],
  ]);
  for (const x of [-1.1, 0, 1]) a.box(p.joint, [x, 0.02, 0], [0.07, 0.86, k * 2.02]);
  return a.finish('Visiting hull');
}

export interface PortPlot extends Point {
  id: string;
  level: number;
}
type Circuit = { port: string; power: ReturnType<typeof siteLamps> };

/** A busy map has stationary, low-detail hulls. Join their actual corners
 * once per reading, with one lamp batch per port. Leave the detailed ships
 * of the inspection yard and the separate ground aprons alone. */
function dockBatches(root: T.Group, docked: { model: T.Group; port: string }[], lights: Circuit[]) {
  const finishes = new Map<string, { first: T.Mesh; port: string; faces: Parameters<typeof joined>[0][number][] }>();
  for (const { model, port } of docked) {
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      const key = o.name === 'lamps' ? 'lamps/' + port : (o.userData.skin ?? 'bare');
      let group = finishes.get(key);
      if (!group) finishes.set(key, group = { first: o, port, faces: [] });
      group.faces.push({ geometry: o.geometry, matrix: o.matrixWorld });
    });
  }
  for (const { first, port, faces } of finishes.values()) {
    // At this detail the hull and its fittings use the same uncoated
    // metal. Covers keep their own surface. All retain vertex colour.
    const finish = first.material;
    const mesh = new T.Mesh(measured(joined(faces)), Array.isArray(finish) ? finish.map(m => m.clone()) : finish.clone());
    mesh.name = first.name;
    mesh.userData = { ...first.userData };
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    if (mesh.name === 'lamps') lights.push({ port, power: siteLamps(mesh, true) });
    root.add(mesh);
  }
  for (const { model } of docked) disposeTree(model);
}

export function groundCraft(
  scene: T.Object3D,
  grid: Field,
  finish: (root: T.Group) => void,
  dome?: Standing,
) {
  let root: T.Group | undefined,
    signature = '',
    aprons: Apron[] = [],
    moored: (Point & { id: string; y: number })[] = [];
  const lights: Circuit[] = [];
  function clear() {
    lights.length = 0;
    if (root) disposeTree(root);
    root = undefined;
  }
  return {
    aprons: () => aprons,
    light(night: number, load: (port: string) => number) {
      for (const { port, power } of lights) power(night, load(port));
    },
    /** Where each hull of the player stands: what is heard of it starts there. */
    moored: () => moored,
    /** Returns true when a place moved and the overlay has to follow. */
    reconcile(
      craft: ColonyCraft | null,
      plots: readonly PortPlot[],
      guards: readonly Point[],
      piers: readonly Point[],
      shore: readonly Rect[] = [],
    ) {
      const ground = craft?.ground ?? [];
      const next = groundAprons(grid, ground, guards, piers, dome, shore);
      const hulls = new Map([...ground, ...(craft?.docked ?? [])].map((s) => [s.id, s]));
      const berthed = (craft?.plan.berths ?? []).flatMap((berth) => {
        const plot = plots.find((q) => q.id === berth.portId);
        const spot = plot && berthSpots(plot.level)[berth.index];
        return plot && spot && berth.guest ? [{ plot, spot, guest: berth.guest }] : [];
      });
      const key = JSON.stringify([
        next,
        berthed,
        [...hulls.values()].map((s) => s.id + hullSignature(s)),
      ]);
      if (key === signature) return false;
      signature = key;
      aprons = next;
      moored = [
        ...next.map(({ id, x, z }) => ({ id, x, z, y: APRON_DECK })),
        ...berthed.flatMap(({ plot, spot, guest }) =>
          !guest.visitor && hulls.has(guest.id) ? [{ id: guest.id, x: plot.x + spot.x, z: plot.z + spot.z, y: BERTH_DECK }] : []),
      ];
      clear();
      if (!next.length && !berthed.length) return true;
      root = new T.Group();
      root.name = 'Craft on the ground';
      const fine = next.length + berthed.length <= 6;
      const stand = (model: T.Object3D, x: number, y: number, z: number, yaw: number, radius: number) => {
        const scale = hullScale(radius);
        const box = new T.Box3().setFromObject(model);
        model.scale.setScalar(scale);
        model.position.set(x, y - box.min.y * scale, z);
        model.rotation.y = yaw;
        root!.add(model);
      };
      if (next.length) root.add(apronPads(next));
      for (const apron of next)
        stand(
          buildVessel(hulls.get(apron.id)!, fine),
          apron.x,
          APRON_DECK,
          apron.z,
          apron.yaw,
          apron.radius,
        );
      const stationary: { model: T.Group; port: string }[] = [];
      for (const { plot, spot, guest } of berthed) {
        const ship = guest.visitor ? undefined : hulls.get(guest.id);
        // A small hull keeps its own size on a larger berth.
        const own = berthSpots(3).find((s) => s.size === guest.size)!.radius;
        const model = ship ? buildVessel(ship, fine) : shrouded(guest.size);
        // A docked ship has no exhaust. The berth feeds its marker lights.
        model.traverse(o => { if (o instanceof T.Sprite && o.name === 'radiance') o.visible = false; });
        if (fine) lights.push({ port: plot.id, power: siteLamps(model, true) });
        else stationary.push({ model, port: plot.id });
        stand(
          model,
          plot.x + spot.x,
          BERTH_DECK,
          plot.z + spot.z,
          spot.yaw,
          own,
        );
      }
      if (stationary.length) dockBatches(root,stationary,lights);
      root.traverse((part) => {
        part.raycast = () => {};
      });
      scene.add(root);
      finish(root);
      return true;
    },
    dispose() {
      clear();
      aprons = [];
      moored = [];
      signature = '';
    },
  };
}
