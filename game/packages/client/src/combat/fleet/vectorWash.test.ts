/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { VECTOR_WASH_LIMITS, vectorWash, type VectorWash } from './vectorWash';

const ATTRIBUTES = ['position', 'normal', 'color'] as const;
type AttributeName = (typeof ATTRIBUTES)[number];
type LayerName = 'caustic' | 'dust' | 'streaks' | 'heat';
const GROUND_LAYERS: readonly LayerName[] = ['caustic', 'dust', 'streaks'];

/** The dust mesh holds four equal rings: the standing lip, then three fronts. */
const DUST_RINGS = 4;

function meshes(wash: VectorWash): THREE.Mesh[] {
  return wash.group.children.filter(
    (child): child is THREE.Mesh => child instanceof THREE.Mesh,
  );
}

function layer(wash: VectorWash, name: LayerName): THREE.Mesh {
  const mesh = meshes(wash).find((candidate) => candidate.name === `vector-wash:${name}`);
  if (!mesh) throw new Error(`Missing layer ${name}`);
  return mesh;
}

function attribute(mesh: THREE.Mesh, name: AttributeName): THREE.BufferAttribute {
  const found = mesh.geometry.getAttribute(name);
  if (!(found instanceof THREE.BufferAttribute)) throw new Error(`Missing attribute ${name}`);
  return found;
}

function material(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  if (!(mesh.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error(`${mesh.name} is not a single PBR material`);
  }
  return mesh.material;
}

function snapshot(wash: VectorWash): number[][] {
  return meshes(wash).flatMap((mesh) =>
    ATTRIBUTES.map((name) => Array.from(attribute(mesh, name).array)),
  );
}

function versions(wash: VectorWash): number[] {
  return meshes(wash).flatMap((mesh) => ATTRIBUTES.map((name) => attribute(mesh, name).version));
}

function anyVisible(wash: VectorWash): boolean {
  return meshes(wash).some((mesh) => mesh.visible);
}

function allVisible(wash: VectorWash): boolean {
  return meshes(wash).every((mesh) => mesh.visible);
}

function opacitySum(mesh: THREE.Mesh): number {
  const color = attribute(mesh, 'color');
  let sum = 0;
  for (let i = 0; i < color.count; i += 1) sum += color.getW(i);
  return sum;
}

function opacityPeak(mesh: THREE.Mesh): number {
  const color = attribute(mesh, 'color');
  let peak = 0;
  for (let i = 0; i < color.count; i += 1) peak = Math.max(peak, color.getW(i));
  return peak;
}

interface Extent {
  radius: number;
  x: number;
  z: number;
  bottom: number;
  top: number;
}

function extent(mesh: THREE.Mesh, from = 0, to = Number.POSITIVE_INFINITY): Extent {
  const position = attribute(mesh, 'position');
  const result: Extent = {
    radius: 0,
    x: 0,
    z: 0,
    bottom: Number.POSITIVE_INFINITY,
    top: Number.NEGATIVE_INFINITY,
  };
  for (let i = from; i < Math.min(to, position.count); i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    result.radius = Math.max(result.radius, Math.hypot(x, z));
    result.x = Math.max(result.x, Math.abs(x));
    result.z = Math.max(result.z, Math.abs(z));
    result.bottom = Math.min(result.bottom, y);
    result.top = Math.max(result.top, y);
  }
  return result;
}

function meanRingRadius(wash: VectorWash, ring: number): number {
  const position = attribute(layer(wash, 'dust'), 'position');
  const size = position.count / DUST_RINGS;
  let sum = 0;
  for (let i = ring * size; i < (ring + 1) * size; i += 1) {
    sum += Math.hypot(position.getX(i), position.getZ(i));
  }
  return sum / size;
}

function lipRadius(wash: VectorWash): number {
  const dust = layer(wash, 'dust');
  return extent(dust, 0, attribute(dust, 'position').count / DUST_RINGS).radius;
}

function expectFinite(wash: VectorWash): void {
  for (const values of snapshot(wash)) {
    expect(values.every((value) => Number.isFinite(value))).toBe(true);
  }
}

function expectStrictlyDecreasing(values: readonly number[]): void {
  for (let i = 1; i < values.length; i += 1) {
    expect(values[i] ?? Number.NaN).toBeLessThan(values[i - 1] ?? Number.NaN);
  }
}

function expectStrictlyIncreasing(values: readonly number[]): void {
  expectStrictlyDecreasing([...values].reverse());
}

function sample<T>(
  clearances: readonly number[],
  read: (wash: VectorWash) => T,
  throttle = 1,
  seconds = 1.7,
): T[] {
  const wash = vectorWash(11);
  const values = clearances.map((clearance) => {
    wash.tick(seconds, throttle, clearance, false);
    return read(wash);
  });
  wash.dispose();
  return values;
}

describe('vectorWash: construction', () => {
  it('shows nothing before the first tick', () => {
    const wash = vectorWash(1);
    expect(wash.group).toBeInstanceOf(THREE.Group);
    expect(anyVisible(wash)).toBe(false);
  });

  it('stays within the draw-call budget', () => {
    const wash = vectorWash(1);
    wash.tick(1, 1, 0.5, false);
    expect(meshes(wash)).toHaveLength(4);
    for (const mesh of meshes(wash)) {
      const { side, transparent, forceSinglePass } = material(mesh);
      expect(mesh.geometry.groups).toHaveLength(0);
      // Transparent double-sided materials cost two calls unless told otherwise.
      if (transparent && side === THREE.DoubleSide) expect(forceSinglePass).toBe(true);
    }
  });

  it('uses untextured, translucent PBR materials without a transmission pass', () => {
    const wash = vectorWash(1);
    for (const mesh of meshes(wash)) {
      const pbr = material(mesh);
      expect(pbr.map).toBeNull();
      expect(pbr.vertexColors).toBe(true);
      expect(pbr.transparent).toBe(true);
      expect(pbr.depthWrite).toBe(false);
      expect(pbr).not.toBeInstanceOf(THREE.MeshPhysicalMaterial);
      expect(attribute(mesh, 'color').itemSize).toBe(4);
    }
  });

  it('only references existing vertices', () => {
    const wash = vectorWash(1);
    for (const mesh of meshes(wash)) {
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error('Missing index');
      const count = attribute(mesh, 'position').count;
      expect(index.count % 3).toBe(0);
      expect(Math.max(...Array.from(index.array))).toBe(count - 1);
    }
  });

  it('never intercepts a ray meant for the colony', () => {
    const wash = vectorWash(1);
    wash.tick(1, 1, 0.5, false);
    wash.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.6, 4, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(wash.group, true)).toHaveLength(0);
  });
});

