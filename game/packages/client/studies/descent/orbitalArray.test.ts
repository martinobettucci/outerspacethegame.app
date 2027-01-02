/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { ORBITAL_ARRAY, orbitalArray, type OrbitalArray } from './orbitalArray';

const BEAM_NAMES = new Set(['orbitalBeamCore', 'orbitalBeamTrace']);
const { beamRise, beamTop, recoilEnd, recoilPeak, recoilTravel, shotDuration } = ORBITAL_ARRAY;

const alive: OrbitalArray[] = [];

function create(seed = 7): OrbitalArray {
  const array = orbitalArray(seed);
  alive.push(array);
  return array;
}

afterEach(() => {
  for (const array of alive.splice(0)) array.dispose();
});

function node(array: OrbitalArray, name: string): THREE.Object3D {
  const found = array.group.getObjectByName(name);
  if (!found) throw new Error(`missing node ${name}`);
  return found;
}

function meshNode(array: OrbitalArray, name: string): THREE.Mesh {
  const found = node(array, name);
  if (!(found instanceof THREE.Mesh)) throw new Error(`${name} is not a mesh`);
  return found;
}

function vanesOf(array: OrbitalArray): THREE.InstancedMesh {
  const found = node(array, 'orbitalVanes');
  if (!(found instanceof THREE.InstancedMesh)) throw new Error('vanes are not instanced');
  return found;
}

function meshesOf(array: OrbitalArray): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  array.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function standardMaterial(array: OrbitalArray, name: string): THREE.MeshStandardMaterial {
  const material = materialsOf(meshNode(array, name))[0];
  if (!(material instanceof THREE.MeshStandardMaterial)) throw new Error(`${name} is not PBR`);
  return material;
}

function opacityOf(array: OrbitalArray, name: string): number {
  return materialsOf(meshNode(array, name))[0]?.opacity ?? Number.NaN;
}

function muzzleHeight(array: OrbitalArray): number {
  return node(array, 'orbitalMuzzle').getWorldPosition(new THREE.Vector3()).y;
}

function beamTip(array: OrbitalArray, name = 'orbitalBeamCore'): number {
  array.group.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(node(array, name)).max.y;
}

/** Opening angle of the first vane, measured from the barrel axis. */
function vaneAngle(array: OrbitalArray): number {
  const matrix = new THREE.Matrix4();
  vanesOf(array).getMatrixAt(0, matrix);
  const blade = new THREE.Vector3(0, 1, 0).transformDirection(matrix);
  return blade.angleTo(new THREE.Vector3(0, 1, 0));
}

/** toEqual() separates -0 from 0, which are the same pose. Adding 0 merges them. */
function unsigned(values: number[]): number[] {
  return values.map((value) => value + 0);
}

/** Every animated number of the model. */
function snapshot(array: OrbitalArray, include: (name: string) => boolean = () => true): number[] {
  const values: number[] = [];
  array.group.traverse((object) => {
    if (!include(object.name)) return;
    values.push(...object.position.toArray(), ...object.quaternion.toArray());
    values.push(...object.scale.toArray(), object.visible ? 1 : 0);
    if (object instanceof THREE.InstancedMesh) values.push(...object.instanceMatrix.array);
    if (object instanceof THREE.Mesh) {
      for (const material of materialsOf(object)) {
        values.push(material.opacity);
        if (material instanceof THREE.MeshStandardMaterial) {
          values.push(material.emissiveIntensity, ...material.emissive.toArray());
        }
      }
    }
  });
  return unsigned(values);
}

function solidExtent(array: OrbitalArray): { radius: number; low: number; high: number } {
  array.group.updateMatrixWorld(true);
  const extent = { radius: 0, low: Infinity, high: -Infinity };
  const point = new THREE.Vector3();
  const instance = new THREE.Matrix4();
  for (const mesh of meshesOf(array)) {
    if (BEAM_NAMES.has(mesh.name)) continue;
    const position = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      instance.identity();
      if (mesh instanceof THREE.InstancedMesh) mesh.getMatrixAt(copy, instance);
      for (let i = 0; i < position.count; i += 1) {
        point.set(position.getX(i), position.getY(i), position.getZ(i));
        point.applyMatrix4(instance).applyMatrix4(mesh.matrixWorld);
        extent.radius = Math.max(extent.radius, Math.hypot(point.x, point.z));
        extent.low = Math.min(extent.low, point.y);
        extent.high = Math.max(extent.high, point.y);
      }
    }
  }
  return extent;
}

