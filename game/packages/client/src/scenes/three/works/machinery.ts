/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/ANIMATION.md §19 | docs/DAT.md §14.142 */
import * as T from 'three';
import type { WorksStage } from '@atg/shared';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Atelier, paint } from '../atelier';
import { CRANE_LOOP, cranePose, digPose } from './motion';
import { ARM, digger, ELBOW, jib, PACK, RUST, set, WRIST } from './plant';
import type { Berth, Machines } from './stages';

export interface LiveSite {
  id: string;
  machines: Machines;
  stage: WorksStage;
  /** Paid and staffed. A stopped site keeps its pose. */
  running: boolean;
  /** Plot of the site in the picture. */
  at: T.Matrix4;
  seed: number;
}
const REACH = 0.62, UNIT = new T.Vector3(1, 1, 1);
type Part = { meshes: T.InstancedMesh[] };

/** Cranes and diggers of every open site of a view, in one draw per moving part.
 * The inspection asks for the finishes of the building itself. */
export function siteMachinery(fine = false) {
  const root = new T.Group();
  root.name = 'site-machinery';
  let sites: readonly LiveSite[] = [], last: number | undefined, known = '';
  const clocks = new Map<string, number>();
  let parts: Record<'jib' | 'body' | 'arm' | 'stick' | 'goods', Part> | undefined;

  function moulded(lay: (kit: Atelier) => void, count: number): Part {
    const kit = new Atelier(fine ? 16 : 8, 3.55);
    lay(kit);
    const group = kit.finish('part'), shells = group.children as T.Mesh[];
    if (!fine) {
      const bare = shells.map((m) => m.geometry.clone().deleteAttribute('uv'));
      const whole = mergeGeometries(bare);
      for (const g of [...bare, ...shells.map((m) => m.geometry)]) g.dispose();
      for (const m of shells) (m.material as T.Material).dispose();
      return { meshes: [instanced(whole, new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5 }), count)] };
    }
    return { meshes: shells.map((m) => {
      const copy = instanced(m.geometry, m.material as T.Material, count);
      Object.assign(copy.userData, m.userData);
      return copy;
    }) };
  }
  function instanced(geometry: T.BufferGeometry, material: T.Material, count: number) {
    const mesh = new T.InstancedMesh(geometry, material, Math.max(1, count));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.raycast = () => {};
    root.add(mesh);
    return mesh;
  }
  function clear() {
    for (const part of Object.values(parts ?? {})) for (const mesh of part.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
      mesh.dispose();
    }
    parts = undefined;
  }
  const m = new T.Matrix4(), turn = new T.Matrix4(), local = new T.Matrix4(), head = new T.Matrix4(), joint = new T.Matrix4();
  const q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), pos = new T.Vector3(), size = new T.Vector3(), tint = new T.Color();
  const put = (part: Part, i: number, matrix: T.Matrix4) => { for (const mesh of part.meshes) mesh.setMatrixAt(i, matrix); };
  const pivot = (out: T.Matrix4, at: readonly number[], angle: number) =>
    out.makeTranslation(at[0]!, at[1]!, 0).multiply(turn.makeRotationZ(angle)).multiply(joint.makeTranslation(-at[0]!, -at[1]!, 0));

  function pose() {
    if (!parts) return;
    const { goods } = parts, mesh = goods.meshes[0]!;
    let n = 0, cranes = 0, diggers = 0;
    const box = (frame: T.Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: number) => {
      mesh.setMatrixAt(n, m.multiplyMatrices(frame, local.compose(pos.set(x, y, z), q.identity(), size.set(sx, sy, sz))));
      mesh.setColorAt(n++, tint.setHex(colour));
    };
    for (const site of sites) {
      const t = clocks.get(site.id)!, { crane, digger: dig } = site.machines;
      if (crane) {
        const p = cranePose(crane, site.stage, t);
        const load = (frame: T.Matrix4, out: number, drop: number) => {
          if (site.stage === 'semi') {
            box(frame, out, -drop - PACK[1] / 2, 0, ...PACK, paint.pearl);
            for (const s of [-1, 1]) box(frame, out + s * 0.026, -drop - PACK[1] / 2, 0, 0.004, PACK[1] + 0.0012, PACK[2] + 0.0012, paint.slate);
          } else for (const s of [-1, 1]) box(frame, out, -drop - 0.0035, s * 0.006, 0.105, 0.008, 0.009, RUST);
        };
        const swing = (yaw: number) => head.multiplyMatrices(site.at, local.compose(pos.set(crane.x, crane.y, crane.z), q.setFromAxisAngle(up, yaw), UNIT));
        for (const at of [crane.pick, crane.place] as Berth[])
          load(swing(at.yaw), at.out, crane.y - at.top - (site.stage === 'semi' ? PACK[1] : 0.0075));
        swing(p.yaw);
        put(parts.jib, cranes++, m.multiplyMatrices(head, local.makeScale(crane.reach / REACH, 1, 1)));
        box(head, p.out, 0.006, 0, 0.024, 0.01, 0.022, paint.slate);
        for (const s of [-1, 1]) {
          box(head, p.out + s * 0.004, (0.004 - p.drop + 0.02) / 2, 0, 0.002, p.drop - 0.016, 0.002, paint.joint);
          box(head, p.out + s * 0.017, -p.drop + 0.0065, 0, 0.036, 0.0018, 0.0018, paint.joint);
        }
        box(head, p.out, -p.drop + 0.018, 0, 0.013, 0.014, 0.011, paint.ochre);
        if (p.held) load(head, p.out, p.drop);
      }
      if (dig) {
        const p = digPose(dig, t);
        head.multiplyMatrices(site.at, local.compose(pos.set(dig.x, dig.y, dig.z), q.setFromAxisAngle(up, p.yaw), UNIT));
        put(parts.body, diggers, head);
        head.multiply(pivot(local, ARM, p.arm));
        put(parts.arm, diggers, head);
        head.multiply(pivot(local, ELBOW, p.stick));
        put(parts.stick, diggers++, head);
        if (p.earth > 0.02) box(head, WRIST[0] - 0.006, WRIST[1] - 0.002, WRIST[2], 0.02 * p.earth, 0.012 * p.earth, 0.026 * p.earth, 0x5d4632);
      }
    }
    for (const [part, count] of [[parts.jib, cranes], [parts.body, diggers], [parts.arm, diggers], [parts.stick, diggers], [goods, n]] as const)
      for (const each of part.meshes) { each.count = count; each.visible = count > 0; each.instanceMatrix.needsUpdate = true; }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return {
    root,
    /** Returns true when new solids want their finishes. */
    reconcile(next: readonly LiveSite[]) {
      const key = next.map((s) => [s.id, s.stage, s.running, !!s.machines.crane, ...s.at.elements].join()).join('/');
      if (key === known) return false;
      const more = next.length !== sites.length || !parts;
      known = key;
      sites = next;
      for (const id of clocks.keys()) if (!next.some((s) => s.id === id)) clocks.delete(id);
      for (const s of next) if (!clocks.has(s.id)) clocks.set(s.id, ((s.seed % 997) / 997) * CRANE_LOOP);
      if (more) {
        clear();
        if (next.length) parts = {
          jib: moulded((kit) => jib(kit, 0, 0, 0, 0, REACH), next.length),
          body: moulded((kit) => digger.body(set(kit, 0, 0, 0, 0)), next.length),
          arm: moulded((kit) => digger.arm(set(kit, 0, 0, 0, 0)), next.length),
          stick: moulded((kit) => digger.stick(set(kit, 0, 0, 0, 0)), next.length),
          goods: { meshes: [instanced(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.58, metalness: 0.3 }), next.length * 16)] },
        };
      }
      pose();
      return more && !!parts;
    },
    tick(seconds: number, still: boolean) {
      const dt = last === undefined ? 0 : Math.min(0.2, Math.max(0, seconds - last));
      last = seconds;
      if (still || !dt || !sites.some((s) => s.running)) return;
      for (const s of sites) if (s.running) clocks.set(s.id, clocks.get(s.id)! + dt);
      pose();
    },
    /** 1 while a load travels to its place: the crew guides it. */
    signal() {
      const s = sites[0];
      return s?.machines.crane ? cranePose(s.machines.crane, s.stage, clocks.get(s.id)!).signal : 0;
    },
    dispose() { clear(); root.removeFromParent(); },
  };
}
