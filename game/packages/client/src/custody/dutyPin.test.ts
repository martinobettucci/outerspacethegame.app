/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Material, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  DUTY_PIN_LOOP_SECONDS,
  MAX_DUTY_RANK,
  makeDutyPin,
  type DutyPeople,
  type DutyPhase,
  type DutyPin,
  type DutyRole,
} from './dutyPin.js';

const ROLES: readonly DutyRole[] = ['pilot', 'soldier', 'engineer', 'scientist', 'diplomat', 'merchant'];
const PEOPLES: readonly DutyPeople[] = ['human', 'forged', 'vess'];
const PHASES: readonly DutyPhase[] = ['available', 'packing', 'sealed', 'blocked'];

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function meshNamed(root: Object3D, name: string): Mesh {
  const found = root.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`Missing mesh: ${name}`);
  return found;
}

function materialsOf(root: Object3D): Set<Material> {
  const materials = new Set<Material>();
  for (const mesh of meshesOf(root)) {
    const list: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) materials.add(material);
  }
  return materials;
}

function triangles(mesh: Mesh): number {
  return (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3;
}

function localBox(mesh: Mesh): Box3 {
  return new Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as never);
}

function outlineSignature(mesh: Mesh): string {
  const position = mesh.geometry.getAttribute('position');
  const values: string[] = [];
  for (let i = 0; i < position.count; i += 1) {
    values.push(`${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)}`);
  }
  return values.join(';');
}

function colorOf(root: Object3D, name: string): string {
  const { material } = meshNamed(root, name);
  if (!(material instanceof MeshStandardMaterial)) throw new Error(`Unexpected material: ${name}`);
  return material.color.getHexString();
}

/** Everything setPose may change. */
function snapshot(pin: DutyPin): string {
  const state: unknown[] = [];
  pin.root.traverse((object) => {
    state.push([object.name, object.visible, object.position.toArray(), object.quaternion.toArray()]);
  });
  for (const material of materialsOf(pin.root)) {
    state.push(material.opacity);
    if (material instanceof MeshStandardMaterial) state.push(material.color.getHex(), material.emissive.getHex());
  }
  return JSON.stringify(state);
}

/** Farthest distance from the z axis and bounds, after every transform. */
function extent(root: Object3D): { radius: number; box: Box3 } {
  root.updateMatrixWorld(true);
  const point = new Vector3();
  const box = new Box3();
  let radius = 0;
  for (const mesh of meshesOf(root)) {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      radius = Math.max(radius, Math.hypot(point.x, point.y));
      box.expandByPoint(point);
    }
  }
  return { radius, box };
}

function withPin(
  role: DutyRole,
  rank: number,
  people: DutyPeople,
  check: (pin: DutyPin) => void,
): void {
  const pin = makeDutyPin(role, rank, people);
  try {
    check(pin);
  } finally {
    pin.dispose();
  }
}

