/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deckCrew, type DeckCrew } from './deckCrew';

/** CPU only: poses are read back from instance matrices, no WebGL context is needed. */

const HEIGHT = 0.114;
const NAMES = [
  'limbs', 'vests', 'harnesses', 'bands', 'skin', 'helmets',
  'boots', 'packs', 'torches', 'lenses', 'toolboxes',
] as const;
type PartName = (typeof NAMES)[number];

const alive: DeckCrew[] = [];

function create(seed = 7): DeckCrew {
  const crew = deckCrew(seed);
  alive.push(crew);
  return crew;
}

afterEach(() => {
  for (const crew of alive.splice(0)) crew.dispose();
  vi.restoreAllMocks();
});

function part(crew: DeckCrew, name: PartName): THREE.InstancedMesh {
  const found = crew.group.getObjectByName(`deck-crew:${name}`);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`missing part ${name}`);
  return found;
}

function parts(crew: DeckCrew): THREE.InstancedMesh[] {
  return NAMES.map((name) => part(crew, name));
}

function matrixOf(crew: DeckCrew, name: PartName, index: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  part(crew, name).getMatrixAt(index, matrix);
  return matrix;
}

function positionOf(crew: DeckCrew, name: PartName, index: number): THREE.Vector3 {
  return new THREE.Vector3().setFromMatrixPosition(matrixOf(crew, name, index));
}

/** Vertical component of the direction an instance's +Z axis points to. */
function toeRise(crew: DeckCrew, boot: number): number {
  return new THREE.Vector3().setFromMatrixColumn(matrixOf(crew, 'boots', boot), 2).normalize().y;
}

