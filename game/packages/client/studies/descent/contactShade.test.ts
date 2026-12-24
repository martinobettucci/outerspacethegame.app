/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Raycaster,
  Vector3,
} from 'three';
import type { BufferGeometry } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { contactShade } from './contactShade';
import type { ContactShade } from './contactShade';

type DeckMesh = Mesh<BufferGeometry, MeshPhysicalMaterial>;

const OCCLUSION = 'contact-shade:occlusion';
const ENGINE_CAST = 'contact-shade:engine-cast';
/** From the first hint on the deck down to rest. */
const DESCENT = [4, 3, 2, 1, 0.5, 0.2, 0] as const;
const HOVER = 0.42;

const live: ContactShade[] = [];

function create(seed = 7): ContactShade {
  const instance = contactShade(seed);
  live.push(instance);
  return instance;
}

afterEach(() => {
  for (const instance of live) instance.dispose();
  live.length = 0;
});

function part(instance: ContactShade, name: string): DeckMesh {
  const found = instance.group.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`missing mesh ${name}`);
  return found as DeckMesh;
}

function attribute(mesh: DeckMesh, name: string): BufferAttribute {
  const found = mesh.geometry.getAttribute(name);
  if (!(found instanceof BufferAttribute)) throw new Error(`missing attribute ${name}`);
  return found;
}

function forEachTriangle(mesh: DeckMesh, visit: (a: number, b: number, c: number) => void): void {
  const index = mesh.geometry.getIndex();
  if (index === null) throw new Error('missing index');
  for (let i = 0; i < index.count; i += 3) visit(index.getX(i), index.getX(i + 1), index.getX(i + 2));
}

/** Opacity really blended at a vertex. */
function alphaAt(mesh: DeckMesh, vertex: number): number {
  return mesh.visible ? mesh.material.opacity * attribute(mesh, 'color').getW(vertex) : 0;
}

function peakAlpha(mesh: DeckMesh): number {
  let peak = 0;
  for (let i = 0; i < attribute(mesh, 'color').count; i += 1) peak = Math.max(peak, alphaAt(mesh, i));
  return peak;
}

interface Footprint {
  /** Integral of alpha over the deck. */
  readonly coverage: number;
  /** Root mean square distance of the shade from the origin. */
  readonly spread: number;
  /** Largest alpha change per unit of length along any edge. */
  readonly steepest: number;
}

function measure(mesh: DeckMesh): Footprint {
  const position = attribute(mesh, 'position');
  let coverage = 0;
  let moment = 0;
  let steepest = 0;
  const slope = (a: number, b: number): number =>
    Math.abs(alphaAt(mesh, a) - alphaAt(mesh, b)) /
    Math.hypot(position.getX(a) - position.getX(b), position.getZ(a) - position.getZ(b));
  forEachTriangle(mesh, (a, b, c) => {
    const ax = position.getX(a);
    const az = position.getZ(a);
    const bx = position.getX(b);
    const bz = position.getZ(b);
    const cx = position.getX(c);
    const cz = position.getZ(c);
    const area = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / 2;
    const mass = (area * (alphaAt(mesh, a) + alphaAt(mesh, b) + alphaAt(mesh, c))) / 3;
    coverage += mass;
    moment += mass * (((ax + bx + cx) / 3) ** 2 + ((az + bz + cz) / 3) ** 2);
    steepest = Math.max(steepest, slope(a, b), slope(b, c), slope(c, a));
  });
  return { coverage, spread: Math.sqrt(moment / coverage), steepest };
}

/** Interpolated occlusion opacity at any deck point, zero off the surface. */
function sample(mesh: DeckMesh, x: number, z: number): number {
  const position = attribute(mesh, 'position');
  let result: number | undefined;
  forEachTriangle(mesh, (a, b, c) => {
    if (result !== undefined) return;
    const ax = position.getX(a);
    const az = position.getZ(a);
    const bx = position.getX(b);
    const bz = position.getZ(b);
    const cx = position.getX(c);
    const cz = position.getZ(c);
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
    const w = 1 - u - v;
    if (u < -1e-6 || v < -1e-6 || w < -1e-6) return;
    result = u * alphaAt(mesh, a) + v * alphaAt(mesh, b) + w * alphaAt(mesh, c);
  });
  return result ?? 0;
}

