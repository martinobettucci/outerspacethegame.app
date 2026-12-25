/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  TRIAGE_CASE_CYCLE_SECONDS,
  triageCase,
  type TriageCase,
  type TriageCaseVariant,
} from './triageCase';

const VARIANTS = [1, 2, 3] as const;
const STATIONS: Record<TriageCaseVariant, readonly number[]> = {
  1: [-0.225, 0.2575],
  2: [-0.2, 0.2],
  3: [-0.3, 0, 0.3],
};
const PARK_X = -0.4;
const CYCLE = TRIAGE_CASE_CYCLE_SECONDS;

/** Time inside station `index`: 0 is arrival at its slot, 1 the end of it. */
function atStation(variant: TriageCaseVariant, index: number, progress: number): number {
  const count = STATIONS[variant].length;
  return CYCLE * (0.1 + (0.64 / count) * (index + progress));
}

function meshes(prop: TriageCase): Mesh[] {
  const found: Mesh[] = [];
  prop.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function mesh(prop: TriageCase, name: string): Mesh {
  const found = prop.group.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`missing mesh ${name}`);
  return found;
}

function pool(prop: TriageCase, name: string): InstancedMesh {
  const found = prop.group.getObjectByName(name);
  if (!(found instanceof InstancedMesh)) throw new Error(`missing pool ${name}`);
  return found;
}

function matrixAt(prop: TriageCase, name: string, index: number): Matrix4 {
  const matrix = new Matrix4();
  pool(prop, name).getMatrixAt(index, matrix);
  return matrix;
}

function positionAt(prop: TriageCase, name: string, index: number): Vector3 {
  return new Vector3().setFromMatrixPosition(matrixAt(prop, name, index));
}

/** Rotation about local Z, for the parts that swing in the XY plane. */
function swingAt(prop: TriageCase, name: string, index: number): number {
  const e = matrixAt(prop, name, index).elements;
  return Math.atan2(e[1] ?? Number.NaN, e[5] ?? Number.NaN);
}

function fluidHeight(prop: TriageCase, index: number): number {
  return new Vector3().setFromMatrixScale(matrixAt(prop, 'fluid', index)).y;
}

/** Complete animated state. Adding 0 folds -0 into 0. */
function snapshot(prop: TriageCase): number[] {
  const values: number[] = [];
  for (const item of meshes(prop)) {
    values.push(...item.position.toArray(), ...item.quaternion.toArray());
    if (item instanceof InstancedMesh) values.push(...Array.from(item.instanceMatrix.array));
  }
  return values.map((value) => value + 0);
}

/** Exact bounds from every vertex of every instance, independent of cached bounds. */
function measure(prop: TriageCase): Box3 {
  prop.group.updateMatrixWorld(true);
  const bounds = new Box3();
  const point = new Vector3();
  const matrix = new Matrix4();
  for (const item of meshes(prop)) {
    const position = item.geometry.getAttribute('position');
    const count = item instanceof InstancedMesh ? item.count : 1;
    for (let instance = 0; instance < count; instance += 1) {
      matrix.copy(item.matrixWorld);
      if (item instanceof InstancedMesh) {
        const local = new Matrix4();
        item.getMatrixAt(instance, local);
        matrix.multiply(local);
      }
      for (let i = 0; i < position.count; i += 1) {
        bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
      }
    }
  }
  return bounds;
}

