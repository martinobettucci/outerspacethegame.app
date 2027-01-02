/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { Box3, Group, InstancedMesh, Matrix4, Raycaster, Vector3 } from 'three';
import type { MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { afterEach, describe, expect, it } from 'vitest';

import {
  AIR_CARGO,
  airCargo,
  airCargoEnvelope,
  createPose,
  planSortie,
  sampleFlight,
  sortiePresence,
  sortieStart,
} from './airCargo.js';
import type { AirCargo, FlightPose, SortiePlan } from './airCargo.js';

const SEEDS = [0, 1, 7, 42, -13, 2.5, 987654321];
const { padHeight, columnTop, laneRadius, span, headway, overhead, touchdown, liftoff, clear } =
  AIR_CARGO;

/** Absorbs rounding where a sample lands on the boundary between two legs. */
const TINY = 1e-9;

const open: AirCargo[] = [];
const create = (seed: number): AirCargo => {
  const system = airCargo(seed);
  open.push(system);
  return system;
};

afterEach(() => {
  for (const system of open.splice(0)) system.dispose();
});

const poseAt = (plan: SortiePlan, elapsed: number): FlightPose =>
  sampleFlight(plan, elapsed, createPose());

/** Inclusive samples from `from` to `to`. */
const samples = (from: number, to: number, count: number): number[] =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

const meshesOf = (system: AirCargo): InstancedMesh[] =>
  system.root.children.filter((child): child is InstancedMesh => child instanceof InstancedMesh);

const meshNamed = (system: AirCargo, name: string): InstancedMesh => {
  const mesh = meshesOf(system).find((candidate) => candidate.name === name);
  if (mesh === undefined) throw new Error(`Missing batch ${name}`);
  return mesh;
};

const alphasOf = (mesh: InstancedMesh): number[] => {
  const tint = mesh.geometry.getAttribute('color');
  return Array.from({ length: mesh.count }, (_, i) => tint.getW(i));
};

/** Grows `into` by every vertex the mesh would really draw. */
const addDrawnVertices = (mesh: InstancedMesh, into: Box3): Box3 => {
  const position = mesh.geometry.getAttribute('position');
  const matrix = new Matrix4();
  const vertex = new Vector3();
  for (let instance = 0; instance < mesh.count; instance += 1) {
    mesh.getMatrixAt(instance, matrix);
    for (let i = 0; i < position.count; i += 1) {
      into.expandByPoint(vertex.fromBufferAttribute(position, i).applyMatrix4(matrix));
    }
  }
  return into;
};

const snapshot = (system: AirCargo) => ({
  visible: system.root.visible,
  batches: meshesOf(system).map((mesh) => ({
    name: mesh.name,
    count: mesh.count,
    matrices: Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16)),
    colours: Array.from(mesh.geometry.getAttribute('color').array.slice(0, mesh.count * 4)),
  })),
});

