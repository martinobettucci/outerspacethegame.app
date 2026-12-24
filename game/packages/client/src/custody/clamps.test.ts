/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRANSITION_SECONDS, WRAP_HOURS, createClamps } from './clamps';
import type { ClampPhase, Clamps } from './clamps';

const PHASES: readonly ClampPhase[] = ['available', 'packing', 'sealed', 'released', 'lost'];
const SEED = 7;

const live: Clamps[] = [];
function build(seed = SEED): Clamps {
  const clamps = createClamps(seed);
  live.push(clamps);
  return clamps;
}
afterEach(() => {
  for (const clamps of live.splice(0)) clamps.dispose();
});

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function instancedNamed(clamps: Clamps, name: string): THREE.InstancedMesh {
  const object = clamps.root.getObjectByName(`clamps:${name}`);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`missing instanced mesh: ${name}`);
  return object;
}

function objectNamed(clamps: Clamps, name: string): THREE.Object3D {
  const object = clamps.root.getObjectByName(`clamps:${name}`);
  if (!object) throw new Error(`missing object: ${name}`);
  return object;
}

/** Everything visible that `sample` can alter, as plain numbers. */
function snapshot(root: THREE.Object3D): number[] {
  const values: number[] = [];
  root.traverseVisible((object) => {
    object.updateMatrix();
    values.push(...object.matrix.elements);
    if (object instanceof THREE.PointLight) values.push(object.intensity);
    if (object instanceof THREE.InstancedMesh) {
      values.push(...Array.from(object.instanceMatrix.array));
      if (object.instanceColor) values.push(...Array.from(object.instanceColor.array));
    }
    if (object instanceof THREE.Mesh) {
      const fade = object.geometry.getAttribute('aFade');
      if (fade) values.push(...Array.from(fade.array, Number));
      for (const material of materialsOf(object)) {
        values.push(material.opacity);
        if (material instanceof THREE.MeshBasicMaterial) values.push(...material.color.toArray());
        if (material instanceof THREE.ShaderMaterial) {
          values.push(Number(material.uniforms['uOpacity']?.value));
        }
      }
    }
  });
  return values;
}

/** Visits every visible vertex in world space, instances included. */
function eachVertex(root: THREE.Object3D, visit: (point: THREE.Vector3) => void): void {
  root.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  const instance = new THREE.Matrix4();
  root.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const position = object.geometry.getAttribute('position');
    const count = object instanceof THREE.InstancedMesh ? object.count : 1;
    for (let i = 0; i < count; i += 1) {
      if (object instanceof THREE.InstancedMesh) object.getMatrixAt(i, instance);
      else instance.identity();
      for (let v = 0; v < position.count; v += 1) {
        point.fromBufferAttribute(position, v).applyMatrix4(instance).applyMatrix4(object.matrixWorld);
        visit(point);
      }
    }
  });
}

/** Smallest distance between the vault axis and the jaw pads. */
function gripRadius(clamps: Clamps, jaw?: number): number {
  const pads = instancedNamed(clamps, 'pads');
  clamps.root.updateMatrixWorld(true);
  const position = pads.geometry.getAttribute('position');
  const instance = new THREE.Matrix4();
  const point = new THREE.Vector3();
  let smallest = Infinity;
  for (let i = 0; i < pads.count; i += 1) {
    if (jaw !== undefined && jaw !== i) continue;
    pads.getMatrixAt(i, instance);
    for (let v = 0; v < position.count; v += 1) {
      point.fromBufferAttribute(position, v).applyMatrix4(instance).applyMatrix4(pads.matrixWorld);
      smallest = Math.min(smallest, Math.hypot(point.x, point.z));
    }
  }
  return smallest;
}

/** Outer radius of the capsule body, in world units. */
function capsuleRadius(clamps: Clamps): number {
  const shell = objectNamed(clamps, 'shell');
  if (!(shell instanceof THREE.Mesh)) throw new Error('shell is not a mesh');
  clamps.root.updateMatrixWorld(true);
  const position = shell.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  let largest = 0;
  for (let v = 0; v < position.count; v += 1) {
    point.fromBufferAttribute(position, v);
    // Only the part the pads can touch.
    if (Math.abs(point.y) > 0.128) continue;
    point.applyMatrix4(shell.matrixWorld);
    largest = Math.max(largest, Math.hypot(point.x, point.z));
  }
  return largest;
}

