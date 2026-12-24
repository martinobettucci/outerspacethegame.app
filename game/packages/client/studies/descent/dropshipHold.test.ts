/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DROPSHIP_HOLD_METRICS, dropshipHold, type DropshipHold } from './dropshipHold';

const LANDED = 0;
const APPROACH = 5;
const SHUT = 0;
const OPEN = 1;
const STEADY = true;
const LIVELY = false;

const GEAR_STROKE = 0.03;
const GEAR_STOW = (100 * Math.PI) / 180;
const GEAR_DOOR_SWING = (100 * Math.PI) / 180;
const ACTUATOR_STAGE = 0.235;

type StandardMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

function meshesOf(root: THREE.Object3D): StandardMesh[] {
  const found: StandardMesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object as StandardMesh);
  });
  return found;
}

function part(ship: DropshipHold, name: string): THREE.Object3D {
  const object = ship.group.getObjectByName(name);
  if (!object) throw new Error(`Missing part: ${name}`);
  return object;
}

function lampLevel(ship: DropshipHold, name: string): number {
  return (part(ship, name) as StandardMesh).material.emissiveIntensity;
}

function attribute(geometry: THREE.BufferGeometry, name: string): THREE.BufferAttribute {
  return geometry.getAttribute(name) as THREE.BufferAttribute;
}

/** Exact bounds from transformed vertices; rotated bounding boxes would be too large. */
function boundsOf(ship: DropshipHold, root: THREE.Object3D = ship.group): THREE.Box3 {
  ship.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const mesh of meshesOf(root)) {
    const position = attribute(mesh.geometry, 'position');
    for (let i = 0; i < position.count; i += 1) {
      box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    }
  }
  return box;
}

/**
 * Everything a frame can change: world matrices and lamp levels. Adding 0 turns -0 into
 * +0, which `toEqual` would otherwise report as a difference.
 */
function snapshot(ship: DropshipHold): number[] {
  ship.group.updateMatrixWorld(true);
  const values: number[] = [];
  for (const mesh of meshesOf(ship.group)) {
    for (const element of mesh.matrixWorld.elements) values.push(element + 0);
    values.push(mesh.material.emissiveIntensity);
  }
  return values;
}

function worldPoint(ship: DropshipHold, name: string, x: number, y: number, z: number): THREE.Vector3 {
  ship.group.updateMatrixWorld(true);
  return part(ship, name).localToWorld(new THREE.Vector3(x, y, z));
}

/** Evenly spaced fractions from 0 to 1, both included. */
const steps = (count: number): number[] => Array.from({ length: count + 1 }, (_, i) => i / count);

describe('dropshipHold: landed geometry', () => {
  it.each([0, 1, 42, -7, 0.5, 1e300, Number.NaN, Number.POSITIVE_INFINITY])(
    'keeps the published envelope for seed %s',
    (seed) => {
      const ship = dropshipHold(seed);
      ship.tick(0, LANDED, SHUT, STEADY);
      const { min, max } = boundsOf(ship);
      expect(min.x).toBeCloseTo(-DROPSHIP_HOLD_METRICS.length / 2, 5);
      expect(max.x).toBeCloseTo(DROPSHIP_HOLD_METRICS.length / 2, 5);
      expect(min.z).toBeCloseTo(-DROPSHIP_HOLD_METRICS.width / 2, 5);
      expect(max.z).toBeCloseTo(DROPSHIP_HOLD_METRICS.width / 2, 5);
      expect(min.y).toBeCloseTo(0, 5);
      expect(max.y).toBeCloseTo(DROPSHIP_HOLD_METRICS.height, 5);
      ship.dispose();
    },
  );

  it('finishes the cargo deck at Y 0.27', () => {
    const ship = dropshipHold(3);
    ship.tick(0, LANDED, OPEN, STEADY);
    const hold = part(ship, 'cargo-hold') as StandardMesh;
    const position = attribute(hold.geometry, 'position');
    const normal = attribute(hold.geometry, 'normal');
    let deckVertices = 0;
    for (let i = 0; i < position.count; i += 1) {
      const onDeck = Math.abs(position.getY(i) - DROPSHIP_HOLD_METRICS.floorY) < 1e-6;
      if (onDeck && normal.getY(i) > 0.99) deckVertices += 1;
    }
    expect(deckVertices).toBeGreaterThan(100);
    expect(part(ship, 'dropship-craft').position.y).toBeCloseTo(0, 12);
    ship.dispose();
  });

  it('faces -X: canopy forward, drives and ramp aft', () => {
    const ship = dropshipHold(3);
    ship.tick(0, LANDED, SHUT, STEADY);
    expect(boundsOf(ship, part(ship, 'canopy')).max.x).toBeLessThan(-0.5);
    expect(boundsOf(ship, part(ship, 'drive-throats')).min.x).toBeGreaterThan(1);
    expect(boundsOf(ship, part(ship, 'ramp')).min.x).toBeGreaterThan(0.7);
    ship.dispose();
  });
});