describe('flight path', () => {
  it('keeps both lanes within 20 degrees of +x, on opposite sides', () => {
    for (const seed of SEEDS) {
      for (let index = -20; index <= 20; index += 1) {
        const plan = planSortie(seed, index);
        const start = poseAt(plan, 0);
        const end = poseAt(plan, span);
        const arrival = Math.atan2(start.z, start.x);
        const departure = Math.atan2(end.z, end.x);
        const limit = (20 * Math.PI) / 180 + TINY;
        expect(Math.abs(arrival)).toBeLessThanOrEqual(limit);
        expect(Math.abs(departure)).toBeLessThanOrEqual(limit);
        expect(arrival * departure).toBeLessThan(0);
      }
    }
  });

  it('varies the directions from one sortie to the next', () => {
    const bearings = Array.from({ length: 12 }, (_, i) => planSortie(42, i).departure.toFixed(4));
    expect(new Set(bearings).size).toBeGreaterThan(8);
  });

  it('starts and ends invisible at 2.9 tiles, and is opaque near the port', () => {
    const plan = planSortie(42, 3);
    for (const elapsed of [0, span]) {
      const pose = poseAt(plan, elapsed);
      expect(Math.hypot(pose.x, pose.z)).toBeCloseTo(laneRadius, 9);
      expect(pose.alpha).toBeCloseTo(0, 9);
    }
    for (const elapsed of samples(0, span, 500)) {
      const pose = poseAt(plan, elapsed);
      const radius = Math.hypot(pose.x, pose.z);
      expect(radius).toBeLessThanOrEqual(laneRadius + TINY);
      if (radius <= AIR_CARGO.fadeRadius) expect(pose.alpha).toBeCloseTo(1, 9);
    }
  });

  it('stays above the pad from the top of the descent to the top of the climb', () => {
    const plan = planSortie(7, 1);
    expect(poseAt(plan, overhead).y).toBeCloseTo(columnTop, 9);
    expect(poseAt(plan, touchdown).y).toBeCloseTo(padHeight, 9);
    expect(poseAt(plan, liftoff).y).toBeCloseTo(padHeight, 9);
    expect(poseAt(plan, clear).y).toBeCloseTo(columnTop, 9);
    for (const elapsed of samples(overhead, clear, 400)) {
      const pose = poseAt(plan, elapsed);
      expect(Math.hypot(pose.x, pose.z)).toBeLessThan(TINY);
      expect(Math.abs(pose.pitch) + Math.abs(pose.roll)).toBeLessThan(TINY);
    }
  });

  it('never leaves the column below its top', () => {
    const plan = planSortie(7, 2);
    for (const elapsed of samples(0, span, 2500)) {
      const pose = poseAt(plan, elapsed);
      if (Math.hypot(pose.x, pose.z) > TINY) {
        expect(pose.y).toBeGreaterThanOrEqual(columnTop - TINY);
      }
    }
  });

  it('moves with continuous position and speed through every leg', () => {
    const step = 0.01;
    for (const seed of SEEDS) {
      const plan = planSortie(seed, 5);
      const track = samples(0, span, 2500).map((elapsed) => poseAt(plan, elapsed));
      let fastest = 0;
      let sharpest = 0;
      let fastestTurn = 0;
      for (let i = 2; i < track.length; i += 1) {
        const a = track[i - 2];
        const b = track[i - 1];
        const c = track[i];
        if (a === undefined || b === undefined || c === undefined) continue;
        fastest = Math.max(
          fastest,
          Math.hypot(c.x - b.x, c.y + c.bob - b.y - b.bob, c.z - b.z) / step,
        );
        sharpest = Math.max(
          sharpest,
          Math.hypot(c.x - 2 * b.x + a.x, c.y - 2 * b.y + a.y, c.z - 2 * b.z + a.z) / step ** 2,
        );
        fastestTurn = Math.max(fastestTurn, Math.abs(c.heading - b.heading) / step);
      }
      expect(fastest).toBeLessThan(1);
      expect(sharpest).toBeLessThan(1.2);
      expect(fastestTurn).toBeLessThan(2.5);
    }
  });

  it('never hangs motionless before landing', () => {
    const step = 0.01;
    const plan = planSortie(1, 0);
    let slowest = Infinity;
    for (let elapsed = 0; elapsed < touchdown - 0.5; elapsed += step) {
      const a = poseAt(plan, elapsed);
      const b = poseAt(plan, elapsed + step);
      slowest = Math.min(slowest, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / step);
    }
    expect(slowest).toBeGreaterThan(0.05);
  });

  it('flies nose first on both lanes', () => {
    for (const seed of SEEDS) {
      const plan = planSortie(seed, 4);
      for (const elapsed of [4, 21]) {
        const a = poseAt(plan, elapsed);
        const b = poseAt(plan, elapsed + 0.01);
        const distance = Math.hypot(b.x - a.x, b.z - a.z);
        const alignment =
          ((b.x - a.x) * Math.cos(a.heading) + (b.z - a.z) * Math.sin(a.heading)) / distance;
        expect(alignment).toBeCloseTo(1, 6);
      }
    }
  });

  it('separates every pair of couriers that can be live together', () => {
    let closest = Infinity;
    for (const seed of SEEDS) {
      for (let index = 0; index < 8; index += 1) {
        const leader = planSortie(seed, index);
        for (const gap of [1, 2]) {
          const follower = planSortie(seed, index + gap);
          for (const elapsed of samples(gap * headway, span, 400)) {
            const a = poseAt(leader, elapsed);
            const b = poseAt(follower, elapsed - gap * headway);
            closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
          }
        }
      }
    }
    // A courier fits in a sphere of radius 0.13.
    expect(closest).toBeGreaterThan(0.3);
  });
});