describe.each(VARIANTS)('triageCase variant %i: construction', (variant) => {
  it('stays inside the envelope and on the ground in extreme poses', () => {
    const prop = triageCase(11, variant);
    const times = [0, atStation(variant, 0, 0.7), atStation(variant, 1, 0.2), CYCLE * 0.8, CYCLE * 0.94];
    for (const fill of [0, 1]) {
      for (const time of times) {
        prop.tick(time, fill, 1, false);
        const { min, max } = measure(prop);
        expect(min.x).toBeGreaterThanOrEqual(-0.58);
        expect(max.x).toBeLessThanOrEqual(0.58);
        expect(min.z).toBeGreaterThanOrEqual(-0.47);
        expect(max.z).toBeLessThanOrEqual(0.47);
        expect(max.y).toBeLessThanOrEqual(1.29);
        expect(min.y).toBeCloseTo(0, 5);
      }
    }
    prop.dispose();
  });

  it('respects the draw call and triangle budgets', () => {
    const prop = triageCase(1, variant);
    const all = meshes(prop);
    const shadowDraws = all.filter((item) => item.castShadow).length;
    expect(all.every((item) => !Array.isArray(item.material))).toBe(true);
    expect(all.length + shadowDraws).toBeLessThanOrEqual(18);
    const triangles = all.reduce((sum, item) => {
      const vertices = item.geometry.index?.count ?? item.geometry.getAttribute('position').count;
      return sum + (vertices / 3) * (item instanceof InstancedMesh ? item.count : 1);
    }, 0);
    expect(triangles).toBeLessThan(60_000);
    prop.dispose();
  });

  it('uses plausible, texture-free PBR materials without emission or transmission', () => {
    const prop = triageCase(1, variant);
    for (const item of meshes(prop)) {
      const material = item.material;
      if (!(material instanceof MeshStandardMaterial)) throw new Error('expected a PBR material');
      expect(material.type).toBe('MeshStandardMaterial');
      expect(material.emissive.getHex()).toBe(0);
      expect(material.map).toBeNull();
      expect(material.roughness).toBeGreaterThan(0.05);
      expect(material.roughness).toBeLessThan(1);
      const colors = item.geometry.getAttribute('color').array;
      let low = Infinity;
      let high = -Infinity;
      for (const value of colors) {
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
      expect(low).toBeGreaterThan(0);
      expect(high).toBeLessThan(0.9);
    }
    prop.dispose();
  });

  it('contains only finite vertex data', () => {
    const prop = triageCase(5, variant);
    for (const item of meshes(prop)) {
      for (const attribute of ['position', 'normal', 'color']) {
        expect(item.geometry.getAttribute(attribute).array.every(Number.isFinite)).toBe(true);
      }
    }
    prop.dispose();
  });

  it('is deterministic for a seed and varies between seeds', () => {
    const first = triageCase(42, variant);
    const second = triageCase(42, variant);
    const other = triageCase(43, variant);
    const bytes = (prop: TriageCase, attribute: string) =>
      Array.from(mesh(prop, 'shell').geometry.getAttribute(attribute).array);
    expect(bytes(second, 'position')).toEqual(bytes(first, 'position'));
    expect(bytes(second, 'color')).toEqual(bytes(first, 'color'));
    expect(bytes(other, 'color')).not.toEqual(bytes(first, 'color'));
    for (const prop of [first, second]) prop.tick(4, 0.4, 0.8, false);
    expect(snapshot(second)).toEqual(snapshot(first));
    for (const prop of [first, second, other]) prop.dispose();
  });
});

describe('triageCase silhouettes', () => {
  it('gives each variant its own rim, lid height and mechanism', () => {
    const props = VARIANTS.map((variant) => triageCase(3, variant));
    const lidTops = props.map((prop) => {
      const geometry = mesh(prop, 'shell').geometry;
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? Number.NaN;
    });
    const [low, middle, tall] = lidTops as [number, number, number];
    expect(middle - low).toBeGreaterThan(0.05);
    expect(tall - middle).toBeGreaterThan(0.05);
    const [bandages, injectors, cartridges] = props as [TriageCase, TriageCase, TriageCase];
    expect(pool(bandages, 'rolls').count).toBe(3);
    expect(pool(bandages, 'fluid').count).toBe(4);
    expect(pool(injectors, 'plungers').count).toBe(2);
    expect(pool(cartridges, 'pistons').count).toBe(3);
    for (const prop of props) prop.dispose();
  });
});

describe.each(VARIANTS)('triageCase variant %i: self-test sequence', (variant) => {
  const stations = STATIONS[variant];

  it('starts parked, open and unflagged', () => {
    const prop = triageCase(1, variant);
    prop.tick(0, 1, 1, false);
    expect(mesh(prop, 'carriage').position.x).toBeCloseTo(PARK_X, 6);
    expect(mesh(prop, 'probe').position.y).toBeCloseTo(0, 6);
    expect(Math.abs(swingAt(prop, 'clamps', 0))).toBeCloseTo(0.32, 5);
    stations.forEach((_, i) => expect(swingAt(prop, 'flags', i)).toBeCloseTo(0, 6));
    prop.dispose();
  });

  it('grips before travelling', () => {
    const prop = triageCase(1, variant);
    prop.tick(CYCLE * 0.1, 1, 1, false);
    for (let i = 0; i < pool(prop, 'clamps').count; i += 1) {
      expect(swingAt(prop, 'clamps', i)).toBeCloseTo(0, 5);
    }
    expect(mesh(prop, 'carriage').position.x).toBeCloseTo(PARK_X, 5);
    prop.dispose();
  });

  it('keeps the probe up while travelling, then probes every station in order', () => {
    const prop = triageCase(1, variant);
    stations.forEach((station, index) => {
      prop.tick(atStation(variant, index, 0.25), 1, 1, false);
      expect(mesh(prop, 'probe').position.y).toBeCloseTo(0, 6);

      prop.tick(atStation(variant, index, 0.7), 1, 1, false);
      expect(mesh(prop, 'carriage').position.x).toBeCloseTo(station, 5);
      expect(mesh(prop, 'probe').position.y).toBeCloseTo(-0.04, 6);

      prop.tick(atStation(variant, index, 0.9), 1, 1, false);
      stations.forEach((_, flag) => {
        expect(swingAt(prop, 'flags', flag)).toBeCloseTo(flag <= index ? Math.PI / 2 : 0, 5);
      });
    });
    prop.dispose();
  });

  it('returns home with its results, then releases', () => {
    const prop = triageCase(1, variant);
    prop.tick(CYCLE * 0.88, 1, 1, false);
    expect(mesh(prop, 'carriage').position.x).toBeCloseTo(PARK_X, 5);
    expect(swingAt(prop, 'clamps', 0)).toBeCloseTo(0, 5);
    expect(swingAt(prop, 'flags', 0)).toBeCloseTo(Math.PI / 2, 5);
    prop.tick(CYCLE * 0.99999, 1, 1, false);
    expect(Math.abs(swingAt(prop, 'clamps', 0))).toBeCloseTo(0.32, 4);
    expect(swingAt(prop, 'flags', 0)).toBeCloseTo(0, 4);
    prop.dispose();
  });

  it('couples the lead screw to the carriage', () => {
    const prop = triageCase(1, variant);
    for (const time of [2, 3.5, 5, 7.25, 9.6]) {
      prop.tick(time, 1, 1, false);
      const travel = mesh(prop, 'carriage').position.x - PARK_X;
      expect(mesh(prop, 'screw').rotation.x).toBeCloseTo((-travel / 0.16) * Math.PI * 2, 6);
    }
    prop.dispose();
  });

  it('moves continuously through the loop, even at partial engagement', () => {
    for (const activity of [0.08, 1]) {
      const prop = triageCase(1, variant);
      prop.tick(0, 0.5, activity, false);
      let carriage = mesh(prop, 'carriage').position.x;
      let probe = mesh(prop, 'probe').position.y;
      let largestTravel = 0;
      let largestDip = 0;
      for (let frame = 1; frame <= CYCLE * 120 + 120; frame += 1) {
        prop.tick(frame / 120, 0.5, activity, false);
        const nextCarriage = mesh(prop, 'carriage').position.x;
        const nextProbe = mesh(prop, 'probe').position.y;
        largestTravel = Math.max(largestTravel, Math.abs(nextCarriage - carriage));
        largestDip = Math.max(largestDip, Math.abs(nextProbe - probe));
        carriage = nextCarriage;
        probe = nextProbe;
      }
      expect(largestTravel).toBeGreaterThan(0);
      expect(largestTravel).toBeLessThan(0.01);
      expect(largestDip).toBeLessThan(0.005);
      prop.dispose();
    }
  });

  it('is a pure function of its inputs: seeks do not depend on history', () => {
    const played = triageCase(9, variant);
    const sought = triageCase(9, variant);
    for (let frame = 0; frame <= 300; frame += 1) played.tick(frame / 60, 0.6, 0.7, false);
    sought.tick(11, 0.1, 1, false);
    sought.tick(-3, 1, 0.2, true);
    sought.tick(5, 0.6, 0.7, false);
    expect(snapshot(sought)).toEqual(snapshot(played));
    played.dispose();
    sought.dispose();
  });

  it('repeats every cycle, including for negative time', () => {
    const prop = triageCase(9, variant);
    prop.tick(4.5, 0.6, 0.7, false);
    const expected = snapshot(prop);
    for (const cycles of [-2, 1, 1000]) {
      prop.tick(4.5 + CYCLE * cycles, 0.6, 0.7, false);
      snapshot(prop).forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? Number.NaN, 5));
    }
    prop.dispose();
  });

  it('scales the probe stroke with activity and parks at zero', () => {
    const prop = triageCase(1, variant);
    const dwell = atStation(variant, 0, 0.7);
    const strokes = [0, 0.1, 0.4, 1].map((activity) => {
      prop.tick(dwell, 1, activity, false);
      return -mesh(prop, 'probe').position.y;
    });
    expect(strokes[0]).toBeCloseTo(0, 8);
    for (let i = 1; i < strokes.length; i += 1) {
      expect(strokes[i]).toBeGreaterThan(strokes[i - 1] ?? Infinity);
    }
    prop.tick(dwell, 1, 0, false);
    expect(mesh(prop, 'carriage').position.x).toBeCloseTo(PARK_X, 8);
    prop.dispose();
  });
});