describe('dropshipHold: ramp', () => {
  it('touches down exactly at X 1.68, Y 0, across a width of 0.76', () => {
    const ship = dropshipHold(8);
    ship.tick(0, LANDED, OPEN, LIVELY);
    const { min, max } = boundsOf(ship, part(ship, 'ramp'));
    expect(max.x).toBeCloseTo(DROPSHIP_HOLD_METRICS.rampTipX, 5);
    expect(min.y).toBeCloseTo(DROPSHIP_HOLD_METRICS.rampTipY, 5);
    expect(max.z - min.z).toBeCloseTo(DROPSHIP_HOLD_METRICS.rampWidth, 5);
    expect(max.z).toBeCloseTo(-min.z, 5);
    expect(boundsOf(ship).max.x).toBeCloseTo(DROPSHIP_HOLD_METRICS.rampTipX, 5);
    ship.dispose();
  });

  it('meets the ground along the tip line only', () => {
    const ship = dropshipHold(8);
    ship.tick(0, LANDED, OPEN, STEADY);
    ship.group.updateMatrixWorld(true);
    const point = new THREE.Vector3();
    let tipVertices = 0;
    let strayVertices = 0;
    for (const mesh of meshesOf(part(ship, 'ramp'))) {
      const position = attribute(mesh.geometry, 'position');
      for (let i = 0; i < position.count; i += 1) {
        point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        if (point.y > 1e-5) continue;
        if (Math.abs(point.x - DROPSHIP_HOLD_METRICS.rampTipX) < 1e-5) tipVertices += 1;
        else strayVertices += 1;
      }
    }
    expect(tipVertices).toBeGreaterThan(0);
    expect(strayVertices).toBe(0);
    ship.dispose();
  });

  it('turns steadily outwards and never cuts into the ground', () => {
    const ship = dropshipHold(8);
    const ramp = part(ship, 'ramp');
    let previous = Number.POSITIVE_INFINITY;
    for (const doors of steps(25)) {
      ship.tick(doors, LANDED, doors, LIVELY);
      expect(ramp.rotation.z).toBeLessThan(previous);
      previous = ramp.rotation.z;
      expect(boundsOf(ship, ramp).min.y).toBeGreaterThan(-1e-5);
    }
    ship.dispose();
  });

  it('stays shut in the air, whatever the door input says', () => {
    const ship = dropshipHold(8);
    ship.tick(0, LANDED, SHUT, STEADY);
    const shutAngle = part(ship, 'ramp').rotation.z;
    for (const altitude of [5, 2, 0.5, 0.03, 0.01, 0.0021]) {
      ship.tick(1, altitude, OPEN, LIVELY);
      expect(part(ship, 'ramp').rotation.z).toBeCloseTo(shutAngle, 12);
    }
    ship.tick(1, DROPSHIP_HOLD_METRICS.contactAltitude, OPEN, LIVELY);
    expect(part(ship, 'ramp').rotation.z).toBeLessThan(0);
    expect(part(ship, 'dropship-craft').position.y).toBeCloseTo(0, 12);
    ship.dispose();
  });

  it('keeps the telescopic actuators joined to the ramp and engaged', () => {
    const ship = dropshipHold(8);
    const middle = part(ship, 'ramp-actuator-middle');
    const rod = part(ship, 'ramp-actuator-rod');
    for (const doors of steps(20)) {
      ship.tick(0, LANDED, doors, STEADY);
      const eye = worldPoint(ship, 'ramp-actuator-rod', ACTUATOR_STAGE, 0, 0);
      const lug = worldPoint(ship, 'ramp', 0.2, 0.06, 0);
      expect(eye.distanceTo(lug)).toBeLessThan(1e-9);
      expect(middle.position.x).toBeGreaterThanOrEqual(0);
      expect(middle.position.x).toBeLessThan(ACTUATOR_STAGE);
      expect(rod.position.x - middle.position.x).toBeLessThan(ACTUATOR_STAGE);
    }
    ship.dispose();
  });

  it('brightens the amber hold as the ramp opens', () => {
    const ship = dropshipHold(8);
    let previous = -1;
    for (const doors of steps(5)) {
      ship.tick(0, LANDED, doors, STEADY);
      expect(lampLevel(ship, 'cargo-lamps')).toBeGreaterThan(previous);
      previous = lampLevel(ship, 'cargo-lamps');
    }
    ship.dispose();
  });
});

