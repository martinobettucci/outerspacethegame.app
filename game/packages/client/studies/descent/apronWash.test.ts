/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import {
  BoxGeometry,
  type BufferAttribute,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Raycaster,
  ShaderLib,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { APRON_WASH_CEILING, type ApronWash, apronWash } from './apronWash';

const RING_NAMES = [0, 1, 2, 3].map((ring) => `apron-wash-ring-${ring}`);
const TENDRIL_COUNT = 36;

const live: ApronWash[] = [];

function create(seed = 7): ApronWash {
  const wash = apronWash(seed);
  live.push(wash);
  return wash;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const wash of live.splice(0)) wash.dispose();
});

function meshesOf(wash: ApronWash): Mesh[] {
  const found: Mesh[] = [];
  wash.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function meshNamed(wash: ApronWash, name: string): Mesh {
  const mesh = meshesOf(wash).find((candidate) => candidate.name === name);
  if (mesh === undefined) throw new Error(`Missing mesh ${name}`);
  return mesh;
}

function gritOf(wash: ApronWash): InstancedMesh {
  const mesh = meshNamed(wash, 'apron-wash-grit');
  if (!(mesh instanceof InstancedMesh)) throw new Error('Grit must be instanced');
  return mesh;
}

function veilsOf(wash: ApronWash): Mesh[] {
  return meshesOf(wash).filter((mesh) => !(mesh instanceof InstancedMesh));
}

function materialOf(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error('Expected PBR material');
  return mesh.material;
}

function attributeOf(mesh: Mesh, name: string): BufferAttribute {
  return mesh.geometry.getAttribute(name) as BufferAttribute;
}

/** Every dynamic buffer: veil attributes, then the grit matrices. */
function dynamicAttributes(wash: ApronWash): BufferAttribute[] {
  const attributes = veilsOf(wash).flatMap((mesh) => [
    attributeOf(mesh, 'position'),
    attributeOf(mesh, 'normal'),
    attributeOf(mesh, 'color'),
  ]);
  attributes.push(gritOf(wash).instanceMatrix);
  return attributes;
}

function snapshot(wash: ApronWash): number[][] {
  return dynamicAttributes(wash).map((attribute) => Array.from(attribute.array));
}

function largestDifference(left: number[][], right: number[][]): number {
  let largest = 0;
  left.forEach((values, buffer) => {
    values.forEach((value, index) => {
      const other = right[buffer]?.[index] ?? Number.NaN;
      const difference = Math.abs(value - other);
      largest = Number.isNaN(difference) ? Number.POSITIVE_INFINITY : Math.max(largest, difference);
    });
  });
  return largest;
}

function everyValueIsFinite(wash: ApronWash): boolean {
  return dynamicAttributes(wash).every((attribute) =>
    Array.from(attribute.array).every((value) => Number.isFinite(value)),
  );
}

function meanRadius(mesh: Mesh): number {
  const position = attributeOf(mesh, 'position');
  let total = 0;
  for (let index = 0; index < position.count; index += 1) {
    total += Math.hypot(position.getX(index), position.getZ(index));
  }
  return total / position.count;
}

function largestAlpha(mesh: Mesh): number {
  const color = attributeOf(mesh, 'color');
  let largest = 0;
  for (let index = 0; index < color.count; index += 1) {
    largest = Math.max(largest, color.getW(index));
  }
  return largest;
}

function gritRadii(wash: ApronWash): number[] {
  const matrices = gritOf(wash).instanceMatrix.array;
  const radii: number[] = [];
  for (let base = 0; base < matrices.length; base += 16) {
    radii.push(Math.hypot(matrices[base + 12] ?? Number.NaN, matrices[base + 14] ?? Number.NaN));
  }
  return radii;
}

/** Reference landing: altitude 3 to 0 and power 1 to 0, eased over four seconds. */
function descend(wash: ApronWash, seconds: number, reduced = false): void {
  const x = Math.min(1, Math.max(0, seconds / 4));
  const eased = x * x * (3 - 2 * x);
  wash.tick(seconds, 3 * (1 - eased), 1 - eased, reduced);
}

function dustOpacity(wash: ApronWash): number {
  return materialOf(meshNamed(wash, 'apron-wash-tendrils')).opacity;
}

describe('apronWash landing sequence', () => {
  it('starts hidden, before any tick', () => {
    const wash = create();
    expect(wash.group).toBeInstanceOf(Group);
    expect(wash.group.visible).toBe(false);
  });

  it.each([
    [0, false],
    [1, false],
    [1.6, true],
    [2, true],
    [2.5, true],
    [3, true],
    [3.5, true],
    [4, false],
  ])('at %s s of the reference descent, visible is %s', (seconds, visible) => {
    const wash = create();
    descend(wash, seconds);
    expect(wash.group.visible).toBe(visible);
  });

  it('builds up on approach, peaks close to the ground and thins at shutdown', () => {
    const wash = create();
    const opacityAt = (seconds: number): number => {
      descend(wash, seconds);
      return dustOpacity(wash);
    };
    const first = opacityAt(1.6);
    const approach = opacityAt(2);
    const peak = opacityAt(2.5);
    const flare = opacityAt(3);
    const shutdown = opacityAt(3.5);

    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(0.1);
    expect(approach).toBeGreaterThan(first);
    expect(peak).toBeGreaterThan(approach);
    expect(peak).toBeGreaterThan(0.6);
    expect(flare).toBeLessThan(peak);
    expect(shutdown).toBeLessThan(flare);
    expect(shutdown).toBeGreaterThan(0);
  });

  it('is absent at and above the ceiling whatever the power', () => {
    const wash = create();
    expect(APRON_WASH_CEILING).toBe(2.1);
    for (const altitude of [2.1, 2.5, 3, 1000]) {
      wash.tick(1, 0.5, 1, false);
      expect(wash.group.visible).toBe(true);
      wash.tick(1, altitude, 1, false);
      expect(wash.group.visible).toBe(false);
    }
    wash.tick(1, 2, 1, false);
    expect(wash.group.visible).toBe(true);
  });

  it('fades without a pop on either side of the visible window', () => {
    const wash = create();
    wash.tick(1, 2.099, 1, false);
    expect(dustOpacity(wash)).toBeLessThan(0.001);
    wash.tick(1, 0, 0.0001, false);
    expect(dustOpacity(wash)).toBeLessThan(0.001);
  });

  it('expands a ring outwards while it decelerates', () => {
    const wash = create();
    const ring = meshNamed(wash, 'apron-wash-ring-0');
    const radii = [0.2, 0.7, 1.2, 1.7, 2.1].map((seconds) => {
      wash.tick(seconds, 0.5, 1, false);
      return meanRadius(ring);
    });
    const gaps = radii.slice(1).map((radius, index) => radius - (radii[index] ?? Number.NaN));
    for (const gap of gaps) expect(gap).toBeGreaterThan(0);
    expect(gaps[0]).toBeGreaterThan(gaps[3] ?? Number.NaN);
  });

  it('shows four separate fronts at the same time', () => {
    const wash = create();
    wash.tick(0.48, 0.5, 1, false);
    const radii = RING_NAMES.map((name) => meanRadius(meshNamed(wash, name)));
    radii.sort((left, right) => left - right);
    expect(radii).toHaveLength(4);
    for (let index = 1; index < radii.length; index += 1) {
      expect((radii[index] ?? 0) - (radii[index - 1] ?? 0)).toBeGreaterThan(0.08);
    }
  });

  it('recycles a ring only while it is transparent', () => {
    const wash = create();
    const ring = meshNamed(wash, 'apron-wash-ring-0');
    for (const seconds of [2.399, 2.4, 2.401]) {
      wash.tick(seconds, 0.5, 1, false);
      expect(largestAlpha(ring)).toBeLessThan(0.001);
    }
    wash.tick(3.4, 0.5, 1, false);
    expect(largestAlpha(ring)).toBeGreaterThan(0.1);
  });

  it('grows tendrils as their ring ages', () => {
    const wash = create();
    const position = attributeOf(meshNamed(wash, 'apron-wash-tendrils'), 'position');
    const verticesPerTendril = position.count / TENDRIL_COUNT;
    // Tendrils are stored ring by ring, so the first one belongs to ring 0.
    const extentAt = (seconds: number): number => {
      wash.tick(seconds, 0.5, 1, false);
      let near = Number.POSITIVE_INFINITY;
      let far = 0;
      for (let index = 0; index < verticesPerTendril; index += 1) {
        const radius = Math.hypot(position.getX(index), position.getZ(index));
        near = Math.min(near, radius);
        far = Math.max(far, radius);
      }
      return far - near;
    };
    const early = extentAt(0.3);
    expect(extentAt(1.44)).toBeGreaterThan(early + 0.1);
  });

  it('drives the grit outwards above the runway', () => {
    const wash = create();
    wash.tick(1, 0.5, 1, false);
    const before = gritRadii(wash);
    wash.tick(1.05, 0.5, 1, false);
    const travel = gritRadii(wash)
      .map((radius, index) => radius - (before[index] ?? Number.NaN))
      // A large inward jump is a grain relaunched from the hull edge.
      .filter((distance) => distance > -0.4);
    expect(travel.length).toBeGreaterThan(100);
    expect(travel.reduce((sum, distance) => sum + distance, 0) / travel.length).toBeGreaterThan(0);

    const matrices = gritOf(wash).instanceMatrix.array;
    for (let base = 0; base < matrices.length; base += 16) {
      expect(matrices[base + 13]).toBeGreaterThan(0);
    }
  });
});

describe('apronWash geometry', () => {
  it.each([1, 7, 90210])('stays valid, grounded and inside its bounds for seed %s', (seed) => {
    const wash = create(seed);
    const point = new Vector3();
    for (const seconds of [0, 0.4, 1.3, 2.5, 3.9, 61.7]) {
      wash.tick(seconds, 0.4, 1, false);
      expect(everyValueIsFinite(wash)).toBe(true);
      for (const mesh of veilsOf(wash)) {
        const position = attributeOf(mesh, 'position');
        const normal = attributeOf(mesh, 'normal');
        const bounds = mesh.geometry.boundingSphere;
        let lowest = Number.POSITIVE_INFINITY;
        let innermost = Number.POSITIVE_INFINITY;
        let normalError = 0;
        let outside = 0;
        for (let index = 0; index < position.count; index += 1) {
          point.fromBufferAttribute(position, index);
          lowest = Math.min(lowest, point.y);
          innermost = Math.min(innermost, Math.hypot(point.x, point.z));
          if (bounds === null || !bounds.containsPoint(point)) outside += 1;
          point.fromBufferAttribute(normal, index);
          normalError = Math.max(normalError, Math.abs(point.length() - 1));
        }
        expect(lowest).toBeGreaterThan(0);
        // The pavement below the hull centre is never covered.
        expect(innermost).toBeGreaterThan(0.3);
        expect(normalError).toBeLessThan(0.001);
        expect(outside).toBe(0);
      }
    }
  });

  it('gives rings real height and an uneven crest instead of a flat disc', () => {
    const wash = create();
    wash.tick(0.48, 0.5, 1, false);
    const ring = meshNamed(wash, 'apron-wash-ring-1');
    const position = attributeOf(ring, 'position');
    const normal = attributeOf(ring, 'normal');
    const crests = new Map<number, number>();
    let highest = 0;
    for (let index = 0; index < position.count; index += 1) {
      const y = position.getY(index);
      const bearing = Math.round(
        Math.atan2(position.getZ(index), position.getX(index)) * (48 / Math.PI),
      );
      crests.set(bearing, Math.max(crests.get(bearing) ?? 0, y));
      if (y > position.getY(highest)) highest = index;
    }
    const heights = [...crests.values()];
    expect(Math.max(...heights)).toBeGreaterThan(0.15);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.05);
    // Outward-facing normals: the top of the crest is lit from above.
    expect(normal.getY(highest)).toBeGreaterThan(0.5);
  });

  it('is deterministic per seed and varies between seeds', () => {
    const first = create(42);
    const twin = create(42);
    const other = create(43);
    for (const wash of [first, twin, other]) wash.tick(1.7, 0.6, 0.8, false);
    expect(largestDifference(snapshot(first), snapshot(twin))).toBe(0);
    expect(largestDifference(snapshot(first), snapshot(other))).toBeGreaterThan(0.01);
  });
});

