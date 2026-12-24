/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import {
  Box3,
  BufferGeometry,
  Camera,
  Color,
  DataTexture,
  Group,
  InstancedMesh,
  Light,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Texture,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeServiceTrack } from './serviceTrack.js';
import type { ServiceTrack, ServiceTrackState } from './serviceTrack.js';

const STATES: readonly ServiceTrackState[] = ['available', 'packing', 'sealed', 'lost'];
const MOVERS = [
  'axle-roller-rear',
  'axle-idler-rear',
  'axle-centre',
  'axle-idler-front',
  'axle-roller-front',
  'chock-pivot-front',
  'chock-pivot-rear',
  'inspection-slide',
  'inspection-head',
] as const;
const GEAR_TRAIN = [
  { name: 'axle-roller-rear', teeth: 20 },
  { name: 'axle-idler-rear', teeth: 10 },
  { name: 'axle-centre', teeth: 20 },
  { name: 'axle-idler-front', teeth: 10 },
  { name: 'axle-roller-front', teeth: 20 },
] as const;
const GEAR_MODULE = 0.0085;
const TAU = Math.PI * 2;

const live: ServiceTrack[] = [];

function make(span = 1, seed = 7): ServiceTrack {
  const track = makeServiceTrack(span, seed);
  live.push(track);
  return track;
}

afterEach(() => {
  for (const track of live.splice(0)) track.dispose();
});

function node(track: ServiceTrack, name: string): Object3D {
  const found = track.root.getObjectByName(name);
  if (!found) throw new Error(`Missing node ${name}`);
  return found;
}

function meshes(track: ServiceTrack): Mesh[] {
  const found: Mesh[] = [];
  track.root.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function meshNamed(track: ServiceTrack, name: string): Mesh {
  const found = node(track, name);
  if (!(found instanceof Mesh)) throw new Error(`${name} is not a mesh`);
  return found;
}

function lamps(track: ServiceTrack): InstancedMesh {
  const found = node(track, 'test-lamps');
  if (!(found instanceof InstancedMesh)) throw new Error('Lamps must be instanced');
  return found;
}

function materialsOf(mesh: Mesh): Material[] {
  const material: Material | Material[] = mesh.material;
  return Array.isArray(material) ? material : [material];
}

function triangles(mesh: Mesh): number {
  const geometry: BufferGeometry = mesh.geometry;
  const count = geometry.index?.count ?? geometry.getAttribute('position').count;
  return (count / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
}

function brightness(track: ServiceTrack): number[] {
  const mesh = lamps(track);
  const colour = new Color();
  return Array.from({ length: mesh.count }, (_, index) => {
    mesh.getColorAt(index, colour);
    return colour.r + colour.g + colour.b;
  });
}

/** Lit lamps on the +Z side, read from left to right. */
function lampPattern(track: ServiceTrack): string {
  return brightness(track)
    .slice(0, 8)
    .map((value) => (value > 0.3 ? '1' : '0'))
    .join('');
}

/** Everything `animate` can influence, as plain numbers. */
function snapshot(track: ServiceTrack): number[] {
  track.root.updateMatrixWorld(true);
  const values: number[] = [];
  track.root.traverse((object) => {
    values.push(object.visible ? 1 : 0, ...object.matrixWorld.elements);
  });
  for (const mesh of meshes(track)) {
    for (const material of materialsOf(mesh)) {
      values.push(material.opacity);
      if (material instanceof MeshStandardMaterial) values.push(material.emissiveIntensity);
    }
  }
  const colours = lamps(track).instanceColor;
  if (colours) values.push(...Array.from(colours.array));
  return values;
}

function mechanics(track: ServiceTrack): number[] {
  track.root.updateMatrixWorld(true);
  return MOVERS.flatMap((name) => [...node(track, name).matrixWorld.elements]);
}

function largestDifference(left: readonly number[], right: readonly number[]): number {
  expect(left.length).toBe(right.length);
  return left.reduce(
    (worst, value, index) => Math.max(worst, Math.abs(value - (right[index] ?? Number.NaN))),
    0,
  );
}

function eachVertex(track: ServiceTrack, visit: (point: Vector3, mesh: Mesh) => void): void {
  track.root.updateMatrixWorld(true);
  const point = new Vector3();
  const instance = new Matrix4();
  const world = new Matrix4();
  for (const mesh of meshes(track)) {
    const geometry: BufferGeometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      world.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, instance);
        world.multiply(instance);
      }
      for (let index = 0; index < position.count; index += 1) {
        point.fromBufferAttribute(position, index).applyMatrix4(world);
        visit(point, mesh);
      }
    }
  }
}