describe('dropshipHold: descent', () => {
  it('follows altitude inside the group without writing the group transform', () => {
    const ship = dropshipHold(5);
    ship.group.position.set(3, 4, -2);
    ship.group.rotation.set(0.1, 0.7, 0);
    ship.group.scale.setScalar(2);
    for (const altitude of [5, 3.3, 1, 0.2, 0]) {
      ship.tick(altitude * 3, altitude, SHUT, STEADY);
      expect(part(ship, 'dropship-craft').position.y).toBeCloseTo(altitude, 12);
    }
    expect(ship.group.position.toArray()).toEqual([3, 4, -2]);
    expect(ship.group.rotation.x).toBe(0.1);
    expect(ship.group.rotation.y).toBe(0.7);
    expect(ship.group.scale.toArray()).toEqual([2, 2, 2]);
    ship.dispose();
  });

  it('approaches with gear stowed above the belly and nacelles tilted', () => {
    const ship = dropshipHold(5);
    ship.tick(0, APPROACH, SHUT, STEADY);
    for (const name of ['gear-front-feet', 'gear-rear-feet']) {
      expect(boundsOf(ship, part(ship, name)).min.y).toBeGreaterThan(APPROACH + 0.215);
    }
    expect(part(ship, 'nacelle-left').rotation.z).toBeGreaterThan(0.5);
    expect(part(ship, 'gear-front-door-left').rotation.x).toBeCloseTo(0, 10);
    ship.dispose();
  });

  it('opens the gear doors fully before any leg moves, on the way down', () => {
    const ship = dropshipHold(5);
    let previousLeg = Number.NEGATIVE_INFINITY;
    for (const progress of steps(100)) {
      ship.tick(progress * 8, APPROACH * (1 - progress), SHUT, LIVELY);
      for (const name of ['gear-front', 'gear-rear']) {
        const angle = part(ship, `${name}-leg`).rotation.z;
        const left = part(ship, `${name}-door-left`).rotation.x;
        const right = part(ship, `${name}-door-right`).rotation.x;
        expect(left + right).toBeCloseTo(0, 12);
        if (angle > -GEAR_STOW + 1e-9) expect(right).toBeCloseTo(GEAR_DOOR_SWING, 9);
      }
      const leg = part(ship, 'gear-front-leg').rotation.z;
      expect(leg).toBeGreaterThanOrEqual(previousLeg);
      previousLeg = leg;
    }
    expect(previousLeg).toBeCloseTo(0, 12);
    ship.dispose();
  });

  it('has legs down and level feet well before contact', () => {
    const ship = dropshipHold(5);
    for (const altitude of [2.4, 2, 1.6]) {
      ship.tick(0, altitude, SHUT, STEADY);
      const leg = part(ship, 'gear-front-leg').rotation.z;
      const foot = part(ship, 'gear-front-feet').rotation.z;
      expect(leg).toBeLessThan(0);
      expect(leg + foot).toBeCloseTo(0, 12);
    }
    ship.tick(0, 1.2, SHUT, STEADY);
    expect(part(ship, 'gear-front-leg').rotation.z).toBeCloseTo(0, 12);
    ship.dispose();
  });

  it('compresses the struts: soles rest on the ground while the hull settles', () => {
    const ship = dropshipHold(5);
    for (const altitude of [1, 0.3, 0.06, 0.03, 0.02, 0.01, 0]) {
      ship.tick(0, altitude, SHUT, STEADY);
      const expected = Math.max(0, altitude - GEAR_STROKE);
      for (const name of ['gear-front-feet', 'gear-rear-feet']) {
        expect(boundsOf(ship, part(ship, name)).min.y).toBeCloseTo(expected, 5);
      }
    }
    ship.dispose();
  });

  it('never drives any part below ground, sway included', () => {
    const ship = dropshipHold(5);
    for (const altitude of [5, 3, 2.2, 1.7, 1.2, 0.8, 0.5, 0.3, 0.15, 0.05, 0.01, 0]) {
      for (const seconds of [0, 2.3, 7.1]) {
        ship.tick(seconds, altitude, SHUT, LIVELY);
        expect(boundsOf(ship).min.y).toBeGreaterThan(-1e-5);
      }
    }
    ship.dispose();
  });

  it('levels the craft, centres the nacelles and cools the throats on landing', () => {
    const ship = dropshipHold(5);
    ship.tick(12.3, 0.5, SHUT, LIVELY);
    const hoverLift = lampLevel(ship, 'nacelle-left-throat');
    ship.tick(12.4, LANDED, SHUT, LIVELY);
    const craft = part(ship, 'dropship-craft');
    for (const value of [craft.position.x, craft.position.z, craft.rotation.x, craft.rotation.z]) {
      expect(value).toBeCloseTo(0, 12);
    }
    expect(part(ship, 'nacelle-left').rotation.z).toBeCloseTo(0, 12);
    expect(part(ship, 'nacelle-right').rotation.z).toBeCloseTo(0, 12);
    expect(lampLevel(ship, 'nacelle-left-throat')).toBeLessThan(hoverLift * 0.2);
    ship.dispose();
  });
});