/** Lateral distance at which the shade drops below half its axial value. */
function halfWidth(mesh: DeckMesh, x: number): number {
  const half = sample(mesh, x, 0) / 2;
  let z = 0;
  while (z < 6 && sample(mesh, x, z) > half) z += 0.02;
  return z;
}

function snapshot(instance: ContactShade): unknown {
  return [OCCLUSION, ENGINE_CAST].map((name) => {
    const mesh = part(instance, name);
    return {
      visible: mesh.visible,
      opacity: mesh.material.opacity,
      positions: Array.from(attribute(mesh, 'position').array),
      colors: Array.from(attribute(mesh, 'color').array),
    };
  });
}

function versions(instance: ContactShade): number[] {
  return [OCCLUSION, ENGINE_CAST].flatMap((name) => {
    const mesh = part(instance, name);
    return [attribute(mesh, 'position').version, attribute(mesh, 'color').version];
  });
}

function strictlyIncreasing(values: readonly number[]): boolean {
  return values.every((value, i) => i === 0 || value > (values[i - 1] ?? Infinity));
}

describe('contactShade occlusion', () => {
  it('draws nothing before the first tick', () => {
    const instance = create();
    expect(part(instance, OCCLUSION).visible).toBe(false);
    expect(part(instance, ENGINE_CAST).visible).toBe(false);
  });

  it('deepens, tightens and sharpens continuously through the descent', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    const peaks: number[] = [];
    const tightness: number[] = [];
    const steepness: number[] = [];
    DESCENT.forEach((altitude, step) => {
      instance.tick(step * 0.8, altitude, 1, false);
      const footprint = measure(shade);
      peaks.push(peakAlpha(shade));
      tightness.push(1 / footprint.spread);
      steepness.push(footprint.steepest);
    });
    expect(strictlyIncreasing(peaks)).toBe(true);
    expect(strictlyIncreasing(tightness)).toBe(true);
    expect(strictlyIncreasing(steepness)).toBe(true);
  });

  it('widens its half-intensity penumbra with altitude', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    const widths = [0, 0.5, 1, 2, 4].map((altitude) => {
      instance.tick(0, altitude, 1, false);
      return halfWidth(shade, 0.3);
    });
    expect(strictlyIncreasing(widths)).toBe(true);
    // At rest the half-intensity line hugs the outer side of the nacelles.
    expect(widths[0]).toBeGreaterThan(0.65);
    expect(widths[0]).toBeLessThan(0.95);
  });

  it('matches the expected form factors in contact and far away', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);

    instance.tick(0, 0, 1, false);
    const contact = sample(shade, 0, 0) / shade.material.opacity;
    expect(contact).toBeGreaterThan(0.85);
    expect(contact).toBeLessThanOrEqual(1);
    // Over the whole deck, occlusion integrates to the silhouette area (~2.5).
    const coverage = measure(shade).coverage / shade.material.opacity;
    expect(coverage).toBeGreaterThan(1.7);
    expect(coverage).toBeLessThan(2.7);

    // Far field: area / (pi * height^2), slightly less for an extended body.
    instance.tick(0, 4, 1, false);
    const distant = sample(shade, 0, 0) / shade.material.opacity;
    expect(distant).toBeGreaterThan(0.035);
    expect(distant).toBeLessThan(0.05);
  });

  it('carries the silhouette: rounded nose at -X, twin nacelles aft', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    instance.tick(0, 0, 1, false);
    expect(sample(shade, -1.05, 0.4)).toBeLessThan(sample(shade, 1.05, 0.4) - 0.05);
    for (const side of [-1, 1]) {
      expect(sample(shade, 0.475, side * 0.64)).toBeGreaterThan(sample(shade, -0.7, side * 0.64) + 0.2);
    }
    expect(Math.abs(sample(shade, 0.475, 0.64) - sample(shade, 0.475, -0.64))).toBeLessThan(0.03);
    expect(sample(shade, 0, 0)).toBeGreaterThan(sample(shade, -1.175, 0));
    expect(sample(shade, -1.175, 0)).toBeGreaterThan(sample(shade, -1.4, 0));
  });

  it('never shows a hard edge', () => {
    const instance = create();
    for (const name of [OCCLUSION, ENGINE_CAST]) {
      const mesh = part(instance, name);
      const uses = new Map<number, number>();
      const count = (a: number, b: number): void => {
        const key = Math.min(a, b) * 65536 + Math.max(a, b);
        uses.set(key, (uses.get(key) ?? 0) + 1);
      };
      forEachTriangle(mesh, (a, b, c) => {
        count(a, b);
        count(b, c);
        count(c, a);
      });
      const rim = [...uses].filter(([, n]) => n === 1).map(([key]) => key);
      expect(rim.length).toBeGreaterThan(0);
      for (const altitude of [...DESCENT, HOVER]) {
        instance.tick(1, altitude, 1, false);
        for (const key of rim) {
          expect(alphaAt(mesh, Math.floor(key / 65536))).toBeCloseTo(0, 6);
          expect(alphaAt(mesh, key % 65536)).toBeCloseTo(0, 6);
        }
      }
    }
    instance.tick(1, 0, 1, false);
    expect(measure(part(instance, OCCLUSION)).steepest).toBeLessThan(3);
  });

  it('moves without a pop inside and beyond the modelled range', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    instance.tick(0, 0, 1, false);
    let previous = alphaAt(shade, 0);
    for (let step = 1; step <= 520; step += 1) {
      instance.tick(0, step * 0.01, 1, false);
      const current = alphaAt(shade, 0);
      expect(Math.abs(current - previous)).toBeLessThan(0.02);
      previous = current;
    }
    expect(shade.visible).toBe(false);
  });

  it('scales linearly with a clamped strength', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    instance.tick(0, 0.5, 1, false);
    const full = peakAlpha(shade);
    instance.tick(0, 0.5, 0.5, false);
    expect(peakAlpha(shade)).toBeCloseTo(full / 2, 6);
    instance.tick(0, 0.5, 9, false);
    expect(peakAlpha(shade)).toBeCloseTo(full, 6);
    for (const strength of [0, -3]) {
      instance.tick(0, 0.5, strength, false);
      expect(shade.visible).toBe(false);
      expect(part(instance, ENGINE_CAST).visible).toBe(false);
    }
  });
});

