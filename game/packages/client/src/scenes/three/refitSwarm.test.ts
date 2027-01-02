/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import {
  Box3,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Raycaster,
  Texture,
  Vector3,
} from 'three';
import type { Material } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { refitSwarm } from './refitSwarm';
import type { RefitSwarm } from './refitSwarm';

const CYCLE = 26;
const FRAME = 1 / 60;
const CAMERA = new Vector3(4, 3.8, 7).normalize();

const live: RefitSwarm[] = [];

function launch(seed = 7): RefitSwarm {
  const swarm = refitSwarm(seed);
  live.push(swarm);
  return swarm;
}

afterEach(() => {
  for (const swarm of live.splice(0)) swarm.dispose();
});

function meshesOf(swarm: RefitSwarm): Mesh[] {
  const meshes: Mesh[] = [];
  swarm.root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function meshNamed(swarm: RefitSwarm, name: string): Mesh {
  const object = swarm.root.getObjectByName(name);
  if (!(object instanceof Mesh)) throw new Error(`Missing mesh ${name}`);
  return object;
}

function batchNamed(swarm: RefitSwarm, name: string): InstancedMesh {
  const mesh = meshNamed(swarm, name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function scanOpacity(swarm: RefitSwarm): number {
  const [material] = materialsOf(meshNamed(swarm, 'refit:scan'));
  if (!(material instanceof MeshBasicMaterial)) throw new Error('Unexpected scan material');
  return material.opacity;
}

function drawCalls(swarm: RefitSwarm): number {
  if (!swarm.root.visible) return 0;
  let calls = 0;
  for (const mesh of meshesOf(swarm)) {
    if (!mesh.visible) continue;
    for (const material of materialsOf(mesh)) {
      const twoPasses =
        material.transparent && material.side === DoubleSide && !material.forceSinglePass;
      calls += twoPasses ? 2 : 1;
    }
  }
  return calls;
}

function triangles(mesh: Mesh): number {
  const { geometry } = mesh;
  const vertices = geometry.index?.count ?? geometry.getAttribute('position').count;
  return (vertices / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
}

function bounds(swarm: RefitSwarm, mesh: Mesh): Box3 {
  swarm.root.updateMatrixWorld(true);
  mesh.geometry.computeBoundingBox();
  const shape = mesh.geometry.boundingBox;
  if (!shape) throw new Error('Geometry has no bounds');
  if (!(mesh instanceof InstancedMesh)) return shape.clone().applyMatrix4(mesh.matrixWorld);
  const total = new Box3();
  const matrix = new Matrix4();
  for (let index = 0; index < mesh.count; index += 1) {
    mesh.getMatrixAt(index, matrix);
    total.union(shape.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld)));
  }
  return total;
}

/** Everything that decides what a frame looks like. */
function snapshot(swarm: RefitSwarm): unknown {
  return meshesOf(swarm).map((mesh) => ({
    name: mesh.name,
    visible: mesh.visible,
    position: mesh.position.toArray(),
    rotation: mesh.quaternion.toArray(),
    scale: mesh.scale.toArray(),
    opacity: materialsOf(mesh).map((material) => material.opacity),
    instances: mesh instanceof InstancedMesh ? Array.from(mesh.instanceMatrix.array) : [],
  }));
}

/** Largest distance between a claw centre and the dish handle it should hold. */
function graspError(swarm: RefitSwarm): number {
  const hands = batchNamed(swarm, 'refit:hands');
  const dish = meshNamed(swarm, 'refit:dish');
  const handles = [
    new Vector3(-0.17, 0.028, -0.016),
    new Vector3(-0.17, -0.028, -0.016),
    new Vector3(0.17, 0.028, -0.016),
    new Vector3(0.17, -0.028, -0.016),
  ];
  const matrix = new Matrix4();
  let worst = 0;
  for (const [index, handle] of handles.entries()) {
    hands.getMatrixAt(index, matrix);
    const claw = new Vector3(0.055, 0, 0).applyMatrix4(matrix);
    handle.applyQuaternion(dish.quaternion).add(dish.position);
    worst = Math.max(worst, claw.distanceTo(handle));
  }
  return worst;
}

describe('refitSwarm visibility', () => {
  it('stays hidden until the first active tick and at zero condition', () => {
    const swarm = launch();
    expect(swarm.root.visible).toBe(false);
    swarm.tick(5, 0.6, false);
    expect(swarm.root.visible).toBe(true);
    swarm.tick(5, 0, false);
    expect(swarm.root.visible).toBe(false);
    expect(drawCalls(swarm)).toBe(0);
  });

  it('fails closed on invalid conditions and clamps the others', () => {
    const swarm = launch();
    for (const condition of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
      swarm.tick(5, condition, false);
      expect(swarm.root.visible).toBe(false);
    }
    swarm.tick(5, 1, true);
    const full = scanOpacity(swarm);
    swarm.tick(5, 40, true);
    expect(scanOpacity(swarm)).toBe(full);
  });

  it('writes finite matrices for unusual clocks and seeds', () => {
    for (const seed of [0, -3, 0.42, 1e12, Number.NaN]) {
      const swarm = launch(seed);
      for (const seconds of [0, -400.5, 1e7, Number.NaN, Number.POSITIVE_INFINITY]) {
        swarm.tick(seconds, 1, false);
        for (const mesh of meshesOf(swarm)) {
          if (!(mesh instanceof InstancedMesh)) continue;
          expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite)).toBe(true);
        }
      }
    }
  });
});