/** Number of instances whose colour is clearly lit. */
function litCount(mesh: THREE.InstancedMesh): number {
  const color = new THREE.Color();
  let lit = 0;
  for (let i = 0; i < mesh.count; i += 1) {
    mesh.getColorAt(i, color);
    if (Math.max(color.r, color.g, color.b) > 0.5) lit += 1;
  }
  return lit;
}

describe('purpose', () => {
  it('exposes the parts of the ice vault', () => {
    const clamps = build();
    expect(clamps.root).toBeInstanceOf(THREE.Group);
    for (const name of ['frame', 'brass', 'copper', 'hazard', 'shell', 'windows', 'laser-grid']) {
      expect(objectNamed(clamps, name)).toBeInstanceOf(THREE.Mesh);
    }
    for (const name of ['sleeves', 'rods', 'pads', 'collars']) {
      expect(instancedNamed(clamps, name).count).toBe(3);
    }
  });

  it('closes the jaws as wrapping progresses, without crushing the capsule', () => {
    const clamps = build();
    const radii = [0, 0.2, 0.4, 0.6, 0.85].map((progress) => {
      clamps.sample(0, 'packing', progress, true);
      return gripRadius(clamps);
    });
    radii.slice(1).forEach((radius, i) => {
      expect(radius).toBeLessThan(radii[i] ?? -Infinity);
    });
    const gap = (radii.at(-1) ?? NaN) - capsuleRadius(clamps);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(0.02);
  });

  it('twists the lock collars only once the jaws are in contact', () => {
    const clamps = build();
    const collars = instancedNamed(clamps, 'collars');
    const pose = (progress: number): number[] => {
      clamps.sample(0, 'packing', progress, true);
      return Array.from(collars.instanceMatrix.array);
    };
    const open = pose(0);
    expect(pose(0.85)).toEqual(open);
    expect(pose(1)).not.toEqual(open);
  });

  it('lights one gauge tick per wrapped hour', () => {
    const clamps = build();
    const ticks = instancedNamed(clamps, 'ticks');
    expect(ticks.count).toBe(WRAP_HOURS);
    for (const hours of [0, 12, 24, 36, 48]) {
      clamps.sample(0, 'packing', hours / WRAP_HOURS, true);
      expect(litCount(ticks)).toBe(hours);
    }
  });

  it('shows the laser only while packing and vapour only once released', () => {
    const clamps = build();
    for (const phase of PHASES) {
      clamps.sample(3, phase, 0.5, true);
      expect(objectNamed(clamps, 'laser-grid').visible).toBe(phase === 'packing');
      expect(objectNamed(clamps, 'vapour').visible).toBe(phase === 'released');
      expect(objectNamed(clamps, 'capsule').visible).toBe(phase !== 'lost');
    }
  });

  it('is locked when sealed and open when released, whatever the progress', () => {
    const clamps = build();
    for (const progress of [0, 0.5, 1]) {
      clamps.sample(0, 'sealed', progress, true);
      const sealed = gripRadius(clamps);
      clamps.sample(0, 'released', progress, true);
      expect(gripRadius(clamps)).toBeGreaterThan(sealed + 0.2);
    }
  });

  it('leaves the jaws uneven when the cargo is lost', () => {
    const clamps = build();
    clamps.sample(0, 'lost', 1, true);
    const jaws = [0, 1, 2].map((jaw) => gripRadius(clamps, jaw).toFixed(3));
    expect(new Set(jaws).size).toBe(3);
  });

  it('gives each phase its own lamp pattern, independently of colour', () => {
    const clamps = build();
    const lamps = instancedNamed(clamps, 'lamps');
    const color = new THREE.Color();
    const patterns = PHASES.map((phase) => {
      clamps.sample(0, phase, 0.5, true);
      return Array.from({ length: lamps.count }, (_, i) => {
        lamps.getColorAt(i, color);
        return Math.max(color.r, color.g, color.b) > 0.3 ? '1' : '0';
      }).join('');
    });
    expect(new Set(patterns).size).toBe(PHASES.length);
  });
});

