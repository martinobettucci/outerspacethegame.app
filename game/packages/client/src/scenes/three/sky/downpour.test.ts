/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 */
import { describe, expect, it, vi } from 'vitest';
import { InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene, ShaderMaterial, BoxGeometry, type WebGLRenderer } from 'three';
import { lightning, observedSky, worldSky, type SkySource } from '@atg/shared';
import { fieldSky } from '../../../combat/fieldSky';
import { lights } from '../atelier';
import { downpour } from '../weather';
import { sceneSky } from './sceneSky';
import { receiveSkies, skyNow } from './skyClock';
import { lampLevel } from './siteLamps';
import { weathering } from './weathering';

const drops = (fall: ReturnType<typeof downpour>) => {
  const meshes: Mesh[] = [];
  fall.root.traverse((o) => o instanceof Mesh && meshes.push(o));
  expect(meshes).toHaveLength(1);
  return meshes[0]!;
};

describe('what falls from the sky', () => {
  it('is one draw call, dense with the strength, and gone in a clear sky', () => {
    for (const climate of ['temperate', 'cold', 'hot', 'poison'] as const) {
      const fall = downpour(6, 5, 12, climate), mesh = drops(fall), geometry = mesh.geometry as InstancedBufferGeometry;
      fall.set(0, 0, 1);
      expect(mesh.visible).toBe(false);
      fall.set(0.4, 0, 1);
      const some = geometry.instanceCount;
      fall.set(1, 0, 1);
      expect(mesh.visible).toBe(true);
      expect(geometry.instanceCount).toBeGreaterThan(2 * some);
      expect(geometry.instanceCount).toBeLessThanOrEqual(4800);
    }
  });
  it('holds its place when still, and has no jump after a long absence', () => {
    const fall = downpour(4, 4, 3, 'temperate'), clock = (drops(fall).material as ShaderMaterial).uniforms.uFall!.value;
    fall.tick(10, false);
    const at = clock.x;
    fall.tick(400, false);
    expect(clock.x - at).toBeLessThanOrEqual(0.25);
    const held = clock.x;
    fall.tick(401, true);
    expect(clock.x).toBe(held);
  });
});

describe('wet and white ground', () => {
  it('dresses each opaque lit material once, only tames the gleam of a pane, and leaves lamps alone', () => {
    const { dress } = weathering(), scene = new Scene();
    const soil = new MeshStandardMaterial(), lamp = new MeshBasicMaterial(), glass = new MeshStandardMaterial({ transparent: true });
    for (const m of [soil, soil, lamp, glass]) scene.add(new Mesh(new BoxGeometry(), m));
    const before = [lamp.onBeforeCompile, glass.onBeforeCompile];
    dress(scene);
    const hook = soil.onBeforeCompile, version = soil.version;
    dress(scene);
    expect(soil.onBeforeCompile).toBe(hook);
    expect(soil.version).toBe(version);
    expect(lamp.onBeforeCompile).toBe(before[0]);
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <lights_fragment_end>' };
    glass.onBeforeCompile(shader as never, undefined as never);
    expect(shader.fragmentShader).toContain('skyGleam');
    expect(shader.fragmentShader).not.toContain('skyWet');
  });
  it('keeps the shader that the library had put there, and takes up a new one', () => {
    const { dress } = weathering(), scene = new Scene(), m = new MeshStandardMaterial(), calls: string[] = [];
    scene.add(new Mesh(new BoxGeometry(), m));
    const shader = () => ({ uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '#include <emissivemap_fragment>' }) as never;
    m.onBeforeCompile = () => void calls.push('first');
    dress(scene);
    const key = m.customProgramCacheKey();
    m.onBeforeCompile(shader(), {} as WebGLRenderer);
    m.onBeforeCompile = () => void calls.push('second');
    dress(scene);
    m.onBeforeCompile(shader(), {} as WebGLRenderer);
    expect(calls).toEqual(['first', 'second']);
    expect(m.customProgramCacheKey()).not.toBe(key);
  });
});

