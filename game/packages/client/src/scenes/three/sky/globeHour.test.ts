/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Mesh, Object3D, OrthographicCamera, ShaderMaterial, Vector3, type Vector4 } from 'three';
import { observedSky, worldSky, type SkySource } from '@atg/shared';
import { receiveSkies } from './skyClock';
import { celestial } from '../celestials';
import { setMotion } from '../../../access/motionSignal';
import { globeHour } from './globeHour';

afterEach(() => { receiveSkies(null); setMotion('system'); vi.useRealTimers(); });
const source = (id: string, seed = 'private-' + id): SkySource => ({ id, seed, climate: 'temperate', artificial: false });
const body = (id: string, x: number, y: number) =>
  ({ id, x, y, bodyType: 'planet', size: 'm', climate: 'temperate', settled: true }) as unknown as Parameters<typeof celestial>[0];
const sun = { x: 40, y: -12 } as Parameters<typeof celestial>[1];
/** Height of the star over the inhabited place, as the shader reads it. */
function starOver(id: string, at: number, speed: number, seed?: string) {
  vi.useFakeTimers();
  vi.setSystemTime(at);
  receiveSkies(null);
  receiveSkies({ atMs: at, skies: { [id]: observedSky(worldSky(source(id, seed), at, speed)) } });
  const world = celestial(body(id, 3, 5), sun, undefined, () => speed);
  world.tick(new OrthographicCamera(), 12, 4);
  let found: { lightDir: Vector3; home: Vector4 } | undefined;
  world.root.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof ShaderMaterial && o.material.uniforms.home)
      found = { lightDir: o.material.uniforms.lightDir!.value, home: o.material.uniforms.home.value };
  });
  const { lightDir, home } = found!;
  return lightDir.x * home.x + lightDir.y * home.y + lightDir.z * home.z;
}

describe('the globe and the hour of its colony', () => {
  it('takes its first observation and drops lost sight even within a still minute', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    setMotion('reduce');
    const id = 'velix', mesh = new Object3D();
    mesh.rotation.order = 'ZXY';
    const turn = globeHour({ id, climate: 'temperate' }, () => 1).noon(new Vector3(1, 0, 0), mesh);
    const studio = turn();
    receiveSkies({ atMs: 0, skies: { [id]: observedSky(worldSky(source(id), 0, 1)) } });
    expect(turn()).not.toBeCloseTo(studio, 4);
    receiveSkies(null);
    expect(turn()).toBe(studio);
  });

  it.each([['private-114', 144], ['private-637', 1296]] as const)('puts the terminator on the town at both horizons for %s', (seed, minutes) => {
    const id = 'velix', w = source(id, seed), initial = worldSky(w, 0, 1);
    expect(initial.daylight.sunMinutes).toBe(minutes);
    const height = (m: number) => starOver(id, (m - initial.hour * 60) * 60_000, 1, seed);
    const { dawnMinute, sunsetMinute } = initial.daylight;
    expect(height(dawnMinute)).toBeCloseTo(0, 6);
    expect(height(dawnMinute - 1)).toBeLessThan(0);
    expect(height(dawnMinute + 1)).toBeGreaterThan(0);
    expect(height(sunsetMinute)).toBeCloseTo(0, 6);
    expect(height(sunsetMinute - 1)).toBeGreaterThan(0);
    expect(height(sunsetMinute + 1)).toBeLessThan(0);
  });

  it('has the star highest over the inhabited place at noon, and away from it at midnight', () => {
    for (const id of ['a', 'velix', 'ornev']) {
      const heights: { hour: number; up: number }[] = [];
      for (let step = 0; step < 48; step++) {
        const at = 1_800_000_000_000 + step * 450_000;
        heights.push({ hour: worldSky(source(id), at, 4).hour, up: starOver(id, at, 4) });
      }
      const best = heights.reduce((a, b) => (b.up > a.up ? b : a)), worst = heights.reduce((a, b) => (b.up < a.up ? b : a));
      expect(Math.abs(best.hour - 12), id).toBeLessThan(0.6);
      expect(Math.min(worst.hour, 24 - worst.hour), id).toBeLessThan(0.6);
      expect(best.up).toBeGreaterThan(0.4);
      expect(worst.up).toBeLessThan(-0.1);
    }
  });
});

it('shows only the current ground by the inhabited place and forgets it on loss of sight', () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const id = 'velix', mesh = new Object3D(), star = new Vector3(1, 0, 0);
  mesh.rotation.order = 'ZXY';
  const world = globeHour({ id, climate: 'cold' }, () => 1);
  const turn = world.noon(star, mesh);
  turn();
  expect(world.ground.toArray()).toEqual([0, 0, 0, 0]);
  const sky = observedSky(worldSky(source(id), 0, 1));
  sky.ground = { wet: .42, snow: .33, sand: .21, ice: .81, roost: .6 };
  receiveSkies({ atMs: 0, skies: { [id]: sky } });
  turn();
  expect(world.ground.toArray()).toEqual([.42, .33, .21, .81]);
  for (const body of [{ id }, { id, climate: 'cold', artificial: true }]) {
    const hidden = globeHour(body, () => 1);
    hidden.noon(star, mesh)();
    expect(hidden.ground.toArray()).toEqual([0, 0, 0, 0]);
  }
  receiveSkies(null);
  turn();
  expect(world.ground.toArray()).toEqual([0, 0, 0, 0]);
});
