/** @verifies docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import * as T from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STARFALL_SECONDS, starfall, type Starfall, type StarfallTint } from './starfall';

const LAYERS = ['core', 'volume', 'inner-veil', 'outer-veil', 'ejecta', 'glow'];
const FRAME = 1 / 60;
const live: Starfall[] = [];

function create(seed = 7, tint: StarfallTint = 'hot'): Starfall {
  const effect = starfall(seed, tint);
  live.push(effect);
  return effect;
}

afterEach(() => {
  for (const effect of live.splice(0)) effect.dispose();
});

function meshes(effect: Starfall): T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] {
  return effect.root.children.map((child) => {
    if (!(child instanceof T.Mesh) || !(child.material instanceof T.ShaderMaterial)) {
      throw new Error(`Unexpected child: ${child.name}`);
    }
    return child as T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  });
}

function layer(effect: Starfall, name: string): T.Mesh<T.BufferGeometry, T.ShaderMaterial> {
  const mesh = meshes(effect).find((candidate) => candidate.name === name);
  if (!mesh) throw new Error(`Missing layer: ${name}`);
  return mesh;
}

function uniform(effect: Starfall, name: string): T.IUniform {
  const holder = layer(effect, 'core').material.uniforms[name];
  if (!holder) throw new Error(`Missing uniform: ${name}`);
  return holder;
}

function pose(effect: Starfall): unknown[] {
  return meshes(effect).map((mesh) => [
    mesh.name,
    mesh.visible,
    Object.entries(mesh.material.uniforms)
      .filter(([, holder]) => typeof holder.value === 'number')
      .map(([name, holder]) => [name, holder.value as number]),
  ]);
}

function sample(effect: Starfall, name: string): number[] {
  const values: number[] = [];
  for (let t = 0; t < STARFALL_SECONDS; t += FRAME) {
    effect.tick(t);
    values.push(uniform(effect, name).value as number);
  }
  return values;
}

function attribute(effect: Starfall, name: string): T.BufferAttribute {
  return layer(effect, 'ejecta').geometry.getAttribute(name) as T.BufferAttribute;
}

const noiseData = (effect: Starfall): Uint8Array =>
  (uniform(effect, 'uNoise').value as { image: { data: Uint8Array } }).image.data;

describe('starfall construction', () => {
  it('stays inside the draw call and triangle budgets', () => {
    const layers = meshes(create());
    expect(layers.map((mesh) => mesh.name)).toEqual(LAYERS);
    expect(layers.length).toBeLessThanOrEqual(7);
    const triangles = layers.reduce((total, { geometry }) => {
      const vertices = geometry.index?.count ?? geometry.getAttribute('position').count;
      const instances = geometry instanceof T.InstancedBufferGeometry ? geometry.instanceCount : 1;
      return total + (vertices / 3) * instances;
    }, 0);
    expect(triangles).toBeGreaterThan(10_000);
    expect(triangles).toBeLessThanOrEqual(45_000);
  });

  it('is reproducible for a seed and varies between seeds, fractional ones included', () => {
    const [a, b, c, d] = [create(0.1), create(0.1), create(0.2), create(42)];
    for (const name of ['aOrigin', 'aVelocity', 'aKnot']) {
      expect(attribute(a, name).array).toEqual(attribute(b, name).array);
      expect(attribute(a, name).array).not.toEqual(attribute(c, name).array);
      expect(attribute(a, name).array).not.toEqual(attribute(d, name).array);
    }
    expect(noiseData(a)).toEqual(noiseData(b));
    expect(noiseData(a)).not.toEqual(noiseData(c));
  });

  it('launches outward ejecta that end near 2.6 radii', () => {
    const effect = create();
    const origins = attribute(effect, 'aOrigin');
    const velocities = attribute(effect, 'aVelocity');
    const knots = attribute(effect, 'aKnot');
    const origin = new T.Vector3();
    const velocity = new T.Vector3();
    let slowest = Infinity;
    let farthest = 0;
    for (let i = 0; i < origins.count; i++) {
      origin.fromBufferAttribute(origins, i);
      velocity.fromBufferAttribute(velocities, i);
      slowest = Math.min(slowest, origin.dot(velocity));
      const flight = STARFALL_SECONDS - 1.1 - knots.getZ(i);
      farthest = Math.max(farthest, origin.addScaledVector(velocity, flight).length());
    }
    expect(origins.count).toBeGreaterThan(1000);
    expect(slowest).toBeGreaterThan(0);
    expect(farthest).toBeGreaterThan(2.2);
    expect(farthest).toBeLessThan(2.85);
  });

  it('gives each tint its own palette', () => {
    const wisps = (['hot', 'gas', 'cold'] as const).map((tint) =>
      (uniform(create(7, tint), 'uWisp').value as T.Color).toArray().join(),
    );
    expect(new Set(wisps).size).toBe(3);
  });

  it('never intercepts pointer selection', () => {
    const effect = create();
    effect.tick(2);
    effect.root.updateMatrixWorld(true);
    const ray = new T.Raycaster(new T.Vector3(0, 0, 10), new T.Vector3(0, 0, -1));
    expect(ray.intersectObject(effect.root, true)).toEqual([]);
  });
});

describe('starfall timeline', () => {
  it('opens on the intact star, before any tick', () => {
    const effect = create();
    expect(effect.root.visible).toBe(true);
    expect(uniform(effect, 'uCore').value).toBe(1);
    expect(uniform(effect, 'uShell').value).toBe(1);
    expect(uniform(effect, 'uHeat').value).toBe(0);
    expect(uniform(effect, 'uSurge').value).toBe(0);
    expect(
      meshes(effect)
        .filter((mesh) => mesh.visible)
        .map((mesh) => mesh.name),
    ).toEqual(['core', 'glow']);
  });

  it('lives for exactly 4.8 seconds', () => {
    const effect = create();
    expect(STARFALL_SECONDS).toBe(4.8);
    expect(effect.tick(0)).toBe(true);
    expect(effect.tick(4.7999)).toBe(true);
    expect(uniform(effect, 'uFade').value).toBeLessThan(1e-6);
    expect(effect.tick(4.8)).toBe(false);
    expect(effect.root.visible).toBe(false);
    expect(effect.tick(Infinity)).toBe(false);
  });

  it('holds the first frame for negative and NaN times', () => {
    const effect = create();
    const first = pose(effect);
    effect.tick(2);
    expect(effect.tick(-1)).toBe(true);
    expect(pose(effect)).toEqual(first);
    effect.tick(2);
    expect(effect.tick(Number.NaN)).toBe(true);
    expect(pose(effect)).toEqual(first);
  });

  it('depends only on absolute time, even when rewound from the end', () => {
    const played = create();
    for (let t = 0; t <= 5; t += FRAME) played.tick(t);
    for (const t of [3.9, 1.5, 0.4]) {
      const fresh = create();
      fresh.tick(t);
      expect(played.tick(t)).toBe(true);
      expect(played.root.visible).toBe(true);
      expect(pose(played)).toEqual(pose(fresh));
    }
  });

  it('contracts, then drives an ever-growing shock', () => {
    const effect = create();
    const core = sample(effect, 'uCore');
    expect(Math.min(...core)).toBeCloseTo(0.58, 2);
    const shock = sample(effect, 'uShock');
    for (let i = 1; i < shock.length; i++) {
      expect(shock[i]!).toBeGreaterThanOrEqual(shock[i - 1]!);
    }
    expect(shock.at(-1)!).toBeCloseTo(2.36, 1);
  });

  it.each(['uSurge', 'uGlow'])('%s swells once, without steps', (name) => {
    const values = sample(create(), name);
    const peak = Math.max(...values);
    const top = values.indexOf(peak);
    expect(peak).toBeGreaterThan(0.9);
    for (let i = 1; i < values.length; i++) {
      const change = values[i]! - values[i - 1]!;
      expect(Math.abs(change)).toBeLessThan(peak * 0.05);
      if (i <= top) expect(change).toBeGreaterThanOrEqual(0);
      else expect(change).toBeLessThanOrEqual(0);
    }
  });

  it('reuses its uniform holders and values between ticks', () => {
    const effect = create();
    const holders = meshes(effect).map((mesh) => Object.values(mesh.material.uniforms));
    const objects = holders
      .flat()
      .map((holder) => holder.value as unknown)
      .filter((value) => typeof value === 'object');
    for (let t = 0; t < 5; t += 0.1) effect.tick(t);
    const after = meshes(effect).map((mesh) => Object.values(mesh.material.uniforms));
    after.flat().forEach((holder, i) => expect(holder).toBe(holders.flat()[i]));
    after
      .flat()
      .map((holder) => holder.value as unknown)
      .filter((value) => typeof value === 'object')
      .forEach((value, i) => expect(value).toBe(objects[i]));
  });
});

describe('starfall disposal', () => {
  it('releases each resource once and stays inert afterwards', () => {
    const effect = create();
    const released = vi.fn();
    const geometries = new Set(meshes(effect).map((mesh) => mesh.geometry));
    const materials = new Set(meshes(effect).map((mesh) => mesh.material));
    for (const geometry of geometries) geometry.addEventListener('dispose', released);
    for (const material of materials) material.addEventListener('dispose', released);
    (uniform(effect, 'uNoise').value as T.Data3DTexture).addEventListener('dispose', released);

    effect.dispose();
    effect.dispose();

    expect(released).toHaveBeenCalledTimes(geometries.size + materials.size + 1);
    expect(effect.root.visible).toBe(false);
    expect(effect.tick(1)).toBe(false);
    expect(effect.root.visible).toBe(false);
  });
});