function snapshot(crew: DeckCrew): number[] {
  return parts(crew).flatMap((mesh) => Array.from(mesh.instanceMatrix.array));
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

/** Ticks from `from` to `to` inclusive at a constant rate. */
function play(
  crew: DeckCrew,
  from: number,
  to: number,
  fps: number,
  alarm: number,
  visit?: (time: number) => void,
): void {
  const frames = Math.round((to - from) * fps);
  for (let i = 0; i <= frames; i += 1) {
    const time = from + i / fps;
    crew.tick(time, alarm, false);
    visit?.(time);
  }
}

function instanceBounds(mesh: THREE.InstancedMesh, index: number, box = new THREE.Box3()): THREE.Box3 {
  const matrix = new THREE.Matrix4();
  const point = new THREE.Vector3();
  const vertices = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  mesh.getMatrixAt(index, matrix);
  for (let i = 0; i < vertices.count; i += 1) {
    box.expandByPoint(point.fromBufferAttribute(vertices, i).applyMatrix4(matrix));
  }
  return box;
}

function crewBounds(crew: DeckCrew, box = new THREE.Box3()): THREE.Box3 {
  for (const mesh of parts(crew)) {
    for (let i = 0; i < mesh.count; i += 1) instanceBounds(mesh, i, box);
  }
  return box;
}

function signedVolume(geometry: THREE.BufferGeometry): number {
  const vertices = geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = geometry.getIndex();
  if (!index) throw new Error('expected an indexed geometry');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let volume = 0;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(vertices, index.getX(i));
    b.fromBufferAttribute(vertices, index.getX(i + 1));
    c.fromBufferAttribute(vertices, index.getX(i + 2));
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

describe('deckCrew: scene contract', () => {
  it('draws everything with at most twelve opaque, untextured PBR instanced meshes', () => {
    const crew = create();
    expect(crew.group).toBeInstanceOf(THREE.Group);
    const drawn: THREE.Object3D[] = [];
    crew.group.traverse((object) => {
      if (object !== crew.group) drawn.push(object);
    });
    expect(drawn).toHaveLength(NAMES.length);
    expect(drawn.length).toBeLessThanOrEqual(12);
    for (const object of drawn) {
      expect(object).toBeInstanceOf(THREE.InstancedMesh);
      const { material } = object as THREE.InstancedMesh;
      expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
      const standard = material as THREE.MeshStandardMaterial;
      expect(standard.transparent).toBe(false);
      expect(standard.map).toBeNull();
    }
  });

  it('is already posed at the toolboxes before the first tick', () => {
    const crew = create();
    expect(snapshot(crew).every(Number.isFinite)).toBe(true);
    expect(positionOf(crew, 'vests', 0).x).toBeGreaterThan(0.09);
    expect(positionOf(crew, 'vests', 1).x).toBeLessThan(-0.09);
  });

  it('builds closed solids facing outwards, with matching vertex colours', () => {
    const crew = create();
    const solids: PartName[] = [
      'limbs', 'vests', 'skin', 'helmets', 'boots', 'packs', 'torches', 'lenses', 'toolboxes',
    ];
    for (const name of solids) {
      expect(signedVolume(part(crew, name).geometry), name).toBeGreaterThan(0);
    }
    for (const mesh of parts(crew)) {
      const { material, geometry } = mesh;
      if (!(material as THREE.MeshStandardMaterial).vertexColors) continue;
      expect(geometry.getAttribute('color').count).toBe(geometry.getAttribute('position').count);
    }
  });

  it('never mirrors an instance, which would turn its faces inside out', () => {
    const crew = create();
    play(crew, 0, 2, 30, 1);
    for (const mesh of parts(crew)) {
      const matrix = new THREE.Matrix4();
      for (let i = 0; i < mesh.count; i += 1) {
        mesh.getMatrixAt(i, matrix);
        expect(matrix.determinant()).toBeGreaterThan(0);
      }
    }
  });

  it('lets pointer rays through', () => {
    const crew = create();
    const target = positionOf(crew, 'vests', 0);
    const ray = new THREE.Raycaster(
      new THREE.Vector3(target.x, 1, target.z),
      new THREE.Vector3(0, -1, 0),
    );
    expect(ray.intersectObject(crew.group, true)).toHaveLength(0);
  });
});

describe('deckCrew: maintenance', () => {
  it('kneels at a fixed station and keeps the hands busy', () => {
    const crew = create();
    const toolbox = Array.from(part(crew, 'toolboxes').instanceMatrix.array);
    const start = [positionOf(crew, 'vests', 0), positionOf(crew, 'vests', 1)] as const;
    const reach = [new THREE.Box3(), new THREE.Box3()] as const;
    const nearest: [number, number] = [Infinity, Infinity];

    play(crew, 0, 14, 30, 0, () => {
      for (const slot of [0, 1] as const) {
        expect(positionOf(crew, 'vests', slot).distanceTo(start[slot])).toBeLessThan(0.002);
        expect(instanceBounds(part(crew, 'helmets'), slot).max.y).toBeLessThan(HEIGHT * 0.8);
        const glove = positionOf(crew, 'skin', slot * 3 + 2);
        reach[slot].expandByPoint(glove);
        const box = positionOf(crew, 'toolboxes', slot);
        nearest[slot] = Math.min(nearest[slot], Math.hypot(glove.x - box.x, glove.z - box.z));
      }
    });

    for (const slot of [0, 1] as const) {
      expect(reach[slot].getSize(new THREE.Vector3()).length()).toBeGreaterThan(0.01);
      expect(nearest[slot]).toBeLessThan(0.015);
    }
    expect(Array.from(part(crew, 'toolboxes').instanceMatrix.array)).toEqual(toolbox);
  });

  it('does not move the two workers in lockstep', () => {
    const crew = create();
    const heights: [number[], number[]] = [[], []];
    play(crew, 0, 6, 10, 0, () => {
      for (const slot of [0, 1] as const) {
        heights[slot].push(positionOf(crew, 'skin', slot * 3 + 2).x - positionOf(crew, 'vests', slot).x);
      }
    });
    // Point-symmetric twins would give exactly opposite offsets.
    const mirrored = heights[1].map((value) => -value);
    expect(largestGap(heights[0], mirrored)).toBeGreaterThan(0.005);
  });
});

describe('deckCrew: alarm sequence', () => {
  it('gets up, crosses in separate lanes and stops at opposite ends', () => {
    const crew = create();
    const x: Record<number, [number, number]> = {};
    play(crew, 0, 6, 60, 1, (time) => {
      const a = positionOf(crew, 'vests', 0);
      const b = positionOf(crew, 'vests', 1);
      expect(Math.abs(a.z - b.z)).toBeGreaterThan(0.05);
      if (Number.isInteger(time)) x[time] = [a.x, b.x];
    });
    const at = (time: number, slot: 0 | 1): number => x[time]?.[slot] ?? Number.NaN;

    for (const [slot, sign] of [[0, -1], [1, 1]] as const) {
      expect(at(0, slot) * sign).toBeLessThan(-0.09);
      expect((at(2, slot) - at(1, slot)) * sign).toBeGreaterThan(0.1);
      expect((at(3, slot) - at(2, slot)) * sign).toBeGreaterThan(0.1);
      expect(at(6, slot) * sign).toBeGreaterThan(0.4);
    }
  });

  it('runs leaning forward, with opposed arms and legs', () => {
    const crew = create();
    play(crew, 0, 1.4, 60, 1);
    let product = 0;
    let lean = 0;
    let samples = 0;
    play(crew, 1.4, 2.4, 60, 1, () => {
      // Worker 0 runs towards -X, so forward offsets are negated.
      const hips = positionOf(crew, 'vests', 0).x;
      const forward = (name: PartName, index: number): number => hips - positionOf(crew, name, index).x;
      const legs = forward('boots', 0) - forward('boots', 1);
      const arms = forward('skin', 1) - forward('skin', 2);
      product += legs * arms;
      lean += forward('helmets', 0);
      samples += 1;
    });
    expect(product).toBeLessThan(0);
    expect(lean / samples).toBeGreaterThan(0.004);
  });

  it('lands on the heel, plants the foot without sliding, pushes off and flies', () => {
    const crew = create();
    play(crew, 0, 1.4, 240, 1);
    const planted: (number | null)[] = [null, null, null, null];
    const flat = [0, 0, 0, 0];
    const highest = [-1, -1, -1, -1];
    const lowest = [1, 1, 1, 1];
    const clearance = [0, 0];

    play(crew, 1.4, 2.4, 240, 1, () => {
      for (let boot = 0; boot < 4; boot += 1) {
        const ankle = positionOf(crew, 'boots', boot);
        const rise = toeRise(crew, boot);
        highest[boot] = Math.max(highest[boot] ?? -1, rise);
        lowest[boot] = Math.min(lowest[boot] ?? 1, rise);
        if (Math.abs(ankle.y - 0.045 * HEIGHT) < 1e-6 && Math.abs(rise) < 1e-3) {
          const before = planted[boot] ?? null;
          if (before !== null) expect(Math.abs(ankle.x - before)).toBeLessThan(3e-5);
          planted[boot] = ankle.x;
          flat[boot] = (flat[boot] ?? 0) + 1;
        } else {
          planted[boot] = null;
        }
      }
      for (const slot of [0, 1]) {
        const feet = instanceBounds(part(crew, 'boots'), slot * 2);
        instanceBounds(part(crew, 'boots'), slot * 2 + 1, feet);
        clearance[slot] = Math.max(clearance[slot] ?? 0, feet.min.y);
      }
    });

    for (let boot = 0; boot < 4; boot += 1) {
      expect(flat[boot]).toBeGreaterThan(10);
      expect(highest[boot]).toBeGreaterThan(0.1);
      expect(lowest[boot]).toBeLessThan(-0.4);
    }
    for (const gap of clearance) expect(gap).toBeGreaterThan(0.0008);
  });

  it('stands .114 high at the ends and waves the torch overhead without blinking', () => {
    const crew = create();
    play(crew, 0, 6, 60, 1);
    const lens = part(crew, 'lenses').material as THREE.MeshStandardMaterial;
    const intensity = lens.emissiveIntensity;
    const sweep = [new THREE.Box3(), new THREE.Box3()] as const;
    play(crew, 6, 8, 60, 1, () => {
      for (const slot of [0, 1] as const) {
        const top = instanceBounds(part(crew, 'helmets'), slot).max.y;
        expect(top).toBeGreaterThan(0.111);
        expect(top).toBeLessThan(0.1155);
        const torch = positionOf(crew, 'torches', slot);
        expect(torch.y).toBeGreaterThan(HEIGHT);
        sweep[slot].expandByPoint(torch);
      }
      expect(lens.emissiveIntensity).toBeCloseTo(intensity, 10);
    });
    for (const box of sweep) {
      expect(box.getSize(new THREE.Vector3()).length()).toBeGreaterThan(0.015);
    }
  });

  it('walks back and resumes maintenance once the alarm ends', () => {
    const crew = create();
    const home = [positionOf(crew, 'vests', 0), positionOf(crew, 'vests', 1)] as const;
    play(crew, 0, 6, 60, 1);
    play(crew, 6, 24, 60, 0);
    for (const slot of [0, 1] as const) {
      expect(positionOf(crew, 'vests', slot).distanceTo(home[slot])).toBeLessThan(0.002);
      expect(instanceBounds(part(crew, 'helmets'), slot).max.y).toBeLessThan(HEIGHT * 0.8);
    }
  });

  it('holds its decision while the alarm hovers between the two thresholds', () => {
    const crew = create();
    play(crew, 0, 4, 30, 0.4);
    expect(positionOf(crew, 'vests', 0).x).toBeGreaterThan(0.09);
    play(crew, 4, 12, 30, 0.8);
    expect(positionOf(crew, 'vests', 0).x).toBeLessThan(-0.4);
    play(crew, 12, 16, 30, 0.4);
    expect(positionOf(crew, 'vests', 0).x).toBeLessThan(-0.4);
    play(crew, 16, 19, 30, 0.2);
    expect(positionOf(crew, 'vests', 0).x).toBeGreaterThan(-0.4);
  });
});

describe('deckCrew: physical safety', () => {
  it.each([0, 7, 4242])('stays inside the causeway and above ground (seed %i)', (seed) => {
    const crew = create(seed);
    const box = new THREE.Box3();
    const grow = (): void => {
      crewBounds(crew, box);
    };
    play(crew, 0, 6, 12, 0, grow);
    play(crew, 6, 13, 12, 1, grow);
    play(crew, 13, 25, 12, 0, grow);
    expect(box.min.x).toBeGreaterThanOrEqual(-0.49);
    expect(box.max.x).toBeLessThanOrEqual(0.49);
    expect(box.min.z).toBeGreaterThanOrEqual(-0.075);
    expect(box.max.z).toBeLessThanOrEqual(0.075);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-4);
  });

  it('keeps bones rigid and every part continuous, even when the alarm flips mid-run', () => {
    const crew = create();
    let before: THREE.Vector3[] | null = null;
    const check = (): void => {
      for (const slot of [0, 1]) {
        for (const side of [0, 1]) {
          const limb = slot * 10 + side * 2;
          const knee = positionOf(crew, 'limbs', limb + 1);
          const ankle = positionOf(crew, 'boots', slot * 2 + side);
          expect(knee.distanceTo(positionOf(crew, 'limbs', limb))).toBeCloseTo(0.235 * HEIGHT, 5);
          expect(knee.distanceTo(ankle)).toBeCloseTo(0.235 * HEIGHT, 5);
          const elbow = positionOf(crew, 'limbs', limb + 5);
          expect(elbow.distanceTo(positionOf(crew, 'limbs', limb + 4))).toBeCloseTo(0.18 * HEIGHT, 5);
        }
      }
      const now = NAMES.flatMap((name) =>
        Array.from({ length: part(crew, name).count }, (_, i) => positionOf(crew, name, i)),
      );
      const jump = before
        ? now.reduce((worst, p, i) => Math.max(worst, p.distanceTo(before?.[i] ?? p)), 0)
        : 0;
      expect(jump).toBeLessThan(0.02);
      before = now;
    };
    play(crew, 0, 2, 60, 1, check);
    play(crew, 2, 3, 60, 0, check);
    play(crew, 3, 9, 60, 1, check);
    play(crew, 9, 11, 60, 0, check);
  });
});

describe('deckCrew: clock and invalid inputs', () => {
  it('reaches the same pose at any frame rate', () => {
    const poses = [24, 60, 144].map((fps) => {
      const crew = create();
      play(crew, 0, 2.5, fps, 1);
      return snapshot(crew);
    });
    const [slow = [], usual = [], fast = []] = poses;
    expect(largestGap(slow, usual)).toBeLessThan(1e-5);
    expect(largestGap(fast, usual)).toBeLessThan(1e-5);
  });

  it('only depends on time differences', () => {
    const early = create();
    const late = create();
    play(early, 0, 2, 32, 1);
    play(late, 4096, 4098, 32, 1);
    expect(largestGap(snapshot(early), snapshot(late))).toBeLessThan(1e-5);
  });

  it('does not teleport after a long pause', () => {
    const crew = create();
    play(crew, 0, 1.5, 60, 1);
    const before = positionOf(crew, 'vests', 0);
    crew.tick(3600, 1, false);
    expect(positionOf(crew, 'vests', 0).distanceTo(before)).toBeLessThan(0.07);
  });

  it('holds still when time stops, goes backwards or is not a number', () => {
    const crew = create();
    play(crew, 0, 1.5, 60, 1);
    const pose = snapshot(crew);
    const version = part(crew, 'limbs').instanceMatrix.version;
    for (const seconds of [1.5, Number.NaN, Infinity, -Infinity, 1.5, -20]) {
      crew.tick(seconds, 1, false);
    }
    expect(snapshot(crew)).toEqual(pose);
    expect(part(crew, 'limbs').instanceMatrix.version).toBe(version);
    crew.tick(-19.9, 1, false);
    expect(largestGap(snapshot(crew), pose)).toBeGreaterThan(0);
  });

  it('clamps the alarm and ignores non-finite values', () => {
    const wild = create();
    const plain = create();
    play(wild, 0, 1, 30, 50);
    play(plain, 0, 1, 30, 1);
    play(wild, 1, 2, 30, Number.NaN);
    play(plain, 1, 2, 30, 1);
    expect(snapshot(wild)).toEqual(snapshot(plain));
    play(wild, 2, 3, 30, -8);
    play(plain, 2, 3, 30, 0);
    expect(snapshot(wild)).toEqual(snapshot(plain));
  });

  it('is deterministic per seed and accepts any number', () => {
    const run = (seed: number): number[] => {
      const crew = create(seed);
      play(crew, 0, 2, 30, 1);
      return snapshot(crew);
    };
    expect(run(12)).toEqual(run(12));
    expect(largestGap(run(12), run(13))).toBeGreaterThan(1e-4);
    for (const seed of [Number.NaN, Infinity, -1, 1.5, 1e300]) {
      expect(run(seed).every(Number.isFinite)).toBe(true);
    }
  });
});

describe('deckCrew: reduced motion', () => {
  it('shows one still pose per situation and uploads nothing in between', () => {
    const crew = create();
    crew.tick(0, 0, true);
    const kneeling = snapshot(crew);
    const version = part(crew, 'limbs').instanceMatrix.version;
    for (let i = 1; i < 100; i += 1) crew.tick(i * 0.37, 0.1, true);
    expect(snapshot(crew)).toEqual(kneeling);
    expect(part(crew, 'limbs').instanceMatrix.version).toBe(version);

    crew.tick(40, 1, true);
    const signalling = snapshot(crew);
    for (const [slot, sign] of [[0, -1], [1, 1]] as const) {
      expect(positionOf(crew, 'vests', slot).x * sign).toBeGreaterThan(0.4);
      expect(positionOf(crew, 'torches', slot).y).toBeGreaterThan(HEIGHT);
    }
    crew.tick(77, 0.9, true);
    expect(snapshot(crew)).toEqual(signalling);

    crew.tick(78, 0, true);
    expect(snapshot(crew)).toEqual(kneeling);
  });

  it('settles an interrupted run and resumes animation without a jump', () => {
    const crew = create();
    play(crew, 0, 1.5, 60, 1);
    crew.tick(1.6, 1, true);
    expect(positionOf(crew, 'vests', 0).x).toBeLessThan(-0.4);
    const still = snapshot(crew);
    crew.tick(500, 1, true);
    crew.tick(500 + 1 / 60, 1, false);
    expect(largestGap(snapshot(crew), still)).toBeLessThan(0.02);
  });
});

describe('deckCrew: resources', () => {
  it('reuses every object and buffer for its whole life', () => {
    const crew = create();
    const inventory = (): unknown[] =>
      parts(crew).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.instanceMatrix,
        mesh.instanceMatrix.array,
        mesh.instanceColor,
        ...Object.values(mesh.geometry.attributes),
      ]);
    const versions = (): number[] =>
      parts(crew).flatMap((mesh) => [
        (mesh.material as THREE.Material).version,
        mesh.instanceColor?.version ?? -1,
        ...Object.values(mesh.geometry.attributes).map((a) => (a as THREE.BufferAttribute).version),
      ]);
    const owned = inventory();
    const uploaded = versions();
    const toolboxVersion = part(crew, 'toolboxes').instanceMatrix.version;

    play(crew, 0, 5, 60, 1);
    play(crew, 5, 8, 60, 0);

    const after = inventory();
    expect(after).toHaveLength(owned.length);
    expect(after.every((item, i) => item === owned[i])).toBe(true);
    expect(versions()).toEqual(uploaded);
    expect(part(crew, 'toolboxes').instanceMatrix.version).toBe(toolboxVersion);
    expect(crew.group.children).toHaveLength(NAMES.length);
  });

  it('frees each owned resource exactly once and nothing else', () => {
    const crew = create();
    const other = create();
    const meshes = parts(crew);
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set(meshes.map((mesh) => mesh.material as THREE.Material));
    const owned = [...meshes, ...geometries, ...materials].map((item) => vi.spyOn(item, 'dispose'));
    const foreignParts = parts(other);
    const foreign = foreignParts.flatMap((mesh) => [
      vi.spyOn(mesh.geometry, 'dispose'),
      vi.spyOn(mesh.material as THREE.Material, 'dispose'),
    ]);

    const parent = new THREE.Group();
    const guest = new THREE.Object3D();
    parent.add(crew.group);
    crew.group.add(guest);

    crew.dispose();
    crew.dispose();

    for (const spy of owned) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of foreign) expect(spy).not.toHaveBeenCalled();
    expect(crew.group.children).toEqual([guest]);
    expect(crew.group.parent).toBe(parent);
  });

  it('ignores ticks after disposal', () => {
    const crew = create();
    const limbs = part(crew, 'limbs');
    crew.tick(0, 1, false);
    crew.dispose();
    const { version } = limbs.instanceMatrix;
    expect(() => {
      crew.tick(1, 1, false);
      crew.tick(2, 0, true);
    }).not.toThrow();
    expect(limbs.instanceMatrix.version).toBe(version);
    expect(crew.group.children).toHaveLength(0);
  });
});