describe('courier behaviour', () => {
  const plan = planSortie(42, 0);

  it('burns cyan during the vertical climb only', () => {
    for (const elapsed of samples(0, span, 2500)) {
      if (elapsed > liftoff && elapsed < clear) continue;
      expect(poseAt(plan, elapsed).jet).toBeLessThan(TINY);
    }
    expect(poseAt(plan, (liftoff + clear) / 2).jet).toBeCloseTo(1, 9);
  });

  it('preheats on the pad and hands over to the jet', () => {
    for (const elapsed of samples(0, liftoff - 1.4, 500)) {
      expect(poseAt(plan, elapsed).preheat).toBeLessThan(TINY);
    }
    expect(poseAt(plan, liftoff - 0.1).preheat).toBeCloseTo(1, 9);
    expect(poseAt(plan, liftoff + 0.5).preheat).toBeCloseTo(0, 9);
  });

  it('lands on locked gear and stows it before leaving the column', () => {
    expect(poseAt(plan, 2).gear).toBeCloseTo(0, 9);
    for (const elapsed of samples(overhead, liftoff, 100)) {
      expect(poseAt(plan, elapsed).gear).toBeCloseTo(1, 9);
    }
    expect(poseAt(plan, clear).gear).toBeCloseTo(0, 9);
  });

  it('bobs in the lanes and on its struts, but not in the column', () => {
    const range = (from: number, to: number): number => {
      const values = samples(from, to, 400).map((elapsed) => poseAt(plan, elapsed).bob);
      return Math.max(...values) - Math.min(...values);
    };
    expect(range(0, 6)).toBeGreaterThan(0.015);
    expect(range(touchdown, liftoff)).toBeGreaterThan(0.003);
    expect(range(overhead, touchdown)).toBeLessThan(TINY);
    expect(range(liftoff, clear)).toBeLessThan(TINY);
  });

  it('turns its beacon slowly enough to stay below three flashes a second', () => {
    const turn = poseAt(plan, 6).beacon - poseAt(plan, 5).beacon;
    // Two beams pass the viewer on each turn.
    const flashesPerSecond = (2 * turn) / (2 * Math.PI);
    expect(flashesPerSecond).toBeGreaterThan(0.5);
    expect(flashesPerSecond).toBeLessThan(3);
  });
});

