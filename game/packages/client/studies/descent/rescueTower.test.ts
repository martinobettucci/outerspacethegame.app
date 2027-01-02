/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import {
  AdditiveBlending,
  BoxGeometry,
  FrontSide,
  Group,
  Light,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  Raycaster,
  Sprite,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { RESCUE_TOWER, rescueTower, type RescueTower } from './rescueTower';

type TowerMesh = Mesh<BufferGeometry, Material>;

const TAU = Math.PI * 2;
const EPSILON = 1e-5;
const SOLID_NAMES = [
  'structure',
  'rigging',
  'glazing',
  'hazard-kit',
  'megaphone',
  'whip-aerials',
  'searchlight-housing',
  'searchlight-lenses',
] as const;
const BEAM_NAMES = ['beam-forward', 'beam-rear'] as const;

function objectNamed(tower: RescueTower, name: string): Object3D {
  const found = tower.group.getObjectByName(name);
  if (!found) throw new Error(`Missing object: ${name}`);
  return found;
}

function meshNamed(tower: RescueTower, name: string): TowerMesh {
  const found = objectNamed(tower, name);
  if (!(found instanceof Mesh)) throw new Error(`Not a mesh: ${name}`);
  return found as TowerMesh;
}

function meshesOf(tower: RescueTower): TowerMesh[] {
  const meshes: TowerMesh[] = [];
  tower.group.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object as TowerMesh);
  });
  return meshes;
}

function beamMaterial(tower: RescueTower): MeshBasicMaterial {
  const { material } = meshNamed(tower, 'beam-forward');
  if (!(material instanceof MeshBasicMaterial)) throw new Error('Unexpected beam material');
  return material;
}

function lensMaterial(tower: RescueTower): MeshStandardMaterial {
  const { material } = meshNamed(tower, 'searchlight-lenses');
  if (!(material instanceof MeshStandardMaterial)) throw new Error('Unexpected lens material');
  return material;
}

/** Everything `tick` is allowed to change. */
function stateOf(tower: RescueTower) {
  const beam = beamMaterial(tower);
  const lens = lensMaterial(tower);
  return {
    yaw: objectNamed(tower, 'searchlight-head').rotation.y,
    opacity: beam.opacity,
    color: beam.color.toArray(),
    emissive: lens.emissive.toArray(),
    emissiveIntensity: lens.emissiveIntensity,
  };
}

/** Vertices of a mesh in the space of the tower. */
function towerVertices(tower: RescueTower, mesh: TowerMesh): Vector3[] {
  tower.group.updateMatrixWorld(true);
  const position = mesh.geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
  );
}

interface Extent {
  minY: number;
  maxY: number;
  minRadius: number;
  maxRadius: number;
}

function extentOf(tower: RescueTower, names: readonly string[]): Extent {
  const extent: Extent = {
    minY: Infinity,
    maxY: -Infinity,
    minRadius: Infinity,
    maxRadius: 0,
  };
  for (const name of names) {
    for (const vertex of towerVertices(tower, meshNamed(tower, name))) {
      const radius = Math.hypot(vertex.x, vertex.z);
      extent.minY = Math.min(extent.minY, vertex.y);
      extent.maxY = Math.max(extent.maxY, vertex.y);
      extent.minRadius = Math.min(extent.minRadius, radius);
      extent.maxRadius = Math.max(extent.maxRadius, radius);
    }
  }
  return extent;
}

function wrapTurn(angle: number): number {
  return ((angle % TAU) + TAU) % TAU;
}