describe('identity', () => {
  it('gives each role its own bezel and its own icon', () => {
    const bezels = new Set<string>();
    const icons = new Set<string>();
    for (const role of ROLES) {
      withPin(role, 2, 'human', ({ root }) => {
        bezels.add(outlineSignature(meshNamed(root, 'bezel')));
        icons.add(outlineSignature(meshNamed(root, 'icon-relief')));
        expect(root.userData).toMatchObject({ role, rank: 2, people: 'human' });
      });
    }
    expect(bezels.size).toBe(ROLES.length);
    expect(icons.size).toBe(ROLES.length);
  });

  it('tells peoples apart by hue and by card outline', () => {
    const cards = new Set<string>();
    const floors = new Set<string>();
    const outlines = new Set<string>();
    for (const people of PEOPLES) {
      withPin('pilot', 1, people, ({ root }) => {
        cards.add(colorOf(root, 'badge-card'));
        floors.add(colorOf(root, 'anodized-floor'));
        outlines.add(outlineSignature(meshNamed(root, 'badge-card')));
      });
    }
    expect([cards.size, floors.size, outlines.size]).toEqual([3, 3, 3]);
  });

  it('interprets people colours as sRGB', () => {
    withPin('pilot', 1, 'human', ({ root }) => expect(colorOf(root, 'badge-card')).toBe('2b5f96'));
  });

  it('shows one identical stud per rank and none for rank zero', () => {
    withPin('soldier', 0, 'human', ({ root }) => {
      expect(root.getObjectByName('rank-studs')).toBeUndefined();
      expect(root.getObjectByName('rank-rail')).toBeInstanceOf(Mesh);
    });
    let single = 0;
    withPin('soldier', 1, 'human', ({ root }) => {
      single = triangles(meshNamed(root, 'rank-studs'));
    });
    expect(single).toBeGreaterThan(100);
    for (let rank = 2; rank <= MAX_DUTY_RANK; rank += 1) {
      withPin('soldier', rank, 'human', ({ root }) => {
        expect(triangles(meshNamed(root, 'rank-studs'))).toBe(single * rank);
      });
    }
  });

  it.each([
    [-3, 0],
    [Number.NaN, 0],
    [2.9, 2],
    [99, MAX_DUTY_RANK],
    [Number.POSITIVE_INFINITY, MAX_DUTY_RANK],
  ])('normalizes rank %s to %s', (requested, shown) => {
    withPin('merchant', requested, 'vess', ({ root }) => expect(root.userData['rank']).toBe(shown));
  });
});

describe('geometry', () => {
  it.each(ROLES)('%s stays detailed and within the rendering budget', (role) => {
    for (const people of PEOPLES) {
      withPin(role, MAX_DUTY_RANK, people, ({ root }) => {
        const meshes = meshesOf(root);
        const total = meshes.reduce((sum, mesh) => sum + triangles(mesh), 0);
        expect(meshes.length).toBeLessThanOrEqual(40);
        expect(total).toBeLessThanOrEqual(35_000);
        expect(total).toBeGreaterThan(8_000);
      });
    }
  });

  it.each(ROLES)('%s has finite positions and unit normals', (role) => {
    withPin(role, 3, 'forged', ({ root }) => {
      let invalid = 0;
      const vector = new Vector3();
      for (const mesh of meshesOf(root)) {
        const position = mesh.geometry.getAttribute('position');
        const normal = mesh.geometry.getAttribute('normal');
        expect(normal.count).toBe(position.count);
        for (let i = 0; i < position.count; i += 1) {
          if (!Number.isFinite(vector.fromBufferAttribute(position, i).lengthSq())) invalid += 1;
          // Tapered light slivers end in zero-area triangles and use unlit materials.
          if (mesh.name === 'glass-glint' || mesh.name === 'edge-wink') continue;
          if (!(Math.abs(vector.fromBufferAttribute(normal, i).length() - 1) < 1e-3)) invalid += 1;
        }
      }
      expect(invalid).toBe(0);
    });
  });

  it.each(ROLES)('%s raises its icon through the glass, inside the bezel opening', (role) => {
    withPin(role, 1, 'human', ({ root }) => {
      const icon = localBox(meshNamed(root, 'icon-relief'));
      const glass = localBox(meshNamed(root, 'smoked-glass'));
      const bezel = localBox(meshNamed(root, 'bezel'));
      expect(icon.min.z).toBeLessThan(glass.min.z);
      expect(icon.max.z).toBeGreaterThan(glass.max.z + 0.04);
      expect(glass.containsPoint(new Vector3(icon.min.x, icon.min.y, glass.min.z))).toBe(true);
      expect(glass.containsPoint(new Vector3(icon.max.x, icon.max.y, glass.min.z))).toBe(true);
      expect(icon.max.x - icon.min.x).toBeGreaterThan(0.5);
      expect(bezel.max.z).toBeGreaterThan(glass.max.z);
    });
  });

  it('rounds the bezel edges with intermediate normals', () => {
    withPin('engineer', 1, 'human', ({ root }) => {
      const normal = meshNamed(root, 'bezel').geometry.getAttribute('normal');
      let oblique = 0;
      for (let i = 0; i < normal.count; i += 1) {
        const z = normal.getZ(i);
        if (z > 0.2 && z < 0.95) oblique += 1;
      }
      expect(oblique).toBeGreaterThan(300);
    });
  });

  it.each(['bezel', 'badge-card'])('brushes %s along valid tangents', (name) => {
    withPin('scientist', 1, 'human', ({ root }) => {
      const { geometry } = meshNamed(root, name);
      const normal = geometry.getAttribute('normal');
      const tangent = geometry.getAttribute('tangent');
      const n = new Vector3();
      const t = new Vector3();
      let invalid = 0;
      for (let i = 0; i < normal.count; i += 1) {
        n.fromBufferAttribute(normal, i);
        t.set(tangent.getX(i), tangent.getY(i), tangent.getZ(i));
        if (!(Math.abs(t.length() - 1) < 1e-3 && Math.abs(t.dot(n)) < 1e-3)) invalid += 1;
      }
      expect(tangent.count).toBe(normal.count);
      expect(invalid).toBe(0);
    });
  });

  it('crosses the card with posts held by clutches at the back', () => {
    withPin('pilot', 1, 'human', ({ root }) => {
      const card = localBox(meshNamed(root, 'badge-card'));
      expect(localBox(meshNamed(root, 'pin-hardware')).min.z).toBeLessThan(card.min.z);
      expect(localBox(meshNamed(root, 'badge-hardware')).min.z).toBeLessThan(card.min.z);
    });
  });

  it('uses no texture', () => {
    withPin('diplomat', 1, 'vess', ({ root }) => {
      for (const material of materialsOf(root)) {
        const textures = Object.values(material).filter(
          (value: unknown) => typeof value === 'object' && value !== null && 'isTexture' in value,
        );
        expect(textures).toHaveLength(0);
      }
    });
  });
});