describe('dropshipHold: timing', () => {
  it('gives the same pose at 10, 60 and 240 frames per second', () => {
    const poseAfter = (rate: number): number[] => {
      const ship = dropshipHold(11);
      const duration = 4;
      for (let frame = 0; frame <= duration * rate; frame += 1) {
        const seconds = frame / rate;
        ship.tick(seconds, APPROACH - seconds, SHUT, LIVELY);
      }
      const pose = snapshot(ship);
      ship.dispose();
      return pose;
    };
    const reference = poseAfter(60);
    expect(poseAfter(10)).toEqual(reference);
    expect(poseAfter(240)).toEqual(reference);
  });

  it('can be rewound', () => {
    const ship = dropshipHold(11);
    ship.tick(3, 2, SHUT, LIVELY);
    const before = snapshot(ship);
    ship.tick(9, LANDED, OPEN, LIVELY);
    expect(snapshot(ship)).not.toEqual(before);
    ship.tick(3, 2, SHUT, LIVELY);
    expect(snapshot(ship)).toEqual(before);
    ship.dispose();
  });

  it('wraps its clock without a jump', () => {
    const ship = dropshipHold(11);
    ship.tick(600 - 1e-6, 3, SHUT, LIVELY);
    const before = snapshot(ship);
    ship.tick(600 + 1e-6, 3, SHUT, LIVELY);
    const after = snapshot(ship);
    let jump = 0;
    before.forEach((value, i) => {
      jump = Math.max(jump, Math.abs(value - (after[i] ?? Number.POSITIVE_INFINITY)));
    });
    expect(jump).toBeLessThan(1e-3);
    ship.dispose();
  });

  it('keeps hazard flashes under three per second, both groups combined', () => {
    const ship = dropshipHold(11);
    const seconds = 10;
    let flashes = 0;
    for (const name of ['hazard-lamps-a', 'hazard-lamps-b']) {
      let lit = false;
      for (let frame = 0; frame < seconds * 120; frame += 1) {
        ship.tick(frame / 120, 3, SHUT, LIVELY);
        const level = lampLevel(ship, name);
        if (!lit && level > 1) {
          flashes += 1;
          lit = true;
        } else if (level < 0.6) {
          lit = false;
        }
      }
    }
    expect(flashes).toBeGreaterThan(5);
    expect(flashes / seconds).toBeLessThan(3);
    ship.dispose();
  });
});

