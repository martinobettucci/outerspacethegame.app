/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { makePoisonSky, type PoisonSky } from './poisonSky';

type Shell = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

const SUN = new THREE.Vector3(3, 1, -2);

function shell(sky: PoisonSky, name: string): Shell {
  const found = sky.group.getObjectByName(name);
  if (!(found instanceof THREE.Mesh) || !(found.material instanceof THREE.ShaderMaterial)) {
    throw new Error(`Missing shell: ${name}`);
  }
  return found as Shell;
}

const dustShell = (sky: PoisonSky): Shell => shell(sky, 'poison-sky-dust');
const windShell = (sky: PoisonSky): Shell => shell(sky, 'poison-sky-wind');

function uniform(mesh: Shell, name: string): unknown {
  const entry = mesh.material.uniforms[name];
  if (entry === undefined) throw new Error(`Missing uniform: ${name}`);
  return entry.value;
}

function flatten(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (value instanceof THREE.Vector2) return [value.x, value.y];
  if (value instanceof THREE.Vector3) return [value.x, value.y, value.z];
  if (value instanceof THREE.Vector4) return [value.x, value.y, value.z, value.w];
  if (Array.isArray(value)) return value.flatMap((item: unknown) => flatten(item));
  throw new Error('Unexpected uniform type');
}

function snapshot(sky: PoisonSky): number[] {
  return [dustShell(sky), windShell(sky)].flatMap((mesh) =>
    Object.keys(mesh.material.uniforms)
      .sort()
      .flatMap((name) => flatten(uniform(mesh, name))),
  );
}

function flash(sky: PoisonSky): THREE.Vector4 {
  const value = uniform(dustShell(sky), 'uFlash');
  if (!(value instanceof THREE.Vector4)) throw new Error('uFlash must be a Vector4');
  return value;
}

function storm(sky: PoisonSky): number {
  const value = uniform(dustShell(sky), 'uStorm');
  if (typeof value !== 'number') throw new Error('uStorm must be a number');
  return value;
}

function sunOf(sky: PoisonSky): THREE.Vector3 {
  const value = uniform(windShell(sky), 'uSun');
  if (!(value instanceof THREE.Vector3)) throw new Error('uSun must be a Vector3');
  return value;
}

describe('makePoisonSky structure', () => {
  it('builds two depth-tested shells at the requested radii', () => {
    const sky = makePoisonSky(1);
    const dust = dustShell(sky);
    const wind = windShell(sky);

    expect(sky.group.children).toHaveLength(2);
    expect(dust.scale.toArray()).toEqual([1.01, 1.01, 1.01]);
    expect(wind.scale.toArray()).toEqual([1.045, 1.045, 1.045]);
    expect(uniform(dust, 'uShell')).toBe(1.01);
    expect(uniform(wind, 'uShell')).toBe(1.045);
    expect(dust.renderOrder).toBeLessThan(wind.renderOrder);
    for (const { material } of [dust, wind]) {
      expect(material.depthTest).toBe(true);
      expect(material.depthWrite).toBe(false);
      expect(material.transparent).toBe(true);
      expect(material.side).toBe(THREE.FrontSide);
    }
    sky.dispose();
  });

  it('stays within the triangle budget', () => {
    const sky = makePoisonSky(1);
    const triangles = [dustShell(sky), windShell(sky)].reduce((total, { geometry }) => {
      const count = geometry.index?.count ?? geometry.getAttribute('position').count;
      return total + count / 3;
    }, 0);

    expect(triangles).toBeGreaterThan(0);
    expect(triangles).toBeLessThanOrEqual(10_000);
    sky.dispose();
  });

  it('encodes output for the active render target and binds no texture', () => {
    const sky = makePoisonSky(1);
    for (const { material } of [dustShell(sky), windShell(sky)]) {
      const source = material.fragmentShader;
      const toneMapping = source.indexOf('#include <tonemapping_fragment>');
      const colorSpace = source.indexOf('#include <colorspace_fragment>');
      expect(toneMapping).toBeGreaterThan(-1);
      expect(colorSpace).toBeGreaterThan(toneMapping);
      expect(source).not.toMatch(/\bsampler\w+/);
    }
    sky.dispose();
  });

  it('lets pointer picking through to the globe', () => {
    const sky = makePoisonSky(1);
    sky.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1));

    expect(ray.intersectObject(sky.group, true)).toEqual([]);
    sky.dispose();
  });
});

