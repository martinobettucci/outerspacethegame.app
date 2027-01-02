/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import type { SkyPicture } from '@atg/shared';
import { disposeTree, lights } from '../atelier';
import { fieldSky } from '../../../combat/fieldSky';
import { openAir } from '../sky/openAir';
import { receiveSkies } from '../sky/skyClock';
import { houseX } from './mount';
import { workSky } from './workSky';

const site = { worldId: 'alba', climate: 'cold', orbital: false, plot: { x: 1.5, z: -2 } } as const;
const sky: SkyPicture = {
  weather: 'blizzard', parts: [{ weather: 'blizzard', strength: .8 }], hour: 12,
  sun: { x: .6, y: .8, z: 0, height: .8 }, ground: { snow: .56, wet: .24, ice: .29, roost: 1 },
  wind: { heading: 1.2, speed: .74 },
};
afterEach(() => { receiveSkies(null); vi.useRealTimers(); });

it('puts the same light direction, deposits, gust and plot under the house and the battle', () => {
  vi.useFakeTimers();
  vi.setSystemTime(6000);
  receiveSkies({ atMs: 3700, skies: { alba: sky } });
  const scene = new T.Scene(), fleet = new T.Scene(), plots = new T.Group();
  fleet.add(plots);
  plots.position.set(1, -2, 1);
  plots.scale.setScalar(3.2);
  const close = workSky(site, scene, lights(scene))!;
  const field = fieldSky({ id: 'alba', terrain: { size: 'm', climate: 'cold', artificial: false } }, 'landing')!;
  const battle = field.over(fleet, lights(fleet), plots);
  try {
    const { look, seconds } = battle(120, false);
    const house = close.apply(23, false, false);
    expect(house.sky).toEqual(sky);
    expect(house.seconds).toBeCloseTo(3.7);
    expect(house.seconds).toBe(seconds);
    // Air, snow and wind must not measure time from the opening of a view.
    const fall = (s: T.Scene) => (s.getObjectByName('downpour-cold') as T.Mesh<
      T.BufferGeometry, T.ShaderMaterial>).material.uniforms.uFall!.value as T.Vector4;
    expect(fall(scene).x).toBeCloseTo(3.7);
    expect(fall(scene)).toEqual(fall(fleet));
    expect(close.air!.uniforms.airShade.value.w).toBeCloseTo(3.7);
    expect(field.air!.uniforms.airShade.value.w).toBeCloseTo(3.7);
    vi.setSystemTime(6150);
    battle(120.15, false);
    close.apply(23.01, false, false);
    expect(fall(scene).x).toBeCloseTo(3.85);
    expect(fall(scene)).toEqual(fall(fleet));
    expect(close.air!.uniforms.airDrift.value).toEqual(field.air!.uniforms.airDrift.value);
    for (const k of ['ice', 'snow', 'wet', 'rain', 'heading', 'gale', 'roost', 'day', 'shelter'] as const)
      expect(house.look[k]).toBe(look[k]);
    const at = new T.Vector3(houseX, .061, 0).applyMatrix4(openAir(scene)!.frame);
    expect(at.toArray()).toEqual([1.5, 0, -2]);
    expect(plots.localToWorld(at.clone()).applyMatrix4(openAir(fleet)!.frame).distanceTo(at)).toBeLessThan(1e-6);
    expect(scene.getObjectByName('downpour-cold')!.visible).toBe(true);
    vi.setSystemTime(90000);
    receiveSkies({ atMs: 90000, skies: { alba: { ...sky, ground: { snow: .31, wet: .11 } } } });
    expect(close.apply(77, false, true).seconds).toBeCloseTo(3.85);
    const resumed = close.apply(78, true, false);
    expect(resumed.look.snow).toBe(.31);
    expect(resumed.look.gale).toBe(.74);
    expect(resumed.seconds).toBe(0);
    expect(scene.getObjectByName('downpour-cold')!.visible).toBe(false);
    receiveSkies(null);
    expect(close.apply(78, true, true).look.snow).toBe(0);
  } finally { close.air?.dispose(); field.air?.dispose(); disposeTree(scene); disposeTree(fleet); }
});

it('leaves exhibits in the studio and the orbital yard without an atmosphere', () => {
  const scene = new T.Scene(), rig = lights(scene);
  expect(workSky({ ...site, worldId: undefined }, scene, rig)).toBeUndefined();
  expect(openAir(scene)).toBeUndefined();
  const orbital = workSky({ ...site, orbital: true }, scene, rig)!;
  expect(orbital.air).toBeUndefined();
  expect(scene.getObjectByName('downpour')).toBeUndefined();
  expect(orbital.apply(0, false, false).look.gale).toBe(0);
  disposeTree(scene);
});

it('takes the first real exposure even if inspection opens on hold or loses sight', () => {
  const scene = new T.Scene();
  const close = workSky(site, scene, lights(scene))!;
  try {
    expect(close.apply(0, true, true).look.snow).toBe(0);
    receiveSkies({ atMs: Date.now(), skies: { alba: sky } });
    expect(close.apply(0, true, true).look.snow).toBe(.56);
    receiveSkies(null);
    expect(close.apply(0, true, true).look.snow).toBe(0);
    receiveSkies({ atMs: Date.now(), skies: { alba: { ...sky, ground: { snow: .42, wet: 0 } } } });
    expect(close.apply(0, true, true).look.snow).toBe(.42);
  } finally { close.air?.dispose(); disposeTree(scene); }
});