describe('dropshipHold: reduced motion', () => {
  it.each([
    [5, 0],
    [2, 0],
    [0.4, 0],
    [0, 0.5],
    [0, 1],
  ])('does not change with time at altitude %s, doors %s', (altitude, doors) => {
    const ship = dropshipHold(21);
    ship.tick(0, altitude, doors, STEADY);
    const reference = snapshot(ship);
    for (const seconds of [0.2, 1.7, 33.3, 5000]) {
      ship.tick(seconds, altitude, doors, STEADY);
      expect(snapshot(ship)).toEqual(reference);
    }
    ship.dispose();
  });

  it('stays level with lit hazard lamps, and still reports altitude and ramp', () => {
    const ship = dropshipHold(21);
    ship.tick(4, 3, SHUT, STEADY);
    const craft = part(ship, 'dropship-craft');
    expect(craft.position.y).toBeCloseTo(3, 12);
    for (const value of [craft.position.x, craft.position.z, craft.rotation.x, craft.rotation.z]) {
      expect(value).toBeCloseTo(0, 12);
    }
    expect(lampLevel(ship, 'hazard-lamps-a')).toBeGreaterThan(0.3);
    expect(lampLevel(ship, 'hazard-lamps-a')).toBe(lampLevel(ship, 'hazard-lamps-b'));
    ship.tick(5, LANDED, OPEN, STEADY);
    expect(boundsOf(ship, part(ship, 'ramp')).max.x).toBeCloseTo(DROPSHIP_HOLD_METRICS.rampTipX, 5);
    ship.dispose();
  });

  it('does move with time when motion is allowed', () => {
    const ship = dropshipHold(21);
    ship.tick(0, 3, SHUT, LIVELY);
    const reference = snapshot(ship);
    ship.tick(1.7, 3, SHUT, LIVELY);
    expect(snapshot(ship)).not.toEqual(reference);
    ship.dispose();
  });
});

describe('dropshipHold: input safety', () => {
  it('holds the last valid state on NaN', () => {
    const ship = dropshipHold(2);
    ship.tick(6, LANDED, 0.4, LIVELY);
    const reference = snapshot(ship);
    ship.tick(Number.NaN, Number.NaN, Number.NaN, LIVELY);
    expect(snapshot(ship)).toEqual(reference);
    ship.dispose();
  });

  it('starts in a safe approach pose when the first input is invalid', () => {
    const ship = dropshipHold(2);
    ship.tick(Number.NaN, Number.NaN, OPEN, STEADY);
    expect(part(ship, 'dropship-craft').position.y).toBeCloseTo(APPROACH, 12);
    expect(part(ship, 'ramp').rotation.z).toBeGreaterThan(2);
    ship.dispose();
  });

  it('clamps out-of-range altitude and doors', () => {
    const ship = dropshipHold(2);
    const craft = part(ship, 'dropship-craft');
    ship.tick(0, 80, SHUT, STEADY);
    expect(craft.position.y).toBeCloseTo(DROPSHIP_HOLD_METRICS.maxAltitude, 12);
    ship.tick(0, Number.POSITIVE_INFINITY, SHUT, STEADY);
    expect(craft.position.y).toBeCloseTo(DROPSHIP_HOLD_METRICS.maxAltitude, 12);
    ship.tick(0, -3, 9, STEADY);
    expect(craft.position.y).toBeCloseTo(0, 12);
    expect(boundsOf(ship, part(ship, 'ramp')).max.x).toBeCloseTo(DROPSHIP_HOLD_METRICS.rampTipX, 5);
    ship.tick(0, Number.NEGATIVE_INFINITY, -9, STEADY);
    expect(craft.position.y).toBeCloseTo(0, 12);
    expect(part(ship, 'ramp').rotation.z).toBeGreaterThan(2);
    ship.dispose();
  });

  it('produces finite output for extreme clocks', () => {
    const ship = dropshipHold(2);
    for (const seconds of [-1e9, 1e15, Number.MAX_VALUE, -Number.MAX_VALUE, Number.POSITIVE_INFINITY]) {
      ship.tick(seconds, 2.5, 0.5, LIVELY);
      expect(snapshot(ship).every((value) => Number.isFinite(value))).toBe(true);
    }
    ship.dispose();
  });
});