describe('pose', () => {
  it.each(PHASES)('%s stays centred and within a radius of one', (phase) => {
    for (const people of PEOPLES) {
      withPin('soldier', MAX_DUTY_RANK, people, (pin) => {
        for (const seconds of [0, 2, 2.25, 6.75, 11]) {
          pin.setPose(seconds, phase, false);
          const { radius, box } = extent(pin.root);
          const centre = box.getCenter(new Vector3());
          expect(radius).toBeLessThanOrEqual(1);
          expect(radius).toBeGreaterThan(0.8);
          expect(centre.length()).toBeLessThan(0.08);
        }
      });
    }
  });

  it('is a pure function of its arguments', () => {
    withPin('pilot', 3, 'human', (pin) => {
      pin.setPose(5, 'available', false);
      const reference = snapshot(pin);
      for (let i = 0; i < 500; i += 1) pin.setPose(i * 0.37, PHASES[i % PHASES.length] ?? 'available', i % 3 === 0);
      expect(snapshot(pin)).not.toBe(reference);
      pin.setPose(5, 'available', false);
      expect(snapshot(pin)).toBe(reference);
      pin.setPose(5 + DUTY_PIN_LOOP_SECONDS * 100_000, 'available', false);
      expect(snapshot(pin)).toBe(reference);
    });
  });

  it('moves gently in normal motion and holds still in reduced motion', () => {
    withPin('scientist', 3, 'human', (pin) => {
      pin.setPose(1, 'available', false);
      const moving = snapshot(pin);
      pin.setPose(2, 'available', false);
      expect(snapshot(pin)).not.toBe(moving);
      for (const phase of PHASES) {
        pin.setPose(0, phase, true);
        const still = snapshot(pin);
        for (const seconds of [0.4, 7, 1234.5]) {
          pin.setPose(seconds, phase, true);
          expect(snapshot(pin)).toBe(still);
        }
      }
    });
  });

  it('distinguishes phases by shape even in reduced motion', () => {
    withPin('merchant', 3, 'forged', (pin) => {
      const states = new Set<string>();
      for (const phase of PHASES) {
        pin.setPose(0, phase, true);
        states.add(snapshot(pin));
        const shown = PHASES.filter((candidate) => meshNamed(pin.root, `status-${candidate}`).visible);
        expect(shown).toEqual([phase]);
        expect(pin.root.userData['phase']).toBe(phase);
      }
      expect(states.size).toBe(PHASES.length);
    });
  });

  it('closes the retaining tabs over the bezel once sealed', () => {
    for (const role of ROLES) {
      withPin(role, 1, 'human', (pin) => {
        const tab = meshNamed(pin.root, 'retaining-tab-right');
        const bezel = meshNamed(pin.root, 'bezel');
        pin.setPose(0, 'available', true);
        const parked = tab.rotation.z;
        pin.setPose(0, 'sealed', true);
        expect(tab.rotation.z).toBeGreaterThan(parked);
        expect(localBox(tab).min.z).toBeGreaterThan(localBox(bezel).max.z);
      });
    }
  });

  it('tolerates invalid and negative clocks', () => {
    withPin('engineer', 3, 'human', (pin) => {
      pin.setPose(0, 'available', false);
      const origin = snapshot(pin);
      for (const seconds of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        pin.setPose(seconds, 'available', false);
        expect(snapshot(pin)).toBe(origin);
      }
      pin.setPose(DUTY_PIN_LOOP_SECONDS - 4, 'available', false);
      const late = snapshot(pin);
      pin.setPose(-4, 'available', false);
      expect(snapshot(pin)).toBe(late);
    });
  });

  it("leaves the caller's root transform untouched", () => {
    withPin('pilot', 1, 'human', (pin) => {
      pin.root.position.set(1, 2, 3);
      pin.root.rotation.set(0.1, 0.2, 0.3);
      pin.root.scale.setScalar(2);
      pin.setPose(3, 'packing', false);
      expect(pin.root.position.toArray()).toEqual([1, 2, 3]);
      expect(pin.root.rotation.y).toBeCloseTo(0.2);
      expect(pin.root.scale.x).toBe(2);
    });
  });
});