describe('refitSwarm determinism', () => {
  it('gives the same frame whether it is played or sought', () => {
    const played = launch(21);
    for (let seconds = 0; seconds < 40; seconds += 0.37) played.tick(seconds, 0.7, false);
    for (const seconds of [33.3, 4.2, -18, 900.125]) {
      played.tick(seconds, 0.7, false);
      const sought = launch(21);
      sought.tick(seconds, 0.7, false);
      expect(snapshot(played)).toEqual(snapshot(sought));
    }
  });

  it('varies with the seed, including fractional seeds', () => {
    const first = launch(0.25);
    const second = launch(0.75);
    first.tick(3, 1, false);
    second.tick(3, 1, false);
    expect(snapshot(first)).not.toEqual(snapshot(second));
  });
});

describe('refitSwarm staging', () => {
  it('keeps everything within x ±1.2 and the light above y .38', () => {
    const swarm = launch();
    const scan = meshNamed(swarm, 'refit:scan');
    for (let seconds = 0; seconds < CYCLE; seconds += 0.1) {
      swarm.tick(seconds, 1, false);
      for (const mesh of meshesOf(swarm)) {
        const box = bounds(swarm, mesh);
        expect(box.min.x).toBeGreaterThanOrEqual(-1.2);
        expect(box.max.x).toBeLessThanOrEqual(1.2);
      }
      expect(bounds(swarm, scan).min.y).toBeGreaterThan(0.38);
    }
  });

  it('only turns the dish while all four claws hold it', () => {
    const swarm = launch();
    const dish = meshNamed(swarm, 'refit:dish');
    const previous = new Quaternion();
    swarm.tick(0, 1, false);
    previous.copy(dish.quaternion);
    let turned = 0;
    for (let seconds = 0.05; seconds < CYCLE * 2; seconds += 0.05) {
      swarm.tick(seconds, 1, false);
      const step = previous.angleTo(dish.quaternion);
      if (step > 1e-5) {
        turned += step;
        expect(graspError(swarm)).toBeLessThan(1e-4);
      }
      previous.copy(dish.quaternion);
    }
    expect(turned).toBeGreaterThan(0.2);
  });

  it('opens the dish towards the reference camera', () => {
    const swarm = launch();
    const dish = meshNamed(swarm, 'refit:dish');
    for (let cycle = 0; cycle < 12; cycle += 1) {
      swarm.tick(cycle * CYCLE, 1, false);
      const aim = new Vector3(0, 0, 1).applyQuaternion(dish.quaternion);
      expect(aim.dot(CAMERA)).toBeGreaterThan(0.5);
    }
  });

  it('moves and fades gently, across cycle boundaries too', () => {
    const swarm = launch();
    const chassis = batchNamed(swarm, 'refit:chassis');
    const matrix = new Matrix4();
    const position = new Vector3();
    const previous = new Vector3();
    swarm.tick(0, 1, false);
    chassis.getMatrixAt(0, matrix);
    previous.setFromMatrixPosition(matrix);
    let opacity = scanOpacity(swarm);
    let fastest = 0;
    let steepest = 0;
    let brightest = 0;
    for (let frame = 1; frame < (CYCLE * 2) / FRAME; frame += 1) {
      swarm.tick(frame * FRAME, 1, false);
      chassis.getMatrixAt(0, matrix);
      position.setFromMatrixPosition(matrix);
      fastest = Math.max(fastest, position.distanceTo(previous) / FRAME);
      previous.copy(position);
      const next = scanOpacity(swarm);
      steepest = Math.max(steepest, Math.abs(next - opacity));
      brightest = Math.max(brightest, next);
      opacity = next;
    }
    expect(fastest).toBeGreaterThan(0.1);
    expect(fastest).toBeLessThan(0.7);
    expect(brightest).toBeGreaterThan(0.5);
    expect(steepest).toBeLessThan(0.03);
  });

  it('dims the light as the damage is repaired', () => {
    const swarm = launch();
    const levels = [0.02, 0.2, 0.6, 1].map((condition) => {
      swarm.tick(0, condition, true);
      return scanOpacity(swarm);
    });
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(new Set(levels).size).toBe(levels.length);
  });
});