describe('dropshipHold: resources', () => {
  it('stays within 35 draws and a bounded triangle count', () => {
    const ship = dropshipHold(1);
    const meshes = meshesOf(ship.group);
    const triangles = meshes.reduce((sum, mesh) => sum + attribute(mesh.geometry, 'position').count / 3, 0);
    expect(meshes.length).toBeLessThanOrEqual(35);
    expect(meshes.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThan(60_000);
    ship.dispose();
  });

  it('uses opaque, untextured PBR materials and adds no light, sprite or line', () => {
    const ship = dropshipHold(1);
    ship.group.traverse((object) => {
      expect(object instanceof THREE.Group || object instanceof THREE.Mesh).toBe(true);
    });
    const materials = new Set(meshesOf(ship.group).map((mesh) => mesh.material));
    expect(materials.size).toBeLessThanOrEqual(9);
    for (const material of materials) {
      expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(material.transparent).toBe(false);
      for (const map of [material.map, material.normalMap, material.roughnessMap, material.emissiveMap]) {
        expect(map).toBeNull();
      }
    }
    ship.dispose();
  });

  it('supplies finite positions, unit normals, consistent winding and valid colours', () => {
    const ship = dropshipHold(1);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const sum = new THREE.Vector3();
    let badPositions = 0;
    let badNormals = 0;
    let badWinding = 0;
    let badColours = 0;
    for (const { geometry, material } of meshesOf(ship.group)) {
      const position = attribute(geometry, 'position');
      const normals = attribute(geometry, 'normal');
      expect(position.count).toBeGreaterThan(0);
      expect(position.count % 3).toBe(0);
      expect(normals.count).toBe(position.count);
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1).sub(a);
        c.fromBufferAttribute(position, i + 2).sub(a);
        if (!Number.isFinite(a.x + a.y + a.z + b.lengthSq() + c.lengthSq())) badPositions += 1;
        sum.set(0, 0, 0);
        for (let k = 0; k < 3; k += 1) {
          normal.fromBufferAttribute(normals, i + k);
          if (!(Math.abs(normal.length() - 1) < 1e-4)) badNormals += 1;
          sum.add(normal);
        }
        if (!(b.cross(c).dot(sum) > 0)) badWinding += 1;
      }
      if (!material.vertexColors) continue;
      const colours = attribute(geometry, 'color');
      expect(colours.count).toBe(position.count);
      for (let i = 0; i < colours.count; i += 1) {
        const low = Math.min(colours.getX(i), colours.getY(i), colours.getZ(i));
        const high = Math.max(colours.getX(i), colours.getY(i), colours.getZ(i));
        if (!(low >= 0 && high <= 1)) badColours += 1;
      }
    }
    expect({ badPositions, badNormals, badWinding, badColours }).toEqual({
      badPositions: 0,
      badNormals: 0,
      badWinding: 0,
      badColours: 0,
    });
    ship.dispose();
  });

  it('weathers the plating with varied vertex colours', () => {
    const ship = dropshipHold(1);
    const colours = attribute((part(ship, 'hull-plating') as StandardMesh).geometry, 'color');
    const shades = new Set<number>();
    for (let i = 0; i < colours.count; i += 1) shades.add(Math.round(colours.getX(i) * 255));
    expect(shades.size).toBeGreaterThan(40);
    ship.dispose();
  });

  it('replaces no resource and re-uploads no buffer while ticking', () => {
    const ship = dropshipHold(1);
    const describeResources = (): (string | number)[] =>
      meshesOf(ship.group).flatMap((mesh) => [
        mesh.uuid,
        mesh.geometry.uuid,
        mesh.material.uuid,
        mesh.material.version,
        attribute(mesh.geometry, 'position').version,
        attribute(mesh.geometry, 'normal').version,
      ]);
    const before = describeResources();
    for (let frame = 0; frame < 900; frame += 1) {
      ship.tick(frame / 60, Math.max(0, 5 - frame / 90), frame / 900, LIVELY);
    }
    expect(describeResources()).toEqual(before);
    ship.dispose();
  });

  it('is deterministic for a seed and varied across seeds', () => {
    const buffersFor = (seed: number, name: string): number[][] => {
      const ship = dropshipHold(seed);
      const buffers = meshesOf(ship.group)
        .filter((mesh) => mesh.material.vertexColors)
        .map((mesh) => Array.from(attribute(mesh.geometry, name).array));
      ship.dispose();
      return buffers;
    };
    const identical = (left: number[][], right: number[][]): boolean =>
      left.length === right.length &&
      left.every((buffer, index) => {
        const other = right[index];
        return other !== undefined && buffer.length === other.length && buffer.every((v, i) => v === other[i]);
      });
    const colours = buffersFor(77, 'color');
    expect(identical(colours, buffersFor(77, 'color'))).toBe(true);
    expect(identical(colours, buffersFor(78, 'color'))).toBe(false);
    expect(identical(buffersFor(77, 'position'), buffersFor(77, 'position'))).toBe(true);
  });
});