function worldBounds(track: ServiceTrack): Box3 {
  const bounds = new Box3();
  eachVertex(track, (point) => bounds.expandByPoint(point));
  return bounds;
}

describe('construction', () => {
  it('returns an identity root and leaves placement to the caller', () => {
    const { root } = make(3);
    expect(root).toBeInstanceOf(Group);
    expect(root.parent).toBeNull();
    expect(root.position.toArray()).toEqual([0, 0, 0]);
    expect(root.scale.toArray()).toEqual([1, 1, 1]);
    expect(root.quaternion.toArray()).toEqual([0, 0, 0, 1]);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, 1e-9, 1e9])(
    'rejects the unusable span %s',
    (span) => {
      expect(() => makeServiceTrack(span, 1)).toThrow(RangeError);
    },
  );

  it.each([0, -4, 0.25, 2 ** 40, Number.NaN, Number.NEGATIVE_INFINITY])(
    'accepts the seed %s',
    (seed) => {
      const track = make(1, seed);
      expect(snapshot(track).every(Number.isFinite)).toBe(true);
    },
  );

  it('adds no light and no camera', () => {
    make().root.traverse((object) => {
      expect(object).not.toBeInstanceOf(Light);
      expect(object).not.toBeInstanceOf(Camera);
    });
  });

  it('uses generated textures only', () => {
    const textures = new Set<Texture>();
    for (const mesh of meshes(make())) {
      for (const material of materialsOf(mesh)) {
        for (const value of Object.values(material)) {
          if (value instanceof Texture) textures.add(value);
        }
      }
    }
    expect(textures.size).toBe(1);
    for (const texture of textures) expect(texture).toBeInstanceOf(DataTexture);
  });

  it('uses physically based materials for every opaque surface', () => {
    const unlit = new Set(['test-lamps', 'inspection-beam']);
    for (const mesh of meshes(make())) {
      for (const material of materialsOf(mesh)) {
        if (unlit.has(mesh.name)) expect(material).toBeInstanceOf(MeshBasicMaterial);
        else expect(material).toBeInstanceOf(MeshStandardMaterial);
      }
    }
  });
});

describe('render budget', () => {
  it('stays within 35 draw calls and 24000 triangles', () => {
    const all = meshes(make());
    const calls = all.reduce((sum, mesh) => sum + materialsOf(mesh).length, 0);
    const total = all.reduce((sum, mesh) => sum + triangles(mesh), 0);
    expect(calls).toBeLessThanOrEqual(35);
    expect(total).toBeLessThanOrEqual(24000);
    expect(total).toBeGreaterThan(8000);
  });

  it('shares geometry between identical moving parts', () => {
    const track = make();
    const geometry = (name: string): BufferGeometry => meshNamed(track, name).geometry;
    expect(geometry('axle-roller-rear-gear')).toBe(geometry('axle-roller-front-gear'));
    expect(geometry('axle-roller-rear-gear')).toBe(geometry('axle-centre-gear'));
    expect(geometry('axle-idler-rear-gear')).toBe(geometry('axle-idler-front-gear'));
    expect(geometry('axle-roller-rear-roller')).toBe(geometry('axle-roller-front-roller'));
    expect(geometry('chock-front')).toBe(geometry('chock-rear'));
  });

  it('allocates no scene object while animating', () => {
    const track = make();
    const count = (): number => {
      let total = 0;
      track.root.traverse(() => {
        total += 1;
      });
      return total;
    };
    const before = count();
    for (let step = 0; step <= 50; step += 1) track.animate(step, step / 50, 'packing', false);
    expect(count()).toBe(before);
  });
});