describe('apronWash rendering budget', () => {
  it('needs at most nine draws and adds no shadow pass', () => {
    const wash = create();
    let draws = 0;
    for (const mesh of meshesOf(wash)) {
      const material = materialOf(mesh);
      const twoPasses =
        material.transparent && material.side === DoubleSide && !material.forceSinglePass;
      draws += twoPasses ? 2 : 1;
      expect(mesh.geometry.groups).toHaveLength(0);
      expect(mesh.castShadow).toBe(false);
    }
    expect(draws).toBe(7);
    expect(draws).toBeLessThanOrEqual(9);
    expect(wash.group.children).toHaveLength(7);
  });

  it('uses texture-free PBR materials with ordinary blending and no glow', () => {
    const wash = create();
    for (const mesh of meshesOf(wash)) {
      const material = materialOf(mesh);
      expect(material.blending).toBe(NormalBlending);
      expect(material.emissive.getHex()).toBe(0);
      expect(material.map).toBeNull();
      expect(material.alphaMap).toBeNull();
      expect(material.normalMap).toBeNull();
    }
    for (const mesh of veilsOf(wash)) expect(materialOf(mesh).depthWrite).toBe(false);
  });

  it('keeps every veil translucent and every albedo below white', () => {
    const wash = create();
    for (const seconds of [0, 0.5, 1.1, 1.9, 2.6]) {
      wash.tick(seconds, 0, 1, false);
      for (const mesh of veilsOf(wash)) {
        expect(materialOf(mesh).opacity).toBeLessThanOrEqual(1);
        expect(largestAlpha(mesh)).toBeLessThanOrEqual(0.341);
        const color = attributeOf(mesh, 'color');
        let brightest = 0;
        for (let index = 0; index < color.count; index += 1) {
          brightest = Math.max(brightest, color.getX(index), color.getY(index), color.getZ(index));
        }
        expect(brightest).toBeLessThan(0.8);
      }
    }
    const gritColors = gritOf(wash).instanceColor;
    expect(gritColors).not.toBeNull();
    expect(Math.max(...Array.from(gritColors?.array ?? [1]))).toBeLessThan(0.8);
  });

  it('finds its soft-edge anchor in the installed Three.js shader', () => {
    const material = materialOf(meshNamed(create(), 'apron-wash-vapor'));
    const shader = { fragmentShader: ShaderLib.physical.fragmentShader };
    material.onBeforeCompile(shader as never, undefined as never);
    expect(shader.fragmentShader).toContain('washView');

    const unknown = { fragmentShader: 'void main() {}' };
    material.onBeforeCompile(unknown as never, undefined as never);
    expect(unknown.fragmentShader).toBe('void main() {}');
  });

  it('keeps the same objects and buffers across a full landing', () => {
    const wash = create();
    const children = [...wash.group.children];
    const materials = meshesOf(wash).map((mesh) => mesh.material);
    const attributes = dynamicAttributes(wash);
    const arrays = attributes.map((attribute) => attribute.array);
    const random = vi.spyOn(Math, 'random');

    for (let frame = 0; frame <= 240; frame += 4) descend(wash, frame / 60);

    expect(random).not.toHaveBeenCalled();
    expect(wash.group.children).toEqual(children);
    meshesOf(wash).forEach((mesh, index) => expect(mesh.material).toBe(materials[index]));
    dynamicAttributes(wash).forEach((attribute, index) => {
      expect(attribute).toBe(attributes[index]);
      expect(attribute.array).toBe(arrays[index]);
    });
  });

  it('writes no buffer on hidden or repeated frames', () => {
    const wash = create();
    const versions = (): number[] => dynamicAttributes(wash).map((attribute) => attribute.version);
    const initial = versions();
    wash.tick(1, 3, 1, false);
    expect(versions()).toEqual(initial);
    wash.tick(1, 1, 1, false);
    const written = versions();
    written.forEach((version, index) => expect(version).toBeGreaterThan(initial[index] ?? 0));
    wash.tick(1, 1, 1, false);
    expect(versions()).toEqual(written);
  });

  it('never intercepts picking', () => {
    const wash = create();
    wash.tick(1, 0.2, 1, false);
    wash.group.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(-10, 0.1, 0), new Vector3(1, 0, 0));
    expect(ray.intersectObject(wash.group, true)).toHaveLength(0);
  });
});