describe('triageCase stock level', () => {
  it.each(VARIANTS)('raises every liquid column of variant %i and turns the stock gauge', (variant) => {
    const prop = triageCase(17, variant);
    const count = pool(prop, 'fluid').count;
    let previous = Array.from({ length: count }, () => 0);
    let needle = Infinity;
    for (const fill of [0, 0.25, 0.5, 0.75, 1]) {
      prop.tick(0, fill, 0, false);
      const heights = previous.map((_, i) => fluidHeight(prop, i));
      heights.forEach((height, i) => expect(height).toBeGreaterThan(previous[i] ?? Infinity));
      const e = matrixAt(prop, 'needles', 0).elements;
      const angle = Math.atan2(e[1] ?? Number.NaN, e[0] ?? Number.NaN);
      expect(angle).toBeLessThan(needle);
      needle = angle;
      previous = heights;
    }
    prop.dispose();
  });

  it('shrinks bandage rolls by cross-section area', () => {
    const prop = triageCase(1, 1);
    const area = (fill: number) => {
      prop.tick(0, fill, 0, false);
      return new Vector3().setFromMatrixScale(matrixAt(prop, 'rolls', 0)).x ** 2;
    };
    const empty = area(0);
    const half = area(0.5);
    const full = area(1);
    expect(Math.sqrt(full)).toBeCloseTo(0.105, 5);
    expect(half - empty).toBeCloseTo((full - empty) / 2, 6);
    prop.dispose();
  });

  it('keeps each injector piston on its liquid', () => {
    const prop = triageCase(23, 2);
    for (const fill of [0, 0.3, 0.8, 1]) {
      prop.tick(0, fill, 0, false);
      for (let i = 0; i < 2; i += 1) {
        const surface = positionAt(prop, 'fluid', i).y + fluidHeight(prop, i);
        expect(positionAt(prop, 'plungers', i).y).toBeCloseTo(surface, 5);
      }
    }
    prop.dispose();
  });
});