describe('makePoisonSky sampling', () => {
  it('is deterministic and independent of call order', () => {
    const direct = makePoisonSky(42);
    const wandering = makePoisonSky(42);
    direct.sample(123.4, 0.9, false, SUN);
    wandering.sample(900, 0.2, true, new THREE.Vector3(0, 1, 0));
    wandering.sample(-5, 1, false, new THREE.Vector3(0, 0, 1));
    wandering.sample(123.4, 0.9, false, SUN);

    expect(snapshot(wandering)).toEqual(snapshot(direct));
    direct.dispose();
    wandering.dispose();
  });

  it('separates integer and fractional seeds', () => {
    const skies = [0, 1, 0.1, 0.2, -1].map((seed) => makePoisonSky(seed));
    const signatures = new Set(skies.map((sky) => snapshot(sky).join()));

    expect(signatures.size).toBe(skies.length);
    skies.forEach((sky) => sky.dispose());
  });

  it('stays finite and bounded for hostile inputs', () => {
    const numbers = [0, -1, 1e9, -1e9, Number.MAX_VALUE, NaN, Infinity, -Infinity];
    const suns = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(NaN, 1, 0),
      new THREE.Vector3(Infinity, 0, 0),
      new THREE.Vector3(1e200, -1e200, 1e200),
      new THREE.Vector3(1e-200, 0, 0),
    ];
    for (const seed of [7, NaN, Infinity]) {
      const sky = makePoisonSky(seed);
      for (const seconds of numbers) {
        for (const work of numbers) {
          for (const sun of suns) {
            sky.sample(seconds, work, false, sun);
            expect(snapshot(sky).every(Number.isFinite)).toBe(true);
            expect(sunOf(sky).length()).toBeCloseTo(1, 10);
            expect(storm(sky)).toBeGreaterThanOrEqual(0);
            expect(storm(sky)).toBeLessThanOrEqual(1);
          }
        }
      }
      sky.dispose();
    }
  });

  it('normalises the sun for both shells without modifying the argument', () => {
    const sky = makePoisonSky(3);
    const sun = new THREE.Vector3(0, 20, 0);
    sky.sample(1, 0.5, false, sun);

    expect(sun.toArray()).toEqual([0, 20, 0]);
    expect(sunOf(sky).toArray()).toEqual([0, 1, 0]);
    expect(uniform(dustShell(sky), 'uSun')).toBe(uniform(windShell(sky), 'uSun'));
    sky.dispose();
  });

  it('moves the weather over time', () => {
    const sky = makePoisonSky(3);
    sky.sample(0, 0, false, SUN);
    const before = snapshot(sky);
    sky.sample(30, 0, false, SUN);

    expect(snapshot(sky)).not.toEqual(before);
    sky.dispose();
  });

  it('raises thunderheads only when work is high', () => {
    const sky = makePoisonSky(3);
    const levels = [0, 0.4, 0.6, 0.8, 1].map((work) => {
      sky.sample(0, work, false, SUN);
      return storm(sky);
    });

    expect(levels[0]).toBe(0);
    expect(levels[1]).toBe(0);
    expect(levels[2]).toBeGreaterThan(0);
    expect(levels[3]).toBeGreaterThan(levels[2] ?? Infinity);
    expect(levels[4]).toBe(1);
    sky.dispose();
  });
});

