/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { blueprintPose, makeBlueprint } from './blueprint';
import type { BlueprintMiniature, BlueprintPhase, BlueprintPose } from './blueprint';

const PHASES: readonly BlueprintPhase[] = ['available', 'packing', 'sealed', 'released', 'lost'];
const MOVING: readonly BlueprintPhase[] = ['packing', 'released', 'lost'];
const MAX_RADIUS = 1.35;
const MAX_DRAW_CALLS = 45;

type Drawable = THREE.Mesh | THREE.LineSegments;

const built: BlueprintMiniature[] = [];

function build(seed = 7): BlueprintMiniature {
  const miniature = makeBlueprint(seed);
  built.push(miniature);
  return miniature;
}

afterEach(() => {
  for (const miniature of built.splice(0)) miniature.dispose();
});

const steps = (count: number): number[] => Array.from({ length: count + 1 }, (_, i) => i / count);

function drawables(root: THREE.Object3D): Drawable[] {
  const found: Drawable[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) found.push(object);
  });
  return found;
}

function materialsOf(drawable: Drawable): THREE.Material[] {
  return Array.isArray(drawable.material) ? drawable.material : [drawable.material];
}

function node(root: THREE.Object3D, name: string): THREE.Object3D {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`Missing node "${name}"`);
  return found;
}

function meshNamed(root: THREE.Object3D, name: string): THREE.Mesh {
  const found = node(root, name);
  if (!(found instanceof THREE.Mesh)) throw new Error(`Node "${name}" is not a mesh`);
  return found;
}

/** Visits real vertices, including each instance, in world space. */
function eachVertex(object: THREE.Object3D, visit: (vertex: THREE.Vector3) => void): void {
  const vertex = new THREE.Vector3();
  const instance = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  for (const drawable of drawables(object)) {
    const position = drawable.geometry.getAttribute('position');
    const copies = drawable instanceof THREE.InstancedMesh ? drawable.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      world.copy(drawable.matrixWorld);
      if (drawable instanceof THREE.InstancedMesh) {
        drawable.getMatrixAt(copy, instance);
        world.multiply(instance);
      }
      for (let i = 0; i < position.count; i += 1) {
        vertex.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(world);
        visit(vertex);
      }
    }
  }
}

/** Bounds of a named part, expressed in the tilted bed's own axes. */
function boundsOnBed(root: THREE.Object3D, name: string): THREE.Box3 {
  root.updateMatrixWorld(true);
  const toBed = node(root, 'bed').matrixWorld.clone().invert();
  const bounds = new THREE.Box3();
  eachVertex(node(root, name), (vertex) => bounds.expandByPoint(vertex.applyMatrix4(toBed)));
  return bounds;
}

