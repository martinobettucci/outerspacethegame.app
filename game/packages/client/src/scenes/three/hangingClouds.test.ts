/** @verifies docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frameLimb, hangingClouds } from './hangingClouds';
import type { HangingClouds, LimbFraming } from './hangingClouds';

type Backdrop = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

const FOVS = [20, 35, 50] as const;
const ASPECTS = [0.56, 16 / 9, 3.2] as const;
const PROGRESSES = [0, 0.5, 1] as const;
const FRAMES = ['uAbyssFrame', 'uDeckFrame', 'uCirrusFrame'] as const;

const created: HangingClouds[] = [];

function build(seed = 7): HangingClouds {
  const clouds = hangingClouds(seed);
  created.push(clouds);
  return clouds;
}

afterEach(() => {
  for (const clouds of created.splice(0)) clouds.dispose();
});

function mesh(clouds: HangingClouds, name: string): Backdrop {
  const found = clouds.root.getObjectByName(name);
  if (!(found instanceof THREE.Mesh)) throw new Error(`Missing mesh: ${name}`);
  return found as Backdrop;
}

const surfaceOf = (clouds: HangingClouds): Backdrop => mesh(clouds, 'hanging-clouds-surface');
const occluderOf = (clouds: HangingClouds): Backdrop => mesh(clouds, 'hanging-clouds-occluder');

function flatten(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (
    value instanceof THREE.Vector2 ||
    value instanceof THREE.Vector3 ||
    value instanceof THREE.Vector4 ||
    value instanceof THREE.Matrix3
  ) {
    return [...value.toArray()];
  }
  throw new Error('Unexpected uniform type');
}

function uniform(clouds: HangingClouds, name: string): number[] {
  const entry = surfaceOf(clouds).material.uniforms[name];
  if (!entry) throw new Error(`Missing uniform: ${name}`);
  return flatten(entry.value);
}

/** Everything `sample` can change, as plain numbers. */
function snapshot(clouds: HangingClouds): number[] {
  const surface = surfaceOf(clouds);
  return [
    ...Object.keys(surface.material.uniforms)
      .sort()
      .flatMap((name) => uniform(clouds, name)),
    ...surface.scale.toArray(),
    ...occluderOf(clouds).scale.toArray(),
  ];
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((gap, value, index) => Math.max(gap, Math.abs(value - (b[index] ?? NaN))), 0);
}

/** Altitude of a view ray's closest approach; Infinity when looking away. */
function clearance(framing: LimbFraming, ndcX: number, ndcY: number): number {
  const ray = new THREE.Vector3(
    ndcX * framing.halfWidth,
    ndcY * framing.halfHeight,
    -1,
  ).normalize();
  const observer = new THREE.Vector3(...framing.observer);
  const approach = observer.dot(ray);
  if (approach >= 0) return Infinity;
  return observer.addScaledVector(ray, -approach).length() - 1;
}

/** NDC height of the limb in a column, found by bisection. */
function limbHeight(framing: LimbFraming, ndcX: number): number {
  let low = -4;
  let high = 0;
  for (let i = 0; i < 60; i += 1) {
    const middle = (low + high) / 2;
    if (clearance(framing, ndcX, middle) < 0) low = middle;
    else high = middle;
  }
  return low;
}

function everyFraming(check: (framing: LimbFraming) => void): void {
  for (const fov of FOVS) {
    for (const aspect of ASPECTS) {
      for (const progress of PROGRESSES) check(frameLimb(progress, aspect, fov));
    }
  }
}

describe('frameLimb', () => {
  it('leaves the upper two thirds free of planet and haze', () => {
    everyFraming((framing) => {
      for (let column = -10; column <= 10; column += 1) {
        for (let row = 0; row <= 20; row += 1) {
          const y = -1 / 3 + (row / 20) * (4 / 3);
          expect(clearance(framing, column / 10, y)).toBeGreaterThan(framing.ceiling);
        }
      }
    });
  });

  it('puts the limb exactly on the announced crest', () => {
    everyFraming((framing) => {
      expect(clearance(framing, 0, framing.crest)).toBeCloseTo(0, 10);
      expect(framing.crest).toBeLessThan(-1 / 3);
      expect(framing.crest).toBeGreaterThan(-0.5);
      expect(clearance(framing, 0, -1)).toBeLessThan(0);
    });
  });

  it('curves the limb down symmetrically on both sides', () => {
    everyFraming((framing) => {
      const left = limbHeight(framing, -0.8);
      expect(limbHeight(framing, 0)).toBeCloseTo(framing.crest, 8);
      expect(left).toBeLessThan(framing.crest - 0.005);
      expect(limbHeight(framing, 0.8)).toBeCloseTo(left, 10);
    });
  });

  it('keeps a thin but present haze and an observer in orbit', () => {
    everyFraming((framing) => {
      expect(framing.ceiling).toBeGreaterThan(0.003);
      expect(framing.ceiling).toBeLessThanOrEqual(0.016);
      expect(new THREE.Vector3(...framing.observer).length()).toBeGreaterThan(
        1 + framing.ceiling,
      );
    });
  });

  it('raises the limb monotonically with progress and clamps outside 0–1', () => {
    const crests = [0, 0.25, 0.5, 0.75, 1].map((p) => frameLimb(p, 1.5, 35).crest);
    expect([...crests].sort((a, b) => a - b)).toEqual(crests);
    expect(frameLimb(-3, 1.5, 35)).toEqual(frameLimb(0, 1.5, 35));
    expect(frameLimb(8, 1.5, 35)).toEqual(frameLimb(1, 1.5, 35));
  });

  it('replaces unusable input with a usable framing', () => {
    const fallback = frameLimb(0, 16 / 9, 35);
    expect(frameLimb(NaN, NaN, NaN)).toEqual(fallback);
    expect(frameLimb(0, 0, 35)).toEqual(fallback);
    expect(frameLimb(0, -2, Infinity)).toEqual(fallback);
  });
});