describe('contactShade engine cast', () => {
  it('never illuminates at rest, whatever the time or previous state', () => {
    const instance = create();
    const glow = part(instance, ENGINE_CAST);
    for (const seconds of [0, 0.37, 12.5, 4000]) {
      instance.tick(seconds, HOVER, 1, false);
      expect(glow.visible).toBe(true);
      for (const altitude of [0.05, 0.02, 0, -1, -Infinity]) {
        for (const reduced of [false, true]) {
          instance.tick(seconds, altitude, 1, reduced);
          expect(glow.visible).toBe(false);
          expect(glow.material.opacity).toBe(0);
        }
      }
    }
  });

  it('exists only near hover and stays restrained and warm', () => {
    const instance = create();
    const glow = part(instance, ENGINE_CAST);
    const lightAt = (altitude: number): number => {
      instance.tick(2, altitude, 1, true);
      return peakAlpha(glow);
    };
    const hover = lightAt(HOVER);
    expect(hover).toBeGreaterThan(0.15);
    expect(lightAt(0.15)).toBeLessThan(hover);
    expect(lightAt(1.2)).toBeLessThan(hover / 2);
    expect(lightAt(1.8)).toBe(0);
    expect(lightAt(4)).toBe(0);
    for (let altitude = 0; altitude <= 4; altitude += 0.05) {
      expect(lightAt(altitude)).toBeLessThanOrEqual(0.3 + 1e-6);
    }
    const { emissive } = glow.material;
    expect(emissive.r).toBeGreaterThan(emissive.g);
    expect(emissive.g).toBeGreaterThan(emissive.b);
  });

  it('is brightest directly below each drive pod', () => {
    const instance = create();
    const glow = part(instance, ENGINE_CAST);
    instance.tick(0, HOVER, 1, true);
    const position = attribute(glow, 'position');
    const threshold = peakAlpha(glow) * 0.9;
    const sides = new Set<number>();
    for (let i = 0; i < position.count; i += 1) {
      if (alphaAt(glow, i) < threshold) continue;
      sides.add(Math.sign(position.getZ(i)));
      expect(position.getX(i)).toBeGreaterThan(-0.1);
      expect(position.getX(i)).toBeLessThan(1.05);
      expect(Math.abs(position.getZ(i))).toBeGreaterThan(0.5);
      expect(Math.abs(position.getZ(i))).toBeLessThan(0.78);
    }
    expect([...sides].sort()).toEqual([-1, 1]);
  });

  it('breathes slowly and shallowly, without flashes', () => {
    const instance = create();
    const glow = part(instance, ENGINE_CAST);
    let low = Infinity;
    let high = 0;
    let previous: number | undefined;
    for (let frame = 0; frame < 1200; frame += 1) {
      instance.tick(frame / 240, HOVER, 1, false);
      const level = alphaAt(glow, 0);
      if (previous !== undefined) expect(Math.abs(level - previous)).toBeLessThan(0.01 * level);
      previous = level;
      low = Math.min(low, level);
      high = Math.max(high, level);
    }
    expect(high).toBeGreaterThan(low);
    expect(low / high).toBeGreaterThan(0.89);
  });
});