describe('geometry quality', () => {
  it('has finite positions, unit normals and matching attributes', () => {
    for (const mesh of meshes(make())) {
      const geometry: BufferGeometry = mesh.geometry;
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const uv = geometry.getAttribute('uv');
      expect(position.count % 3, mesh.name).toBe(0);
      expect(normal.count, mesh.name).toBe(position.count);
      expect(uv.count, mesh.name).toBe(position.count);
      let faults = 0;
      for (let i = 0; i < position.count; i += 1) {
        const sum = position.getX(i) + position.getY(i) + position.getZ(i);
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        if (!Number.isFinite(sum) || !(Math.abs(length - 1) < 1e-3)) faults += 1;
        if (!Number.isFinite(uv.getX(i) + uv.getY(i))) faults += 1;
      }
      expect(faults, mesh.name).toBe(0);
    }
  });

  it('winds every triangle consistently with its normals', () => {
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (const mesh of meshes(make())) {
      const geometry: BufferGeometry = mesh.geometry;
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      let reversed = 0;
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1).sub(a);
        c.fromBufferAttribute(position, i + 2).sub(a);
        n.fromBufferAttribute(normal, i);
        if (b.cross(c).dot(n) < 0) reversed += 1;
      }
      expect(reversed, mesh.name).toBe(0);
    }
  });

  it.each(['chassis', 'panels', 'axle-roller-front-roller', 'chock-front', 'chock-pad-front'])(
    'turns the surface of %s outwards',
    (name) => {
      const position = meshNamed(make(), name).geometry.getAttribute('position');
      const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
      let volume = 0;
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1);
        c.fromBufferAttribute(position, i + 2);
        volume += a.dot(b.cross(c)) / 6;
      }
      expect(volume).toBeGreaterThan(0);
    },
  );
});

describe('fit with the vehicle', () => {
  it.each(STATES)('never enters the vehicle volume in state %s', (state) => {
    const track = make();
    const steps = state === 'packing' ? 24 : 0;
    for (let step = 0; step <= steps; step += 1) {
      track.animate(step * 0.37, steps ? step / steps : 0, state, false);
      const intruders = new Set<string>();
      eachVertex(track, (point, mesh) => {
        const inside = Math.abs(point.x) < 0.5 && Math.abs(point.z) < 0.35;
        if (inside && point.y > 1e-6) intruders.add(mesh.name);
      });
      expect([...intruders], `step ${step}`).toEqual([]);
    }
  });

  it('carries the vehicle on two rollers tangent to y = 0', () => {
    const track = make();
    const tops = new Map<string, number>();
    eachVertex(track, (point, mesh) => {
      if (!mesh.name.endsWith('-roller')) return;
      tops.set(mesh.name, Math.max(tops.get(mesh.name) ?? -Infinity, point.y));
    });
    expect(tops.size).toBe(2);
    for (const top of tops.values()) {
      expect(top).toBeLessThanOrEqual(1e-6);
      expect(top).toBeGreaterThan(-0.0015);
    }
  });

  it('keeps the documented overall size', () => {
    const track = make();
    for (let step = 0; step <= 20; step += 1) {
      track.animate(0, step / 20, 'packing', false);
      const { min, max } = worldBounds(track);
      expect(min.y).toBeGreaterThanOrEqual(-0.1901);
      expect(max.y).toBeLessThanOrEqual(0.08);
      expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(0.74);
      expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(0.55);
    }
  });

  it.each([0.01, 4.2, 900])('scales uniformly for span %s', (span) => {
    const unit = worldBounds(make(1));
    const scaled = worldBounds(make(span));
    for (const corner of ['min', 'max'] as const) {
      const expected = unit[corner].clone().multiplyScalar(span);
      expect(scaled[corner].distanceTo(expected) / span).toBeLessThan(1e-5);
    }
  });
});