describe('resources', () => {
  function watch(pin: DutyPin): ReturnType<typeof vi.fn>[] {
    const listeners: ReturnType<typeof vi.fn>[] = [];
    const geometries = new Set(meshesOf(pin.root).map((mesh) => mesh.geometry));
    for (const geometry of geometries) {
      const listener = vi.fn();
      geometry.addEventListener('dispose', () => listener());
      listeners.push(listener);
    }
    for (const material of materialsOf(pin.root)) {
      const listener = vi.fn();
      material.addEventListener('dispose', () => listener());
      listeners.push(listener);
    }
    return listeners;
  }

  it('creates nothing while posing', () => {
    withPin('pilot', 4, 'human', (pin) => {
      const resources = () => [...meshesOf(pin.root).map((mesh) => mesh.geometry.uuid), ...[...materialsOf(pin.root)].map((m) => m.uuid)];
      const before = resources();
      for (let i = 0; i < 200; i += 1) pin.setPose(i / 10, PHASES[i % PHASES.length] ?? 'available', false);
      expect(resources()).toEqual(before);
    });
  });

  it('releases every resource exactly once, even when called repeatedly', () => {
    const pin = makeDutyPin('engineer', 4, 'forged');
    const scene = new Group();
    scene.add(pin.root);
    const listeners = watch(pin);
    pin.dispose();
    pin.dispose();
    expect(listeners.length).toBeGreaterThan(20);
    for (const listener of listeners) expect(listener).toHaveBeenCalledTimes(1);
    expect(scene.children).toHaveLength(0);
    expect(pin.root.children).toHaveLength(0);
    expect(() => pin.setPose(1, 'sealed', false)).not.toThrow();
  });

  it('never shares resources between pins', () => {
    const first = makeDutyPin('pilot', 2, 'human');
    const second = makeDutyPin('pilot', 2, 'human');
    const survivors = watch(second);
    first.dispose();
    for (const listener of survivors) expect(listener).not.toHaveBeenCalled();
    expect(meshesOf(second.root).length).toBeGreaterThan(0);
    second.dispose();
    for (const listener of survivors) expect(listener).toHaveBeenCalledTimes(1);
  });
});
