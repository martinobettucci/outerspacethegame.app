/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/ANIMATION.md §19 | docs/DAT.md §14.142 */
import { ALL_BUILDING_KEYS } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { disposeTree } from '../atelier';
import { buildStructure } from '../colonyModels';
import { DUST, dustBurst } from './dust';
import { siteMachinery, type LiveSite } from './machinery';
import { CRANE_LOOP, cranePose, DIG_LOOP, digPose, loadHeight } from './motion';
import type { Machines } from './stages';

const site = (stage: 'grounds' | 'structure' | 'semi', id = 'a', key: (typeof ALL_BUILDING_KEYS)[number] = 'waterworks'): LiveSite => {
  const model = buildStructure(key, 1, 'temperate', 'constructing', null, { stage, live: true });
  const machines = model.userData.machines as Machines;
  disposeTree(model);
  return { id, machines, stage, running: true, at: new T.Matrix4(), seed: 5 };
};
const instances = (root: T.Object3D) => {
  const all: T.InstancedMesh[] = [];
  root.traverse((o) => { if (o instanceof T.InstancedMesh && o.visible) all.push(o); });
  return all;
};
/** Bounds of the drawn instances, vertex by vertex. */
function bounds(root: T.Object3D) {
  const box = new T.Box3(), m = new T.Matrix4(), v = new T.Vector3();
  for (const mesh of instances(root)) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    const p = mesh.geometry.getAttribute('position');
    for (let k = 0; k < p.count; k++) box.expandByPoint(v.fromBufferAttribute(p, k).applyMatrix4(m));
  }
  return box;
}

describe('the machines of a building site', () => {
  it('carries every load over the roofs, lays it on what stands and never jumps', () => {
    for (const key of ALL_BUILDING_KEYS) for (const stage of ['structure', 'semi'] as const) {
      const crane = site(stage, 'a', key).machines.crane!;
      let before = cranePose(crane, stage, 0), jump = 0, swung = 0;
      for (let t = 0; t <= CRANE_LOOP; t += 1 / 30) {
        const p = cranePose(crane, stage, t);
        jump = Math.max(jump, Math.abs(p.yaw - before.yaw), Math.abs(p.out - before.out), Math.abs(p.drop - before.drop));
        swung = Math.max(swung, Math.abs(p.yaw - crane.pick.yaw));
        const under = p.drop + loadHeight(stage);
        if (Math.abs(p.yaw - crane.pick.yaw) > 0.02 && Math.abs(p.yaw - crane.place.yaw) > 0.02) expect(under, key).toBeLessThan(0.1);
        before = p;
      }
      expect(jump, key).toBeLessThan(0.06);
      expect(swung, key).toBeGreaterThan(0.4);
      for (const at of [crane.pick, crane.place]) expect(at.top, key).toBeLessThanOrEqual(crane.y - 0.06);
    }
  });
  it('digs and tips in a closed loop', () => {
    const dig = site('grounds').machines.digger!, first = digPose(dig, 0), last = digPose(dig, DIG_LOOP - 1e-6);
    for (const k of ['yaw', 'arm', 'stick', 'earth'] as const) expect(last[k]).toBeCloseTo(first[k], 3);
    expect(digPose(dig, 5).earth).toBeGreaterThan(0.9);
  });
  it('stays over its plot, stops with the works and with less motion', () => {
    for (const stage of ['grounds', 'structure', 'semi'] as const) {
      const live = siteMachinery(), one = site(stage);
      live.reconcile([one]);
      for (let t = 0; t < 30; t += 0.2) live.tick(t, false);
      const box = bounds(live.root);
      expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), stage).toBeLessThanOrEqual(0.5);
      expect(box.min.y, stage).toBeGreaterThan(-0.03);
      const pose = () => instances(live.root).flatMap((m) => [...m.instanceMatrix.array]);
      const held = pose();
      live.tick(30.1, true);
      expect(pose()).toEqual(held);
      live.reconcile([{ ...one, running: false }]);
      live.tick(30.2, false);
      expect(pose()).toEqual(held);
      live.reconcile([{ ...one, running: true }]);
      live.tick(30.3, false);
      expect(pose()).not.toEqual(held);
      live.dispose();
    }
  });
  it('costs a fixed number of draws, whatever the number of sites', () => {
    const live = siteMachinery(), sites = (['grounds', 'structure', 'semi'] as const).flatMap((s) => Array.from({ length: 8 }, (_, i) => site(s, s + i)));
    live.reconcile(sites);
    expect(instances(live.root).length).toBeLessThanOrEqual(5);
    live.reconcile([]);
    expect(instances(live.root)).toHaveLength(0);
    live.dispose();
  });
  it('covers a change with dust, whatever its frame costs, then clears it', () => {
    const cloud = dustBurst(3, 0.8), veil = cloud.mesh.material as T.MeshBasicMaterial;
    const run = (seconds: number) => { let on = true; for (let t = 0; t < seconds; t += 0.05) on = cloud.tick(0.05); return on; };
    expect(run(DUST.rise)).toBe(true);
    expect(veil.opacity).toBeGreaterThan(0.7);
    const place = new T.Matrix4(), top = Math.max(...Array.from({ length: cloud.mesh.count }, (_, i) => { cloud.mesh.getMatrixAt(i, place); return place.elements[13]!; }));
    expect(top, 'the veil is as tall as the building').toBeGreaterThan(0.7);
    // The frame that builds the next stage is long: the veil outlives it.
    expect(cloud.tick(3)).toBe(true);
    expect(veil.opacity).toBeGreaterThan(0.6);
    expect(run(DUST.life)).toBe(false);
    expect(veil.opacity).toBe(0);
    cloud.dispose();
  });
});
