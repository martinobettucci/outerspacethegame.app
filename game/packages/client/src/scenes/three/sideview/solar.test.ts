/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { SOLAR_SKY } from '@atg/shared';
import { openRoom } from './roomCheck';
import { sampleSolar, solarCondition } from './sampleSolar';
import { buildSolar } from './solar';
import { APPEARANCE, field, poseFor, solarPlace } from './solarPlan';
import { contentSignature } from './stage';
import { sourcesOf } from './standby';
import { SideView } from './view';

const all = () => true;
const levels = [1, 2, 3];
const ready = (level: number) => {
  const scene = openRoom(buildSolar, sampleSolar(level));
  const get = (name: string) => scene.root.getObjectByName(name)!;
  const facing = (name: string) => get(name).quaternion.clone();
  const current = get('Current');
  const shader = (current.children[0] as T.Mesh).material as T.ShaderMaterial;
  const phase = () => shader.uniforms.phase!.value as number;
  const share = () => shader.uniforms.share!.value as number;
  return { ...scene, get, facing, current, phase, share };
};

describe('the solar field in motion', () => {
  it.each(levels)('shows the right converters and current for level %i without a single hand', level => {
    const scene = ready(level), { get, root, tick, heard, read, phase, share } = scene;
    expect(root.children.filter(o => o.name.startsWith('Converter '))).toHaveLength(level);
    expect(root.children.filter(o => o.name.startsWith('Fan '))).toHaveLength(level);
    expect(get('Solar mast').matrixAutoUpdate).toBe(false);
    expect(get('Section').matrixAutoUpdate).toBe(false);
    expect(get('Current').visible).toBe(true);
    for (const weather of ['clear', 'cloudy', 'overcast', 'thunderstorm', 'clear'] as const) {
      const plan = sampleSolar(level, { weather });
      read!(plan);
      const positions = Array.from({ length: level }, (_, i) => get('Fan ' + (i + 1)).rotation.z), then = phase();
      tick(.1, all);
      const rate = SOLAR_SKY[weather];
      expect(share()).toBeCloseTo(rate);
      expect(phase()).toBeCloseTo((then + rate * .074) % 1);
      expect(get('Meter').rotation.z).toBeCloseTo(.92 - 1.84 * rate);
      expect(sourcesOf(scene, { hall: 1, wait: 0 }).glows[0]!.power).toBeCloseTo(12 * rate);
      const fans = heard!.voices.filter(v => v.clip === 'fan');
      expect(fans).toHaveLength(level);
      positions.forEach((angle, i) => {
        const fan = get('Fan ' + (i + 1));
        expect(fan.rotation.z - angle).toBeCloseTo(.67 * rate);
        expect(fans[i]!.at).toEqual(fan.position.toArray());
      });
      const coil = heard!.voices.find(v => v.clip === 'room/charge')!;
      expect(coil.at[0]).toBeLessThan(field(level).x);
      expect(coil.power).toBeCloseTo(.32 * Math.sqrt(rate));
      expect(heard!.strikes).toEqual([]);
    }
  });

  it.each(levels)('holds on a stop, keeps the wind and rain, then resumes without a jump at level %i', level => {
    const scene = ready(level), { get, facing, read, tick, heard, phase, current } = scene;
    for (let i = 0; i < 45; i++) tick(1 / 30, all);
    const parts = ['Sun table', 'Pinion', 'Fan 1'], before = parts.map(facing), sock = facing('Wind sleeve'), start = phase();
    const cloudy = sampleSolar(level, { stop: 'storage_full', hour: 8, weather: 'rain', wind: .95 });
    read!(cloudy);
    for (let i = 0; i < 90; i++) tick(1 / 30, all);
    expect(parts.map(facing)).toEqual(before);
    expect(facing('Wind sleeve')).not.toEqual(sock);
    expect(get('Fall rain').visible).toBe(true);
    expect(phase()).toBe(start);
    expect(current.visible).toBe(false);
    expect(heard!.voices).toEqual([]);
    expect(sourcesOf(scene, { hall: 0, wait: 1 }).glows.every(v => !v.power)).toBe(true);
    const clearer = sampleSolar(level, { hour: 8, weather: 'rain', wind: .95 });
    expect(contentSignature(clearer)).toEqual(contentSignature(cloudy));
    read!(clearer);
    tick(.1, all);
    expect(before[0]!.angleTo(facing('Sun table'))).toBeCloseTo(.038);
    expect(heard!.voices.find(v => v.clip === 'room/servo')!.at[1]).toBeGreaterThan(field(level).landing);
    expect(current.visible).toBe(true);
    for (let i = 0; i < 120; i++) tick(.1, all);
    expect(facing('Sun table').angleTo(poseFor(new T.Quaternion(), clearer.solar!.sky))).toBeLessThan(1e-5);
    expect(heard!.voices.some(v => v.clip === 'room/servo')).toBe(false);
    expect(facing('Pinion')).not.toEqual(before[1]);
  });

  it('lets the fan run at night with a flat table and softens only the sound of a damaged plant', () => {
    const scene = ready(2), { heard, phase, tick, read, facing } = scene;
    read!(sampleSolar(2, { hour: 0 }));
    for (let i = 0; i < 60; i++) tick(.1, all);
    expect(facing('Sun table').angleTo(APPEARANCE)).toBeLessThan(1e-6);
    const voice = () => heard!.voices.find(v => v.clip === 'room/charge')!.power, loud = voice();
    const then = phase();
    read!(sampleSolar(2, { hour: 0, patch: { condition: solarCondition(2, 'damaged') } }));
    tick(.1, all);
    expect(phase()).toBeCloseTo((then + .074) % 1);
    expect(voice()).toBeCloseTo(loud * .55);
  });

  it('keeps the glass under the rain when only the tips enter the picture', () => {
    const { root, get, tick, read } = ready(3), joint = get('Sun table');
    const { room, start, narrow, deep } = solarPlace(3);
    const view = new SideView(room, start, narrow, deep);
    view.resize(800, 600);
    view.zoom = view.max; view.x = 0; view.lift = .72; view.settle();
    const s = view.shot(), seen = (x: number) => Math.abs(x - s.x) < (s.half + 3.2) * (1 + 8 / s.distance);
    expect(seen(start)).toBe(false);
    expect(seen(start - field(3).reach)).toBe(true);
    tick(.05, all); root.updateMatrixWorld(true);
    read!(sampleSolar(3, { hour: 8, weather: 'rain' }));
    tick(.05, seen); root.updateMatrixWorld();
    const drawn = new T.Quaternion().setFromRotationMatrix(joint.matrixWorld);
    expect(drawn.angleTo(joint.quaternion)).toBeLessThan(1e-6);
  });

  it('updates the still picture once and holds every moving part in reduced motion', () => {
    const { heard, phase, tick, read, facing, get } = ready(3);
    const sky = sampleSolar(3, { hour: 15, weather: 'rain' });
    read!(sky, true); tick(0, all);
    const rain = get('Fall rain') as T.InstancedMesh, state = () => [
      ...['Pinion', 'Meter', 'Sun table', 'Fan 3', 'Wind sleeve'].map(facing), phase(), rain.instanceMatrix.array.slice(),
    ], before = state();
    for (let i = 0; i < 3; i++) tick(0, all);
    expect(state()).toEqual(before);
    expect(heard!.voices).toEqual([]);
    expect(facing('Sun table').angleTo(poseFor(new T.Quaternion(), sky.solar!.sky))).toBeLessThan(1e-6);
  });
});