describe('makePoisonSky lightning safety', () => {
  it('keeps every pair of flashes more than six seconds apart', () => {
    for (const seed of [1, 2, 99]) {
      const sky = makePoisonSky(seed);
      const onsets: number[] = [];
      let previous = 0;
      for (let step = 0; step <= 36_000; step += 1) {
        const seconds = step / 10;
        sky.sample(seconds, 1, false, SUN);
        const level = flash(sky).w;
        if (previous === 0 && level > 0) onsets.push(seconds);
        previous = level;
      }
      const gaps = onsets.slice(1).map((onset, i) => onset - (onsets[i] ?? onset));

      expect(onsets.length).toBeGreaterThan(100);
      expect(Math.min(...gaps)).toBeGreaterThan(6);
      sky.dispose();
    }
  });

  it('fades softly from frame to frame', () => {
    const sky = makePoisonSky(5);
    let previous = 0;
    let steepest = 0;
    let peak = 0;
    for (let frame = 0; frame <= 60 * 180; frame += 1) {
      sky.sample(frame / 60, 1, false, SUN);
      const level = flash(sky).w;
      steepest = Math.max(steepest, Math.abs(level - previous));
      peak = Math.max(peak, level);
      previous = level;
    }

    expect(peak).toBeGreaterThan(0.9);
    expect(peak).toBeLessThanOrEqual(1);
    expect(steepest).toBeLessThan(0.06);
    sky.dispose();
  });

  it('confines each flash to one storm cell and a small part of the globe', () => {
    const sky = makePoisonSky(8);
    const reach = uniform(dustShell(sky), 'uFlashReach');
    const cells = uniform(dustShell(sky), 'uCells') as THREE.Vector4[];
    if (typeof reach !== 'number') throw new Error('uFlashReach must be a number');

    // Area fraction of a spherical cap of chord radius r on a unit sphere.
    expect((reach * reach) / 4).toBeLessThan(0.05);

    let checked = 0;
    for (let seconds = 0; seconds < 600; seconds += 0.25) {
      sky.sample(seconds, 1, false, SUN);
      const { x, y, z, w } = flash(sky);
      if (w === 0) continue;
      const inside = cells.some((c) => Math.hypot(x - c.x, y - c.y, z - c.z) < c.w);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 10);
      expect(inside).toBe(true);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
    sky.dispose();
  });

  it('never flashes at moderate work or under reduced motion', () => {
    const sky = makePoisonSky(1);
    for (let seconds = 0; seconds < 600; seconds += 0.25) {
      sky.sample(seconds, 0.6, false, SUN);
      expect(flash(sky).w).toBe(0);
      sky.sample(seconds, 1, true, SUN);
      expect(flash(sky).w).toBe(0);
    }
    sky.dispose();
  });

  it('freezes the weather under reduced motion but still follows sun and work', () => {
    const sky = makePoisonSky(1);
    sky.sample(10, 1, true, SUN);
    const still = snapshot(sky);
    sky.sample(5000, 1, true, SUN);
    expect(snapshot(sky)).toEqual(still);

    sky.sample(5000, 0, true, new THREE.Vector3(0, 0, 4));
    expect(storm(sky)).toBe(0);
    expect(sunOf(sky).toArray()).toEqual([0, 0, 1]);
    sky.dispose();
  });
});

describe('makePoisonSky disposal', () => {
  it('releases each resource once and leaves the parent untouched', () => {
    const sky = makePoisonSky(1);
    const parent = new THREE.Group();
    parent.add(sky.group);
    const dust = dustShell(sky);
    const wind = windShell(sky);
    const released = vi.fn();
    for (const resource of new Set([dust.geometry, wind.geometry])) {
      resource.addEventListener('dispose', released);
    }
    dust.material.addEventListener('dispose', released);
    wind.material.addEventListener('dispose', released);

    sky.dispose();
    sky.dispose();

    expect(released).toHaveBeenCalledTimes(3);
    expect(sky.group.children).toHaveLength(0);
    expect(sky.group.parent).toBe(parent);
    expect(() => sky.sample(1, 1, false, SUN)).not.toThrow();
  });
});