describe('density', () => {
  it('adds sorties one rank at a time, from none to all', () => {
    for (let rank = 0; rank < AIR_CARGO.densityLevels; rank += 1) {
      expect(sortiePresence(rank, 0)).toBe(0);
      expect(sortiePresence(rank, 1)).toBe(1);
      let previous = 0;
      for (const intensity of samples(0, 1, 400)) {
        const presence = sortiePresence(rank, intensity);
        expect(presence).toBeGreaterThanOrEqual(previous);
        previous = presence;
      }
    }
  });

  it('leaves no half-faded courier at multiples of 5%', () => {
    for (let percent = 0; percent <= 100; percent += 5) {
      for (let rank = 0; rank < AIR_CARGO.densityLevels; rank += 1) {
        const presence = sortiePresence(rank, percent / 100);
        expect(Math.min(presence, 1 - presence)).toBeLessThan(TINY);
      }
    }
  });

  it('gives every eight sorties one of each rank', () => {
    for (const seed of SEEDS) {
      const ranks = Array.from({ length: 8 }, (_, i) => planSortie(seed, i - 3).rank);
      expect([...ranks].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    }
  });

  it('draws about half the traffic at half intensity', () => {
    const system = create(42);
    const hulls = meshNamed(system, 'air-cargo-hull');
    const total = (intensity: number): number => {
      let sum = 0;
      for (const seconds of samples(0, 8 * headway, 352)) {
        system.tick(seconds, intensity, false);
        sum += hulls.count;
      }
      return sum;
    };
    const ratio = total(0.5) / total(1);
    expect(ratio).toBeGreaterThan(0.42);
    expect(ratio).toBeLessThan(0.58);
  });
});

describe('drawn scene', () => {
  it('stays inside its declared envelope and above the pad, vertex by vertex', () => {
    const envelope = airCargoEnvelope();
    for (const seed of [1, 42]) {
      const system = create(seed);
      const drawn = new Box3();
      for (const seconds of samples(0, 4 * headway, 220)) {
        system.tick(seconds, 1, false);
        for (const mesh of meshesOf(system)) addDrawnVertices(mesh, drawn);
      }
      expect(drawn.isEmpty()).toBe(false);
      expect(envelope.containsBox(drawn)).toBe(true);
      expect(drawn.min.y).toBeGreaterThanOrEqual(padHeight - 1e-5);
      expect(drawn.max.x).toBeGreaterThan(2.7);
    }
  });

  it('uses the declared envelope for culling', () => {
    const envelope = airCargoEnvelope();
    for (const mesh of meshesOf(create(1))) {
      expect(mesh.boundingBox?.equals(envelope)).toBe(true);
      expect(mesh.boundingSphere?.distanceToPoint(envelope.min)).toBeLessThan(TINY);
      expect(mesh.boundingSphere?.distanceToPoint(envelope.max)).toBeLessThan(TINY);
    }
  });

  it('builds a hull 0.20 tiles long with outward-facing skin', () => {
    const { geometry } = meshNamed(create(1), 'air-cargo-hull');
    const position = geometry.getAttribute('position');
    const bounds = new Box3();
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    let volume = 0;
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1);
      c.fromBufferAttribute(position, i + 2);
      bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      volume += a.dot(b.cross(c)) / 6;
    }
    expect(bounds.max.x - bounds.min.x).toBeCloseTo(AIR_CARGO.courierLength, 3);
    expect(volume).toBeGreaterThan(0);
  });

  it('keeps the feet planted while the hull settles and bobs', () => {
    const seed = 42;
    const system = create(seed);
    const gear = meshNamed(system, 'air-cargo-gear');
    const start = sortieStart(seed, 3);
    for (const elapsed of samples(touchdown, liftoff, 40)) {
      system.tick(start + elapsed, 1, false);
      const feet = addDrawnVertices(gear, new Box3());
      expect(Math.abs(feet.min.y - padHeight)).toBeLessThan(1e-5);
    }
  });

  it('fades without visible jumps while time runs', () => {
    const system = create(7);
    const hulls = meshNamed(system, 'air-cargo-hull');
    let previous: number | undefined;
    let largest = 0;
    for (let frame = 0; frame < 60 * 2 * headway; frame += 1) {
      system.tick(frame / 60, 1, false);
      const total = alphasOf(hulls).reduce((sum, alpha) => sum + alpha, 0);
      if (previous !== undefined) largest = Math.max(largest, Math.abs(total - previous));
      previous = total;
    }
    expect(largest).toBeLessThan(0.06);
  });

  it('keeps the draw budget at every density', () => {
    const system = create(42);
    const batches = meshesOf(system);
    expect(batches).toHaveLength(system.root.children.length);
    expect(batches.length).toBeLessThanOrEqual(AIR_CARGO.drawCallBudget);
    for (const intensity of [0.05, 0.25, 0.5, 1]) {
      for (const seconds of samples(0, 8 * headway, 176)) {
        system.tick(seconds, intensity, false);
        expect(system.root.children).toHaveLength(batches.length);
        for (const mesh of batches) {
          // One material per mesh means one draw call per mesh.
          expect(Array.isArray(mesh.material)).toBe(false);
          expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count);
          expect(mesh.visible).toBe(mesh.count > 0);
        }
      }
    }
  });

  it('lets clicks through to the buildings', () => {
    const system = create(1);
    system.tick(0, 1, true);
    system.root.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(0, 5, 0), new Vector3(0, -1, 0));
    expect(ray.intersectObject(system.root, true)).toHaveLength(0);
  });
});