describe('vectorWash: seed', () => {
  it('reproduces the same picture for the same seed', () => {
    const a = vectorWash(42);
    const b = vectorWash(42);
    a.tick(3.3, 0.8, 0.7, false);
    b.tick(3.3, 0.8, 0.7, false);
    expect(snapshot(a)).toEqual(snapshot(b));
  });

  it.each([
    [1, 2],
    [0.1, 0.2],
    [-1, 1],
  ])('distinguishes seeds %d and %d', (first, second) => {
    const a = vectorWash(first);
    const b = vectorWash(second);
    a.tick(3.3, 0.8, 0.7, false);
    b.tick(3.3, 0.8, 0.7, false);
    expect(snapshot(a)).not.toEqual(snapshot(b));
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1e300])(
    'accepts the seed %d',
    (seed) => {
      const wash = vectorWash(seed);
      wash.tick(1, 1, 0.5, false);
      expect(allVisible(wash)).toBe(true);
      expectFinite(wash);
    },
  );
});

describe('vectorWash: envelope', () => {
  it('stays inside the radius, above the pavement and below the keel', () => {
    for (const seed of [0, 7, 1234]) {
      const wash = vectorWash(seed);
      for (const clearance of [0.08, 0.2, 0.6, 1.5, 3, 4.8]) {
        for (let seconds = 0; seconds < 8; seconds += 0.37) {
          wash.tick(seconds, 1, clearance, false);
          for (const mesh of meshes(wash)) {
            const bounds = extent(mesh);
            expect(bounds.radius).toBeLessThanOrEqual(VECTOR_WASH_LIMITS.radius);
            expect(bounds.bottom).toBeGreaterThan(0);
            expect(bounds.top).toBeLessThan(clearance);
          }
        }
      }
    }
  });

  it('keeps every vertex inside the fixed culling sphere', () => {
    const wash = vectorWash(7);
    for (const clearance of [0.08, 1, 4]) {
      wash.tick(2.1, 1, clearance, false);
      for (const mesh of meshes(wash)) {
        const sphere = mesh.geometry.boundingSphere;
        if (!sphere) throw new Error('Missing culling sphere');
        const position = attribute(mesh, 'position');
        const point = new THREE.Vector3();
        let farthest = 0;
        for (let i = 0; i < position.count; i += 1) {
          point.fromBufferAttribute(position, i);
          farthest = Math.max(farthest, point.distanceTo(sphere.center));
        }
        expect(farthest).toBeLessThanOrEqual(sphere.radius);
      }
    }
  });

  it('faces ground relief upwards, so front-side culling never hides it', () => {
    const wash = vectorWash(5);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (const clearance of [0.08, 1, 4]) {
      wash.tick(1.3, 1, clearance, false);
      for (const name of GROUND_LAYERS) {
        const mesh = layer(wash, name);
        const position = attribute(mesh, 'position');
        const index = mesh.geometry.getIndex();
        if (!index) throw new Error('Missing index');
        let lowest = Number.POSITIVE_INFINITY;
        let area = 0;
        for (let i = 0; i < index.count; i += 3) {
          a.fromBufferAttribute(position, index.getX(i));
          b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
          c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
          const up = b.cross(c).y;
          lowest = Math.min(lowest, up);
          area += up;
        }
        // Tapered tips and pool centres are legitimately degenerate.
        expect(lowest).toBeGreaterThan(-1e-7);
        expect(area).toBeGreaterThan(0);
      }
    }
  });

  it('writes unit normals and legal opacities', () => {
    const wash = vectorWash(5);
    for (const clearance of [0.08, 1, 4]) {
      wash.tick(1.3, 1, clearance, false);
      for (const mesh of meshes(wash)) {
        const normal = attribute(mesh, 'normal');
        const color = attribute(mesh, 'color');
        let worst = 0;
        let lowest = 1;
        for (let i = 0; i < normal.count; i += 1) {
          const size = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
          worst = Math.max(worst, Math.abs(size - 1));
          lowest = Math.min(lowest, color.getW(i));
        }
        expect(worst).toBeLessThan(1e-5);
        expect(lowest).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('vectorWash: altitude and throttle', () => {
  const CLIMB = [0.08, 0.3, 0.8, 1.6, 2.6, 3.8, 4.8] as const;

  it('grows the caustic cells and draws them together as the craft climbs', () => {
    expectStrictlyIncreasing(sample(CLIMB, (wash) => extent(layer(wash, 'caustic')).z));
    expectStrictlyDecreasing(sample(CLIMB, (wash) => extent(layer(wash, 'caustic')).x));
  });

  it('pulls the dust lip inwards as the craft climbs', () => {
    expectStrictlyDecreasing(sample(CLIMB, lipRadius));
  });

  it.each(['caustic', 'dust', 'streaks', 'heat'] as const)('quietens %s with height', (name) => {
    expectStrictlyDecreasing(sample(CLIMB, (wash) => opacitySum(layer(wash, name))));
  });

  it('is absent above 5 and returns on the way down', () => {
    const wash = vectorWash(3);
    wash.tick(1, 1, 4.8, false);
    expect(allVisible(wash)).toBe(true);
    wash.tick(1.1, 1, 5.01, false);
    expect(anyVisible(wash)).toBe(false);
    wash.tick(1.2, 1, 50, false);
    expect(anyVisible(wash)).toBe(false);
    wash.tick(1.3, 1, 4.8, false);
    expect(allVisible(wash)).toBe(true);
  });

  it('has already faded when it is removed at the ceiling', () => {
    const [near] = sample([4.95], (wash) => Math.max(...meshes(wash).map(opacityPeak)));
    expect(near ?? 1).toBeLessThan(0.03);
  });

  it('strengthens with throttle without changing the altitude reading', () => {
    const read = (throttle: number) => {
      const wash = vectorWash(9);
      wash.tick(2, throttle, 0.6, false);
      return {
        total: meshes(wash).reduce((sum, mesh) => sum + opacitySum(mesh), 0),
        cell: extent(layer(wash, 'caustic')).z,
        lip: lipRadius(wash),
      };
    };
    const states = [0.15, 0.4, 0.7, 1].map(read);
    expectStrictlyIncreasing(states.map((state) => state.total));
    expect(new Set(states.map((state) => state.cell)).size).toBe(1);
    expect(new Set(states.map((state) => state.lip)).size).toBe(1);
  });

  it('shows nothing with the engines off', () => {
    const wash = vectorWash(3);
    wash.tick(1, 0, 0.08, false);
    expect(anyVisible(wash)).toBe(false);
  });

  it('stays dim: no opaque dust and barely visible hot air', () => {
    const wash = vectorWash(3);
    for (let seconds = 0; seconds < 6; seconds += 0.25) {
      wash.tick(seconds, 1, 0.08, false);
      expect(opacityPeak(layer(wash, 'heat'))).toBeLessThan(0.15);
      for (const name of GROUND_LAYERS) {
        expect(opacityPeak(layer(wash, name))).toBeLessThan(0.7);
      }
    }
    expect(material(layer(wash, 'caustic')).emissiveIntensity).toBeLessThan(0.5);
  });

  it('leans the hot-air shells outwards, towards the nacelles', () => {
    const wash = vectorWash(3);
    wash.tick(1, 1, 1, false);
    const heat = layer(wash, 'heat');
    const position = attribute(heat, 'position');
    const { top } = extent(heat);
    let low = 0;
    let lowCount = 0;
    let high = 0;
    let highCount = 0;
    let left = 0;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      if (x < 0) left += 1;
      if (position.getY(i) < top * 0.25) {
        low += Math.abs(x);
        lowCount += 1;
      } else if (position.getY(i) > top * 0.75) {
        high += Math.abs(x);
        highCount += 1;
      }
    }
    expect(left).toBe(position.count / 2);
    expect(high / highCount).toBeGreaterThan(low / lowCount + 0.1);
  });
});

describe('vectorWash: motion', () => {
  it('rolls a dust front outwards, slowing as it spreads', () => {
    const wash = vectorWash(21);
    // One front lives 3.2 s; ring 1 starts its life at t = 0.
    const radii = [0.4, 0.8, 1.6, 2.4].map((seconds) => {
      wash.tick(seconds, 1, 0.4, false);
      return meanRingRadius(wash, 1);
    });
    expectStrictlyIncreasing(radii);
    const [, early = 0, middle = 0, late = 0] = radii;
    expect(late - middle).toBeLessThan(middle - early);
  });

  it('fades a front out before recycling it', () => {
    const wash = vectorWash(21);
    const dust = layer(wash, 'dust');
    const color = attribute(dust, 'color');
    const size = color.count / DUST_RINGS;
    const peak = (seconds: number): number => {
      wash.tick(seconds, 1, 0.4, false);
      let highest = 0;
      for (let i = size; i < size * 2; i += 1) highest = Math.max(highest, color.getW(i));
      return highest;
    };
    expect(peak(1.2)).toBeGreaterThan(0.2);
    expect(peak(3.19)).toBeLessThan(0.01);
    expect(peak(3.21)).toBeLessThan(0.01);
  });

  it('never pops or flashes between close frames', () => {
    const wash = vectorWash(8);
    const colors = meshes(wash).map((mesh) => attribute(mesh, 'color'));
    wash.tick(0, 1, 0.4, false);
    let previous = colors.map((color) => color.array.slice());
    let largest = 0;
    for (let frame = 1; frame <= 960; frame += 1) {
      wash.tick(frame / 240, 1, 0.4, false);
      colors.forEach((color, layerIndex) => {
        const before = previous[layerIndex];
        for (let i = 3; i < color.array.length; i += 4) {
          const change = Math.abs((color.array[i] ?? 0) - (before?.[i] ?? 0));
          if (change > largest) largest = change;
        }
      });
      previous = colors.map((color) => color.array.slice());
    }
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThan(0.03);
  });

  it('keeps the reflection steady rather than strobing', () => {
    const wash = vectorWash(8);
    const totals: number[] = [];
    for (let seconds = 0; seconds < 10; seconds += 0.05) {
      wash.tick(seconds, 1, 0.4, false);
      totals.push(opacitySum(layer(wash, 'caustic')));
    }
    expect(Math.min(...totals) / Math.max(...totals)).toBeGreaterThan(0.7);
  });

  it.each([5, 30, 60, 144, 240])('reaches the same state at %d frames per second', (rate) => {
    const stepped = vectorWash(4);
    for (let frame = 0; frame < rate * 2; frame += 1) {
      stepped.tick(frame / rate, 0.3 + (0.5 * frame) / (rate * 2), 2, false);
    }
    stepped.tick(2, 0.9, 0.5, false);
    const direct = vectorWash(4);
    direct.tick(2, 0.9, 0.5, false);
    expect(snapshot(stepped)).toEqual(snapshot(direct));
  });

  it('loops without a seam and accepts negative clocks', () => {
    const reference = vectorWash(4);
    reference.tick(1.25, 1, 0.5, false);
    for (const seconds of [97.25, 1.25 + 96 * 1000, -94.75]) {
      const other = vectorWash(4);
      other.tick(seconds, 1, 0.5, false);
      expect(snapshot(other)).toEqual(snapshot(reference));
    }
  });
});

describe('vectorWash: reduced motion', () => {
  it('holds one composition whatever the clock says', () => {
    const reference = vectorWash(6);
    reference.tick(0, 1, 0.5, true);
    expect(allVisible(reference)).toBe(true);
    for (const seconds of [0.9, 17, 4000.5, Number.NaN]) {
      const other = vectorWash(6);
      other.tick(seconds, 1, 0.5, true);
      expect(snapshot(other)).toEqual(snapshot(reference));
    }
  });

  it('uploads nothing while the status is unchanged', () => {
    const wash = vectorWash(6);
    wash.tick(0, 1, 0.5, true);
    const before = versions(wash);
    for (let frame = 1; frame <= 120; frame += 1) wash.tick(frame / 60, 1, 0.5, true);
    expect(versions(wash)).toEqual(before);
  });

  it('still reports altitude and throttle', () => {
    const wash = vectorWash(6);
    wash.tick(0, 1, 0.3, true);
    const lowCell = extent(layer(wash, 'caustic')).z;
    const lowDust = opacitySum(layer(wash, 'dust'));
    wash.tick(0, 1, 2.5, true);
    expect(extent(layer(wash, 'caustic')).z).toBeGreaterThan(lowCell);
    expect(opacitySum(layer(wash, 'dust'))).toBeLessThan(lowDust);
    wash.tick(0, 0, 2.5, true);
    expect(anyVisible(wash)).toBe(false);
  });

  it('resumes the live clock when the preference is lifted', () => {
    const wash = vectorWash(6);
    wash.tick(5, 1, 0.5, true);
    wash.tick(5, 1, 0.5, false);
    const live = vectorWash(6);
    live.tick(5, 1, 0.5, false);
    expect(snapshot(wash)).toEqual(snapshot(live));
  });
});

describe('vectorWash: invalid inputs', () => {
  const INVALID = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY] as const;

  it.each(INVALID)('hides the wash for a throttle or clearance of %d', (value) => {
    const wash = vectorWash(2);
    wash.tick(1, 1, 0.5, false);
    wash.tick(1.1, value, 0.5, false);
    expect(anyVisible(wash)).toBe(false);
    wash.tick(1.2, 1, value, false);
    expect(anyVisible(wash)).toBe(false);
    wash.tick(1.3, 1, 0.5, false);
    expect(allVisible(wash)).toBe(true);
    expectFinite(wash);
  });

  it.each(INVALID)('holds the last valid instant for a clock of %d', (value) => {
    const wash = vectorWash(2);
    wash.tick(1, 1, 0.5, false);
    const held = snapshot(wash);
    wash.tick(value, 1, 0.5, false);
    expect(allVisible(wash)).toBe(true);
    expect(snapshot(wash)).toEqual(held);
  });

  it('clamps out-of-range status values', () => {
    const limit = vectorWash(2);
    limit.tick(1, 1, 0.08, false);
    for (const clearance of [0.01, 0, -3]) {
      const other = vectorWash(2);
      other.tick(1, 9, clearance, false);
      expect(snapshot(other)).toEqual(snapshot(limit));
    }
    limit.tick(1, -1, 0.08, false);
    expect(anyVisible(limit)).toBe(false);
  });

  it('survives extreme clocks', () => {
    const wash = vectorWash(2);
    for (const seconds of [Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE, 1.7e9]) {
      wash.tick(seconds, 1, 0.5, false);
      expectFinite(wash);
    }
  });
});

describe('vectorWash: resources', () => {
  it('reuses every object and buffer for its whole life', () => {
    const wash = vectorWash(12);
    const collect = () =>
      meshes(wash).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.geometry.getIndex(),
        ...ATTRIBUTES.flatMap((name) => [attribute(mesh, name), attribute(mesh, name).array]),
      ]);
    const before = collect();
    for (let frame = 0; frame < 300; frame += 1) {
      wash.tick(frame / 60, (frame % 50) / 49, (frame % 70) / 12, frame % 40 === 0);
    }
    const after = collect();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, index) => item === before[index])).toBe(true);
  });

  it('uploads on change, and neither when idle nor when absent', () => {
    const wash = vectorWash(12);
    wash.tick(1, 1, 0.5, false);
    const first = versions(wash);
    wash.tick(1, 1, 0.5, false);
    expect(versions(wash)).toEqual(first);
    wash.tick(2, 1, 9, false);
    expect(versions(wash)).toEqual(first);
    wash.tick(2, 1, 0.5, false);
    versions(wash).forEach((version, index) => {
      expect(version).toBeGreaterThan(first[index] ?? Number.POSITIVE_INFINITY);
    });
  });

  it('leaves the group transform and visibility to the caller', () => {
    const wash = vectorWash(12);
    wash.group.position.set(3, 4, 5);
    wash.group.visible = false;
    wash.tick(1, 1, 0.5, false);
    expect(wash.group.position.toArray()).toEqual([3, 4, 5]);
    expect(wash.group.visible).toBe(false);
  });

  it('leaves most of a 48 fps frame to the rest of the scene', () => {
    const wash = vectorWash(12);
    for (let frame = 0; frame < 120; frame += 1) wash.tick(frame / 60, 1, 0.5, false);
    const frames = 600;
    const start = performance.now();
    for (let frame = 0; frame < frames; frame += 1) wash.tick(10 + frame / 60, 1, 0.5, false);
    // Deliberately generous: this catches a blow-up, it is not a benchmark.
    expect((performance.now() - start) / frames).toBeLessThan(5);
  });
});