describe('animation', () => {
  it('is deterministic for a given seed', () => {
    const a = build(42);
    const b = build(42);
    for (const phase of PHASES) {
      a.sample(12.34, phase, 0.6, false);
      b.sample(12.34, phase, 0.6, false);
      expect(snapshot(a.root)).toEqual(snapshot(b.root));
    }
  });

  it('varies the vapour with the seed but not the mechanism', () => {
    const a = build(1);
    const b = build(2);
    for (const clamps of [a, b]) clamps.sample(1, 'released', 1, true);
    const matrices = (clamps: Clamps, name: string): number[] =>
      Array.from(instancedNamed(clamps, name).instanceMatrix.array);
    expect(matrices(a, 'vapour')).not.toEqual(matrices(b, 'vapour'));
    expect(matrices(a, 'pads')).toEqual(matrices(b, 'pads'));
  });

  it('moves over time while packing and while released', () => {
    for (const phase of ['packing', 'released'] as const) {
      const clamps = build();
      clamps.sample(1, phase, 0.5, false);
      const before = snapshot(clamps.root);
      clamps.sample(2, phase, 0.5, false);
      expect(snapshot(clamps.root)).not.toEqual(before);
    }
  });

  it('returns to the same pose after the clock jumps away and back', () => {
    const clamps = build();
    clamps.sample(5, 'packing', 0.5, false);
    const reference = snapshot(clamps.root);
    clamps.sample(1.7e9, 'packing', 0.5, false);
    clamps.sample(-300, 'packing', 0.5, false);
    clamps.sample(5, 'packing', 0.5, false);
    expect(snapshot(clamps.root)).toEqual(reference);
  });

  it('plays the unlock progressively, then forgets its history', () => {
    const clamps = build();
    clamps.sample(10, 'sealed', 1, false);
    const closed = gripRadius(clamps);
    clamps.sample(11, 'released', 1, false);
    expect(gripRadius(clamps)).toBeCloseTo(closed, 6);
    clamps.sample(11 + TRANSITION_SECONDS / 2, 'released', 1, false);
    const middle = gripRadius(clamps);
    expect(middle).toBeGreaterThan(closed);
    clamps.sample(11 + TRANSITION_SECONDS, 'released', 1, false);
    expect(gripRadius(clamps)).toBeGreaterThan(middle);

    clamps.sample(40, 'released', 1, false);
    const fresh = build();
    fresh.sample(40, 'released', 1, false);
    expect(snapshot(clamps.root)).toEqual(snapshot(fresh.root));
  });

  it('snaps instead of animating when the clock runs backwards', () => {
    const clamps = build();
    clamps.sample(10, 'sealed', 1, false);
    clamps.sample(3, 'released', 1, false);
    const fresh = build();
    fresh.sample(3, 'released', 1, false);
    expect(snapshot(clamps.root)).toEqual(snapshot(fresh.root));
  });

  it('freezes exactly under reduced motion', () => {
    for (const phase of PHASES) {
      const clamps = build();
      clamps.sample(0, phase, 0.4, true);
      const reference = snapshot(clamps.root);
      for (const seconds of [0.016, 7.7, -12, 86_400, 1.7e9]) {
        clamps.sample(seconds, phase, 0.4, true);
        expect(snapshot(clamps.root)).toEqual(reference);
      }
    }
  });

  it('skips the transition under reduced motion but still reports progress', () => {
    const clamps = build();
    clamps.sample(1, 'sealed', 1, false);
    clamps.sample(1.1, 'released', 1, true);
    const fresh = build();
    fresh.sample(0, 'released', 1, true);
    expect(snapshot(clamps.root)).toEqual(snapshot(fresh.root));

    clamps.sample(2, 'packing', 0.25, true);
    const quarter = gripRadius(clamps);
    clamps.sample(2, 'packing', 0.75, true);
    expect(gripRadius(clamps)).toBeLessThan(quarter);
  });
});

