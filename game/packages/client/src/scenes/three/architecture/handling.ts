/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import type { Group } from 'three';
import { coat, paint as p, type Atelier, type XYZ } from '../atelier';
import { unit, type DriveFrame } from './buildingDrive';
import { MotionPlan, mountPlans } from './motionPlan';
import { TRIP, type Levels } from './stockReadings';
import { reach, stroke, type Track } from './stroke';

export const front: XYZ = [Math.PI / 2, 0, 0];
export const sides = [-1, 1];
export const caseHeight = .056;
const blank: Levels = { solid: 0, liquid: 0, gas: 0, items: 0 };

/** A single signed trip, including the empty return. A liquid pulse
 * cannot move the dry tackle. The tank scales never depend on speed. */
export function handlingPose(frame: DriveFrame) {
  const reading = frame.store, shown = reading?.picture ?? reading, call = shown?.call;
  const at = shown?.elapsed ?? 0;
  const pulse = call?.sign === -1 ? TRIP - at : at;
  return { time: call?.kind === 'solid' || call?.kind === 'items' ? pulse : 0,
    seconds: frame.seconds + 15.7 * frame.phase, pulse, direction: call?.sign ?? 1, kind: call?.kind,
    engaged: frame.engaged, levels: reading?.levels ?? blank, carrying: !!shown?.carrying };
}

export class Handling extends MotionPlan<ReturnType<typeof handlingPose>> {
  attach(model: Group) { mountPlans(model, [this], handlingPose); }

  travel(name: string, track: Track, draw: () => void) {
    this.move(name, { kind: 'travel', track, ...reach(track) }, (j, q) => {
      const { x, y, z, scale } = stroke(track, q.time);
      if (track.anchor) {
        const [u, v, w] = track.anchor, s = q.carrying ? scale : 0;
        j.transform(x + u * (1 - s), y + v * (1 - s), z + w * (1 - s), s);
      } else j.shift(x, y, z);
    }, draw);
  }

  /** Bottom of each line follows the head, top stays on the trolley. */
  hoist(name: 'gantry' | 'bridgeCrane', x: number, y: number, z: number, ceiling: number, path: Track) {
    const a = this.kit;
    const run: Track = { keys: path.keys.map(([t, dx, , dz]) => [t, dx, 0, dz]) };
    this.travel(name + '/trolley', run, () => {
      a.box(p.carbon, [x, ceiling + .01, z], [.093, .02, .072]);
      a.box(p.ochre, [x, ceiling + .012, z + .037], [.061, .012, .002]);
    });
    this.travel(name + '/head', path, () => {
      a.box(p.ochre, [x, y + .006, z], [.084, .012, .056]);
      for (const s of sides) a.box(p.black, [x + s * .03, y + .006, z + .029], [.012, .012, .002]);
    });
    const length = ceiling - y - .012;
    this.move(name + '/ropes', { kind: 'column', floor: y + .012, track: path }, (j, q) => {
      const step = stroke(path, q.time);
      j.shift(step.x, 0, step.z);
      j.stretch(1, ceiling, 1 - step.y / length);
    }, () => {
      for (const side of sides)
        a.drum(p.brass, [x + side * .027, ceiling - length / 2, z], .0025, length, .0025, 6);
    });
  }

  gauge(name: string, kind: keyof Levels, at: XYZ, height: number, colour: number) {
    const a = this.kit, [x, y, z] = at;
    this.fixed(name, () => {
      a.box(p.black, [x, y + height / 2, z - .007], [.041, height + .014, .01]);
      for (let i = 0; i <= 5; i++)
        a.box(p.frost, [x + .016, y + i * height / 5, z], [.009, .003, .003]);
    });
    this.move(name + '/level', { kind: 'column', floor: y }, (j, q) => j.stretch(1, y, unit(q.levels[kind])),
      () => a.as('detail', () => a.box(colour, [x - .003, y + height / 2, z + .003], [.024, height, .008])));
  }
}

/** Plain cases have no item markings. Keep the straps within the two
 * horizontal contact planes so a lift never has to pass through a rim. */
export function parcel(a: Atelier, [x, y, z]: XYZ, bulk: boolean) {
  const mid = y + caseHeight / 2;
  const sheet = bulk ? p.terra : coat.freight(p.cobalt, x, .024);
  a.box(sheet, [x, mid, z], [.092, caseHeight, .068]);
  for (const s of sides) a.box(p.brass, [x + .029 * s, mid, z], [.008, caseHeight, .072]);
  a.box(p.pearl, [x, mid, z + .035], [.024, .012, .002]);
}