describe('the sky on the lamps of a scene', () => {
  it.each(['hover', 'landing'] as const)('shares the colony light, lamps and wind in %s at the same local hour on opposite days', (range) => {
    const terrain = { climate: 'temperate', size: 'm', artificial: false } as const;
    const site = { id: 'public', ...terrain };
    const surface = new Scene(), battle = new Scene();
    const colony = sceneSky(surface, site, lights(surface, true), { sun: 5, rim: 2, fill: 1, probe: 0.7 });
    const field = fieldSky({ id: site.id, terrain, range }, range)!;
    const view = field.over(battle, lights(battle, true), battle);
    const levels = [];
    try {
      for (const seed of ['private-114', 'private-637']) {
        const w = { ...site, seed };
        const atMs = (7 - worldSky(w, 0, 1).hour) * 3_600_000;
        const frame = observedSky(worldSky(w, atMs, 1));
        receiveSkies(null);
        receiveSkies({ atMs, skies: { [site.id]: frame } });
        const home = colony.apply(skyNow(site), 0, false), { look, heading } = view(0, false);
        expect(heading).toBe(frame.wind.heading);
        expect(look.day).toBe(home.day);
        expect(look.lamps).toBe(home.lamps);
        expect(look.cover).toBe(home.cover);
        expect(look.day).toBe(seed === 'private-114' ? 0 : 1);
        levels.push(lampLevel(1, look.lamps, 1));
      }
      expect(levels[0]!).toBeGreaterThan(levels[1]!);
    } finally {
      receiveSkies(null);
    }
  });

  const world: SkySource = { id: 'storm', seed: 'test-storm', climate: 'temperate', artificial: false };
  const speed = 4;
  /** An instant inside a thunderstorm, on the peak of a flash. */
  const storm = () => {
    for (let at = 1.8e12; at < 1.8e12 + 4e9; at += 900_000) {
      const sky = worldSky(world, at, speed);
      if (sky.weather === 'thunderstorm' && sky.strength > 0.9) return { at, sky };
    }
    throw new Error('no storm');
  };
  it('flashes no more than three times a second, and never under reduced motion', () => {
    const { at, sky } = storm();
    let rises = 0, up = false;
    const starts: number[] = [];
    for (let ms = 0; ms < 60_000; ms += 10) {
      const { flash } = lightning(world.id, at + ms, 1);
      if (flash > 0.1 && !up) { rises++; starts.push(ms); }
      up = flash > 0.1;
    }
    expect(rises).toBeGreaterThan(0);
    for (const from of starts) expect(starts.filter((s) => s >= from && s < from + 1000).length).toBeLessThanOrEqual(3);
    const scene = new Scene(), rig = lights(scene, true), over = sceneSky(scene, world, rig, { sun: 5, rim: 2, fill: 1, probe: 0.7 });
    const instant = at + starts[0]! + 100;
    vi.stubGlobal('atgSkyInstant', instant);
    try {
      const shown = over.apply(sky, 0, false);
      expect(over.strike).not.toBeNull();
      expect(over.strike).toBe(lightning(world.id, instant, shown.storm).struckAt);
      over.apply(sky, 0, true);
      expect(over.strike).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
    const calm = [rig.rim.intensity, rig.fill.intensity];
    for (let k = 0; k < 50; k++) {
      over.apply(sky, 0, true);
      expect([rig.rim.intensity, rig.fill.intensity]).toEqual(calm);
    }
  });
  it('tells the wind and the light to what draws itself', () => {
    const scene = new Scene(), over = sceneSky(scene, world, lights(scene, true), { sun: 5, rim: 2, fill: 1, probe: 0.7 });
    const { sky } = storm();
    over.apply(sky, 1, false);
    const { wind, light } = scene.userData.openAir;
    expect(Math.atan2(wind.z, wind.x)).toBeCloseTo(Math.atan2(Math.sin(sky.wind.heading), Math.cos(sky.wind.heading)), 5);
    expect(light).toBeGreaterThan(0.1);
  });
});