describe('dropshipHold: disposal', () => {
  it('releases each owned resource once, however often it is called', () => {
    const ship = dropshipHold(4);
    const meshes = meshesOf(ship.group);
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set(meshes.map((mesh) => mesh.material));
    let geometryReleases = 0;
    let materialReleases = 0;
    for (const geometry of geometries) {
      geometry.addEventListener('dispose', () => {
        geometryReleases += 1;
      });
    }
    for (const material of materials) {
      material.addEventListener('dispose', () => {
        materialReleases += 1;
      });
    }
    ship.dispose();
    ship.dispose();
    expect(geometryReleases).toBe(geometries.size);
    expect(materialReleases).toBe(materials.size);
  });

  it('leaves the parent link and foreign children alone', () => {
    const ship = dropshipHold(4);
    const scene = new THREE.Scene();
    const foreign = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    let foreignReleases = 0;
    const count = (): void => {
      foreignReleases += 1;
    };
    foreign.geometry.addEventListener('dispose', count);
    foreign.material.addEventListener('dispose', count);
    scene.add(ship.group);
    ship.group.add(foreign);
    ship.dispose();
    expect(ship.group.parent === scene).toBe(true);
    expect(ship.group.children.length).toBe(1);
    expect(ship.group.children[0] === foreign).toBe(true);
    expect(foreignReleases).toBe(0);
    foreign.geometry.dispose();
    foreign.material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const ship = dropshipHold(4);
    const craft = part(ship, 'dropship-craft');
    ship.tick(0, 2, SHUT, STEADY);
    ship.dispose();
    expect(() => ship.tick(1, LANDED, OPEN, LIVELY)).not.toThrow();
    expect(craft.position.y).toBeCloseTo(2, 12);
  });

  it('shares nothing between instances', () => {
    const first = dropshipHold(4);
    const second = dropshipHold(4);
    const owned = new Set<unknown>(meshesOf(first.group).flatMap((mesh) => [mesh.geometry, mesh.material]));
    const shared = meshesOf(second.group).some((mesh) => owned.has(mesh.geometry) || owned.has(mesh.material));
    expect(shared).toBe(false);
    let releases = 0;
    const count = (): void => {
      releases += 1;
    };
    for (const mesh of meshesOf(second.group)) {
      mesh.geometry.addEventListener('dispose', count);
      mesh.material.addEventListener('dispose', count);
    }
    first.dispose();
    expect(releases).toBe(0);
    second.dispose();
  });
});