describe('orbitalArray model', () => {
  it('fills its announced envelope and never leaves it', () => {
    const array = create();
    array.tick(0, 1, -1, false);
    const rest = solidExtent(array);
    expect(rest.high).toBeGreaterThan(1.78);
    expect(rest.radius).toBeGreaterThan(0.85);

    for (const activation of [0, 0.5, 1]) {
      for (const age of [-1, 0.04, recoilPeak, 0.3, 1.2]) {
        for (const seconds of [0, 3.7, 11.3]) {
          array.tick(seconds, activation, age, false);
          const extent = solidExtent(array);
          expect(extent.radius).toBeLessThanOrEqual(ORBITAL_ARRAY.radius + 1e-4);
          expect(extent.low).toBeGreaterThanOrEqual(-1e-4);
          expect(extent.high).toBeLessThanOrEqual(ORBITAL_ARRAY.height + 1e-4);
        }
      }
    }
  });

  it('stays within 23 draw calls, one shadow pass included', () => {
    const array = create();
    array.tick(1, 1, 0.2, false);
    const meshes = meshesOf(array);
    const casters = meshes.filter((mesh) => mesh.castShadow);
    expect(meshes.length + casters.length).toBeLessThanOrEqual(23);
    for (const mesh of meshes) {
      const materials = materialsOf(mesh);
      expect(materials).toHaveLength(1);
      // A double-sided transparent material would cost a second call.
      expect(materials[0]?.side).toBe(THREE.FrontSide);
    }
    expect(meshes.some((mesh) => BEAM_NAMES.has(mesh.name) && mesh.castShadow)).toBe(false);
  });

  it('uses only untextured materials and no lights, sprites or points', () => {
    const array = create();
    array.group.traverse((object) => {
      expect(object).not.toBeInstanceOf(THREE.Light);
      expect(object).not.toBeInstanceOf(THREE.Sprite);
      expect(object).not.toBeInstanceOf(THREE.Points);
    });
    for (const mesh of meshesOf(array)) {
      for (const material of materialsOf(mesh)) {
        for (const value of Object.values(material)) {
          expect(value).not.toBeInstanceOf(THREE.Texture);
        }
        if (!BEAM_NAMES.has(mesh.name)) {
          expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
        }
      }
    }
  });

  it('builds finite geometry with unit normals that agree with the winding', () => {
    const array = create();
    const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const normal = new THREE.Vector3();
    const edgeA = new THREE.Vector3();
    const edgeB = new THREE.Vector3();
    let triangles = 0;

    for (const mesh of meshesOf(array)) {
      const position = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error(`${mesh.name} has no index`);
      let broken = 0;
      let inverted = 0;

      for (let i = 0; i < position.count; i += 1) {
        normal.set(normals.getX(i), normals.getY(i), normals.getZ(i));
        const finite = Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i));
        if (!finite || !(Math.abs(normal.length() - 1) < 1e-3)) broken += 1;
      }
      for (let i = 0; i < index.count; i += 3) {
        corners.forEach((corner, offset) => {
          const vertex = index.getX(i + offset);
          corner.set(position.getX(vertex), position.getY(vertex), position.getZ(vertex));
        });
        edgeA.subVectors(corners[1], corners[0]);
        edgeB.subVectors(corners[2], corners[0]);
        edgeA.cross(edgeB);
        const vertex = index.getX(i);
        normal.set(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex));
        if (!(edgeA.dot(normal) > 0)) inverted += 1;
      }

      expect(broken, mesh.name).toBe(0);
      expect(inverted, mesh.name).toBe(0);
      const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      triangles += (index.count / 3) * copies;
    }
    expect(triangles).toBeGreaterThan(1000);
    expect(triangles).toBeLessThan(25000);
  });

  it('is reproducible from its seed', () => {
    const colorsOf = (array: OrbitalArray): number[] =>
      meshesOf(array).flatMap((mesh) => Array.from(mesh.geometry.getAttribute('color').array));
    const first = create(42);
    const twin = create(42);
    const other = create(43);
    expect(colorsOf(twin)).toEqual(colorsOf(first));
    expect(snapshot(twin)).toEqual(snapshot(first));
    expect(colorsOf(other)).not.toEqual(colorsOf(first));
  });

  it.each([Number.NaN, Infinity, -Infinity, -12.5, 1e20])('accepts the seed %s', (seed) => {
    const array = create(seed);
    array.tick(1, 1, 0.1, false);
    expect(snapshot(array).every(Number.isFinite)).toBe(true);
    expect(solidExtent(array).radius).toBeLessThanOrEqual(ORBITAL_ARRAY.radius + 1e-4);
  });
});

