/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { Box3, Mesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { sectionScene, study } from '../../../studies/yard/sectionScenes';
import { sections } from './frontCases';
import { isYard } from './architecture/yardOrders';
import { plotOf, sectionOf } from './yardModels';
import { machine, placed, titleOf } from './productionCases';
import { productionVolumes } from './productionCheck';
import { flightBoxes } from './flightSweep';
import { isFlight } from './architecture/flightService';
import { factoryBoxes } from './factoryCheck';
import { waterVolumes } from './waterCheck';
import { machineSweeps } from './architecture/motionPlan';
import { isFactory } from './colonyModels';
import { disposeTree } from './atelier';
import { dockMachine, houseX, machineTop, rigX } from './worksite/mount';
import { WorkLens } from './worksite/workLens';
import { mechanismFor } from './worksite/site';

it('opens each fitted section directly from the development catalogue', () => {
  const links = new Set<string>();
  for (const level of [1, 2, 3]) for (const b of sections(level)) {
    const path = b.key + '-' + titleOf(b).replace('extract:', '').replaceAll('/', '-').replace(/-$/, '');
    const scene = sectionScene(path);
    expect(scene?.level, path).toBe(level);
    const { building } = study(scene!.choice, 'temperate', level, 1);
    expect(mechanismFor(building)).toBe(mechanismFor(b));
    expect(titleOf(building)).toBe(titleOf(b));
    if (isYard(b.key)) {
      const idle = study(scene!.choice, 'temperate', level, 1);
      expect(idle.load).toBe(0);
      expect(idle.yard?.stop).toBe('order');
    }
    links.add(path);
  }
  expect(links.size).toBe([1, 2, 3].flatMap(sections).length);
  for (const invalid of [null, '', 'farm-1-food_2-food_3', 'farm-2-food_2-food_2', 'farm-3-food_4',
    'shipyard-1', 'shipyard-3-engine_water', 'military_district-1-tank_ground', 'weapon_foundry-2-weapon_l3',
    'stargate_yard-3-gate', 'probe_pad-3-ore', 'obs_station-4', 'spaceport-2-fuel', 'telescope-0',
    'wind_turbine-1-ore', 'waterworks-1-oxygen', 'mine-2-generic_mine', 'mine-1', 'mine-03-ore', 'solar_field-4',
    'smelter-1', 'smelter-2-cells_from_hot', 'refinery-3-steel_l', 'fuelcell_plant-2', 'crystal_extractor-1-ore', 'workshop-2-steel_l'])
    expect(sectionScene(invalid)).toBeUndefined();
});

it.each([1, 2, 3])('keeps the working sweep in the photographed views at level %i', async level => {
  const corner = new Vector3();
  for (const b of sections(level)) {
    const plot = isYard(b.key) ? plotOf(b) : placed(b);
    const actor = isYard(b.key) ? await sectionOf(b) : await machine(b), berth = dockMachine(actor);
    try {
      const roof = new Box3().setFromObject(plot, true).max.y;
      plot.position.set(houseX, .061, 0);
      const shell = new Box3().setFromObject(plot, true);
      const outline: Vector3[] = [];
      plot.traverseVisible(mesh => {
        if (!(mesh instanceof Mesh)) return;
        const pos = mesh.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++)
          outline.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
      });
      // A single box around a well includes a high empty corner
      // between the top of the column and the far side of the road.
      // Bound the stroke of each part separately.
      if (machineSweeps(plot)) {
        const travel = b.key === 'waterworks'
          ? [...waterVolumes(plot)].flatMap(([part, boxes]) => part.mobile ? boxes : [])
          : isFlight(b.key) ? flightBoxes(plot).filter(v => v.mobile).map(v => v.box)
          : isFactory(b.key) ? factoryBoxes(plot).filter(v => v.mobile).map(v => v.box)
          : productionVolumes(plot).filter(v => v.part.mobile).map(v => v.box);
        for (const { min, max } of travel)
          for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z])
            outline.push(new Vector3(x, y, z).applyMatrix4(plot.matrixWorld));
      }
      const lens = new WorkLens(roof, machineTop(berth), b.key);
      const base = actor.group.children[0]!;
      const boxes = b.key === 'waterworks' ? [...waterVolumes(base).values()].flat()
        : isFlight(b.key) ? flightBoxes(base).map(v => v.box)
        : isFactory(b.key) ? factoryBoxes(base).map(v => v.box)
        : productionVolumes(machineSweeps(actor.group) ? actor.group : base).map(v => v.box);
      const points: Vector3[] = [];
      for (const { min, max } of boxes)
        for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z])
          points.push(new Vector3(x, y, z).applyMatrix4(base.matrixWorld));
      expect(points.length).toBeGreaterThan(0);
      expect(Math.min(...points.map(p => p.x))).toBeGreaterThan(shell.max.x);
      for (const [w, h] of [[1218, 644], [1104, 516], [866, 204], [756, 152]] as const) {
        lens.resize(w, h);
        lens.select('establish');
        for (const shot of ['pair', 'section', 'side-cut']) {
          if (shot === 'section') lens.select('machine');
          if (shot === 'side-cut') {
            lens.key('ArrowUp');
            lens.key('ArrowRight');
            lens.key('ArrowRight');
          }
          const camera = lens.rig.camera;
          let edge = 0;
          const project = (point: Vector3) => {
            corner.copy(point).project(camera);
            edge = Math.max(edge, Math.abs(corner.x), Math.abs(corner.y));
          };
          if (shot === 'pair') outline.forEach(project);
          else expect(camera.position.x).toBeGreaterThan(rigX);
          points.forEach(project);
          expect.soft(edge, b.key + ' ' + titleOf(b) + ' ' + w + ' ' + shot).toBeLessThan(1);
        }
      }
    } finally { disposeTree(plot); actor.dispose(); }
  }
}, 30_000);