describe('topology', () => {
  it('has valid indices, unit normals and finite attributes', () => {
    const clamps = build();
    for (const { geometry, name } of meshes(clamps.root)) {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      expect(position.count, name).toBeGreaterThan(0);
      expect(normal.count, name).toBe(position.count);
      expect(Array.from(position.array).every(Number.isFinite), name).toBe(true);

      const n = new THREE.Vector3();
      let worst = 0;
      for (let i = 0; i < normal.count; i += 1) {
        worst = Math.max(worst, Math.abs(n.fromBufferAttribute(normal, i).length() - 1));
      }
      expect(worst, name).toBeLessThan(1e-3);

      const index = geometry.getIndex();
      expect((index ?? position).count % 3, name).toBe(0);
      if (index) {
        let highest = 0;
        for (let i = 0; i < index.count; i += 1) highest = Math.max(highest, index.getX(i));
        expect(highest, name).toBeLessThan(position.count);
      }
    }
  });

  it('winds faces to agree with their normals', () => {
    const clamps = build();
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const n = new THREE.Vector3();
    for (const { geometry, name } of meshes(clamps.root)) {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      const at = (i: number): number => (index ? index.getX(i) : i);
      let flipped = 0;
      for (let i = 0; i < (index ?? position).count; i += 3) {
        a.fromBufferAttribute(position, at(i));
        b.fromBufferAttribute(position, at(i + 1)).sub(a);
        c.fromBufferAttribute(position, at(i + 2)).sub(a);
        b.cross(c);
        // Triangles collapsed on the lathe axis have no orientation.
        if (b.length() < 1e-9) continue;
        n.fromBufferAttribute(normal, at(i));
        if (b.normalize().dot(n) < -0.01) flipped += 1;
      }
      expect(flipped, name).toBe(0);
    }
  });

  it('orders transparent layers around the opaque contents', () => {
    const clamps = build();
    const materialNamed = (name: string): { mesh: THREE.Mesh; material: THREE.Material } => {
      const mesh = objectNamed(clamps, name);
      if (!(mesh instanceof THREE.Mesh)) throw new Error(`${name} is not a mesh`);
      const material = materialsOf(mesh)[0];
      if (!material) throw new Error(`${name} has no material`);
      return { mesh, material };
    };
    const far = materialNamed('glass-far');
    const near = materialNamed('glass-near');
    expect(far.material.side).toBe(THREE.BackSide);
    expect(near.material.side).toBe(THREE.FrontSide);
    for (const name of ['pads', 'laser-grid', 'vapour']) {
      const { mesh, material } = materialNamed(name);
      expect(material.transparent).toBe(true);
      expect(material.depthTest).toBe(true);
      expect(mesh.renderOrder).toBeGreaterThan(far.mesh.renderOrder);
      expect(mesh.renderOrder).toBeLessThan(near.mesh.renderOrder);
    }
    for (const { material } of [far, near]) {
      expect(material.transparent).toBe(true);
      expect(material.depthWrite).toBe(false);
    }
    expect(materialNamed('shell').material.transparent).toBe(false);
  });
});