describe('rescueTower: solid geometry', () => {
  it.each([0, 1, 42, 987654])('fills the stated envelope for seed %d', (seed) => {
    const tower = rescueTower(seed);
    for (const seconds of [0, 1.7, 5, 11.3]) {
      tower.tick(seconds, 0.5, false);
      const extent = extentOf(tower, SOLID_NAMES);
      expect(extent.minY).toBeCloseTo(0, 5);
      expect(extent.maxY).toBeCloseTo(RESCUE_TOWER.height, 5);
      expect(extent.maxRadius).toBeCloseTo(RESCUE_TOWER.radius, 5);
    }
    tower.dispose();
  });

  it('keeps the rotating head clear of the aerials', () => {
    const tower = rescueTower(3);
    const head = extentOf(tower, ['searchlight-housing', 'searchlight-lenses']);
    const aerials = extentOf(tower, ['whip-aerials']);
    expect(head.maxRadius).toBeLessThan(aerials.minRadius - 0.02);
    tower.dispose();
  });

  it('has finite attributes, unit normals and valid indices', () => {
    const tower = rescueTower(8);
    for (const name of SOLID_NAMES) {
      const { geometry } = meshNamed(tower, name);
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const color = geometry.getAttribute('color');
      let worstNormal = 0;
      let lowestColor = Infinity;
      let highestColor = -Infinity;
      let finite = true;
      for (let i = 0; i < position.count; i += 1) {
        finite &&= Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i));
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        worstNormal = Math.max(worstNormal, Math.abs(length - 1));
        lowestColor = Math.min(lowestColor, color.getX(i), color.getY(i), color.getZ(i));
        highestColor = Math.max(highestColor, color.getX(i), color.getY(i), color.getZ(i));
      }
      expect(finite, name).toBe(true);
      expect(worstNormal, name).toBeLessThan(EPSILON);
      expect(lowestColor, name).toBeGreaterThan(0);
      expect(highestColor, name).toBeLessThanOrEqual(1);

      const index = geometry.getIndex();
      expect(index, name).not.toBeNull();
      expect((index?.count ?? 1) % 3, name).toBe(0);
      let highestIndex = 0;
      for (let i = 0; i < (index?.count ?? 0); i += 1) {
        highestIndex = Math.max(highestIndex, index?.getX(i) ?? 0);
      }
      expect(highestIndex, name).toBe(position.count - 1);
    }
    tower.dispose();
  });

  it('winds every triangle in agreement with its normals', () => {
    const tower = rescueTower(8);
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const shading = new Vector3();
    const corner = new Vector3();
    for (const name of SOLID_NAMES) {
      const { geometry } = meshNamed(tower, name);
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      if (!index) throw new Error(`Missing index: ${name}`);
      let inverted = 0;
      for (let i = 0; i < index.count; i += 3) {
        const ia = index.getX(i);
        const ib = index.getX(i + 1);
        const ic = index.getX(i + 2);
        a.fromBufferAttribute(position, ia);
        b.fromBufferAttribute(position, ib).sub(a);
        c.fromBufferAttribute(position, ic).sub(a);
        b.cross(c);
        // Poles of lathes and spheres contain harmless zero-area triangles.
        if (b.length() < 1e-9) continue;
        shading.fromBufferAttribute(normal, ia);
        shading.add(corner.fromBufferAttribute(normal, ib));
        shading.add(corner.fromBufferAttribute(normal, ic));
        if (shading.dot(b) <= 0) inverted += 1;
      }
      expect(inverted, name).toBe(0);
    }
    tower.dispose();
  });
});