describe('triageCase loadout checks', () => {
  it('tugs the bandage rolls while probing their bay only', () => {
    const prop = triageCase(1, 1);
    prop.tick(atStation(1, 0, 0.7), 1, 1, false);
    expect(swingAt(prop, 'rolls', 0)).toBeCloseTo(-0.7, 5);
    prop.tick(atStation(1, 1, 0.7), 1, 1, false);
    expect(swingAt(prop, 'rolls', 0)).toBeCloseTo(0, 5);
    prop.dispose();
  });

  it('turns only the plunger of the probed injector', () => {
    const prop = triageCase(1, 2);
    prop.tick(atStation(2, 1, 0.7), 1, 1, false);
    const cosine = (index: number) => matrixAt(prop, 'plungers', index).elements[0];
    expect(cosine(0)).toBeCloseTo(1, 5);
    expect(cosine(1)).toBeCloseTo(0, 5);
    prop.dispose();
  });

  it('presses only the piston of the probed cartridge and primes the pumps', () => {
    const prop = triageCase(1, 3);
    prop.tick(0, 1, 1, false);
    const rest = positionAt(prop, 'pistons', 0).y;
    const rotor = matrixAt(prop, 'rotors', 0).elements.slice();
    for (let active = 0; active < 3; active += 1) {
      prop.tick(atStation(3, active, 0.7), 1, 1, false);
      for (let i = 0; i < 3; i += 1) {
        expect(rest - positionAt(prop, 'pistons', i).y).toBeCloseTo(i === active ? 0.045 : 0, 5);
      }
    }
    prop.tick(atStation(3, 0, 0.7), 1, 1, false);
    expect(matrixAt(prop, 'rotors', 0).elements).not.toEqual(rotor);
    prop.dispose();
  });
});

