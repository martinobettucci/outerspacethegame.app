/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 */
/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @spec docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { ARTIFICIAL_LAND } from '@atg/shared';
import * as T from 'three';
import { projectMetal } from '../atelier';
import type { Actuator } from './equipment';
import type { PlanetBuilding } from '../../../api';

export const houseX = -0.48;
export const rigX = 0.56;
export const deckY = 0.078;
export const yardWidth = 0.88;

/** The annexes are authored in XY, with Z up. Preserve every local origin
 * (including translations on the subassembly root) while moving to Y up. */
export function dockMachine(actor: Actuator) {
  const berth = new T.Group();
  berth.name = 'service-berth';
  berth.position.set(rigX, deckY, 0);
  berth.rotation.x = -Math.PI / 2;
  berth.scale.setScalar(yardWidth);
  berth.add(actor.group);
  machineFinish(actor.group);
  return berth;
}

/** Moving parts keep their pivot, skinning and UV masks when fitted on a landing field. */
export function machineFinish(root: T.Object3D, density = 3.8) {
  const processed = new Set<T.BufferGeometry>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
    const m = o.material;
    const g = o.geometry as T.BufferGeometry;
    const original = g.getAttribute('uv1') ?? g.getAttribute('uv');
    // Keep the author's metal, roughness and electrical masks at the exact
    // texel they were reading. Some of these are only one pixel high.
    const palette = [m.map, m.metalnessMap, m.roughnessMap, m.emissiveMap];
    const lookup = palette.some(Boolean);
    if (lookup && original) {
      g.setAttribute('uv1', original);
      for (const texture of palette) if (texture) texture.channel = 1;
    }
    // Leave glass, dedicated lamps, overlays and custom instruments untouched.
    if (
      m.transparent ||
      m.opacity < 1 ||
      (m.map && !(m.map instanceof T.DataTexture)) ||
      (m.emissive.getHex() !== 0 && !m.emissiveMap) ||
      m.wireframe ||
      !m.depthWrite
    )
      return;
    const p = g.getAttribute('position');
    if (!p || !p.count) return;
    if (!processed.has(g)) {
      processed.add(g);
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      // Per-face mapping for batches. Indexed primitives keep their lathe UVs.
      if (!g.index && p.count % 3 === 0) projectMetal(g, density);
      else if (lookup || !g.getAttribute('uv')) {
        const uv = new Float32Array(p.count * 2),
          n = g.getAttribute('normal');
        for (let i = 0; i < p.count; i++) {
          const x = Math.abs(n.getX(i)),
            y = Math.abs(n.getY(i)),
            z = Math.abs(n.getZ(i));
          uv[i * 2] = (x >= y && x >= z ? p.getZ(i) : p.getX(i)) * density;
          uv[i * 2 + 1] = (y > x && y >= z ? p.getZ(i) : p.getY(i)) * density;
        }
        g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      }
    }
    o.castShadow = true;
    o.receiveShadow = true;
    // Preserve the material's own response and any baked per-vertex livery.
    o.userData.machined = true;
    o.userData.skin = lookup || m.metalness <= 0.48 ? 'service' : 'alloy';
  });
}

/** Exact visible bounds at lens setup. The general bounding volume
 * of a moving instance includes the empty corners of its rotation.
 * Update the skeleton first, then sample the actual transformed surface. */
function surface(berth: T.Group, visit: (point: T.Vector3) => void) {
  berth.updateMatrixWorld(true);
  const point = new T.Vector3(),
    instance = new T.Matrix4(),
    world = new T.Matrix4();
  berth.traverseVisible((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const copies = mesh instanceof T.InstancedMesh ? mesh.count : 1;
    for (let n = 0; n < copies; n++) {
      if (mesh instanceof T.InstancedMesh) {
        mesh.getMatrixAt(n, instance);
        world.multiplyMatrices(mesh.matrixWorld, instance);
      } else world.copy(mesh.matrixWorld);
      const count = mesh.geometry.getAttribute('position').count;
      for (let v = 0; v < count; v++) {
        mesh.getVertexPosition(v, point);
        visit(point.applyMatrix4(world));
      }
    }
  });
}
export function equipmentBounds(berth: T.Group) {
  const bounds = new T.Box3();
  surface(berth, point => bounds.expandByPoint(point));
  return bounds;
}
/** Height of the machine over its deck, for the lens. One that still waits in
 * its crates counts as if it stood there. A tall part near a corner of the deck
 * climbs in the picture when the view turns, so it asks for more room. */
export function machineTop(berth: T.Group) {
  const shown = berth.visible;
  berth.visible = true;
  let top = 0;
  surface(berth, ({ x, y, z }) => { top = Math.max(top, y - deckY + Math.max(0, Math.hypot(x - rigX, z) - .42)); });
  berth.visible = shown;
  return top;
}

/** Zero output can still coast and flash an idle beacon. During a retool,
 * a manual suspension or a cut of the energy, park the mechanism once and cut the inspection lights until restart. */
export function machineDrive(actor: Actuator, yard: T.Group) {
  const lamps = new Set<T.MeshBasicMaterial | T.MeshStandardMaterial>();
  for (const root of [actor.group, yard]) root.traverse(part => {
    if (!(part instanceof T.Mesh)) return;
    const material = part.material;
    if (material instanceof T.MeshStandardMaterial || material instanceof T.MeshBasicMaterial)
      lamps.add(material);
  });
  let restore: (() => void)[] | undefined;
  return (seconds: number, load: number, reduced: boolean, site: Pick<PlanetBuilding, 'status' | 'works'> & { key?: string },
    weather?: Parameters<Actuator['tick']>[3], frame?: Parameters<Actuator['tick']>[4]) => {
    if (frame && actor.group.userData.poweredPlant) {
      actor.tick(seconds, load, reduced, weather, frame);
      return;
    }
    const cut = site.status === 'unpowered' || (site.key === ARTIFICIAL_LAND && load === 0);
    if (!cut && site.status !== 'retooling' && site.works?.state !== 'suspended') {
      restore?.forEach(reset => reset());
      restore = undefined;
      actor.tick(seconds, load, reduced, weather);
    } else if (!restore) {
      actor.tick(seconds, 0, true);
      restore = [...lamps].map(material => {
        if (material instanceof T.MeshStandardMaterial) {
          const lit = material.emissiveIntensity;
          material.emissiveIntensity = 0;
          return () => { material.emissiveIntensity = lit; };
        }
        const visible = material.visible;
        material.visible = false;
        return () => { material.visible = visible; };
      });
    }
  };
}