describe('rescueTower: light cones', () => {
  it('sweeps inside the radius limit and never goes below ground', () => {
    const tower = rescueTower(12);
    for (let step = 0; step < 16; step += 1) {
      tower.tick(step * 1.09, step / 15, false);
      for (const name of BEAM_NAMES) {
        const extent = extentOf(tower, [name]);
        expect(extent.minY).toBeGreaterThan(0);
        expect(extent.minY).toBeLessThan(0.03);
        expect(extent.maxRadius).toBeLessThanOrEqual(RESCUE_TOWER.sweepRadius);
        expect(extent.maxRadius).toBeGreaterThan(1.7);
      }
    }
    tower.dispose();
  });

  it('points two opposed cones downwards from the lenses', () => {
    const tower = rescueTower(12);
    tower.tick(3.3, 0, false);
    const headings = BEAM_NAMES.map((name) => {
      const vertices = towerVertices(tower, meshNamed(tower, name));
      const highest = Math.max(...vertices.map((vertex) => vertex.y));
      const lowest = Math.min(...vertices.map((vertex) => vertex.y));
      const top = vertices.filter((vertex) => vertex.y > highest - 0.02);
      const bottom = vertices.filter((vertex) => vertex.y < lowest + 0.001);
      const meanRadius = (points: Vector3[]): number =>
        points.reduce((sum, point) => sum + Math.hypot(point.x, point.z), 0) / points.length;
      expect(highest).toBeGreaterThan(1.3);
      expect(meanRadius(bottom)).toBeGreaterThan(meanRadius(top) + 1);
      return vertices
        .reduce((sum, vertex) => sum.add(vertex), new Vector3())
        .setY(0)
        .normalize();
    });
    const [forward, rear] = headings;
    if (!forward || !rear) throw new Error('Expected two beams');
    expect(forward.dot(rear)).toBeCloseTo(-1, 4);
    tower.dispose();
  });

  it('attenuates from the lens to nothing at the ground', () => {
    const tower = rescueTower(12);
    const mesh = meshNamed(tower, 'beam-forward');
    const color = mesh.geometry.getAttribute('color');
    expect(color.itemSize).toBe(4);
    const vertices = towerVertices(tower, mesh);
    const lowest = Math.min(...vertices.map((vertex) => vertex.y));
    const bandMaximum = (from: number, to: number): number =>
      vertices.reduce(
        (peak, vertex, i) =>
          vertex.y >= from && vertex.y < to ? Math.max(peak, color.getW(i)) : peak,
        0,
      );
    expect(bandMaximum(lowest - EPSILON, lowest + EPSILON)).toBe(0);
    const bands = [bandMaximum(1.25, 1.5), bandMaximum(0.7, 0.95), bandMaximum(0.15, 0.4)];
    expect(bands[0]).toBeGreaterThan(bands[1] ?? Infinity);
    expect(bands[1]).toBeGreaterThan(bands[2] ?? Infinity);
    expect(bands[2]).toBeGreaterThan(0);
    tower.dispose();
  });

  it('passes over the roof and gallery without crossing them', () => {
    const tower = rescueTower(12);
    tower.tick(2, 0, false);
    tower.group.updateMatrixWorld(true);
    // The slender aerials are excluded: a beam may cross them.
    const obstacles = ['structure', 'rigging', 'glazing', 'hazard-kit', 'megaphone'].map(
      (name) => meshNamed(tower, name),
    );
    const mesh = meshNamed(tower, 'beam-forward');
    const vertices = towerVertices(tower, mesh);
    const index = mesh.geometry.getIndex();
    if (!index) throw new Error('Missing beam index');
    const raycaster = new Raycaster();
    const direction = new Vector3();
    let tested = 0;
    let blocked = 0;
    for (let i = 0; i < index.count; i += 3) {
      const near = vertices[index.getX(i)];
      const far = vertices[index.getX(i + 2)];
      if (!near || !far) throw new Error('Beam index out of range');
      if (Math.max(near.y, far.y) < 0.85) continue;
      const length = direction.subVectors(far, near).length();
      raycaster.set(near, direction.normalize());
      raycaster.far = length;
      tested += 1;
      if (raycaster.intersectObjects(obstacles, false).length > 0) blocked += 1;
    }
    expect(tested).toBeGreaterThan(100);
    expect(blocked).toBe(0);
    tower.dispose();
  });
});

