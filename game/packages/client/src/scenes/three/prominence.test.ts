/** @verifies docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { prominence, type Prominence, type ProminenceTint } from './prominence';

const PERIOD = 360;
const TINTS: readonly ProminenceTint[] = ['hot', 'cold', 'gas'];
const SEEDS = [0, 0.07, 0.21, 0.38, 0.5, 0.66, 0.83, 0.999999] as const;
const CASES = TINTS.flatMap((tint) => SEEDS.map((seed) => ({ tint, seed })));

type Layer = T.Mesh<T.BufferGeometry, T.ShaderMaterial> | T.Points<T.BufferGeometry, T.ShaderMaterial>;

function layer(effect: Prominence, name: string): Layer {
  const found = effect.root.getObjectByName(name);
  if (!(found instanceof T.Mesh || found instanceof T.Points)) throw new Error(`Missing ${name}`);
  return found as Layer;
}

const strandsOf = (effect: Prominence): Layer => layer(effect, 'prominence-strands');
const dropsOf = (effect: Prominence): Layer => layer(effect, 'prominence-drops');
const layersOf = (effect: Prominence): Layer[] => [strandsOf(effect), dropsOf(effect)];

function uniform(effect: Prominence, name: string): unknown {
  const holder = strandsOf(effect).material.uniforms[name];
  if (!holder) throw new Error(`Missing uniform ${name}`);
  return holder.value;
}

function curves(geometry: T.BufferGeometry): T.CubicBezierCurve3[] {
  const point = (name: string, index: number): T.Vector3 =>
    new T.Vector3().fromBufferAttribute(geometry.getAttribute(name), index);
  return Array.from(
    { length: geometry.getAttribute('p0').count },
    (_, index) =>
      new T.CubicBezierCurve3(
        point('p0', index),
        point('p1', index),
        point('p2', index),
        point('p3', index),
      ),
  );
}

function snapshot(effect: Prominence): number[][] {
  return layersOf(effect).flatMap(({ geometry }) =>
    Object.values(geometry.attributes).map((attribute) => Array.from(attribute.array)),
  );
}

function state(effect: Prominence): unknown[] {
  return ['uTurn', 'uPx', 'uDetail', 'uGain'].map((name) => uniform(effect, name));
}

function reach(geometry: T.BufferGeometry): number {
  const sphere = geometry.boundingSphere;
  if (!sphere) throw new Error('Missing bounding sphere');
  return sphere.radius;
}

describe.each(CASES)('prominence $tint, seed $seed', ({ tint, seed }) => {
  it('stays within the draw-call and triangle budgets with finite data', () => {
    const effect = prominence(seed, tint);
    let drawables = 0;
    effect.root.traverse((object) => {
      if (object instanceof T.Mesh || object instanceof T.Points) drawables += 1;
    });
    const geometry = strandsOf(effect).geometry as T.InstancedBufferGeometry;
    const triangles = ((geometry.getIndex()?.count ?? 0) / 3) * geometry.instanceCount;
    expect(drawables).toBe(2);
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThanOrEqual(12500);
    expect(geometry.instanceCount).toBe(geometry.getAttribute('trait').count);
    expect(snapshot(effect).every((values) => values.every(Number.isFinite))).toBe(true);
    effect.dispose();
  });

  it('anchors both feet in the photosphere and arches above it, inside its bounds', () => {
    const effect = prominence(seed, tint);
    for (const { geometry } of layersOf(effect)) {
      const limit = reach(geometry);
      expect(limit).toBeLessThan(2.35);
      for (const curve of curves(geometry)) {
        expect(curve.v0.length()).toBeCloseTo(1, 5);
        expect(curve.v3.length()).toBeCloseTo(1, 5);
        const altitudes = Array.from({ length: 15 }, (_, i) => curve.getPoint((i + 1) / 16).length());
        expect(Math.min(...altitudes)).toBeGreaterThan(1);
        expect(Math.max(...altitudes)).toBeGreaterThan(1.05);
        expect(Math.max(...altitudes)).toBeLessThan(limit - 0.2);
      }
    }
    effect.dispose();
  });

  it('draws loops with genuine torsion rather than flat arcs', () => {
    const effect = prominence(seed, tint);
    const loops = curves(strandsOf(effect).geometry);
    const twisted = loops.filter(({ v0, v1, v2, v3 }) => {
      const base = v3.clone().sub(v0);
      return Math.abs(v1.clone().sub(v0).cross(v2.clone().sub(v0)).dot(base)) > 1e-6;
    });
    expect(twisted.length / loops.length).toBeGreaterThan(0.8);
    effect.dispose();
  });

  it('is reproducible', () => {
    const first = prominence(seed, tint);
    const second = prominence(seed, tint);
    expect(snapshot(second)).toEqual(snapshot(first));
    first.dispose();
    second.dispose();
  });
});

describe('variation and tint', () => {
  it('gives distinct stars distinct loops', () => {
    const shapes = SEEDS.map((seed) => JSON.stringify(snapshot(prominence(seed, 'hot'))));
    expect(new Set(shapes).size).toBe(SEEDS.length);
  });

  it('changes only the palette between tints', () => {
    const [hot, cold] = [prominence(0.4, 'hot'), prominence(0.4, 'cold')];
    expect(snapshot(cold)).toEqual(snapshot(hot));
    const warm = uniform(hot, 'uBody') as T.Color;
    const cool = uniform(cold, 'uBody') as T.Color;
    expect(warm.r).toBeGreaterThan(warm.b);
    expect(cool.b).toBeGreaterThan(cool.r);
  });

  it.each(SEEDS)('places loops in every quadrant around the star, seed %s', (seed) => {
    const quadrants = new Set<number>();
    for (const { v0, v3 } of curves(strandsOf(prominence(seed, 'hot')).geometry)) {
      for (const { x, z } of [v0, v3]) quadrants.add((x > 0 ? 1 : 0) + (z > 0 ? 2 : 0));
    }
    expect(quadrants.size).toBe(4);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -0.25, 1, 12.5])('tolerates seed %s', (seed) => {
    expect(snapshot(prominence(seed, 'gas')).flat().every(Number.isFinite)).toBe(true);
  });
});

describe('tick', () => {
  it.each([0, 0.016, 17.25, 359.9, 360, 98765.4, -1, -725.5])(
    'depends only on its arguments and loops at t=%s',
    (seconds) => {
      const effect = prominence(0.3, 'hot');
      effect.tick(seconds, false, 80);
      const expected = state(effect);
      effect.tick(5000, false, 20);
      effect.tick(-3, true, 400);
      effect.tick(seconds, false, 80);
      expect(state(effect)).toEqual(expected);
      const turn = uniform(effect, 'uTurn') as number;
      expect(turn).toBeGreaterThanOrEqual(0);
      expect(turn).toBeLessThanOrEqual(1);
      effect.tick(seconds + PERIOD, false, 80);
      // Compared on the circle, where 0 and 1 are the same pose.
      const next = uniform(effect, 'uTurn') as number;
      expect(Math.cos((next - turn) * Math.PI * 2)).toBeCloseTo(1, 9);
    },
  );

  it('advances with time when motion is allowed', () => {
    const effect = prominence(0.3, 'hot');
    effect.tick(90, false, 80);
    expect(uniform(effect, 'uTurn')).toBeCloseTo(0.25, 9);
  });

  it.each([0, 42, -8, 1e9, Number.NaN])('holds the pose of time 0 when still, t=%s', (seconds) => {
    const effect = prominence(0.3, 'hot');
    effect.tick(0, false, 80);
    const pose = state(effect);
    effect.tick(seconds, true, 80);
    expect(state(effect)).toEqual(pose);
  });

  it.each([Number.NaN, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, 0, 16, 60, 120, 900])(
    'keeps calibration bounded at %s px',
    (pixels) => {
      const effect = prominence(0.3, 'hot');
      effect.tick(1, false, pixels);
      const [, px, detail, gain] = state(effect) as number[];
      expect(px).toBeGreaterThanOrEqual(1 / 4096);
      expect(px).toBeLessThanOrEqual(1 / 8);
      expect(detail).toBeGreaterThanOrEqual(0);
      expect(detail).toBeLessThanOrEqual(1);
      expect(gain).toBeGreaterThanOrEqual(1);
      expect(gain).toBeLessThanOrEqual(1.4);
    },
  );

  it('never touches buffers nor replaces uniform holders', () => {
    const effect = prominence(0.3, 'hot');
    const collect = (): unknown[] =>
      layersOf(effect).flatMap(({ geometry, material }) => [
        ...Object.values(geometry.attributes).flatMap((attribute) => [attribute, attribute.array]),
        ...Object.values(material.uniforms),
      ]);
    const before = collect();
    const content = snapshot(effect);
    for (let frame = 0; frame < 200; frame += 1) effect.tick(frame * 0.37, false, 16 + frame);
    collect().forEach((entry, index) => expect(entry).toBe(before[index]));
    expect(snapshot(effect)).toEqual(content);
  });
});

describe('rendering contract', () => {
  it('adds light, respects depth and needs a single pass', () => {
    for (const { material } of layersOf(prominence(0.1, 'hot'))) {
      expect(material.blending).toBe(T.AdditiveBlending);
      expect(material.transparent).toBe(true);
      expect(material.depthTest).toBe(true);
      expect(material.depthWrite).toBe(false);
      expect(material.forceSinglePass).toBe(true);
    }
  });

  it('uses no textures and matches varyings between shader stages', () => {
    const varyings = (source: string): string[] =>
      (source.match(/^(?:flat )?varying \w+ \w+;$/gm) ?? []).sort();
    for (const { material } of layersOf(prominence(0.1, 'hot'))) {
      const { vertexShader, fragmentShader } = material;
      expect(vertexShader + fragmentShader).not.toMatch(/sampler|texture/);
      expect(varyings(vertexShader).length).toBeGreaterThan(0);
      expect(varyings(fragmentShader)).toEqual(varyings(vertexShader));
    }
  });

  it('supplies every uniform declared by its shaders', () => {
    for (const { material } of layersOf(prominence(0.1, 'hot'))) {
      const source = material.vertexShader + material.fragmentShader;
      const declared = [...source.matchAll(/^uniform \w+ (\w+);$/gm)].map((match) => match[1] ?? '');
      expect(declared.length).toBeGreaterThan(0);
      for (const name of declared) expect(material.uniforms).toHaveProperty(name);
    }
  });

  it("follows the caller's scale for frustum culling", () => {
    const { root } = prominence(0.1, 'hot');
    const camera = new T.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 0, 60);
    camera.updateMatrixWorld();
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const visible = (): boolean[] => root.children.map((child) => frustum.intersectsObject(child));
    root.scale.setScalar(5);
    root.updateMatrixWorld(true);
    expect(visible()).toEqual([true, true]);
    root.position.set(200, 0, 0);
    root.updateMatrixWorld(true);
    expect(visible()).toEqual([false, false]);
  });

  it('is transparent to picking', () => {
    const { root } = prominence(0.1, 'hot');
    root.updateMatrixWorld(true);
    const ray = new T.Raycaster(new T.Vector3(0.5, 0, 5), new T.Vector3(0, 0, -1));
    expect(ray.intersectObject(root, true)).toEqual([]);
  });
});

describe('lifecycle', () => {
  it('releases every resource once, detaches, and tolerates late calls', () => {
    const scene = new T.Scene();
    const effect = prominence(0.6, 'cold');
    scene.add(effect.root);
    let released = 0;
    for (const { geometry, material } of layersOf(effect)) {
      geometry.addEventListener('dispose', () => {
        released += 1;
      });
      material.addEventListener('dispose', () => {
        released += 1;
      });
    }
    effect.dispose();
    effect.dispose();
    expect(released).toBe(4);
    expect(scene.children).toHaveLength(0);
    expect(effect.root.children).toHaveLength(0);
    expect(() => effect.tick(3, false, 40)).not.toThrow();
  });

  it('keeps instances independent', () => {
    const [first, second] = [prominence(0.6, 'hot'), prominence(0.6, 'hot')];
    second.tick(0, true, 16);
    const pose = state(second);
    first.tick(90, false, 100);
    expect(state(second)).toEqual(pose);
    first.dispose();
    expect(second.root.children).toHaveLength(2);
    expect(state(second)).toEqual(pose);
  });
});