describe('scene set-up', () => {
  it('covers the whole view from behind the ship', () => {
    for (const fov of FOVS) {
      for (const aspect of ASPECTS) {
        const clouds = build();
        const camera = new THREE.PerspectiveCamera(fov, aspect, 0.01, 200);
        camera.position.set(12, -4, 30);
        camera.rotation.set(0.3, 1.1, 0);
        camera.add(clouds.root);
        clouds.sample(0, 0.5, false, aspect, fov, 1.1);
        camera.updateMatrixWorld(true);

        for (const backdrop of [surfaceOf(clouds), occluderOf(clouds)]) {
          for (const x of [-1, 1]) {
            for (const y of [-1, 1]) {
              const corner = backdrop.localToWorld(new THREE.Vector3(x, y, 0));
              const depth = -corner.clone().applyMatrix4(camera.matrixWorldInverse).z;
              expect(depth).toBeGreaterThan(41);
              expect(depth).toBeLessThan(43);
              corner.project(camera);
              expect(corner.x * x).toBeGreaterThan(1);
              expect(corner.y * y).toBeGreaterThan(1);
              expect(Math.abs(corner.z)).toBeLessThan(1);
            }
          }
        }
      }
    }
  });

  it('hides distant stars without hiding the ship', () => {
    const clouds = build();
    const surface = surfaceOf(clouds);
    const occluder = occluderOf(clouds);

    expect(occluder.position.z).toBeLessThan(surface.position.z);
    expect(occluder.material.colorWrite).toBe(false);
    expect(occluder.material.depthWrite).toBe(true);
    expect(occluder.material.transparent).toBe(false);
    expect(surface.material.transparent).toBe(true);
    expect(surface.material.premultipliedAlpha).toBe(true);
    expect(surface.material.depthTest).toBe(true);
    expect(surface.material.depthWrite).toBe(false);
    expect(surface.renderOrder).toBeLessThan(0);
    expect(occluder.material.uniforms).toBe(surface.material.uniforms);
  });

  it('never intercepts pointer picking', () => {
    const clouds = build();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 200);
    camera.add(clouds.root);
    camera.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, -0.7), camera);
    expect(raycaster.intersectObject(clouds.root, true)).toHaveLength(0);
  });

  it('lights the world from the upper left', () => {
    const [x = 0, y = 0, z = 0] = uniform(build(), 'uSun');
    expect(x).toBeLessThan(0);
    expect(y).toBeGreaterThan(0);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 12);
  });

  it('writes every shader include on its own line', () => {
    const clouds = build();
    for (const { material } of [surfaceOf(clouds), occluderOf(clouds)]) {
      for (const source of [material.vertexShader, material.fragmentShader]) {
        const includes = source.split('\n').filter((line) => line.includes('#include'));
        expect(includes.length).toBeGreaterThan(0);
        for (const line of includes) expect(line).toMatch(/^\s*#include <\w+>\s*$/);
      }
    }
  });
});