describe('orbitalArray muzzle marker', () => {
  it('sits at Y 1.8 on the axis when ready, and close to it when dormant', () => {
    const array = create();
    array.tick(4, 1, -1, false);
    const position = node(array, 'orbitalMuzzle').getWorldPosition(new THREE.Vector3());
    expect(position.x).toBeCloseTo(0, 6);
    expect(position.y).toBeCloseTo(1.8, 6);
    expect(position.z).toBeCloseTo(0, 6);

    array.tick(4, 0, -1, false);
    expect(Math.abs(muzzleHeight(array) - 1.8)).toBeLessThan(0.002);
  });

  it('follows the transform of the parent', () => {
    const array = create();
    const parent = new THREE.Group();
    parent.position.set(10, 2, -3);
    parent.scale.setScalar(2);
    parent.add(array.group);
    array.tick(0, 1, -1, false);
    const position = node(array, 'orbitalMuzzle').getWorldPosition(new THREE.Vector3());
    expect(position.x).toBeCloseTo(10, 5);
    expect(position.y).toBeCloseTo(5.6, 5);
    expect(position.z).toBeCloseTo(-3, 5);
  });
});

describe('orbitalArray activation', () => {
  it('opens the vanes, raises the barrel and fills the gauges', () => {
    const array = create();
    const upright = new THREE.Quaternion();
    array.tick(2, 0, -1, false);
    const closed = vaneAngle(array);
    const dormantLean = node(array, 'orbitalCradle').quaternion.angleTo(upright);
    const emptyGauge = node(array, 'orbitalCells').scale.y;
    const dimRails = standardMaterial(array, 'orbitalBarrelGlow').emissiveIntensity;

    array.tick(2, 1, -1, false);
    expect(vaneAngle(array)).toBeGreaterThan(closed + 0.3);
    expect(dormantLean).toBeGreaterThan(0.01);
    expect(node(array, 'orbitalCradle').quaternion.angleTo(upright)).toBeCloseTo(0, 6);
    expect(emptyGauge).toBeLessThan(0.1);
    expect(node(array, 'orbitalCells').scale.y).toBe(1);
    expect(standardMaterial(array, 'orbitalBarrelGlow').emissiveIntensity).toBeGreaterThan(dimRails);
  });

  it('moves the vanes and the antenna with the clock', () => {
    const array = create();
    array.tick(0, 0.6, -1, false);
    const vane = vaneAngle(array);
    const yaw = node(array, 'orbitalAntenna').rotation.y;
    array.tick(1.3, 0.6, -1, false);
    expect(vaneAngle(array)).not.toBeCloseTo(vane, 4);
    expect(node(array, 'orbitalAntenna').rotation.y).not.toBeCloseTo(yaw, 4);
  });
});