describe('bounds and limits', () => {
  it('stays finite, centred and within radius 1.3 in every phase', () => {
    const clamps = build();
    for (const phase of PHASES) {
      for (const seconds of [0, 1.3, 3.9]) {
        clamps.sample(seconds, phase, 0.5, false);
        let radius = 0;
        let finite = true;
        const box = new THREE.Box3();
        eachVertex(clamps.root, (point) => {
          const length = point.length();
          finite &&= Number.isFinite(length);
          radius = Math.max(radius, length);
          box.expandByPoint(point);
        });
        expect(finite).toBe(true);
        expect(radius).toBeLessThanOrEqual(1.3);
        expect(radius).toBeGreaterThan(1.25);
        expect(box.getCenter(new THREE.Vector3()).length()).toBeLessThan(0.15);
      }
    }
  });

  it('fits the fixed camera', () => {
    const clamps = build();
    clamps.sample(0, 'released', 1, true);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
    camera.position.set(2.6, 1.8, 4.0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    let extent = 0;
    eachVertex(clamps.root, (point) => {
      point.project(camera);
      extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y));
    });
    expect(extent).toBeLessThan(1);
  });

  it('survives invalid clocks and progress', () => {
    const clamps = build();
    for (const bad of [NaN, Infinity, -Infinity, -5, 1e12]) {
      for (const phase of PHASES) {
        clamps.sample(bad, phase, bad, false);
        expect(snapshot(clamps.root).every(Number.isFinite)).toBe(true);
      }
    }
    clamps.sample(0, 'packing', 9, true);
    const over = snapshot(clamps.root);
    clamps.sample(0, 'packing', 1, true);
    expect(snapshot(clamps.root)).toEqual(over);
  });

  it('accepts any numeric seed', () => {
    for (const seed of [0, -1, 1.5, NaN, Infinity, 2 ** 40]) {
      const clamps = build(seed);
      clamps.sample(1, 'released', 1, false);
      expect(snapshot(clamps.root).every(Number.isFinite)).toBe(true);
    }
  });

  it('needs at most 50 draw calls and a modest triangle budget', () => {
    const clamps = build();
    let calls = 0;
    let triangles = 0;
    // Hidden parts count too: this is the ceiling over all phases.
    for (const mesh of meshes(clamps.root)) {
      for (const material of materialsOf(mesh)) {
        const twoPasses =
          material.transparent && material.side === THREE.DoubleSide && !material.forceSinglePass;
        calls += twoPasses ? 2 : 1;
      }
      const drawn = mesh.geometry.getIndex() ?? mesh.geometry.getAttribute('position');
      triangles += (drawn.count / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
    }
    expect(calls).toBeLessThanOrEqual(50);
    expect(triangles).toBeLessThan(80_000);
  });

  it('does not add objects or replace buffers while sampling', () => {
    const clamps = build();
    const inventory = (): string[] =>
      meshes(clamps.root).map((mesh) => `${mesh.uuid}:${mesh.geometry.uuid}`);
    const before = inventory();
    for (let i = 0; i < 50; i += 1) {
      clamps.sample(i * 0.4, PHASES[i % PHASES.length] ?? 'available', i / 50, false);
    }
    expect(inventory()).toEqual(before);
  });
});

describe('disposal', () => {
  it('frees each resource exactly once and empties the root', () => {
    const clamps = build();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const instances = new Set<THREE.InstancedMesh>();
    for (const mesh of meshes(clamps.root)) {
      geometries.add(mesh.geometry);
      if (mesh instanceof THREE.InstancedMesh) instances.add(mesh);
      for (const material of materialsOf(mesh)) {
        materials.add(material);
        if (material instanceof THREE.MeshStandardMaterial && material.envMap) {
          textures.add(material.envMap);
        }
      }
    }
    expect(textures.size).toBe(1);

    const freed = vi.fn();
    for (const geometry of geometries) geometry.addEventListener('dispose', () => freed());
    for (const material of materials) material.addEventListener('dispose', () => freed());
    for (const texture of textures) texture.addEventListener('dispose', () => freed());
    for (const mesh of instances) mesh.addEventListener('dispose', () => freed());

    clamps.dispose();
    clamps.dispose();
    expect(freed).toHaveBeenCalledTimes(geometries.size + materials.size + textures.size + instances.size);
    expect(clamps.root.children).toHaveLength(0);
  });

  it('ignores samples after disposal', () => {
    const clamps = build();
    clamps.dispose();
    expect(() => clamps.sample(1, 'packing', 0.5, false)).not.toThrow();
    expect(clamps.root.children).toHaveLength(0);
  });

  it('does not affect another instance', () => {
    const first = build();
    const second = build();
    second.sample(2, 'packing', 0.5, false);
    const reference = snapshot(second.root);
    first.dispose();
    second.sample(2, 'packing', 0.5, false);
    expect(snapshot(second.root)).toEqual(reference);
  });
});