describe('rescueTower: motion', () => {
  it('turns at a constant rate through a known sequence', () => {
    const tower = rescueTower(21);
    tower.tick(0, 0, false);
    const start = stateOf(tower).yaw;
    for (const seconds of [0.5, 2, 4, 8, 12, 15.9, 16, 20, 1604]) {
      tower.tick(seconds, 0, false);
      const travelled = stateOf(tower).yaw - start;
      const expected = (seconds / RESCUE_TOWER.turnSeconds) * TAU;
      // Comparing sine and cosine avoids a false mismatch at the wrap point.
      expect(Math.sin(travelled)).toBeCloseTo(Math.sin(expected), 8);
      expect(Math.cos(travelled)).toBeCloseTo(Math.cos(expected), 8);
    }
    tower.dispose();
  });

  it('gives the same pose whatever the frame rate', () => {
    const slow = rescueTower(5);
    const fast = rescueTower(5);
    slow.tick(0, 0.4, false);
    for (let frame = 0; frame <= 2400; frame += 1) fast.tick(frame / 240, 0.4, false);
    slow.tick(10, 0.4, false);
    expect(stateOf(fast)).toEqual(stateOf(slow));
    slow.dispose();
    fast.dispose();
  });

  it('moves smoothly at 60 frames per second, including across wraps', () => {
    const tower = rescueTower(5);
    tower.tick(0, 1, false);
    let previous = stateOf(tower);
    let largestTurn = 0;
    let largestGlowStep = 0;
    for (let frame = 1; frame <= 60 * 20; frame += 1) {
      tower.tick(frame / 60, 1, false);
      const current = stateOf(tower);
      largestTurn = Math.max(largestTurn, wrapTurn(current.yaw - previous.yaw));
      largestGlowStep = Math.max(largestGlowStep, Math.abs(current.opacity - previous.opacity));
      previous = current;
    }
    expect(largestTurn).toBeCloseTo(TAU / RESCUE_TOWER.turnSeconds / 60, 6);
    expect(largestGlowStep).toBeLessThan(0.005);
    tower.dispose();
  });

  it.each([0, 1])('breathes slowly and visibly at alarm %d', (alarm) => {
    const tower = rescueTower(77);
    const samples: number[] = [];
    for (let i = 0; i < 60 * 20; i += 1) {
      tower.tick(i / 20, alarm, false);
      samples.push(stateOf(tower).opacity);
    }
    const low = Math.min(...samples);
    const high = Math.max(...samples);
    expect(low).toBeGreaterThan(0.1);
    expect(high).toBeLessThanOrEqual(0.4 + EPSILON);
    expect(high / low).toBeGreaterThan(1.3);

    const middle = (low + high) / 2;
    const rises = samples.filter((sample, i) => {
      const before = samples[i - 1];
      return before !== undefined && before < middle && sample >= middle;
    }).length;
    // One minute holds about eleven breaths, far below three flashes a second.
    expect(rises).toBeGreaterThanOrEqual(10);
    expect(rises).toBeLessThanOrEqual(12);
    tower.dispose();
  });

  it('repeats the breath after one period', () => {
    const tower = rescueTower(77);
    for (const seconds of [0.3, 1.9, 4.4]) {
      tower.tick(seconds, 0.6, false);
      const first = stateOf(tower).opacity;
      tower.tick(seconds + RESCUE_TOWER.breathSeconds, 0.6, false);
      expect(stateOf(tower).opacity).toBeCloseTo(first, 8);
    }
    tower.dispose();
  });
});