describe('contactShade motion and determinism', () => {
  it('reaches the same state at any frame rate', () => {
    const fast = create(11);
    const slow = create(11);
    const descend = (instance: ContactShade, rate: number): void => {
      for (let frame = 0; frame < 3 * rate; frame += 1) {
        const seconds = frame / rate;
        instance.tick(seconds, 4 - seconds * 1.2, 1, false);
      }
      instance.tick(3, HOVER, 0.8, false);
    };
    descend(fast, 240);
    descend(slow, 7);
    expect(snapshot(fast)).toEqual(snapshot(slow));
  });

  it('is time-independent under reduced motion yet still follows the craft', () => {
    const instance = create();
    instance.tick(0, HOVER, 1, true);
    const still = snapshot(instance);
    const uploads = versions(instance);
    for (const seconds of [0.1, 1.7, 33, 9000]) {
      instance.tick(seconds, HOVER, 1, true);
      expect(snapshot(instance)).toEqual(still);
    }
    expect(versions(instance)).toEqual(uploads);

    const shade = part(instance, OCCLUSION);
    const before = peakAlpha(shade);
    instance.tick(9000, 0, 1, true);
    expect(peakAlpha(shade)).toBeGreaterThan(before);
  });

  it('repeats for a seed and varies only the engine cast between seeds', () => {
    const first = create(1);
    const twin = create(1);
    const other = create(2);
    for (const instance of [first, twin, other]) instance.tick(3.7, HOVER, 1, false);
    expect(snapshot(first)).toEqual(snapshot(twin));
    const colors = (instance: ContactShade, name: string): number[] =>
      Array.from(attribute(part(instance, name), 'color').array);
    expect(colors(first, OCCLUSION)).toEqual(colors(other, OCCLUSION));
    expect(colors(first, ENGINE_CAST)).not.toEqual(colors(other, ENGINE_CAST));
  });
});