describe('gear train', () => {
  it('spaces neighbouring axles by the sum of their pitch radii', () => {
    const track = make();
    for (let i = 1; i < GEAR_TRAIN.length; i += 1) {
      const left = GEAR_TRAIN[i - 1];
      const right = GEAR_TRAIN[i];
      if (!left || !right) throw new Error('Incomplete train');
      const distance = node(track, left.name).position.distanceTo(
        node(track, right.name).position,
      );
      expect(distance).toBeCloseTo((GEAR_MODULE * (left.teeth + right.teeth)) / 2, 10);
    }
  });

  it('keeps every tooth facing a gap throughout the motion', () => {
    const track = make();
    for (let step = 0; step <= 60; step += 1) {
      track.animate(0, step / 60, 'packing', false);
      for (let i = 1; i < GEAR_TRAIN.length; i += 1) {
        const left = GEAR_TRAIN[i - 1];
        const right = GEAR_TRAIN[i];
        if (!left || !right) throw new Error('Incomplete train');
        // Tooth position along the common tangent, counted in pitches.
        const a = (node(track, left.name).rotation.z * left.teeth) / TAU;
        const b = (-(node(track, right.name).rotation.z - Math.PI) * right.teeth) / TAU;
        const offset = a - b - Math.floor(a - b);
        expect(offset).toBeCloseTo(0.5, 8);
      }
    }
  });

  it('turns on fixed axes parallel to Z', () => {
    const track = make();
    const before = GEAR_TRAIN.map(({ name }) => node(track, name).position.toArray());
    const axis = new Vector3();
    for (const progress of [0.2, 0.4, 0.6]) {
      track.animate(0, progress, 'packing', false);
      track.root.updateMatrixWorld(true);
      GEAR_TRAIN.forEach(({ name }, index) => {
        const axle = node(track, name);
        expect(axle.position.toArray()).toEqual(before[index]);
        axis.set(0, 0, 1).transformDirection(axle.matrixWorld);
        expect(axis.z).toBeCloseTo(1, 12);
      });
    }
  });

  it('turns both rollers together', () => {
    const track = make();
    track.animate(0, 0.45, 'packing', false);
    const rear = node(track, 'axle-roller-rear').rotation.z;
    expect(rear).toBeGreaterThan(0);
    expect(node(track, 'axle-roller-front').rotation.z).toBe(rear);
  });
});

describe('chocks', () => {
  const angle = (track: ServiceTrack, end: 'front' | 'rear'): number =>
    node(track, `chock-pivot-${end}`).rotation.z;

  it('lie flat when available or lost and stand up when sealed', () => {
    const track = make();
    for (const end of ['front', 'rear'] as const) {
      track.animate(0, 0, 'available', false);
      expect(angle(track, end)).toBeCloseTo(-Math.PI / 2, 12);
      track.animate(0, 0, 'sealed', false);
      expect(angle(track, end)).toBeCloseTo(0, 12);
      track.animate(0, 1, 'lost', false);
      expect(angle(track, end)).toBeCloseTo(-Math.PI / 2, 12);
    }
  });

  it('close monotonically and symmetrically', () => {
    const track = make();
    let previous = -Infinity;
    for (let step = 0; step <= 200; step += 1) {
      track.animate(0, step / 200, 'packing', false);
      const current = angle(track, 'front');
      expect(current).toBeGreaterThanOrEqual(previous);
      expect(angle(track, 'rear')).toBe(current);
      previous = current;
    }
  });

  it('move only after the rollers have stopped and the slide has docked', () => {
    const track = make();
    track.animate(0, 0, 'packing', false);
    const dock = node(track, 'inspection-slide').position.toArray();
    for (let step = 0; step <= 400; step += 1) {
      track.animate(0, step / 400, 'packing', false);
      if (angle(track, 'front') <= -Math.PI / 2) continue;
      expect(node(track, 'axle-roller-front').rotation.z).toBe(0);
      expect(node(track, 'inspection-slide').position.toArray()).toEqual(dock);
    }
  });

  it('never sink into the deck while swinging', () => {
    const track = make();
    for (let step = 0; step <= 20; step += 1) {
      track.animate(0, 0.8 + (0.17 * step) / 20, 'packing', false);
      let lowest = Infinity;
      eachVertex(track, (point, mesh) => {
        if (mesh.name.startsWith('chock-')) lowest = Math.min(lowest, point.y);
      });
      expect(lowest).toBeGreaterThan(-0.034);
    }
  });
});