describe('orbitalArray shot', () => {
  it('shows no beam without a shot', () => {
    const array = create();
    for (const age of [-1, -0.001, shotDuration, 60]) {
      array.tick(0, 1, age, false);
      expect(node(array, 'orbitalBeamCore').visible).toBe(false);
      expect(node(array, 'orbitalBeamTrace').visible).toBe(false);
      expect(muzzleHeight(array)).toBeCloseTo(1.8, 6);
    }
  });

  it('drives a vertical beam up to Y 8.5, then holds it there', () => {
    const array = create();
    let previous = 0;
    for (const ratio of [0.1, 0.3, 0.6, 0.9]) {
      array.tick(0, 1, beamRise * ratio, false);
      const tip = beamTip(array);
      expect(node(array, 'orbitalBeamCore').visible).toBe(true);
      expect(tip).toBeGreaterThan(previous);
      expect(tip).toBeLessThan(beamTop);
      previous = tip;
    }
    for (const age of [beamRise, 0.2, 0.35, 0.6]) {
      array.tick(0, 1, age, false);
      expect(beamTip(array)).toBeCloseTo(beamTop, 4);
      expect(beamTip(array, 'orbitalBeamTrace')).toBeCloseTo(beamTop, 4);
    }
    const beam = node(array, 'orbitalBeamCore');
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(
      beam.getWorldQuaternion(new THREE.Quaternion()),
    );
    expect(up.y).toBeCloseTo(1, 6);
  });

  it('keeps the foot of the beam inside the recoiling muzzle', () => {
    const array = create();
    for (const activation of [0, 1]) {
      for (const age of [0.02, recoilPeak, 0.3, 0.7]) {
        array.tick(5, activation, age, false);
        const muzzle = node(array, 'orbitalMuzzle').getWorldPosition(new THREE.Vector3());
        const foot = node(array, 'orbitalBeamCore').getWorldPosition(new THREE.Vector3());
        expect(foot.x).toBeCloseTo(muzzle.x, 6);
        expect(foot.z).toBeCloseTo(muzzle.z, 6);
        expect(muzzle.y - foot.y).toBeGreaterThan(0);
        expect(muzzle.y - foot.y).toBeLessThan(0.07);
      }
    }
  });

  it('recoils sharply, then returns to battery without overshoot', () => {
    const array = create();
    array.tick(0, 1, 0, false);
    expect(muzzleHeight(array)).toBeCloseTo(1.8, 6);
    array.tick(0, 1, recoilPeak / 2, false);
    expect(muzzleHeight(array)).toBeLessThan(1.7);
    array.tick(0, 1, recoilPeak, false);
    expect(muzzleHeight(array)).toBeCloseTo(1.8 - recoilTravel, 6);

    let previous = muzzleHeight(array);
    for (let age = recoilPeak + 0.05; age < recoilEnd; age += 0.05) {
      array.tick(0, 1, age, false);
      const height = muzzleHeight(array);
      expect(height).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(height).toBeLessThanOrEqual(1.8 + 1e-9);
      previous = height;
    }
    array.tick(0, 1, recoilEnd, false);
    expect(muzzleHeight(array)).toBeCloseTo(1.8, 6);
  });

  it('leaves an afterglow that outlives the beam core and fades by 2.4 s', () => {
    const array = create();
    const vaneHeat = (): number => standardMaterial(array, 'orbitalVanes').emissiveIntensity;
    let previousHeat = Infinity;
    let previousTrace = Infinity;
    for (const age of [0.1, 0.5, 1, 1.6, 2.2]) {
      array.tick(0, 1, age, false);
      expect(vaneHeat()).toBeGreaterThan(0);
      expect(vaneHeat()).toBeLessThan(previousHeat);
      expect(opacityOf(array, 'orbitalBeamTrace')).toBeLessThan(previousTrace);
      previousHeat = vaneHeat();
      previousTrace = opacityOf(array, 'orbitalBeamTrace');
    }
    array.tick(0, 1, 1, false);
    expect(node(array, 'orbitalBeamCore').visible).toBe(false);
    expect(node(array, 'orbitalBeamTrace').visible).toBe(true);
    array.tick(0, 1, shotDuration, false);
    expect(vaneHeat()).toBeCloseTo(0, 9);
  });

  it('empties the capacitors, then recharges them', () => {
    const array = create();
    const gauge = (age: number): number => {
      array.tick(0, 1, age, false);
      return node(array, 'orbitalCells').scale.y;
    };
    expect(gauge(0)).toBe(1);
    expect(gauge(0.2)).toBeLessThan(0.1);
    expect(gauge(1.45)).toBeGreaterThan(0.3);
    expect(gauge(1.45)).toBeLessThan(0.7);
    expect(gauge(shotDuration)).toBe(1);
  });

  it('starts and ends without a visible jump', () => {
    const array = create();
    // Visibility flags are discrete, so compare the solid parts only.
    const solids = (name: string): boolean => !BEAM_NAMES.has(name);
    for (const [from, to] of [
      [-1, 1e-5],
      [shotDuration - 1e-5, shotDuration],
    ] as const) {
      array.tick(9, 1, from, false);
      const before = snapshot(array, solids);
      array.tick(9, 1, to, false);
      const after = snapshot(array, solids);
      const jump = Math.max(...after.map((value, i) => Math.abs(value - (before[i] ?? NaN))));
      expect(jump).toBeLessThan(0.01);
    }
  });
});