describe('contactShade resources', () => {
  it('keeps the same few objects and buffers for its whole life', () => {
    const instance = create();
    const drawables: DeckMesh[] = [];
    instance.group.traverse((object) => {
      if (object instanceof Mesh) drawables.push(object as DeckMesh);
    });
    expect(drawables.length).toBeLessThanOrEqual(4);
    expect(new Set(drawables.map((mesh) => mesh.name))).toEqual(new Set([OCCLUSION, ENGINE_CAST]));

    const identities = (): unknown[] =>
      drawables.flatMap((mesh) => [
        mesh.geometry,
        mesh.material,
        mesh.geometry.getIndex(),
        ...['position', 'normal', 'color'].flatMap((name) => {
          const buffer = attribute(mesh, name);
          return [buffer, buffer.array];
        }),
      ]);
    const before = identities();
    for (let frame = 0; frame < 600; frame += 1) {
      instance.tick(frame / 60, 4 * Math.abs(Math.cos(frame / 90)), 1, frame % 2 === 0);
    }
    const after = identities();
    expect(after.length).toBe(before.length);
    after.forEach((resource, i) => expect(resource).toBe(before[i]));
    expect(instance.group.children).toHaveLength(2);
    for (const mesh of drawables) expect(attribute(mesh, 'position').count).toBeLessThan(1000);
  });

  it('uploads nothing for the occlusion while the altitude is unchanged', () => {
    const instance = create();
    const color = attribute(part(instance, OCCLUSION), 'color');
    instance.tick(0, 1, 1, false);
    const version = color.version;
    for (let frame = 1; frame < 60; frame += 1) instance.tick(frame / 60, 1, frame / 60, false);
    expect(color.version).toBe(version);
    instance.tick(1, 0.9, 1, false);
    expect(color.version).toBe(version + 1);
  });

  it('lies clear of the deck, faces up and stays within its fixed bounds', () => {
    const instance = create();
    const point = new Vector3();
    for (const altitude of [...DESCENT, HOVER, 1.75]) {
      instance.tick(0.5, altitude, 1, false);
      for (const name of [OCCLUSION, ENGINE_CAST]) {
        const mesh = part(instance, name);
        if (!mesh.visible) continue;
        const position = attribute(mesh, 'position');
        const sphere = mesh.geometry.boundingSphere;
        if (sphere === null) throw new Error('missing bounds');
        for (let i = 0; i < position.count; i += 1) {
          point.fromBufferAttribute(position, i);
          expect(point.y).toBeGreaterThan(0.001);
          expect(point.y).toBeLessThan(0.02);
          expect(sphere.distanceToPoint(point)).toBeLessThan(1e-4);
        }
        let lowestNormal = Infinity;
        forEachTriangle(mesh, (a, b, c) => {
          const ux = position.getX(b) - position.getX(a);
          const uz = position.getZ(b) - position.getZ(a);
          const vx = position.getX(c) - position.getX(a);
          const vz = position.getZ(c) - position.getZ(a);
          lowestNormal = Math.min(lowestNormal, uz * vx - ux * vz);
        });
        expect(lowestNormal).toBeGreaterThan(0);
      }
    }
  });

  it('uses depth-safe PBR materials that only attenuate or only emit', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    const glow = part(instance, ENGINE_CAST);
    for (const mesh of [shade, glow]) {
      expect(mesh.material).toBeInstanceOf(MeshPhysicalMaterial);
      expect(mesh.material.transparent).toBe(true);
      expect(mesh.material.vertexColors).toBe(true);
      expect(mesh.material.depthTest).toBe(true);
      expect(mesh.material.depthWrite).toBe(false);
      expect(mesh.material.polygonOffset).toBe(true);
      expect(mesh.material.polygonOffsetFactor).toBeLessThan(0);
      expect(mesh.material.color.getHex()).toBe(0);
      expect(mesh.material.specularIntensity).toBe(0);
      expect(mesh.material.map).toBeNull();
      expect(mesh.castShadow).toBe(false);
      expect(attribute(mesh, 'color').itemSize).toBe(4);
    }
    expect(shade.material.blending).toBe(NormalBlending);
    expect(shade.material.emissive.getHex()).toBe(0);
    expect(glow.material.blending).toBe(AdditiveBlending);
    expect(shade.renderOrder).toBeLessThan(glow.renderOrder);
  });

  it('is transparent to picking', () => {
    const instance = create();
    instance.tick(0, HOVER, 1, false);
    instance.group.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(0.475, 5, 0.64), new Vector3(0, -1, 0));
    expect(ray.intersectObject(instance.group, true)).toHaveLength(0);
  });
});