describe('inspection slide', () => {
  it('circles the four margins without jumps and returns to its dock', () => {
    const track = make();
    const slide = node(track, 'inspection-slide');
    track.animate(0, 0, 'packing', false);
    const dock = slide.position.clone();
    const previous = dock.clone();
    const reach = new Box3().expandByPoint(dock);
    for (let step = 1; step <= 400; step += 1) {
      track.animate(0, step / 400, 'packing', false);
      const { position } = slide;
      expect(position.distanceTo(previous)).toBeLessThan(0.04);
      expect(Math.abs(position.x) > 0.5 || Math.abs(position.z) > 0.35).toBe(true);
      previous.copy(position);
      reach.expandByPoint(position);
    }
    expect(slide.position.equals(dock)).toBe(true);
    expect(reach.min.x).toBeCloseTo(-0.665, 6);
    expect(reach.max.x).toBeCloseTo(0.665, 6);
    expect(reach.min.z).toBeCloseTo(-0.475, 6);
    expect(reach.max.z).toBeCloseTo(0.475, 6);
  });

  it('follows the rail tangent and keeps the lens towards the vehicle', () => {
    const track = make();
    const slide = node(track, 'inspection-slide');
    const before = new Vector3();
    const tangent = new Vector3();
    const travel = new Vector3();
    const inward = new Vector3();
    for (let step = 15; step <= 69; step += 1) {
      const progress = step / 100;
      track.animate(0, progress - 1e-4, 'packing', false);
      before.copy(slide.position);
      track.animate(0, progress + 1e-4, 'packing', false);
      travel.subVectors(slide.position, before).normalize();
      track.animate(0, progress, 'packing', false);
      track.root.updateMatrixWorld(true);
      tangent.set(1, 0, 0).transformDirection(slide.matrixWorld);
      inward.set(0, 0, -1).transformDirection(slide.matrixWorld);
      expect(tangent.dot(travel)).toBeGreaterThan(0.999);
      expect(inward.dot(slide.position)).toBeLessThan(0);
    }
  });

  it('raises its head before leaving and lowers it after docking', () => {
    const track = make();
    const slide = node(track, 'inspection-slide');
    const head = node(track, 'inspection-head');
    track.animate(0, 0, 'packing', false);
    const dock = slide.position.clone();
    const parked = head.position.y;
    track.animate(0, 0.4, 'packing', false);
    const raised = head.position.y;
    expect(raised).toBeGreaterThan(parked);
    for (let step = 0; step <= 200; step += 1) {
      track.animate(0, step / 200, 'packing', false);
      if (slide.position.distanceTo(dock) > 1e-9) expect(head.position.y).toBe(raised);
    }
    expect(head.position.y).toBe(parked);
  });

  it('shows its amber beam during the scan only', () => {
    const track = make();
    const beam = node(track, 'inspection-beam');
    const lens = meshNamed(track, 'inspection-lens').material;
    if (!(lens instanceof MeshStandardMaterial)) throw new Error('Unexpected lens material');
    expect(lens.emissive.r).toBeGreaterThan(lens.emissive.g);
    expect(lens.emissive.g).toBeGreaterThan(lens.emissive.b);

    track.animate(1, 0.4, 'packing', false);
    const scanning = lens.emissiveIntensity;
    expect(beam.visible).toBe(true);
    for (const state of ['available', 'sealed', 'lost'] as const) {
      track.animate(1, 0.4, state, false);
      expect(beam.visible).toBe(false);
      expect(lens.emissiveIntensity).toBeLessThan(scanning);
    }
    expect(lens.emissiveIntensity).toBe(0);
  });
});

describe('state transitions', () => {
  it('joins available, packing and sealed without a mechanical jump', () => {
    const track = make();
    track.animate(3, 0, 'available', false);
    const available = mechanics(track);
    track.animate(3, 0, 'packing', false);
    expect(largestDifference(available, mechanics(track))).toBeLessThan(1e-12);
    track.animate(3, 1, 'packing', false);
    const packed = mechanics(track);
    track.animate(3, 1, 'sealed', false);
    expect(largestDifference(packed, mechanics(track))).toBeLessThan(1e-12);
    expect(largestDifference(packed, available)).toBeGreaterThan(0.5);
  });

  it.each(['available', 'sealed', 'lost'] as const)('ignores progress in state %s', (state) => {
    const track = make();
    track.animate(1.5, 0, state, false);
    const first = snapshot(track);
    track.animate(1.5, 0.63, state, false);
    expect(snapshot(track)).toEqual(first);
  });

  it('distinguishes states by lamp pattern, not by colour alone', () => {
    const track = make();
    const pattern = (state: ServiceTrackState, progress: number): string => {
      track.animate(0, progress, state, true);
      return lampPattern(track);
    };
    expect(pattern('available', 0)).toBe('10101010');
    expect(pattern('packing', 0.5)).toBe('11110000');
    expect(pattern('sealed', 1)).toBe('11111111');
    expect(pattern('lost', 0)).toBe('10000001');
  });

  it('fills the lamps as packing advances', () => {
    const track = make();
    let previous = 0;
    for (let step = 0; step <= 40; step += 1) {
      track.animate(0, step / 40, 'packing', true);
      const lit = lampPattern(track).split('1').length - 1;
      expect(lit).toBeGreaterThanOrEqual(previous);
      previous = lit;
    }
    expect(previous).toBe(8);
  });
});