describe('refitSwarm reduced motion', () => {
  it('holds one lit tableau whatever the clock and condition', () => {
    const swarm = launch();
    swarm.tick(0, 1, true);
    const still = snapshot(swarm);
    expect(scanOpacity(swarm)).toBeGreaterThan(0.5);
    for (const seconds of [0.016, 9, 26, 5000]) {
      swarm.tick(seconds, 1, true);
      expect(snapshot(swarm)).toEqual(still);
    }
    const chassis = batchNamed(swarm, 'refit:chassis');
    const before = Array.from(chassis.instanceMatrix.array);
    const dish = meshNamed(swarm, 'refit:dish').quaternion.toArray();
    swarm.tick(12, 0.3, true);
    expect(Array.from(chassis.instanceMatrix.array)).toEqual(before);
    expect(meshNamed(swarm, 'refit:dish').quaternion.toArray()).toEqual(dish);
  });

  it('uploads nothing while the picture is still', () => {
    const swarm = launch();
    const fingers = batchNamed(swarm, 'refit:fingers');
    swarm.tick(1, 0.8, true);
    const tableau = fingers.instanceMatrix.version;
    swarm.tick(2, 0.5, true);
    expect(fingers.instanceMatrix.version).toBe(tableau);

    swarm.tick(3, 0.8, false);
    const moving = fingers.instanceMatrix.version;
    expect(moving).toBeGreaterThan(tableau);
    swarm.tick(3, 0.8, false);
    swarm.tick(4, 0, false);
    expect(fingers.instanceMatrix.version).toBe(moving);
  });
});

describe('refitSwarm budget', () => {
  it('stays within 14 draw calls and a small triangle count', () => {
    const swarm = launch();
    let most = 0;
    for (let seconds = 0; seconds < CYCLE; seconds += 0.25) {
      swarm.tick(seconds, 1, false);
      most = Math.max(most, drawCalls(swarm));
    }
    expect(most).toBe(9);
    expect(most).toBeLessThanOrEqual(14);
    const total = meshesOf(swarm).reduce((sum, mesh) => sum + triangles(mesh), 0);
    expect(total).toBeLessThan(12_000);
  });

  it('uses no textures and lets picking rays through', () => {
    const swarm = launch();
    swarm.tick(0, 1, true);
    swarm.root.updateMatrixWorld(true);
    for (const mesh of meshesOf(swarm)) {
      for (const material of materialsOf(mesh)) {
        expect(Object.values(material).some((value) => value instanceof Texture)).toBe(false);
      }
    }
    const ray = new Raycaster(new Vector3(-0.62, 5, 0), new Vector3(0, -1, 0));
    expect(ray.intersectObject(swarm.root, true)).toEqual([]);
  });
});

describe('refitSwarm lifecycle', () => {
  it('frees each resource exactly once and then ignores calls', () => {
    const swarm = refitSwarm(3);
    const ship = new Group();
    ship.add(swarm.root);
    swarm.tick(8, 1, false);

    const released = new Map<object, number>();
    const count = (resource: object): void => {
      released.set(resource, (released.get(resource) ?? 0) + 1);
    };
    const materials = new Set<Material>();
    for (const mesh of meshesOf(swarm)) {
      const { geometry } = mesh;
      released.set(geometry, 0);
      geometry.addEventListener('dispose', () => count(geometry));
      if (mesh instanceof InstancedMesh) {
        released.set(mesh, 0);
        mesh.addEventListener('dispose', () => count(mesh));
      }
      for (const material of materialsOf(mesh)) materials.add(material);
    }
    for (const material of materials) {
      released.set(material, 0);
      material.addEventListener('dispose', () => count(material));
    }

    swarm.dispose();
    swarm.dispose();
    expect(released.size).toBe(9 + 6 + 4);
    expect([...released.values()].every((times) => times === 1)).toBe(true);
    expect(ship.children).toHaveLength(0);

    swarm.tick(9, 1, false);
    expect(swarm.root.visible).toBe(false);
  });

  it('keeps instances independent', () => {
    const kept = launch(1);
    const dropped = refitSwarm(1);
    kept.tick(6, 1, false);
    const before = snapshot(kept);
    dropped.tick(15, 0.4, false);
    dropped.dispose();
    expect(snapshot(kept)).toEqual(before);
  });
});