describe('contactShade robustness', () => {
  it('holds the last usable state when inputs are NaN', () => {
    const instance = create();
    instance.tick(2, HOVER, 0.7, false);
    const before = snapshot(instance);
    instance.tick(NaN, NaN, NaN, false);
    instance.tick(Infinity, NaN, NaN, false);
    expect(snapshot(instance)).toEqual(before);
  });

  it('stays invisible when it has never received a usable input', () => {
    const instance = create();
    instance.tick(NaN, NaN, NaN, false);
    expect(part(instance, OCCLUSION).visible).toBe(false);
    expect(part(instance, ENGINE_CAST).visible).toBe(false);
  });

  it('clamps extremes and keeps every value finite and normalised', () => {
    const instance = create();
    const extremes = [-Infinity, -1e9, -0, 0, 1e-12, 0.6, 4, 1e9, Infinity, NaN];
    for (const seconds of [-5, 0, 1e12, NaN]) {
      for (const altitude of extremes) {
        for (const strength of extremes) {
          instance.tick(seconds, altitude, strength, false);
          for (const name of [OCCLUSION, ENGINE_CAST]) {
            const { opacity } = part(instance, name).material;
            expect(opacity).toBeGreaterThanOrEqual(0);
            expect(opacity).toBeLessThanOrEqual(1);
          }
        }
      }
    }
    for (const name of [OCCLUSION, ENGINE_CAST]) {
      const mesh = part(instance, name);
      expect(Array.from(attribute(mesh, 'position').array).every(Number.isFinite)).toBe(true);
      expect(Array.from(attribute(mesh, 'color').array).every((v) => v >= 0 && v <= 1)).toBe(true);
    }
    instance.tick(0, Infinity, 1, false);
    expect(part(instance, OCCLUSION).visible).toBe(false);
  });

  it('accepts any seed', () => {
    for (const seed of [NaN, Infinity, -Infinity, -4, 0.25, 1e300]) {
      const instance = create(seed);
      instance.tick(1, HOVER, 1, false);
      const colors = Array.from(attribute(part(instance, ENGINE_CAST), 'color').array);
      expect(colors.every(Number.isFinite)).toBe(true);
    }
  });
});

describe('contactShade teardown', () => {
  function countDisposals(instance: ContactShade): () => number {
    let count = 0;
    const listener = (): void => {
      count += 1;
    };
    for (const name of [OCCLUSION, ENGINE_CAST]) {
      const mesh = part(instance, name);
      mesh.geometry.addEventListener('dispose', listener);
      mesh.material.addEventListener('dispose', listener);
    }
    return () => count;
  }

  it('releases each owned resource exactly once', () => {
    const instance = create();
    const disposals = countDisposals(instance);
    instance.tick(0, 1, 1, false);
    instance.dispose();
    instance.dispose();
    expect(disposals()).toBe(4);
    expect(instance.group.children).toHaveLength(0);
  });

  it('leaves the parent, foreign children and other instances alone', () => {
    const instance = create(1);
    const neighbour = create(1);
    const neighbourDisposals = countDisposals(neighbour);
    const deck = new Group();
    deck.add(instance.group, neighbour.group);

    const foreignGeometry = new BoxGeometry();
    const foreignMaterial = new MeshStandardMaterial();
    let foreignDisposals = 0;
    const listener = (): void => {
      foreignDisposals += 1;
    };
    foreignGeometry.addEventListener('dispose', listener);
    foreignMaterial.addEventListener('dispose', listener);
    const foreign = new Mesh(foreignGeometry, foreignMaterial);
    instance.group.add(foreign);

    instance.dispose();
    expect(foreignDisposals).toBe(0);
    expect(neighbourDisposals()).toBe(0);
    expect(instance.group.children).toEqual([foreign]);
    expect(instance.group.parent).toBe(deck);
    neighbour.tick(0, 0, 1, false);
    expect(part(neighbour, OCCLUSION).visible).toBe(true);

    foreignGeometry.dispose();
    foreignMaterial.dispose();
  });

  it('ignores ticks after disposal', () => {
    const instance = create();
    const shade = part(instance, OCCLUSION);
    instance.tick(0, 1, 1, false);
    instance.dispose();
    const { version } = attribute(shade, 'color');
    const { opacity } = shade.material;
    expect(() => instance.tick(1, 0, 0.2, false)).not.toThrow();
    expect(attribute(shade, 'color').version).toBe(version);
    expect(shade.material.opacity).toBe(opacity);
  });
});