describe('determinism', () => {
  const samples = STATES.flatMap((state) =>
    [0, 0.07, 0.31, 0.5, 0.76, 0.9, 1].flatMap((progress, index) =>
      [false, true].map((reduced) => ({ time: index * 1.37, progress, state, reduced })),
    ),
  );
  const sample = (track: ServiceTrack, index: number): number[] => {
    const entry = samples[index];
    if (!entry) throw new Error('Unknown sample');
    track.animate(entry.time, entry.progress, entry.state, entry.reduced);
    return snapshot(track);
  };

  it('replays each sample exactly, whatever was shown before', () => {
    const track = make();
    const forward = samples.map((_, index) => sample(track, index));
    for (let index = samples.length - 1; index >= 0; index -= 1) {
      expect(sample(track, index)).toEqual(forward[index]);
    }
  });

  it('gives identical instances for identical arguments', () => {
    const first = make(2.5, 99);
    const second = make(2.5, 99);
    for (let index = 0; index < samples.length; index += 5) {
      expect(sample(first, index)).toEqual(sample(second, index));
    }
    const others = meshes(second);
    meshes(first).forEach((mesh, index) => {
      const other = others[index];
      if (!other) throw new Error('Missing counterpart');
      const left = mesh.geometry.getAttribute('position').array;
      const right = other.geometry.getAttribute('position').array;
      expect(left).toEqual(right);
    });
  });

  it('lets the seed change the finish but never the mechanics', () => {
    const first = make(1, 1);
    const second = make(1, 2);
    const positions = (track: ServiceTrack, name: string): ArrayLike<number> =>
      meshNamed(track, name).geometry.getAttribute('position').array;
    expect(positions(first, 'rubber')).not.toEqual(positions(second, 'rubber'));
    expect(positions(first, 'axle-centre-gear')).toEqual(positions(second, 'axle-centre-gear'));
    first.animate(2, 0.44, 'packing', false);
    second.animate(2, 0.44, 'packing', false);
    expect(mechanics(first)).toEqual(mechanics(second));
  });

  it('does not touch the transform set by the caller', () => {
    const track = make();
    track.root.position.set(1, 2, 3);
    track.root.rotation.y = 0.8;
    track.animate(4, 0.5, 'packing', false);
    expect(track.root.position.toArray()).toEqual([1, 2, 3]);
    expect(track.root.rotation.y).toBe(0.8);
  });
});

describe('numerical bounds', () => {
  it.each([Number.NaN, Infinity, -Infinity, 1e300, -1e300, Number.MAX_VALUE, -0.4])(
    'stays finite at time %s',
    (time) => {
      const track = make();
      for (const state of STATES) {
        track.animate(time, 0.4, state, false);
        expect(snapshot(track).every(Number.isFinite)).toBe(true);
      }
    },
  );

  it.each([
    [Number.NaN, 0],
    [-Infinity, 0],
    [-3, 0],
    [Infinity, 1],
    [42, 1],
  ])('treats progress %s as %s', (given, expected) => {
    const track = make();
    track.animate(1, given, 'packing', false);
    const actual = snapshot(track);
    track.animate(1, expected, 'packing', false);
    expect(actual).toEqual(snapshot(track));
  });
});