describe('orbitalArray frame stability', () => {
  it('gives the same pose whatever the frame rate', () => {
    const fastDisplay = create(5);
    const slowDisplay = create(5);
    for (let frame = 0; frame <= 240; frame += 1) {
      fastDisplay.tick(frame / 240, 1, frame / 240 - 0.5, false);
    }
    slowDisplay.tick(1, 1, 0.5, false);
    expect(snapshot(fastDisplay)).toEqual(snapshot(slowDisplay));
  });

  it('reuses every object, buffer and material between frames', () => {
    const array = create();
    const resources = (): unknown[] => {
      const list: unknown[] = [];
      array.group.traverse((object) => {
        list.push(object);
        if (object instanceof THREE.InstancedMesh) {
          list.push(object.instanceMatrix, object.instanceMatrix.array, object.instanceColor);
        }
      });
      for (const mesh of meshesOf(array)) {
        list.push(mesh.geometry, ...materialsOf(mesh));
        for (const name of ['position', 'normal', 'color']) {
          const attribute = mesh.geometry.getAttribute(name);
          list.push(attribute, attribute.array);
        }
      }
      return list;
    };
    const versions = (): number[] =>
      meshesOf(array).flatMap((mesh) => materialsOf(mesh).map((material) => material.version));

    const before = resources();
    const versionsBefore = versions();
    for (let frame = 0; frame < 300; frame += 1) {
      array.tick(frame / 60, (frame % 100) / 99, frame / 60 - 1, frame % 50 === 0);
    }
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
    // An unchanged version means that no shader recompilation was requested.
    expect(versions()).toEqual(versionsBefore);
  });
});

