/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { sampleWater } from './sampleRoom';
import { Chorus } from './chorus';
import { stageOf } from './roomCheck';
import { grasp, heave, lance, placeOf, rake, RAKE, raking, valveWheel, washing, type Post } from './tools';

const REST = 24, DT = 1 / 30;
const open = () => ({ m: stageOf(sampleWater(1, 1)).matter, root: new T.Group(), heard: new Chorus() });
const post: Post = { x: 3, y: 1, z: -4, face: Math.PI / 2 };
/** Where a point of the frame of the worker is in the room. */
const inRoom = ([x, y, z]: readonly number[]) => new T.Vector3(...placeOf(post, x!, y!, z!));

describe('the time of a gesture', () => {
  it('moves a tool only between the taking and the leaving', () => {
    for (const t of [0, 0.5, 1.1, REST - 1.2, REST]) {
      expect(grasp(t, REST)).toBe(0);
      expect(washing(t, REST)).toMatchObject({ on: 0 });
      expect(Math.abs(washing(t, REST).yaw)).toBe(0);
      expect(raking(t, REST).out).toBe(RAKE.near);
    }
    expect(grasp(REST / 2, REST)).toBe(1);
  });
  it('turns the wheel with the hands, never while they go back', () => {
    let turned = 0;
    for (let t = 0; t < REST; t += DT) {
      const a = heave(t, REST), b = heave(t + DT, REST), wheel = b.wheel - a.wheel, hands = b.hands - a.hands;
      expect(wheel).toBeGreaterThanOrEqual(-1e-9);
      if (wheel > 1e-6) { expect(hands).toBeCloseTo(wheel, 6); expect(a.clear).toBeLessThan(0.02); }
      if (hands < -1e-6 && a.clear > 0) expect(wheel).toBeLessThan(1e-6);
      turned += wheel;
    }
    expect(turned).toBeGreaterThan(3);
  });
});

describe('both hands stay on the tool', () => {
  it('locates the moving teeth and the turning wheel and silences both at rest', () => {
    const { m, root, heard } = open(), teeth = rake(m, root, heard, post);
    const valve = valveWheel(m, root, heard, 'Wheel', post);
    const head = root.getObjectByName('Rake')!, rim = root.getObjectByName('Wheel')!;
    const seen = new Set<string>();
    for (let t = 0; t < REST; t += DT) {
      const before = head.position.clone(), angle = rim.rotation.y;
      heard.begin(DT);
      teeth.move(t, REST);
      valve.move(t, REST);
      for (const v of heard.voices) {
        seen.add(v.clip);
        expect(v.at).toEqual((v.clip === 'wheel' ? rim : head).position.toArray());
        if (v.clip === 'wheel') expect(angle).not.toBe(rim.rotation.y);
        else expect(before.distanceTo(head.position)).toBeGreaterThan(0);
      }
    }
    expect(seen).toEqual(new Set(['wheel', 'rake']));
    expect(heard.voices).toEqual([]);
  });
  it('on the bar of the rake, while its head stays in the sand', () => {
    const { m, root, heard } = open(), tool = rake(m, root, heard, post), bar = root.getObjectByName('Rake')!;
    const outs = new Set<string>();
    for (let t = 0; t < REST; t += DT) {
      const { left, right } = tool.move(t, REST);
      bar.updateMatrixWorld(true);
      const back = bar.matrixWorld.clone().invert();
      for (const grip of [left!, right!]) {
        const p = inRoom(grip.at).applyMatrix4(back);
        expect(Math.hypot(p.x, p.y)).toBeLessThan(0.07);
        expect(p.z).toBeLessThan(-1.9);
        expect(p.z).toBeGreaterThan(-RAKE.length);
      }
      expect(bar.position.y).toBeCloseTo(post.y! + RAKE.sand);
      outs.add(bar.position.x.toFixed(2));
      // The bar passes through the fork at the same height at every moment.
      const fork = new T.Vector3(0, 0, -Math.hypot(raking(t, REST).out, RAKE.fork - RAKE.sand)).applyMatrix4(bar.matrixWorld);
      expect(fork.y).toBeCloseTo(post.y! + RAKE.fork, 5);
      expect(fork.x).toBeCloseTo(post.x + RAKE.ahead, 5);
    }
    expect(outs.size).toBeGreaterThan(15);
  });
  it('on the rim of the wheel, which keeps the turn it was given', () => {
    const { m, root, heard } = open(), tool = valveWheel(m, root, heard, 'Wheel', post), wheel = root.getObjectByName('Wheel')!;
    for (let t = 0; t < REST; t += DT) for (const grip of Object.values(tool.move(t, REST)).filter((g) => typeof g === 'object')) {
      const p = inRoom((grip as { at: number[] }).at).sub(wheel.position);
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0.2);
      expect(Math.hypot(p.x, p.z)).toBeLessThan(0.42);
      expect(p.y).toBeGreaterThan(0.03);
      expect(p.y).toBeLessThan(0.14);
    }
    const kept = wheel.rotation.y;
    expect(Math.abs(kept)).toBeGreaterThan(3);
    tool.move(0, REST);
    expect(wheel.rotation.y).toBeCloseTo(kept, 6);
  });
  it('on the lance, which lets water out only in their hold, and is heard only then', () => {
    const { m, root, heard } = open(), tool = lance(m, root, heard, post);
    for (let t = 0; t < REST; t += DT) {
      heard.begin(DT);
      const { hold } = tool.move(t, REST);
      expect(heard.voices.some((v) => v.clip === 'jet')).toBe(tool.state.on > 0.05);
      if (tool.state.on > 0) expect(hold).toBe(1);
    }
    expect(tool.state.on).toBe(0);
  });
});