describe.each(VARIANTS)('triageCase variant %i: reduced motion and safety', (variant) => {
  it('holds one parked pose whatever the time', () => {
    const prop = triageCase(1, variant);
    prop.tick(0, 0.5, 0.8, true);
    const still = snapshot(prop);
    for (const time of [0.4, 3, 7.7, 1e6, -5, Number.NaN]) {
      prop.tick(time, 0.5, 0.8, true);
      expect(snapshot(prop)).toEqual(still);
    }
    expect(mesh(prop, 'carriage').position.x).toBeCloseTo(PARK_X, 8);
    expect(mesh(prop, 'probe').position.y).toBeCloseTo(0, 8);
    prop.dispose();
  });

  it('still reports fill and activity in reduced motion', () => {
    const prop = triageCase(1, variant);
    prop.tick(0, 0.5, 0.8, true);
    const base = snapshot(prop);
    prop.tick(0, 0.2, 0.8, true);
    expect(snapshot(prop)).not.toEqual(base);
    prop.tick(0, 0.5, 0.3, true);
    expect(snapshot(prop)).not.toEqual(base);
    prop.dispose();
  });

  it('sanitises invalid inputs', () => {
    const prop = triageCase(1, variant);
    const poseOf = (seconds: number, fill: number, activity: number) => {
      prop.tick(seconds, fill, activity, false);
      return snapshot(prop);
    };
    const empty = poseOf(0, 0, 0);
    expect(empty.every(Number.isFinite)).toBe(true);
    expect(poseOf(Number.NaN, Number.NaN, Number.NaN)).toEqual(empty);
    expect(poseOf(3, -4, -1)).toEqual(empty);
    const full = poseOf(0, 1, 1);
    expect(poseOf(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, 9)).toEqual(full);
    expect(poseOf(Number.NEGATIVE_INFINITY, 2, 1)).toEqual(full);
    prop.dispose();
  });

  it('accepts any seed', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -7, 0.25, 1e18]) {
      const prop = triageCase(seed, variant);
      expect(snapshot(prop).every(Number.isFinite)).toBe(true);
      prop.dispose();
    }
  });

  it('reuses every resource while ticking and skips uploads for an unchanged pose', () => {
    const prop = triageCase(1, variant);
    const before = meshes(prop);
    const geometries = before.map((item) => item.geometry);
    const materials = before.map((item) => item.material);
    const buffers = before.map((item) =>
      item instanceof InstancedMesh ? item.instanceMatrix.array : null,
    );
    for (let frame = 0; frame < 1000; frame += 1) {
      prop.tick(frame / 37, (frame % 11) / 10, (frame % 7) / 6, frame % 13 === 0);
    }
    const after = meshes(prop);
    expect(after.length).toBe(before.length);
    after.forEach((item, i) => {
      expect(item).toBe(before[i]);
      expect(item.geometry).toBe(geometries[i]);
      expect(item.material).toBe(materials[i]);
      expect(item instanceof InstancedMesh ? item.instanceMatrix.array : null).toBe(buffers[i]);
    });

    prop.tick(1, 0.5, 0.5, true);
    const version = pool(prop, 'fluid').instanceMatrix.version;
    prop.tick(2, 0.5, 0.5, true);
    expect(pool(prop, 'fluid').instanceMatrix.version).toBe(version);
    prop.dispose();
  });
});