describe('orbitalArray invalid inputs', () => {
  const bad = [Number.NaN, Infinity, -Infinity];

  it('keeps every value finite', () => {
    const array = create();
    for (const value of [...bad, 1e300, -1e300]) {
      for (const reduced of [false, true]) {
        array.tick(value, 1, 0.1, reduced);
        expect(snapshot(array).every(Number.isFinite)).toBe(true);
        array.tick(1, value, 0.1, reduced);
        expect(snapshot(array).every(Number.isFinite)).toBe(true);
        array.tick(1, 1, value, reduced);
        expect(snapshot(array).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('falls back to clock 0, dormant and no shot', () => {
    const array = create();
    const pose = (seconds: number, activation: number, age: number): number[] => {
      array.tick(seconds, activation, age, false);
      return snapshot(array);
    };
    for (const value of bad) {
      expect(pose(value, 0.4, -1)).toEqual(pose(0, 0.4, -1));
      expect(pose(3, value, -1)).toEqual(pose(3, 0, -1));
      expect(pose(3, 1, value)).toEqual(pose(3, 1, -1));
    }
  });

  it('clamps the activation', () => {
    const array = create();
    const pose = (activation: number): number[] => {
      array.tick(3, activation, -1, false);
      return snapshot(array);
    };
    expect(pose(8)).toEqual(pose(1));
    expect(pose(-8)).toEqual(pose(0));
  });
});

describe('orbitalArray reduced motion', () => {
  it('ignores the clock', () => {
    const array = create();
    for (const age of [-1, 0.5]) {
      array.tick(0, 1, age, true);
      const still = snapshot(array);
      array.tick(37.21, 1, age, true);
      expect(snapshot(array)).toEqual(still);
    }
  });

  it('holds the structure still during the whole shot', () => {
    const array = create();
    const moving = ['orbitalCradle', 'orbitalBarrel', 'orbitalAntenna', 'orbitalCells'];
    const pose = (): number[] =>
      unsigned([
        ...moving.flatMap((name) => {
          const object = node(array, name);
          return [...object.position.toArray(), ...object.quaternion.toArray(), object.scale.y];
        }),
        ...vanesOf(array).instanceMatrix.array,
      ]);
    array.tick(0, 1, -1, true);
    const still = pose();
    for (const age of [0.03, recoilPeak, 0.2, 0.4, 1.5, 2.3]) {
      array.tick(age * 10, 1, age, true);
      expect(pose()).toEqual(still);
      expect(muzzleHeight(array)).toBeCloseTo(1.8, 6);
    }
  });

  it('shows a full-height, dimmer beam with a single rise and fall', () => {
    const array = create();
    const levels: number[] = [];
    for (let age = 0.02; age < shotDuration; age += 0.02) {
      array.tick(0, 1, age, true);
      expect(beamTip(array)).toBeCloseTo(beamTop, 4);
      expect(node(array, 'orbitalBeamCore').scale.x).toBe(1);
      levels.push(opacityOf(array, 'orbitalBeamCore'));
    }
    const peak = Math.max(...levels);
    const top = levels.indexOf(peak);
    expect(peak).toBeGreaterThan(0.3);
    expect(peak).toBeLessThanOrEqual(0.5);
    levels.forEach((level, i) => {
      const previous = levels[i - 1];
      if (previous === undefined) return;
      if (i <= top) expect(level).toBeGreaterThanOrEqual(previous);
      else expect(level).toBeLessThanOrEqual(previous);
    });
  });

  it('uses two still poses for the activation', () => {
    const array = create();
    const angle = (activation: number): number => {
      array.tick(0, activation, -1, true);
      return vaneAngle(array);
    };
    expect(angle(0.2)).toBe(angle(0));
    expect(angle(0.8)).toBe(angle(1));
    expect(angle(1)).toBeGreaterThan(angle(0));
  });
});

describe('orbitalArray disposal', () => {
  it('releases each owned resource exactly once', () => {
    const array = create();
    const counts = new Map<string, number>();
    const watched = new Set<string>();
    const watch = (uuid: string): (() => void) => {
      watched.add(uuid);
      return () => {
        counts.set(uuid, (counts.get(uuid) ?? 0) + 1);
      };
    };
    for (const mesh of meshesOf(array)) {
      const { geometry } = mesh;
      if (!watched.has(geometry.uuid)) geometry.addEventListener('dispose', watch(geometry.uuid));
      for (const material of materialsOf(mesh)) {
        if (!watched.has(material.uuid)) material.addEventListener('dispose', watch(material.uuid));
      }
    }
    array.dispose();
    array.dispose();
    expect(watched.size).toBeGreaterThan(0);
    expect(counts.size).toBe(watched.size);
    expect([...counts.values()].every((count) => count === 1)).toBe(true);
  });

  it('leaves the resources and the scene of the caller alone', () => {
    const array = create();
    const scene = new THREE.Scene();
    scene.add(array.group);
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshBasicMaterial();
    let released = 0;
    geometry.addEventListener('dispose', () => {
      released += 1;
    });
    material.addEventListener('dispose', () => {
      released += 1;
    });
    const onGroup = new THREE.Mesh(geometry, material);
    const onMuzzle = new THREE.Mesh(geometry, material);
    array.group.add(onGroup);
    node(array, 'orbitalMuzzle').add(onMuzzle);

    array.dispose();
    expect(released).toBe(0);
    expect(array.group.parent === scene).toBe(true);
    expect(array.group.children).toHaveLength(1);
    expect(array.group.children[0] === onGroup).toBe(true);
    geometry.dispose();
    material.dispose();
  });

  it('ignores ticks after disposal and spares other instances', () => {
    const array = create(1);
    const neighbour = create(1);
    const barrel = node(array, 'orbitalBarrel');
    const own = new Set<unknown>(meshesOf(array).map((mesh) => mesh.geometry));
    expect(meshesOf(neighbour).some((mesh) => own.has(mesh.geometry))).toBe(false);

    array.tick(0, 1, -1, false);
    array.dispose();
    expect(() => array.tick(1, 1, recoilPeak, false)).not.toThrow();
    expect(barrel.position.y).toBeCloseTo(0, 9);
    neighbour.tick(1, 1, recoilPeak, false);
    expect(node(neighbour, 'orbitalBarrel').position.y).toBeCloseTo(-recoilTravel, 9);
  });
});
