/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
import { Euler, Group, Quaternion, Vector3 } from 'three';
import { Atelier, disposeTree, rad } from '../atelier';
import { skyAxes, studySky } from '../architecture/skyDrive';
import { machineMotion } from '../architecture/motionPlan';
import { ProductionLine } from '../architecture/stroke';
import { siteLamps } from '../sky/siteLamps';
import type { Actuator } from '../worksite/equipment';
import { transmission } from './windTransmission';
import { hall } from './inverterHall';

function machine(wind: boolean, level: number, climate?: string): Actuator {
  const a = new Atelier(12, 3.8, climate), line = new ProductionLine(a, level);
  // Start in the same service position as the idle map equipment.
  const table = new Quaternion().setFromEuler(new Euler(.28, 0, -.24));
  const normal = new Vector3(0, 1, 0).applyQuaternion(table);
  const yaw = { y: .34 }, shaft = { z: .27 }, pitch = { x: rad(9) };
  const steer = skyAxes(wind ? { yaw, shaft, pitches: [pitch] } : { table, pitches: [] });
  if (wind) transmission(line, { yaw, shaft, pitch });
  else hall(line, normal);
  const base = a.finish(wind ? 'transmission' : 'inverter-hall');
  line.attach(base);
  const group = new Group();
  group.userData.skyMachine = true;
  group.name = 'sky-machine';
  group.rotation.x = Math.PI / 2;
  group.add(base);
  const drive = machineMotion(base)!, lights = siteLamps(base);
  let live = true, elapsed = 0, output = 0;
  return {
    group,
    tick(seconds, activity, still, picture) {
      if (!live) return;
      // Only a study can lack a world. The two live pads have one sky.
      const sky = picture ?? studySky(seconds);
      const dt = steer(seconds, sky, activity, still);
      if (activity > 0 && !still) {
        normal.set(0, 1, 0).applyQuaternion(table);
        elapsed += dt * activity;
        // A restart first exposes the last photographed reading. Let
        // the meter follow the next visible step, like the gearing.
        if (dt || !output) output = activity;
        // A sunset during a hold parks the table before the clock
        // advances. Include the sky reading in the pose cache key.
        const exposure = wind ? sky.wind.speed : Math.max(0, sky.sun.height);
        drive({ seconds: elapsed, phase: 0, pressure: output, activity, engaged: 1 }, exposure, false);
      }
      lights(Math.max(0, -sky.sun.height), activity);
    },
    dispose() {
      if (live) disposeTree(group);
      live = false;
    },
  };
}

export const createTracker = (_seed: number, _crops?: unknown, level = 1, climate?: string) =>
  machine(false, level, climate);
export const createRotor = (_seed: number, _crops?: unknown, level = 1, climate?: string) =>
  machine(true, level, climate);