describe('reduced motion', () => {
  it.each(STATES)('does not depend on time in state %s', (state) => {
    const track = make();
    track.animate(0, 0.4, state, true);
    const still = snapshot(track);
    for (const time of [0.5, 1.9, 77, 1e6]) {
      track.animate(time, 0.4, state, true);
      expect(snapshot(track)).toEqual(still);
    }
  });

  it('keeps the slide and gears parked and sets the chocks in a single step', () => {
    const track = make();
    track.animate(0, 0, 'available', true);
    const open = mechanics(track);
    track.animate(0, 0, 'sealed', true);
    const closed = mechanics(track);
    let steps = 0;
    let wasClosed = false;
    for (let step = 0; step <= 100; step += 1) {
      track.animate(step, step / 100, 'packing', true);
      const current = mechanics(track);
      const isClosed = largestDifference(current, closed) < 1e-12;
      if (!isClosed) expect(largestDifference(current, open)).toBeLessThan(1e-12);
      if (isClosed !== wasClosed) steps += 1;
      wasClosed = isClosed;
      expect(node(track, 'inspection-beam').visible).toBe(false);
    }
    expect(steps).toBe(1);
    expect(wasClosed).toBe(true);
  });

  it('never flashes more than three times per second in full motion', () => {
    const track = make();
    for (const state of STATES) {
      const history: number[][] = [];
      for (let step = 0; step <= 200; step += 1) {
        track.animate(step / 100, 0.4, state, false);
        history.push(brightness(track));
      }
      const count = history[0]?.length ?? 0;
      for (let lamp = 0; lamp < count; lamp += 1) {
        let reversals = 0;
        let direction = 0;
        for (let step = 1; step < history.length; step += 1) {
          const change = (history[step]?.[lamp] ?? 0) - (history[step - 1]?.[lamp] ?? 0);
          if (Math.abs(change) < 1e-6) continue;
          if (direction !== 0 && Math.sign(change) !== direction) reversals += 1;
          direction = Math.sign(change);
        }
        // Two seconds were sampled and one flash is a pair of reversals.
        expect(reversals).toBeLessThanOrEqual(12);
      }
    }
  });
});

describe('disposal', () => {
  it('releases each geometry, material, texture and instance buffer exactly once', () => {
    const track = make();
    const spies: { label: string; spy: ReturnType<typeof vi.fn> }[] = [];
    const seen = new Set<object>();
    const watch = (
      label: string,
      target: BufferGeometry | Material | Texture | InstancedMesh,
    ): void => {
      if (seen.has(target)) return;
      seen.add(target);
      const spy = vi.fn();
      if (target instanceof BufferGeometry) target.addEventListener('dispose', () => spy());
      else if (target instanceof Material) target.addEventListener('dispose', () => spy());
      else if (target instanceof Texture) target.addEventListener('dispose', () => spy());
      else target.addEventListener('dispose', () => spy());
      spies.push({ label, spy });
    };
    for (const mesh of meshes(track)) {
      watch(`${mesh.name} geometry`, mesh.geometry);
      if (mesh instanceof InstancedMesh) watch(`${mesh.name} instances`, mesh);
      for (const material of materialsOf(mesh)) {
        watch(`${mesh.name} material`, material);
        for (const value of Object.values(material)) {
          if (value instanceof Texture) watch(`${mesh.name} texture`, value);
        }
      }
    }
    expect(spies.length).toBeGreaterThan(10);

    track.dispose();
    track.dispose();
    for (const { label, spy } of spies) expect(spy, label).toHaveBeenCalledTimes(1);
  });

  it('empties the root but leaves it where the caller attached it', () => {
    const track = make();
    const scene = new Group();
    scene.add(track.root);
    track.dispose();
    expect(track.root.children).toHaveLength(0);
    expect(track.root.parent).toBe(scene);
  });

  it('ignores animation after disposal', () => {
    const track = make();
    const slide = node(track, 'inspection-slide');
    const before = slide.position.toArray();
    track.dispose();
    expect(() => track.animate(1, 0.5, 'packing', false)).not.toThrow();
    expect(slide.position.toArray()).toEqual(before);
  });

  it('does not affect another instance', () => {
    const first = make();
    const second = make();
    second.animate(1, 0.5, 'packing', false);
    const before = snapshot(second);
    const spy = vi.fn();
    for (const mesh of meshes(second)) {
      const geometry: BufferGeometry = mesh.geometry;
      geometry.addEventListener('dispose', () => spy());
    }
    first.dispose();
    second.animate(1, 0.5, 'packing', false);
    expect(snapshot(second)).toEqual(before);
    expect(spy).not.toHaveBeenCalled();
  });
});