describe('vectorWash: disposal', () => {
  it('disposes each owned resource exactly once', () => {
    const wash = vectorWash(13);
    const geometries = new Set(meshes(wash).map((mesh) => mesh.geometry));
    const materials = new Set(meshes(wash).map(material));
    expect(geometries.size).toBe(4);
    expect(materials.size).toBe(3);
    let released = 0;
    const count = (): void => {
      released += 1;
    };
    geometries.forEach((geometry) => geometry.addEventListener('dispose', count));
    materials.forEach((owned) => owned.addEventListener('dispose', count));

    wash.dispose();
    expect(released).toBe(7);
    wash.dispose();
    expect(released).toBe(7);
    expect(meshes(wash)).toHaveLength(0);
  });

  it('leaves the parent and foreign children alone', () => {
    const wash = vectorWash(13);
    const parent = new THREE.Group();
    const foreign = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    let foreignReleased = 0;
    foreign.geometry.addEventListener('dispose', () => {
      foreignReleased += 1;
    });
    foreign.material.addEventListener('dispose', () => {
      foreignReleased += 1;
    });
    parent.add(wash.group);
    wash.group.add(foreign);

    wash.dispose();
    expect(wash.group.children).toEqual([foreign]);
    expect(wash.group.parent).toBe(parent);
    expect(foreignReleased).toBe(0);
  });

  it('ignores ticks after disposal', () => {
    const wash = vectorWash(13);
    wash.tick(1, 1, 0.5, false);
    const owned = meshes(wash);
    const before = owned.map((mesh) => attribute(mesh, 'position').version);
    wash.dispose();
    expect(() => wash.tick(2, 1, 0.4, false)).not.toThrow();
    expect(owned.map((mesh) => attribute(mesh, 'position').version)).toEqual(before);
    expect(owned.some((mesh) => mesh.visible)).toBe(false);
  });

  it('does not disturb another instance', () => {
    const first = vectorWash(13);
    const second = vectorWash(13);
    first.dispose();
    second.tick(1, 1, 0.5, false);
    expect(allVisible(second)).toBe(true);
    expectFinite(second);
  });
});