describe.each(VARIANTS)('triageCase variant %i: disposal', (variant) => {
  it('releases each owned resource exactly once', () => {
    const prop = triageCase(1, variant);
    const released = vi.fn();
    const all = meshes(prop);
    const geometries = new Set(all.map((item) => item.geometry));
    const materials = new Set(all.flatMap((item) => item.material));
    const pools = all.filter((item): item is InstancedMesh => item instanceof InstancedMesh);
    for (const geometry of geometries) geometry.addEventListener('dispose', released);
    for (const material of materials) material.addEventListener('dispose', released);
    for (const item of pools) item.addEventListener('dispose', released);
    prop.dispose();
    prop.dispose();
    expect(released).toHaveBeenCalledTimes(geometries.size + materials.size + pools.length);
  });

  it('leaves host objects alone and ignores later ticks', () => {
    const prop = triageCase(1, variant);
    const parent = new Group();
    const guest = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const guestReleased = vi.fn();
    guest.geometry.addEventListener('dispose', guestReleased);
    guest.material.addEventListener('dispose', guestReleased);
    parent.add(prop.group);
    prop.group.add(guest);
    const carriage = mesh(prop, 'carriage');

    prop.dispose();
    expect(prop.group.parent).toBe(parent);
    expect(prop.group.children).toEqual([guest]);
    expect(guestReleased).not.toHaveBeenCalled();

    const parked = carriage.position.x;
    expect(() => prop.tick(5, 0.5, 1, false)).not.toThrow();
    expect(carriage.position.x).toBe(parked);
    guest.geometry.dispose();
    guest.material.dispose();
  });

  it('does not affect another instance', () => {
    const first = triageCase(1, variant);
    const second = triageCase(1, variant);
    const released = vi.fn();
    for (const item of meshes(second)) item.geometry.addEventListener('dispose', released);
    first.dispose();
    expect(released).not.toHaveBeenCalled();
    second.tick(atStation(variant, 0, 0.7), 1, 1, false);
    expect(mesh(second, 'probe').position.y).toBeCloseTo(-0.04, 6);
    second.dispose();
  });
});

describe('triageCase runtime guards', () => {
  it('falls back to variant 1 when an untyped caller passes an unknown variant', () => {
    const prop = triageCase(1, 7 as TriageCaseVariant);
    expect(prop.group.name).toBe('triageCase:1');
    prop.dispose();
  });
});