describe('apronWash timing', () => {
  it('depends only on its arguments, not on frame rate or history', () => {
    const slow = create(11);
    const fast = create(11);
    const scrubbed = create(11);
    for (let frame = 0; frame < 25; frame += 1) descend(slow, frame / 10);
    for (let frame = 0; frame < 360; frame += 1) descend(fast, frame / 144);
    for (const seconds of [3.8, 1.9, 0, 3.1]) descend(scrubbed, seconds);
    for (const wash of [slow, fast, scrubbed]) descend(wash, 2.5);

    const expected = snapshot(slow);
    expect(largestDifference(expected, snapshot(fast))).toBe(0);
    expect(largestDifference(expected, snapshot(scrubbed))).toBe(0);
  });

  it('loops seamlessly on long sessions', () => {
    const wash = create();
    wash.tick(0.7, 0.5, 1, false);
    const early = snapshot(wash);
    wash.tick(153.6 + 0.7, 0.5, 1, false);
    expect(largestDifference(early, snapshot(wash))).toBeLessThan(0.0001);
  });
});

describe('apronWash reduced motion', () => {
  it('holds one pose whatever the clock says', () => {
    const wash = create();
    wash.tick(0, 0.5, 1, true);
    const pose = snapshot(wash);
    const versions = dynamicAttributes(wash).map((attribute) => attribute.version);
    for (const seconds of [0.3, 1.9, 77, Number.NaN]) wash.tick(seconds, 0.5, 1, true);
    expect(largestDifference(pose, snapshot(wash))).toBe(0);
    expect(dynamicAttributes(wash).map((attribute) => attribute.version)).toEqual(versions);
  });

  it('changes only opacity during the descent', () => {
    const wash = create();
    descend(wash, 2, true);
    const pose = snapshot(wash);
    const approach = dustOpacity(wash);
    descend(wash, 2.5, true);
    expect(dustOpacity(wash)).toBeGreaterThan(approach);
    expect(largestDifference(pose, snapshot(wash))).toBe(0);
    descend(wash, 4, true);
    expect(wash.group.visible).toBe(false);
  });

  it('shows a readable still and resumes motion when the preference is lifted', () => {
    const wash = create();
    wash.tick(5, 0.5, 1, true);
    expect(wash.group.visible).toBe(true);
    expect(largestAlpha(meshNamed(wash, 'apron-wash-ring-0'))).toBeGreaterThan(0.1);
    const still = snapshot(wash);
    wash.tick(1.5, 0.5, 1, false);
    expect(largestDifference(still, snapshot(wash))).toBeGreaterThan(0.01);
  });
});