describe('rescueTower: alarm', () => {
  it('goes from amber to red', () => {
    const tower = rescueTower(1);
    tower.tick(1, 0, false);
    const amber = beamMaterial(tower).color.clone();
    expect(amber.r).toBeGreaterThan(amber.g);
    expect(amber.g).toBeGreaterThan(amber.b);
    expect(amber.g / amber.r).toBeGreaterThan(0.3);

    tower.tick(1, 1, false);
    const red = beamMaterial(tower).color;
    expect(red.r).toBeGreaterThan(0.9);
    expect(red.g / red.r).toBeLessThan(0.1);
    expect(lensMaterial(tower).emissive.equals(red)).toBe(true);
    tower.dispose();
  });

  it.each([0, 1.2, 2.9, 4.8])('gets redder and brighter at every step, at %d s', (seconds) => {
    const tower = rescueTower(1);
    let greenness = Infinity;
    let opacity = 0;
    let emission = 0;
    for (let step = 0; step <= 10; step += 1) {
      tower.tick(seconds, step / 10, false);
      const beam = beamMaterial(tower);
      const lens = lensMaterial(tower);
      expect(beam.color.g).toBeLessThan(greenness);
      expect(beam.opacity).toBeGreaterThan(opacity);
      expect(lens.emissiveIntensity).toBeGreaterThan(emission);
      greenness = beam.color.g;
      opacity = beam.opacity;
      emission = lens.emissiveIntensity;
    }
    tower.dispose();
  });

  it('does not disturb the rotation', () => {
    const tower = rescueTower(1);
    tower.tick(6, 0, false);
    const calm = stateOf(tower).yaw;
    tower.tick(6, 1, false);
    expect(stateOf(tower).yaw).toBe(calm);
    tower.dispose();
  });
});

describe('rescueTower: invalid inputs', () => {
  it('clamps the alarm', () => {
    const tower = rescueTower(4);
    tower.tick(2, 0, false);
    const lowest = stateOf(tower);
    tower.tick(2, -8, false);
    expect(stateOf(tower)).toEqual(lowest);
    tower.tick(2, 1, false);
    const highest = stateOf(tower);
    tower.tick(2, 250, false);
    expect(stateOf(tower)).toEqual(highest);
    tower.dispose();
  });

  it.each([Number.NaN, Infinity, -Infinity])('holds the last valid state for %d', (invalid) => {
    const tower = rescueTower(4);
    tower.tick(3.5, 0.8, false);
    const valid = stateOf(tower);
    tower.tick(invalid, invalid, false);
    expect(stateOf(tower)).toEqual(valid);
    tower.dispose();
  });

  it('accepts negative and very large clocks', () => {
    const tower = rescueTower(4);
    for (const seconds of [-1e-20, -7.3, 1.8e9, 1e15, Number.MAX_VALUE]) {
      tower.tick(seconds, 0.5, false);
      const state = stateOf(tower);
      expect(state.yaw).toBeGreaterThanOrEqual(0);
      expect(state.yaw).toBeLessThanOrEqual(TAU);
      expect(state.opacity).toBeGreaterThan(0.1);
      expect(state.opacity).toBeLessThanOrEqual(0.4);
    }
    tower.dispose();
  });

  it.each([Number.NaN, Infinity, -Infinity, -1, 0.5, 2 ** 40])('accepts seed %d', (seed) => {
    const tower = rescueTower(seed);
    const extent = extentOf(tower, SOLID_NAMES);
    expect(extent.maxY).toBeCloseTo(RESCUE_TOWER.height, 5);
    expect(extent.maxRadius).toBeCloseTo(RESCUE_TOWER.radius, 5);
    tower.dispose();
  });
});

describe('rescueTower: reduced motion', () => {
  it('holds one state whatever the clock and the history', () => {
    const tower = rescueTower(9);
    tower.tick(0, 0.3, true);
    const still = stateOf(tower);
    for (const seconds of [0.1, 3, 8.8, 500]) {
      tower.tick(seconds, 0.3, true);
      expect(stateOf(tower)).toEqual(still);
    }
    tower.tick(41, 1, false);
    tower.tick(41.1, 0.3, true);
    expect(stateOf(tower)).toEqual(still);
    tower.dispose();
  });

  it('still reports the alarm', () => {
    const tower = rescueTower(9);
    tower.tick(5, 0, true);
    const calm = stateOf(tower);
    tower.tick(5, 1, true);
    const overdue = stateOf(tower);
    expect(overdue.yaw).toBe(calm.yaw);
    expect(overdue.color).not.toEqual(calm.color);
    expect(overdue.opacity).toBeGreaterThan(calm.opacity);
    tower.dispose();
  });

  it('is the initial state, and motion resumes on the shared clock', () => {
    const tower = rescueTower(9);
    const reference = rescueTower(9);
    const initial = stateOf(tower);
    tower.tick(12, 0, true);
    expect(stateOf(tower)).toEqual(initial);
    tower.tick(13, 0, false);
    reference.tick(13, 0, false);
    expect(stateOf(tower)).toEqual(stateOf(reference));
    tower.dispose();
    reference.dispose();
  });
});