/** Everything `sample` may change, flattened to numbers. */
function snapshot(root: THREE.Object3D): number[] {
  root.updateMatrixWorld(true);
  const values: number[] = [];
  root.traverse((object) => {
    values.push(object.visible ? 1 : 0, ...object.matrixWorld.elements);
    if (object instanceof THREE.InstancedMesh) {
      values.push(...Array.from(object.instanceMatrix.array));
      if (object.instanceColor) values.push(...Array.from(object.instanceColor.array));
    }
  });
  for (const drawable of drawables(root)) {
    for (const material of materialsOf(drawable)) {
      values.push(material.opacity);
      if (material instanceof THREE.MeshBasicMaterial) values.push(...material.color.toArray());
      if (material instanceof THREE.MeshStandardMaterial) values.push(material.emissiveIntensity);
    }
  }
  return values;
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

function poseNumbers(pose: BlueprintPose): number[] {
  const { signal, ...scalars } = pose;
  return [...Object.values(scalars), ...signal];
}

describe('geometry', () => {
  it('builds every requested part of the machine', () => {
    const { root } = build();
    for (const name of [
      'sleeve-brass',
      'sleeve-etching',
      'card-laminate',
      'card-sockets',
      'card-contacts',
      'card-cover',
      'cover-scratches',
      'card-schematic',
      'hologram-fill',
      'hologram-lines',
      'hologram-conduits',
      'reader-body',
      'reader-beam',
      'gripper-upper-jaw',
      'gripper-lower-jaw',
      'tray',
      'crt-glass',
    ]) {
      expect(meshOrLines(root, name).geometry.getAttribute('position').count, name).toBeGreaterThan(0);
    }
  });

  it('contains only finite positions and normals', () => {
    for (const drawable of drawables(build().root)) {
      for (const attribute of ['position', 'normal']) {
        if (!drawable.geometry.hasAttribute(attribute)) continue;
        const values = drawable.geometry.getAttribute(attribute);
        let finite = true;
        for (let i = 0; i < values.count; i += 1) {
          finite &&= Number.isFinite(values.getX(i) + values.getY(i) + values.getZ(i));
        }
        expect(finite, `${drawable.name} ${attribute}`).toBe(true);
      }
    }
  });

  it('gives the main assemblies depth on all three axes', () => {
    const { root } = build();
    for (const name of [
      'sleeve-brass',
      'card-laminate',
      'hologram-fill',
      'gripper-upper-jaw',
      'reader-body',
    ]) {
      const size = boundsOnBed(root, name).getSize(new THREE.Vector3());
      expect(Math.min(size.x, size.y, size.z), name).toBeGreaterThan(0.03);
    }
  });

  it('punches real holes through the laminate and nowhere under the drawing', () => {
    const { root } = build();
    root.updateMatrixWorld(true);
    const laminate = meshNamed(root, 'card-laminate');
    const direction = new THREE.Vector3(0, 0, -1).transformDirection(laminate.matrixWorld);
    const isSolid = (x: number, y: number): boolean => {
      const origin = laminate.localToWorld(new THREE.Vector3(x, y, 0.5));
      return new THREE.Raycaster(origin, direction).intersectObject(laminate, false).length > 0;
    };
    const across = steps(60).map((ratio) => -0.25 + ratio * 0.57);

    const strip = [-0.181, -0.213, -0.245].flatMap((y) => across.map((x) => isSolid(x, y)));
    expect(strip.filter((solid) => !solid).length).toBeGreaterThan(10);
    expect(strip.filter((solid) => solid).length).toBeGreaterThan(10);
    expect(across.every((x) => isSolid(x, 0.1003))).toBe(true);
  });

  it('exposes two sockets of sixteen contacts matching the tray pins', () => {
    const { root } = build();
    for (const name of ['card-contacts', 'tray-pins']) {
      const swarm = node(root, name);
      expect(swarm instanceof THREE.InstancedMesh && swarm.count, name).toBe(32);
    }
  });

  it('keeps the scratches on the cover', () => {
    const { root } = build();
    const cover = boundsOnBed(root, 'card-cover');
    const scratches = boundsOnBed(root, 'cover-scratches');
    expect(scratches.min.x).toBeGreaterThan(cover.min.x);
    expect(scratches.max.x).toBeLessThan(cover.max.x);
    expect(scratches.min.y).toBeGreaterThan(cover.min.y);
    expect(scratches.max.y).toBeLessThan(cover.max.y);
  });

  it('is reproducible for a seed and varies between seeds', () => {
    const punchCode = (seed: number): number[] =>
      Array.from(meshNamed(build(seed).root, 'card-laminate').geometry.getAttribute('position').array);
    expect(punchCode(12)).toEqual(punchCode(12));
    expect(punchCode(12)).not.toEqual(punchCode(13));
  });
});

function meshOrLines(root: THREE.Object3D, name: string): Drawable {
  const found = node(root, name);
  if (found instanceof THREE.Mesh || found instanceof THREE.LineSegments) return found;
  throw new Error(`Node "${name}" is not drawable`);
}

describe('render budget', () => {
  it(`stays within ${MAX_DRAW_CALLS} draw calls even with every part visible`, () => {
    const parts = drawables(build().root);
    expect(parts.length).toBeLessThanOrEqual(MAX_DRAW_CALLS);
    for (const drawable of parts) {
      expect(Array.isArray(drawable.material), drawable.name).toBe(false);
      for (const material of materialsOf(drawable)) {
        // three.js draws transparent double-sided surfaces twice.
        expect(material.transparent && material.side === THREE.DoubleSide, drawable.name).toBe(false);
      }
    }
  });

  it('uses no textures and adds no lights or shadows of its own', () => {
    build().root.traverse((object) => {
      expect(object instanceof THREE.Light).toBe(false);
      expect(object.castShadow).toBe(false);
      if (object instanceof THREE.Mesh) {
        for (const material of materialsOf(object)) {
          for (const value of Object.values(material)) {
            expect(value instanceof THREE.Texture).toBe(false);
          }
        }
      }
    });
  });
});

describe('bounds', () => {
  it('stays within the radius and the reference camera in every phase', () => {
    const { root, sample } = build();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(2.6, 1.8, 4);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const projected = new THREE.Vector3();

    for (const phase of PHASES) {
      for (const progress of steps(8)) {
        sample(progress * 9, phase, progress, false);
        root.updateMatrixWorld(true);
        let radius = 0;
        let screen = 0;
        eachVertex(root, (vertex) => {
          radius = Math.max(radius, vertex.length());
          projected.copy(vertex).project(camera);
          screen = Math.max(screen, Math.abs(projected.x), Math.abs(projected.y));
        });
        expect(radius, `${phase} ${progress}`).toBeLessThanOrEqual(MAX_RADIUS);
        expect(screen, `${phase} ${progress}`).toBeLessThan(1);
      }
    }
  });
});

describe('choreography', () => {
  it('joins the phases without a jump at any time of the clock', () => {
    const { root, sample } = build();
    const at = (seconds: number, phase: BlueprintPhase, progress: number): number[] => {
      sample(seconds, phase, progress, false);
      return snapshot(root);
    };
    for (const seconds of [0, 1.7, 23.4]) {
      const available = at(seconds, 'available', 0);
      const sealed = at(seconds, 'sealed', 0);
      expect(largestGap(at(seconds, 'packing', 0), available)).toBeLessThan(1e-5);
      expect(largestGap(at(seconds, 'packing', 1), sealed)).toBeLessThan(1e-5);
      expect(largestGap(at(seconds, 'released', 0), sealed)).toBeLessThan(1e-5);
      expect(largestGap(at(seconds, 'released', 1), available)).toBeLessThan(1e-5);
      expect(largestGap(at(seconds, 'lost', 0), sealed)).toBeLessThan(1e-5);
    }
  });

  it('moves the heavy parts continuously', () => {
    for (const phase of MOVING) {
      const poses = steps(200).map((progress) => blueprintPose(3, phase, progress, false));
      poses.slice(1).forEach((pose, index) => {
        const previous = poses[index];
        if (!previous) throw new Error('Missing pose');
        for (const key of ['cardX', 'gripX', 'sleeveX'] as const) {
          expect(Math.abs(pose[key] - previous[key]), `${phase} ${key} ${index}`).toBeLessThan(0.03);
        }
      });
    }
  });

  it('moves the card only while the jaws are clamped on it', () => {
    for (const phase of ['packing', 'released'] as const) {
      const poses = steps(400).map((progress) => blueprintPose(0, phase, progress, false));
      let travelled = 0;
      poses.slice(1).forEach((pose, index) => {
        const previous = poses[index];
        if (!previous) throw new Error('Missing pose');
        const travel = Math.abs(pose.cardX - previous.cardX);
        travelled += travel;
        if (travel < 1e-9) return;
        expect(pose.jaw).toBeCloseTo(0, 6);
        expect(pose.gripX - pose.cardX).toBeCloseTo(0.43, 6);
      });
      expect(travelled).toBeCloseTo(0.68, 5);
    }
  });

  it('folds the hologram before the sleeve passes over it', () => {
    for (const phase of MOVING) {
      const [first, last] = [blueprintPose(0, phase, 0, false), blueprintPose(0, phase, 1, false)];
      for (const progress of steps(400)) {
        const pose = blueprintPose(0, phase, progress, false);
        const sliding =
          Math.abs(pose.sleeveX - first.sleeveX) > 1e-6 && Math.abs(pose.sleeveX - last.sleeveX) > 1e-6;
        if (sliding) {
          expect(pose.holo, `${phase} ${progress}`).toBeLessThan(0.01);
          expect(pose.latch, `${phase} ${progress}`).toBeLessThan(0.01);
        }
      }
    }
  });

  it('keeps the grabber clear of the sleeve and the deck', () => {
    const { root, sample } = build();
    for (const phase of MOVING) {
      for (const progress of steps(24)) {
        sample(0, phase, progress, false);
        const label = `${phase} ${progress}`;
        const sleeve = boundsOnBed(root, 'sleeve');
        const upper = boundsOnBed(root, 'gripper-upper-jaw');
        const lower = boundsOnBed(root, 'gripper-lower-jaw');
        expect(Math.min(upper.min.x, lower.min.x), label).toBeGreaterThan(sleeve.max.x);
        expect(lower.min.z, label).toBeGreaterThan(0);
      }
    }
  });

  it('mates the pins and shuts the sleeve over the card when sealed', () => {
    const { root, sample } = build();
    const overlap = (): number =>
      boundsOnBed(root, 'tray-pins').max.x - boundsOnBed(root, 'card-contacts').min.x;

    sample(0, 'available', 0, false);
    expect(overlap()).toBeLessThan(0);

    sample(0, 'sealed', 0, false);
    expect(overlap()).toBeGreaterThan(0);
    const sleeve = boundsOnBed(root, 'sleeve-brass');
    const cover = boundsOnBed(root, 'card-cover');
    const laminate = boundsOnBed(root, 'card-laminate');
    expect(sleeve.min.x).toBeLessThan(cover.min.x);
    expect(sleeve.max.x).toBeGreaterThan(cover.max.x);
    expect(sleeve.max.z).toBeGreaterThan(laminate.max.z);
    expect(boundsOnBed(root, 'sleeve-latch').max.x).toBeLessThan(sleeve.min.x);
  });

  it('glides the reader over the punch code while sealed', () => {
    const { root, sample } = build();
    const xs = steps(40).map((ratio) => {
      sample(ratio * 7, 'sealed', 0, false);
      expect(node(root, 'reader-beam').visible).toBe(true);
      return node(root, 'reader').position.x;
    });
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.45);

    const sleeve = boundsOnBed(root, 'sleeve-brass');
    expect(Math.min(...xs)).toBeGreaterThan(sleeve.min.x + 0.06);
    expect(Math.max(...xs)).toBeLessThan(sleeve.max.x - 0.06);
  });

  it('ends "lost" dark, askew, still, and distinct from every other state', () => {
    const { root, sample } = build();
    sample(1, 'lost', 1, false);
    const early = snapshot(root);
    expect(node(root, 'hologram').visible).toBe(false);
    expect(node(root, 'reader-beam').visible).toBe(false);
    expect(Math.abs(node(root, 'card').rotation.z)).toBeGreaterThan(0.1);
    const lostNeedle = node(root, 'gauge-needle').rotation.z;
    sample(9, 'lost', 1, false);
    // Hidden pulses keep their clock, so compare what remains on screen.
    expect(node(root, 'card').rotation.z).toBeCloseTo(-0.14, 6);
    expect(snapshot(root).length).toBe(early.length);
    expect(poseNumbers(blueprintPose(1, 'lost', 1, false))).toEqual(
      poseNumbers(blueprintPose(9, 'lost', 1, false)),
    );

    const needles = [lostNeedle];
    for (const [phase, progress] of [
      ['available', 0],
      ['packing', 0.5],
      ['sealed', 0],
    ] as const) {
      sample(0, phase, progress, false);
      needles.push(node(root, 'gauge-needle').rotation.z);
    }
    needles.sort((a, b) => a - b);
    needles.slice(1).forEach((angle, index) => {
      expect(angle - (needles[index] ?? Number.NaN)).toBeGreaterThan(0.5);
    });
  });

  it('keeps the signal weights balanced', () => {
    for (const phase of PHASES) {
      for (const progress of steps(50)) {
        const { signal } = blueprintPose(0, phase, progress, false);
        expect(signal.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 9);
        expect(Math.min(...signal)).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });

  it('depends only on its arguments, whatever was sampled before', () => {
    const { root, sample } = build();
    sample(4.2, 'packing', 0.37, false);
    const direct = snapshot(root);
    sample(99, 'lost', 1, false);
    sample(3, 'sealed', 0, true);
    sample(4.2, 'packing', 0.37, false);
    expect(snapshot(root)).toEqual(direct);
  });

  it('tolerates out-of-range and non-finite input', () => {
    const at = (seconds: number, progress: number): number[] =>
      poseNumbers(blueprintPose(seconds, 'packing', progress, false));
    expect(at(0, -3)).toEqual(at(0, 0));
    expect(at(0, 12)).toEqual(at(0, 1));
    expect(at(0, Number.NaN)).toEqual(at(0, 0));
    expect(at(Number.POSITIVE_INFINITY, 0.4)).toEqual(at(0, 0.4));
  });
});

describe('reduced motion', () => {
  it('ignores the clock in every phase', () => {
    const { root, sample } = build();
    for (const phase of PHASES) {
      sample(0, phase, 0.5, true);
      const still = snapshot(root);
      sample(17.3, phase, 0.5, true);
      expect(snapshot(root), phase).toEqual(still);
    }
  });

  it('shows at most five still frames per phase and keeps both end states', () => {
    for (const phase of MOVING) {
      const frames = new Set(
        steps(100).map((progress) => JSON.stringify(blueprintPose(progress * 10, phase, progress, true))),
      );
      expect(frames.size, phase).toBeLessThanOrEqual(5);
      for (const end of [0, 1]) {
        expect(blueprintPose(5, phase, end, true)).toEqual(blueprintPose(0, phase, end, false));
      }
    }
  });

  it('still animates when motion is allowed', () => {
    const { root, sample } = build();
    sample(0, 'sealed', 0, false);
    const before = snapshot(root);
    sample(1, 'sealed', 0, false);
    expect(largestGap(snapshot(root), before)).toBeGreaterThan(0.01);
  });
});

describe('disposal', () => {
  it('frees each geometry and material exactly once and detaches the root', () => {
    const scene = new THREE.Scene();
    const { root, sample, dispose } = makeBlueprint(3);
    scene.add(root);

    const freed = new Map<string, number>();
    const count = (id: string): void => {
      freed.set(id, (freed.get(id) ?? 0) + 1);
    };
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    for (const drawable of drawables(root)) {
      geometries.add(drawable.geometry);
      for (const material of materialsOf(drawable)) materials.add(material);
    }
    for (const geometry of geometries) geometry.addEventListener('dispose', () => count(geometry.uuid));
    for (const material of materials) material.addEventListener('dispose', () => count(material.uuid));

    dispose();
    dispose();

    expect(freed.size).toBe(geometries.size + materials.size);
    expect([...freed.values()].every((times) => times === 1)).toBe(true);
    expect(scene.children).toHaveLength(0);
    expect(root.children).toHaveLength(0);
    expect(() => sample(1, 'packing', 0.5, false)).not.toThrow();
  });

  it('leaves other miniatures untouched', () => {
    const survivor = build(1);
    let freed = 0;
    for (const drawable of drawables(survivor.root)) {
      drawable.geometry.addEventListener('dispose', () => {
        freed += 1;
      });
    }
    makeBlueprint(1).dispose();
    expect(freed).toBe(0);
    expect(survivor.root.children.length).toBeGreaterThan(0);
  });
});
