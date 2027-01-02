/** @verifies docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDeckTessellation,
  createInspectionPlinth,
  DECK_ZONES,
  HEX_PITCH,
  PLINTH_LIMITS,
  type InspectionPlinth,
  type PlanPoint,
  type PlinthMode,
} from './inspectionPlinth.js';

const FRAME = 1 / 60;
/** Positions are stored as 32-bit floats. */
const FLOAT_SLACK = 1e-6;
const SUPPORTS = ['support-pistons', 'support-pads'];
const CRANES = ['crane-booms', 'crane-machinery', 'crane-trolleys'];

const opened: InspectionPlinth[] = [];

function open(seed = 7): InspectionPlinth {
  const plinth = createInspectionPlinth(seed);
  opened.push(plinth);
  return plinth;
}

afterEach(() => {
  for (const plinth of opened.splice(0)) plinth.dispose();
});

function meshesOf(plinth: InspectionPlinth): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  plinth.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function meshNamed(plinth: InspectionPlinth, name: string): THREE.Mesh {
  const mesh = meshesOf(plinth).find((candidate) => candidate.name === name);
  if (!mesh) throw new Error(`Missing mesh ${name}`);
  return mesh;
}

function instancesNamed(plinth: InspectionPlinth, name: string): THREE.InstancedMesh {
  const mesh = meshNamed(plinth, name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function poseOf(mesh: THREE.InstancedMesh, index: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
}

function positionOf(mesh: THREE.InstancedMesh, index: number): THREE.Vector3 {
  return new THREE.Vector3().setFromMatrixPosition(poseOf(mesh, index));
}

function colorsOf(mesh: THREE.InstancedMesh): number[] {
  return Array.from(mesh.instanceColor?.array ?? []);
}

/** Measures every transformed vertex, instances included. */
function extentOf(mesh: THREE.Mesh) {
  const extent = { bottom: Infinity, top: -Infinity, innerRadius: Infinity, radius: 0 };
  mesh.updateWorldMatrix(true, false);
  const positions = mesh.geometry.getAttribute('position');
  const placement = new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
  for (let i = 0; i < count; i += 1) {
    placement.copy(mesh.matrixWorld);
    if (mesh instanceof THREE.InstancedMesh) placement.multiply(poseOf(mesh, i));
    for (let v = 0; v < positions.count; v += 1) {
      vertex.fromBufferAttribute(positions, v).applyMatrix4(placement);
      const radius = Math.hypot(vertex.x, vertex.z);
      extent.bottom = Math.min(extent.bottom, vertex.y);
      extent.top = Math.max(extent.top, vertex.y);
      extent.innerRadius = Math.min(extent.innerRadius, radius);
      extent.radius = Math.max(extent.radius, radius);
    }
  }
  return extent;
}

/** Runs whole frames and returns the clock value after the last one. */
function run(
  plinth: InspectionPlinth,
  start: number,
  seconds: number,
  progress: number,
  mode: PlinthMode,
  reduced = false,
): number {
  const frames = Math.round(seconds / FRAME);
  for (let i = 1; i <= frames; i += 1) plinth.tick(start + i * FRAME, progress, mode, reduced);
  return start + frames * FRAME;
}

function areaOf(outline: readonly PlanPoint[]): number {
  return outline.reduce((sum, from, i) => {
    const to = outline[(i + 1) % outline.length] ?? from;
    return sum + (from.z * to.x - from.x * to.z) / 2;
  }, 0);
}

describe('deck tessellation', () => {
  const segments = createDeckTessellation();

  it('places neighbouring cells on a regular hexagonal lattice', () => {
    const centres = new Map(segments.map(({ q, r, centre }) => [`${q},${r}`, centre]));
    let compared = 0;
    for (const { q, r, centre } of segments) {
      for (const [dq, dr] of [[1, 0], [0, 1], [1, -1]] as const) {
        const neighbour = centres.get(`${q + dq},${r + dr}`);
        if (!neighbour) continue;
        const distance = Math.hypot(neighbour.x - centre.x, neighbour.z - centre.z);
        expect(distance).toBeCloseTo(Math.sqrt(3) * HEX_PITCH, 9);
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(100);
  });

  it('keeps one whole hexagon at the origin', () => {
    const [centre, ...others] = segments.filter(({ q, r }) => q === 0 && r === 0);
    expect(others).toHaveLength(0);
    expect(centre?.zone).toBe('core');
    expect(centre?.outline).toHaveLength(6);
    expect(Math.hypot(centre?.centre.x ?? 1, centre?.centre.z ?? 1)).toBeCloseTo(0, 12);
  });

  it('trims convex plates to their own zone', () => {
    for (const { zone, outline } of segments) {
      const limits = DECK_ZONES.find((candidate) => candidate.zone === zone);
      if (!limits) throw new Error(`Unknown zone ${zone}`);
      const radii = outline.map(({ x, z }) => Math.hypot(x, z));
      expect(Math.min(...radii)).toBeGreaterThanOrEqual(limits.inner - 1e-9);
      expect(Math.max(...radii)).toBeLessThanOrEqual(limits.outer * 1.001);

      outline.forEach((a, i) => {
        const b = outline[(i + 1) % outline.length] ?? a;
        const c = outline[(i + 2) % outline.length] ?? a;
        const turn = (b.z - a.z) * (c.x - b.x) - (b.x - a.x) * (c.z - b.z);
        expect(turn).toBeGreaterThan(-1e-9);
      });
    }
  });

  it('fills the plated area without overlap, apart from joints and trims', () => {
    const plated = segments.reduce((sum, { outline }) => sum + areaOf(outline), 0);
    const available = DECK_ZONES.reduce(
      (sum, { inner, outer }) => sum + Math.PI * (outer ** 2 - inner ** 2),
      0,
    );
    expect(plated / available).toBeGreaterThan(0.82);
    expect(plated / available).toBeLessThan(0.95);
  });
});

describe('geometry and materials', () => {
  it('contains finite positions, unit normals and valid indices', () => {
    for (const mesh of meshesOf(open())) {
      const { geometry } = mesh;
      const positions = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      let finite = true;
      let normalError = 0;
      for (let v = 0; v < positions.count; v += 1) {
        const sum = positions.getX(v) + positions.getY(v) + positions.getZ(v);
        finite &&= Number.isFinite(sum);
        const length = Math.hypot(normals.getX(v), normals.getY(v), normals.getZ(v));
        normalError = Math.max(normalError, Math.abs(length - 1));
      }
      let highest = -1;
      for (let i = 0; i < (index?.count ?? 0); i += 1) highest = Math.max(highest, index?.getX(i) ?? 0);
      expect(finite, mesh.name).toBe(true);
      expect(normalError, mesh.name).toBeLessThan(1e-3);
      expect(highest, mesh.name).toBeLessThan(positions.count);
    }
  });

  it('stays within 28 calls, one shadow pass included', () => {
    const meshes = meshesOf(open());
    const casters = meshes.filter(({ castShadow }) => castShadow);
    expect(meshes.every(({ material }) => !Array.isArray(material))).toBe(true);
    expect(meshes.length + casters.length).toBeLessThanOrEqual(28);
  });

  it('uses no texture and keeps lit surfaces physically based', () => {
    for (const { name, material } of meshesOf(open())) {
      if (Array.isArray(material)) throw new Error(`${name} has several materials`);
      expect(Object.values(material).some((value) => value instanceof THREE.Texture), name).toBe(false);
      if (name === 'guidance-lights' || name === 'raster-meter') continue;
      expect(material, name).toBeInstanceOf(THREE.MeshStandardMaterial);
    }
  });

  it('derives the finish, and only the finish, from the seed', () => {
    const attribute = (plinth: InspectionPlinth, name: string): number[] =>
      Array.from(meshNamed(plinth, 'hex-deck').geometry.getAttribute(name).array);
    const first = open(11);
    const same = open(11);
    const other = open(12);
    expect(attribute(first, 'color')).toEqual(attribute(same, 'color'));
    expect(attribute(first, 'color')).not.toEqual(attribute(other, 'color'));
    expect(attribute(first, 'position')).toEqual(attribute(other, 'position'));
  });
});

describe('physical envelope', () => {
  const states: readonly (readonly [PlinthMode, number])[] = [
    ['free', 0],
    ['packing', 0.1],
    ['packing', 0.5],
    ['packing', 1],
    ['sealed', 1],
  ];

  it.each(states)('is respected in %s at %d', (mode, progress) => {
    const plinth = open();
    plinth.tick(0, 0, 'free', false);
    let time = 0;
    for (let sample = 0; sample < 3; sample += 1) {
      time = run(plinth, time, 1.7, progress, mode);
      for (const mesh of meshesOf(plinth)) {
        const extent = extentOf(mesh);
        expect(extent.radius, mesh.name).toBeLessThanOrEqual(PLINTH_LIMITS.radius);
        expect(extent.bottom, mesh.name).toBeGreaterThanOrEqual(PLINTH_LIMITS.bottom - FLOAT_SLACK);
        if (SUPPORTS.includes(mesh.name)) {
          expect(extent.top, mesh.name).toBeLessThanOrEqual(PLINTH_LIMITS.supportCeiling);
        } else if (CRANES.includes(mesh.name)) {
          expect(extent.top, mesh.name).toBeLessThan(PLINTH_LIMITS.craneCeiling);
          // Jibs never reach the pads, which end at radius 0.795.
          expect(extent.innerRadius, mesh.name).toBeGreaterThan(0.85);
        } else {
          expect(extent.top, mesh.name).toBeLessThanOrEqual(PLINTH_LIMITS.deckCeiling);
        }
      }
    }
  });

  it('sets supports on their circle and cranes opposite each other', () => {
    const plinth = open();
    const pads = instancesNamed(plinth, 'support-pads');
    for (let i = 0; i < pads.count; i += 1) {
      const { x, z } = positionOf(pads, i);
      expect(Math.hypot(x, z)).toBeCloseTo(PLINTH_LIMITS.supportRadius, 6);
    }
    const cranes = instancesNamed(plinth, 'crane-booms');
    expect(cranes.count).toBe(2);
    const sum = positionOf(cranes, 0).add(positionOf(cranes, 1));
    expect(sum.length()).toBeCloseTo(0, 6);
  });
});

describe('motion', () => {
  const padHeights = (plinth: InspectionPlinth): number[] => {
    const pads = instancesNamed(plinth, 'support-pads');
    return Array.from({ length: pads.count }, (_, i) => positionOf(pads, i).y);
  };

  const litCells = (plinth: InspectionPlinth): number =>
    colorsOf(instancesNamed(plinth, 'raster-meter')).filter((value, i) => i % 3 === 0 && value > 0.4)
      .length;

  it('shows each state through supports and meter from the first tick', () => {
    const cells = instancesNamed(open(), 'raster-meter').count;
    const free = open();
    free.tick(5, 0.8, 'free', false);
    expect(Math.max(...padHeights(free))).toBeLessThan(0);
    expect(litCells(free)).toBe(0);

    const packing = open();
    packing.tick(5, 0.5, 'packing', false);
    expect(litCells(packing)).toBe(cells / 2);

    const sealed = open();
    sealed.tick(5, 0, 'sealed', false);
    expect(Math.min(...padHeights(sealed))).toBeCloseTo(0.095, 6);
    expect(litCells(sealed)).toBe(cells);
  });

  it('remains continuous across state changes', () => {
    const plinth = open();
    const booms = instancesNamed(plinth, 'crane-booms');
    const heading = () => new THREE.Vector3().setFromMatrixColumn(poseOf(booms, 0), 2);
    plinth.tick(0, 0, 'free', false);
    let time = 0;
    let heights = padHeights(plinth);
    let previousHeading = heading();
    let liftStep = 0;
    let turnStep = 0;
    for (const [mode, progress] of [
      ['packing', 0.5],
      ['sealed', 1],
      ['free', 0],
    ] as const) {
      for (let i = 0; i < 90; i += 1) {
        time = run(plinth, time, FRAME, progress, mode);
        const nextHeights = padHeights(plinth);
        const nextHeading = heading();
        nextHeights.forEach((y, k) => {
          liftStep = Math.max(liftStep, Math.abs(y - (heights[k] ?? y)));
        });
        turnStep = Math.max(turnStep, nextHeading.distanceTo(previousHeading));
        heights = nextHeights;
        previousHeading = nextHeading;
      }
    }
    expect(liftStep).toBeGreaterThan(0);
    expect(liftStep).toBeLessThan(0.02);
    expect(turnStep).toBeGreaterThan(0);
    expect(turnStep).toBeLessThan(0.05);
  });

  it('rolls the slewing ring on its rollers without slip', () => {
    const plinth = open();
    const ring = meshNamed(plinth, 'slewing-ring');
    const rollers = instancesNamed(plinth, 'rollers');
    const spin = (): number => {
      const { elements } = poseOf(rollers, 0);
      return Math.atan2(elements[1], elements[5]);
    };
    plinth.tick(0, 0.5, 'packing', false);
    const time = run(plinth, 0, 2, 0.5, 'packing');
    const ringBefore = ring.rotation.y;
    const spinBefore = spin();
    run(plinth, time, FRAME, 0.5, 'packing');
    const ringTurn = ring.rotation.y - ringBefore;
    const difference = spin() - spinBefore;
    const rollerTurn = Math.atan2(Math.sin(difference), Math.cos(difference));
    expect(ringTurn).toBeGreaterThan(0);
    expect(rollerTurn * 0.032).toBeCloseTo(-ringTurn * 1.195, 6);
  });

  it('freezes every angle and every time-based light while motion is reduced', () => {
    const plinth = open();
    plinth.tick(0, 0.5, 'packing', false);
    let time = run(plinth, 0, 1.3, 0.5, 'packing');
    const ring = meshNamed(plinth, 'slewing-ring');
    const instanced = meshesOf(plinth).filter((mesh) => mesh instanceof THREE.InstancedMesh);
    const angles = (): number[] => [
      ring.rotation.x,
      ring.rotation.y,
      ring.rotation.z,
      ...instanced.flatMap((mesh) =>
        Array.from({ length: mesh.count }, (_, i) => poseOf(mesh, i).elements.slice(0, 12)).flat(),
      ),
    ];
    const lights = (): number[] => [
      ...colorsOf(instancesNamed(plinth, 'guidance-lights')),
      ...colorsOf(instancesNamed(plinth, 'raster-meter')),
    ];
    const held = angles();
    for (const [mode, progress] of [
      ['packing', 0.5],
      ['packing', 0.9],
      ['sealed', 1],
      ['free', 0],
    ] as const) {
      time = run(plinth, time, FRAME, progress, mode, true);
      const steady = lights();
      expect(angles()).toEqual(held);
      time = run(plinth, time, 1, progress, mode, true);
      expect(angles()).toEqual(held);
      expect(lights()).toEqual(steady);
    }
  });

  it('tolerates suspended, rewound and invalid clocks and progress', () => {
    const plinth = open();
    const ring = meshNamed(plinth, 'slewing-ring');
    plinth.tick(0, 0, 'free', false);
    const time = run(plinth, 0, 3, 0, 'free');
    const before = ring.rotation.y;
    plinth.tick(time + 3600, 0, 'free', false);
    expect(ring.rotation.y - before).toBeLessThan(0.01);
    const resumed = ring.rotation.y;
    plinth.tick(1, 0, 'free', false);
    plinth.tick(Number.NaN, Number.NaN, 'packing', false);
    plinth.tick(Number.POSITIVE_INFINITY, 9, 'packing', false);
    expect(ring.rotation.y).toBe(resumed);
    for (const mesh of meshesOf(plinth)) {
      if (!(mesh instanceof THREE.InstancedMesh)) continue;
      expect(Array.from(mesh.instanceMatrix.array).every(Number.isFinite), mesh.name).toBe(true);
    }
  });

  it('updates the existing instance buffers in place', () => {
    const plinth = open();
    const buffers = () =>
      meshesOf(plinth).flatMap((mesh) =>
        mesh instanceof THREE.InstancedMesh
          ? [mesh.instanceMatrix.array, mesh.instanceColor?.array]
          : [],
      );
    const before = buffers();
    run(plinth, 0, 1, 0.4, 'packing');
    buffers().forEach((buffer, i) => expect(buffer).toBe(before[i]));
  });
});

describe('disposal', () => {
  it('releases each resource once, detaches the group and then stays inert', () => {
    const plinth = open();
    const parent = new THREE.Scene();
    parent.add(plinth.group);
    const meshes = meshesOf(plinth);
    const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.InstancedMesh>();
    for (const mesh of meshes) {
      resources.add(mesh.geometry);
      for (const material of [mesh.material].flat()) resources.add(material);
      if (mesh instanceof THREE.InstancedMesh) resources.add(mesh);
    }
    const spies = Array.from(resources, (resource) => vi.spyOn(resource, 'dispose'));

    plinth.dispose();
    plinth.dispose();

    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(parent.children).toHaveLength(0);
    expect(plinth.group.children).toHaveLength(0);
    expect(() => plinth.tick(1, 0.5, 'packing', false)).not.toThrow();
  });

  it('shares nothing between two pedestals', () => {
    const first = open();
    const second = open();
    const kept = meshesOf(second);
    const spies = kept.map((mesh) => vi.spyOn(mesh.geometry, 'dispose'));
    first.dispose();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(meshesOf(second)).toHaveLength(kept.length);
  });
});