describe('rescueTower: resources', () => {
  it('respects the draw budget, even with one shadow-casting light', () => {
    const tower = rescueTower(2);
    const meshes = meshesOf(tower);
    expect(meshes).toHaveLength(SOLID_NAMES.length + BEAM_NAMES.length);
    const shadowDraws = meshes.filter((mesh) => mesh.castShadow).length;
    expect(meshes.length + shadowDraws).toBeLessThanOrEqual(RESCUE_TOWER.maxDraws);
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.geometry.groups).toHaveLength(0);
      // A transparent double-sided material could be drawn in two passes.
      expect(mesh.material.side).toBe(FrontSide);
    }
    tower.dispose();
  });

  it('keeps a modest triangle count', () => {
    const tower = rescueTower(2);
    const triangles = meshesOf(tower).reduce(
      (sum, mesh) => sum + (mesh.geometry.getIndex()?.count ?? 0) / 3,
      0,
    );
    expect(triangles).toBeGreaterThan(2000);
    expect(triangles).toBeLessThan(16000);
    tower.dispose();
  });

  it('adds no light, sprite, particle or texture', () => {
    const tower = rescueTower(2);
    tower.group.traverse((object) => {
      expect(object).not.toBeInstanceOf(Light);
      expect(object).not.toBeInstanceOf(Sprite);
      expect(object).not.toBeInstanceOf(Points);
    });
    for (const { material } of meshesOf(tower)) {
      for (const value of Object.values(material)) {
        const isTexture = typeof value === 'object' && value !== null && 'isTexture' in value;
        expect(isTexture).toBe(false);
      }
    }
    tower.dispose();
  });

  it('uses PBR solids and depth-safe translucent beams', () => {
    const tower = rescueTower(2);
    for (const name of SOLID_NAMES) {
      const { material } = meshNamed(tower, name);
      expect(material, name).toBeInstanceOf(MeshStandardMaterial);
      expect(material.transparent, name).toBe(false);
    }
    const beam = beamMaterial(tower);
    expect(meshNamed(tower, 'beam-rear').material).toBe(beam);
    expect(beam.transparent).toBe(true);
    expect(beam.depthWrite).toBe(false);
    expect(beam.depthTest).toBe(true);
    expect(beam.blending).toBe(AdditiveBlending);
    tower.dispose();
  });

  it('leaves the megaphone unlit and the kit red', () => {
    const tower = rescueTower(2);
    tower.tick(4, 1, false);
    const { material } = meshNamed(tower, 'megaphone');
    if (!(material instanceof MeshStandardMaterial)) throw new Error('Unexpected material');
    expect(material.emissive.getHex()).toBe(0);

    const color = meshNamed(tower, 'hazard-kit').geometry.getAttribute('color');
    let redVertices = 0;
    for (let i = 0; i < color.count; i += 1) {
      if (color.getX(i) > 0.1 && color.getX(i) > color.getY(i) * 4) redVertices += 1;
    }
    expect(redVertices).toBeGreaterThan(0);
    tower.dispose();
  });

  it('allocates no scene resource and uploads nothing while ticking', () => {
    const tower = rescueTower(2);
    const snapshot = () =>
      meshesOf(tower).map((mesh) => ({
        id: mesh.uuid,
        geometry: mesh.geometry.uuid,
        material: mesh.material.uuid,
        materialVersion: mesh.material.version,
        attributes: Object.keys(mesh.geometry.attributes).map((name) => {
          const attribute = mesh.geometry.getAttribute(name);
          return [name, attribute.count, 'version' in attribute ? attribute.version : 0];
        }),
      }));
    const before = snapshot();
    const colorObject = beamMaterial(tower).color;
    for (let frame = 0; frame < 600; frame += 1) {
      tower.tick(frame / 60, (frame % 100) / 99, frame % 7 === 0);
    }
    expect(snapshot()).toEqual(before);
    expect(beamMaterial(tower).color).toBe(colorObject);
    tower.dispose();
  });
});