describe('apronWash invalid inputs', () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'hides when altitude or power is %s',
    (value) => {
      const wash = create();
      wash.tick(1, 0.5, 1, false);
      wash.tick(1, value, 1, false);
      expect(wash.group.visible).toBe(false);
      wash.tick(1, 0.5, 1, false);
      wash.tick(1, 0.5, value, false);
      expect(wash.group.visible).toBe(false);
    },
  );

  it('clamps altitude below the runway and power outside 0..1', () => {
    const wash = create();
    const reference = create();
    wash.tick(1, -5, 9, false);
    reference.tick(1, 0, 1, false);
    expect(dustOpacity(wash)).toBe(dustOpacity(reference));
    expect(largestDifference(snapshot(wash), snapshot(reference))).toBe(0);
    wash.tick(1, 0, -1, false);
    expect(wash.group.visible).toBe(false);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -12.34, 1e308, -1e308])(
    'stays finite when seconds is %s',
    (seconds) => {
      const wash = create();
      wash.tick(seconds, 0.5, 1, false);
      expect(wash.group.visible).toBe(true);
      expect(everyValueIsFinite(wash)).toBe(true);
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -3, 0.5, 1e20])('accepts seed %s', (seed) => {
    const wash = create(seed);
    wash.tick(1, 0.5, 1, false);
    expect(everyValueIsFinite(wash)).toBe(true);
  });
});