describe('sample', () => {
  it('applies the pure framing to the uniforms', () => {
    const clouds = build();
    clouds.sample(0, 0.8, false, 2, 28, 0);
    const framing = frameLimb(0.8, 2, 28);
    expect(uniform(clouds, 'uObserver')).toEqual([...framing.observer]);
    expect(uniform(clouds, 'uCeiling')).toEqual([framing.ceiling]);
    const [spanX = 0, spanY = 0] = uniform(clouds, 'uSpan');
    expect(spanX).toBeGreaterThan(framing.halfWidth);
    expect(spanX / spanY).toBeCloseTo(2, 10);
  });

  it('moves every layer, very slowly and at its own pace', () => {
    const clouds = build();
    clouds.sample(100, 0.5, false, 1.6, 35, 0.4);
    const before = FRAMES.map((name) => uniform(clouds, name));
    clouds.sample(101, 0.5, false, 1.6, 35, 0.4);
    const steps = FRAMES.map((name, index) =>
      largestGap(before[index] ?? [], uniform(clouds, name)),
    );
    for (const step of steps) {
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.0005);
    }
    expect(new Set(steps.map((step) => step.toFixed(7))).size).toBe(FRAMES.length);
  });

  it('depends only on its arguments, not on call history', () => {
    const wandering = build(42);
    const direct = build(42);
    wandering.sample(900, 1, false, 0.7, 50, -2);
    wandering.sample(3, 0, true, 3, 20, 9);
    wandering.sample(61, 0.3, false, 1.6, 35, 0.8);
    direct.sample(61, 0.3, false, 1.6, 35, 0.8);
    expect(snapshot(wandering)).toEqual(snapshot(direct));
  });

  it('gives each seed, even fractional, its own world', () => {
    const worlds = [0, 1, 2, 0.25, 0.75, -1].map((seed) => uniform(build(seed), 'uSeedShift'));
    expect(new Set(worlds.map(String)).size).toBe(worlds.length);
  });

  it('freezes time and progress in reduced motion, but still follows the camera', () => {
    const clouds = build();
    clouds.sample(5, 0.1, true, 1.6, 35, 0.2);
    const frozen = snapshot(clouds);
    clouds.sample(98765, 0.95, true, 1.6, 35, 0.2);
    expect(snapshot(clouds)).toEqual(frozen);
    clouds.sample(98765, 0.95, true, 1.6, 35, 0.9);
    expect(largestGap(snapshot(clouds), frozen)).toBeGreaterThan(0.1);
  });

  it('has no seam at a full turn nor at ±π', () => {
    const clouds = build();
    const at = (heading: number): number[] => {
      clouds.sample(40, 0.5, false, 1.6, 35, heading);
      return snapshot(clouds);
    };
    expect(largestGap(at(0.7), at(0.7 + Math.PI * 2))).toBeLessThan(1e-12);
    expect(largestGap(at(0.7), at(0.7 - Math.PI * 6))).toBeLessThan(1e-12);
    expect(largestGap(at(Math.PI - 1e-6), at(-Math.PI + 1e-6))).toBeLessThan(1e-5);
    expect(largestGap(at(-1e-6), at(1e-6))).toBeLessThan(1e-5);
  });

  it('moves the point below the ship with heading, for real parallax', () => {
    const clouds = build();
    const below = (heading: number): THREE.Vector3 => {
      clouds.sample(0, 0.5, false, 1.6, 35, heading);
      const frame = new THREE.Matrix3().fromArray(uniform(clouds, 'uDeckFrame'));
      const observer = new THREE.Vector3().fromArray(uniform(clouds, 'uObserver'));
      return observer.normalize().applyMatrix3(frame);
    };
    const travelled = below(0).angleTo(below(Math.PI));
    expect(travelled).toBeCloseTo(0.06, 6);
  });

  it('stays finite and rigid under extreme or invalid input', () => {
    const clouds = build(NaN);
    const extremes = [NaN, Infinity, -Infinity, 0, -1, 1e12, Number.MAX_VALUE, -Number.MAX_VALUE];
    for (const value of extremes) {
      clouds.sample(value, value, false, value, value, value);
      expect(snapshot(clouds).every(Number.isFinite)).toBe(true);
      for (const name of FRAMES) {
        const frame = new THREE.Matrix3().fromArray(uniform(clouds, name));
        const product = frame.clone().transpose().multiply(frame).toArray();
        expect(largestGap(product, new THREE.Matrix3().toArray())).toBeLessThan(1e-12);
        expect(frame.determinant()).toBeCloseTo(1, 10);
      }
    }
  });

  it('updates uniform values in place', () => {
    const clouds = build();
    const { uniforms } = surfaceOf(clouds).material;
    const objects = (): unknown[] =>
      Object.values(uniforms)
        .map((entry) => entry.value as unknown)
        .filter((value) => typeof value === 'object');
    const before = objects();
    clouds.sample(12, 0.9, false, 1.2, 45, 2);
    const after = objects();
    expect(after).toHaveLength(before.length);
    after.forEach((value, index) => expect(value).toBe(before[index]));
  });
});

describe('dispose', () => {
  it('releases each GPU resource once and detaches from the camera', () => {
    const clouds = build();
    const camera = new THREE.PerspectiveCamera();
    camera.add(clouds.root);
    const surface = surfaceOf(clouds);
    const occluder = occluderOf(clouds);
    const released = vi.fn();
    expect(surface.geometry).toBe(occluder.geometry);
    surface.geometry.addEventListener('dispose', released);
    surface.material.addEventListener('dispose', released);
    occluder.material.addEventListener('dispose', released);

    clouds.dispose();
    clouds.dispose();

    expect(released).toHaveBeenCalledTimes(3);
    expect(camera.children).toHaveLength(0);
    expect(clouds.root.children).toHaveLength(0);
  });

  it('ignores a late sample', () => {
    const clouds = build();
    const surface = surfaceOf(clouds);
    const scale = surface.scale.toArray();
    clouds.dispose();
    expect(() => clouds.sample(50, 1, false, 3, 50, 2)).not.toThrow();
    expect(surface.scale.toArray()).toEqual(scale);
  });
});