describe('rescueTower: seed', () => {
  const buffer = (tower: RescueTower, mesh: string, attribute: string): number[] =>
    Array.from(meshNamed(tower, mesh).geometry.getAttribute(attribute).array);

  it('reproduces the same tower', () => {
    const first = rescueTower(1234);
    const second = rescueTower(1234);
    for (const name of SOLID_NAMES) {
      expect(buffer(first, name, 'position')).toEqual(buffer(second, name, 'position'));
      expect(buffer(first, name, 'color')).toEqual(buffer(second, name, 'color'));
    }
    first.tick(7, 0.2, false);
    second.tick(7, 0.2, false);
    expect(stateOf(first)).toEqual(stateOf(second));
    first.dispose();
    second.dispose();
  });

  it.each([
    [1, 2],
    [0.25, 0.75],
  ])('distinguishes seeds %d and %d', (left, right) => {
    const first = rescueTower(left);
    const second = rescueTower(right);
    expect(buffer(first, 'structure', 'color')).not.toEqual(buffer(second, 'structure', 'color'));
    first.tick(0, 0, false);
    second.tick(0, 0, false);
    expect(stateOf(first).yaw).not.toBe(stateOf(second).yaw);
    first.dispose();
    second.dispose();
  });
});

describe('rescueTower: disposal', () => {
  it('releases each owned resource exactly once and nothing else', () => {
    const tower = rescueTower(6);
    const other = rescueTower(6);
    const parent = new Group();
    const neighbour = new Group();
    parent.add(neighbour, tower.group);

    const foreign = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
    tower.group.add(foreign);

    const owned = new Set<BufferGeometry | Material>();
    for (const name of [...SOLID_NAMES, ...BEAM_NAMES]) {
      const mesh = meshNamed(tower, name);
      owned.add(mesh.geometry);
      owned.add(mesh.material);
    }
    const watch = (resource: BufferGeometry | Material) => {
      const listener = vi.fn();
      // The branches are identical but give TypeScript one signature each.
      if ('isMaterial' in resource) resource.addEventListener('dispose', listener);
      else resource.addEventListener('dispose', listener);
      return listener;
    };
    const ownedListeners = [...owned].map(watch);
    const foreignListeners = [
      watch(foreign.geometry),
      watch(foreign.material),
      ...meshesOf(other).flatMap((mesh) => [watch(mesh.geometry), watch(mesh.material)]),
    ];

    tower.dispose();
    tower.dispose();

    for (const listener of ownedListeners) expect(listener).toHaveBeenCalledTimes(1);
    for (const listener of foreignListeners) expect(listener).not.toHaveBeenCalled();
    expect(tower.group.parent).toBeNull();
    expect(parent.children).toEqual([neighbour]);
    expect(foreign.parent).toBe(tower.group);

    foreign.geometry.dispose();
    foreign.material.dispose();
    other.dispose();
  });

  it('ignores ticks after disposal', () => {
    const tower = rescueTower(6);
    tower.tick(2, 0.5, false);
    const last = stateOf(tower);
    tower.dispose();
    expect(() => tower.tick(9, 1, false)).not.toThrow();
    expect(stateOf(tower)).toEqual(last);
  });

  it('can be disposed without ever being attached', () => {
    const tower = rescueTower(6);
    expect(() => tower.dispose()).not.toThrow();
  });
});