describe('apronWash disposal', () => {
  it('releases each owned resource exactly once', () => {
    const wash = create();
    const meshes = meshesOf(wash);
    const grit = gritOf(wash);
    const geometrySpies = meshes.map((mesh) => vi.spyOn(mesh.geometry, 'dispose'));
    const materialSpies = [...new Set(meshes.map(materialOf))].map((material) =>
      vi.spyOn(material, 'dispose'),
    );
    const instanceSpy = vi.spyOn(grit, 'dispose');

    wash.dispose();
    wash.dispose();

    for (const spy of [...geometrySpies, ...materialSpies]) expect(spy).toHaveBeenCalledTimes(1);
    expect(instanceSpy).toHaveBeenCalledTimes(1);
    expect(wash.group.children).toHaveLength(0);
  });

  it('leaves the host scene and foreign children alone', () => {
    const wash = create();
    const pad = new Group();
    const foreign = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    const geometrySpy = vi.spyOn(foreign.geometry, 'dispose');
    const materialSpy = vi.spyOn(foreign.material, 'dispose');
    pad.add(wash.group);
    wash.group.add(foreign);

    wash.dispose();

    expect(wash.group.parent).toBe(pad);
    expect(wash.group.children).toEqual([foreign]);
    expect(geometrySpy).not.toHaveBeenCalled();
    expect(materialSpy).not.toHaveBeenCalled();
  });

  it('ignores ticks after disposal', () => {
    const wash = create();
    wash.tick(1, 0.5, 1, false);
    wash.dispose();
    expect(() => wash.tick(2, 0.1, 1, false)).not.toThrow();
    expect(wash.group.visible).toBe(false);
  });

  it('does not affect another instance', () => {
    const first = create(1);
    const second = create(1);
    first.dispose();
    second.tick(1, 0.5, 1, false);
    expect(second.group.visible).toBe(true);
    expect(second.group.children).toHaveLength(7);
  });
});