describe('time', () => {
  it('gives the same picture however a moment is reached', () => {
    const target = 137.31;
    const direct = create(42);
    direct.tick(target, 1, false);

    const wandering = create(42);
    for (const seconds of [0, 9000.5, -44, 12, 3.3]) wandering.tick(seconds, 0.4, false);
    wandering.tick(5, 1, true);
    wandering.tick(target, 0, false);
    wandering.tick(target, 1, false);

    expect(snapshot(wandering)).toEqual(snapshot(direct));
  });

  it('gives different ports different traffic', () => {
    const a = create(1);
    const b = create(2);
    a.tick(20, 1, false);
    b.tick(20, 1, false);
    expect(snapshot(a)).not.toEqual(snapshot(b));
  });

  it('draws traffic at negative times too', () => {
    const system = create(3);
    let seen = 0;
    for (const seconds of samples(-60, -1, 60)) {
      system.tick(seconds, 1, false);
      seen += meshNamed(system, 'air-cargo-hull').count;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('reduced motion', () => {
  it('freezes on one parked courier with its engines off', () => {
    const system = create(42);
    system.tick(3, 1, true);
    const first = snapshot(system);
    const version = meshNamed(system, 'air-cargo-hull').instanceMatrix.version;
    for (const seconds of [4, 50.5, 1e6]) {
      system.tick(seconds, 1, true);
      expect(snapshot(system)).toEqual(first);
    }
    expect(meshNamed(system, 'air-cargo-hull').instanceMatrix.version).toBe(version);
    expect(meshNamed(system, 'air-cargo-hull').count).toBe(1);
    expect(meshNamed(system, 'air-cargo-jet').count).toBe(0);
    expect(meshNamed(system, 'air-cargo-preheat').count).toBe(0);
    const feet = addDrawnVertices(meshNamed(system, 'air-cargo-gear'), new Box3());
    expect(Math.abs(feet.min.y - padHeight)).toBeLessThan(1e-5);
  });

  it('follows intensity, and resumes at the exact time asked for', () => {
    const system = create(42);
    system.tick(10, 1, true);
    system.tick(10, 0, true);
    expect(system.root.visible).toBe(false);
    system.tick(10, 1, true);
    expect(system.root.visible).toBe(true);
    expect(meshNamed(system, 'air-cargo-hull').count).toBe(1);

    system.tick(61.7, 1, false);
    const direct = create(42);
    direct.tick(61.7, 1, false);
    expect(snapshot(system)).toEqual(snapshot(direct));
  });
});

describe('lifecycle', () => {
  it('is hidden at zero, and for intensities that are not numbers', () => {
    const system = create(42);
    expect(system.root.visible).toBe(false);
    for (const intensity of [0, -1, Number.NaN]) {
      system.tick(30, 1, false);
      expect(system.root.visible).toBe(true);
      system.tick(30, intensity, false);
      expect(system.root.visible).toBe(false);
      for (const mesh of meshesOf(system)) expect(mesh.count).toBe(0);
    }
  });

  it('clamps intensities above one', () => {
    const over = create(42);
    const full = create(42);
    over.tick(30, 5, false);
    full.tick(30, 1, false);
    expect(snapshot(over)).toEqual(snapshot(full));
  });

  it('releases each resource once, detaches, and ignores later calls', () => {
    const parent = new Group();
    const system = create(42);
    parent.add(system.root);
    system.tick(30, 1, false);

    const released = new Map<object, number>();
    const count = (resource: object) => (): void => {
      released.set(resource, (released.get(resource) ?? 0) + 1);
    };
    const watched = new Set<object>();
    for (const mesh of meshesOf(system)) {
      watched.add(mesh);
      mesh.addEventListener('dispose', count(mesh));
      watched.add(mesh.geometry);
      mesh.geometry.addEventListener('dispose', count(mesh.geometry));

      const material = mesh.material as MeshBasicMaterial | MeshStandardMaterial;
      if (!watched.has(material)) {
        watched.add(material);
        material.addEventListener('dispose', count(material));
      }
      const textures = [material.map];
      if ('emissiveMap' in material) {
        textures.push(material.emissiveMap, material.roughnessMap, material.metalnessMap);
      }
      for (const texture of textures) {
        if (texture === null || watched.has(texture)) continue;
        watched.add(texture);
        texture.addEventListener('dispose', count(texture));
      }
    }

    system.dispose();
    system.dispose();
    system.tick(31, 1, false);

    expect(released.size).toBe(watched.size);
    expect([...released.values()].every((times) => times === 1)).toBe(true);
    expect(system.root.parent).toBeNull();
    expect(system.root.children).toHaveLength(0);
    expect(system.root.visible).toBe(false);
  });
});
