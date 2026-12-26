/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { sealedDrums } from './sealedDrums';
import type { DrumVariant, SealedDrums } from './sealedDrums';

const VARIANTS: readonly DrumVariant[] = ['uranium', 'sulfur', 'phosphor'];
const CYCLE = 10;

function meshes(drums: SealedDrums): Mesh[] {
  const found: Mesh[] = [];
  drums.group.traverse((node) => {
    if (node instanceof Mesh) found.push(node);
  });
  return found;
}

function part(drums: SealedDrums, name: string): Mesh {
  const node = drums.group.getObjectByName(name);
  if (!(node instanceof Mesh)) throw new Error(`missing mesh ${name}`);
  return node;
}

function materialOf(mesh: Mesh): MeshStandardMaterial {
  const material: unknown = mesh.material;
  if (!(material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} is not PBR`);
  return material;
}

/** Every local matrix and visibility flag, flattened. */
function snapshot(drums: SealedDrums): number[] {
  const values: number[] = [];
  drums.group.updateMatrixWorld(true);
  for (const mesh of meshes(drums)) values.push(...mesh.matrix.elements, mesh.visible ? 1 : 0);
  return values;
}

function poseAt(drums: SealedDrums, seconds: number, fill = 0.5, activity = 1, reduced = false): number[] {
  drums.tick(seconds, fill, activity, reduced);
  return snapshot(drums);
}

function distance(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

function bounds(drums: SealedDrums): Box3 {
  drums.group.updateMatrixWorld(true);
  return new Box3().setFromObject(drums.group, true);
}

function attributeValues(mesh: Mesh, name: string): number[] {
  const attribute = mesh.geometry.getAttribute(name);
  const values: number[] = [];
  for (let i = 0; i < attribute.count; i += 1) {
    values.push(attribute.getX(i), attribute.getY(i), attribute.getZ(i));
  }
  return values;
}

function withDrums(variant: DrumVariant, run: (drums: SealedDrums) => void, seed = 7): void {
  const drums = sealedDrums(seed, variant);
  try {
    run(drums);
  } finally {
    drums.dispose();
  }
}

describe.each(VARIANTS)('sealedDrums %s: construction', (variant) => {
  it('stays within the draw call and triangle budget', () => {
    withDrums(variant, (drums) => {
      const all = meshes(drums);
      expect(all.length).toBeGreaterThan(8);
      expect(all.length).toBeLessThanOrEqual(18);
      const triangles = all.reduce((sum, mesh) => sum + (mesh.geometry.index?.count ?? 0) / 3, 0);
      expect(triangles).toBeGreaterThan(4_000);
      expect(triangles).toBeLessThan(80_000);
    });
  });

  it('contains only opaque or plainly blended PBR meshes', () => {
    withDrums(variant, (drums) => {
      drums.group.traverse((node) => expect(['Group', 'Mesh']).toContain(node.type));
      for (const mesh of meshes(drums)) {
        const material = materialOf(mesh);
        expect(material.type).toBe('MeshStandardMaterial');
        expect(material.emissive.getHex()).toBe(0);
        expect(material.roughness).toBeGreaterThan(0);
        expect(material.roughness).toBeLessThanOrEqual(1);
        expect(material.transparent).toBe(mesh.name === 'fixed-glass');
        expect(material.map).toBeNull();
      }
    });
  });

  it('has finite positions, unit normals, valid wear colors and valid indices', () => {
    withDrums(variant, (drums) => {
      const normal = new Vector3();
      for (const mesh of meshes(drums)) {
        const { geometry } = mesh;
        const count = geometry.getAttribute('position').count;
        expect(attributeValues(mesh, 'position').every(Number.isFinite)).toBe(true);
        const colors = attributeValues(mesh, 'color');
        expect(colors.length).toBe(count * 3);
        expect(colors.every((value) => value > 0 && value <= 1)).toBe(true);
        const normals = geometry.getAttribute('normal');
        let worst = 0;
        for (let i = 0; i < normals.count; i += 1) {
          normal.set(normals.getX(i), normals.getY(i), normals.getZ(i));
          worst = Math.max(worst, Math.abs(normal.length() - 1));
        }
        expect(worst, `${mesh.name} normals`).toBeLessThan(1e-3);
        const index = geometry.index;
        if (!index) throw new Error(`${mesh.name} is not indexed`);
        let highest = 0;
        for (let i = 0; i < index.count; i += 1) highest = Math.max(highest, index.getX(i));
        expect(highest).toBeLessThan(count);
      }
    });
  });

  it('rests on the ground and never leaves its envelope', () => {
    withDrums(variant, (drums) => {
      for (const fill of [0, 1]) {
        for (const seconds of [0, 1.5, 2.6, 4, 5.8, 7.7, 8.4, 9.2]) {
          drums.tick(seconds, fill, 1, false);
          const box = bounds(drums);
          expect(box.min.y).toBeGreaterThan(-1e-6);
          expect(box.min.y).toBeLessThan(1e-3);
          expect(box.max.y).toBeLessThanOrEqual(1.29);
          expect(Math.max(-box.min.x, box.max.x)).toBeLessThanOrEqual(0.58);
          expect(Math.max(-box.min.z, box.max.z)).toBeLessThanOrEqual(0.47);
        }
      }
    });
  });

  it('is deterministic per seed, and seeds change wear but not the envelope', () => {
    const a = sealedDrums(42, variant);
    const b = sealedDrums(42, variant);
    const c = sealedDrums(43, variant);
    const paint = (drums: SealedDrums) => attributeValues(part(drums, 'fixed-paint'), 'color');
    expect(paint(a)).toEqual(paint(b));
    expect(attributeValues(part(a, 'fixed-steel'), 'position')).toEqual(
      attributeValues(part(b, 'fixed-steel'), 'position'),
    );
    expect(distance(paint(a), paint(c))).toBeGreaterThan(1e-3);
    expect(bounds(a).max.distanceTo(bounds(c).max)).toBeLessThan(5e-3);
    for (const drums of [a, b, c]) drums.dispose();
  });
});

describe('sealedDrums: silhouettes', () => {
  it('gives each variant its own proportions', () => {
    const size = (variant: DrumVariant): Vector3 => {
      const drums = sealedDrums(1, variant);
      const result = bounds(drums).getSize(new Vector3());
      drums.dispose();
      return result;
    };
    const uranium = size('uranium');
    const sulfur = size('sulfur');
    const phosphor = size('phosphor');
    expect(uranium.y).toBeLessThan(1);
    expect(uranium.x).toBeGreaterThan(uranium.y);
    expect(sulfur.y).toBeGreaterThan(1.25);
    expect(sulfur.z).toBeGreaterThan(0.85);
    expect(phosphor.y).toBeGreaterThan(1.15);
    expect(phosphor.z).toBeLessThan(0.65);
  });

  it('gives each variant its own mechanisms', () => {
    const own: Record<DrumVariant, string[]> = {
      uranium: ['lock-ring', 'valve-wheel', 'tally-column', 'tally-follower'],
      sulfur: ['agitator', 'valve-wheel', 'powder'],
      phosphor: ['latch-left', 'latch-right', 'tally-column', 'tally-follower'],
    };
    for (const variant of VARIANTS) {
      withDrums(variant, (drums) => {
        const moving = meshes(drums).map((mesh) => mesh.name).filter((name) => !name.startsWith('fixed-'));
        expect(moving.sort()).toEqual([...own[variant], 'needle', 'plunger', 'spring'].sort());
      });
    }
  });
});

describe.each(VARIANTS)('sealedDrums %s: pressure test', (variant) => {
  /** Plunger stroke in local units, and needle deflection in radians, from rest. */
  function reader(drums: SealedDrums): (seconds: number) => { stroke: number; needle: number } {
    drums.tick(0, 0.5, 1, false);
    const restY = part(drums, 'plunger').position.y;
    const restAngle = part(drums, 'needle').rotation.z;
    return (seconds) => {
      drums.tick(seconds, 0.5, 1, false);
      return {
        stroke: restY - part(drums, 'plunger').position.y,
        needle: restAngle - part(drums, 'needle').rotation.z,
      };
    };
  }

  it('drives the plunger before the needle, holds, then releases', () => {
    withDrums(variant, (drums) => {
      const read = reader(drums);
      const early = read(1.5);
      const rising = read(2.4);
      const holding = read(5);
      const late = read(7.5);
      const releasing = read(8.2);
      const settled = read(9.8);

      expect(early.stroke).toBeGreaterThan(0);
      expect(early.needle).toBeCloseTo(0, 9);
      expect(rising.stroke / holding.stroke).toBeGreaterThan(rising.needle / holding.needle);
      expect(holding.stroke).toBeGreaterThan(0.03);
      expect(holding.needle).toBeGreaterThan(Math.PI);
      // The slow leak: still high after two and a half seconds, but lower.
      expect(late.needle).toBeLessThan(holding.needle);
      expect(late.needle).toBeGreaterThan(holding.needle * 0.9);
      expect(releasing.stroke / holding.stroke).toBeLessThan(releasing.needle / holding.needle);
      expect(settled.stroke).toBeCloseTo(0, 9);
      expect(settled.needle).toBeCloseTo(0, 9);
    });
  });

  it('keeps the spring seated under the plunger cap', () => {
    withDrums(variant, (drums) => {
      const spring = part(drums, 'spring');
      const plunger = part(drums, 'plunger');
      for (let seconds = 0; seconds < CYCLE; seconds += 0.25) {
        drums.tick(seconds, 0.5, 1, false);
        const gap = plunger.position.y - spring.position.y;
        expect(gap / spring.scale.y).toBeCloseTo(0.08, 6);
        expect(spring.scale.y).toBeGreaterThan(0.5);
      }
    });
  });

  it('loops, and seeks to the same pose in any order', () => {
    withDrums(variant, (drums) => {
      const reference = poseAt(drums, 3.25);
      for (const seconds of [9, 0, 6.5, -4, 1e9]) poseAt(drums, seconds, 1, 0.3);
      expect(poseAt(drums, 3.25)).toEqual(reference);
      expect(distance(poseAt(drums, 3.25 + 4 * CYCLE), reference)).toBeLessThan(1e-9);
      expect(distance(poseAt(drums, 3.25 - 2 * CYCLE), reference)).toBeLessThan(1e-9);
      expect(distance(poseAt(drums, CYCLE - 1e-7), poseAt(drums, 0))).toBeLessThan(1e-6);
    });
  });

  it('moves smoothly at a high refresh rate, across the loop point too', () => {
    withDrums(variant, (drums) => {
      let previous = poseAt(drums, 0);
      let worst = 0;
      for (let frame = 1; frame <= 240 * (CYCLE + 1); frame += 1) {
        const current = poseAt(drums, frame / 240);
        for (let i = 0; i < current.length; i += 1) {
          worst = Math.max(worst, Math.abs((current[i] ?? 0) - (previous[i] ?? 0)));
        }
        previous = current;
      }
      expect(worst).toBeGreaterThan(0);
      expect(worst).toBeLessThan(0.05);
    });
  });

  it('scales with activity and is still when idle', () => {
    withDrums(variant, (drums) => {
      const needle = part(drums, 'needle');
      const angles = [0, 0.25, 0.5, 0.75, 1].map((activity) => {
        drums.tick(5, 0.5, activity, false);
        return needle.rotation.z;
      });
      for (let i = 1; i < angles.length; i += 1) {
        expect(angles[i] ?? 0).toBeLessThan(angles[i - 1] ?? 0);
      }
      const idle = poseAt(drums, 0, 0.5, 0);
      for (const seconds of [1.7, 4.2, 5, 8.1]) {
        expect(distance(poseAt(drums, seconds, 0.5, 0), idle)).toBe(0);
      }
    });
  });
});

describe('sealedDrums: variant mechanisms', () => {
  it('opens the uranium valve and lock ring ahead of the pressure', () => {
    withDrums('uranium', (drums) => {
      drums.tick(1.5, 0.5, 1, false);
      const wheel = part(drums, 'valve-wheel').rotation.y;
      const ring = part(drums, 'lock-ring').rotation.y;
      drums.tick(5, 0.5, 1, false);
      expect(wheel).toBeGreaterThan(part(drums, 'valve-wheel').rotation.y * 0.7);
      expect(ring).toBeGreaterThan(0);
      expect(part(drums, 'lock-ring').rotation.y).toBeGreaterThan(ring);
      drums.tick(9, 0.5, 1, false);
      expect(part(drums, 'valve-wheel').rotation.y).toBeCloseTo(0, 9);
    });
  });

  it('turns the sulfur agitator out and back behind the window', () => {
    withDrums('sulfur', (drums) => {
      const agitator = part(drums, 'agitator');
      const angles = [2, 4, 5.8, 7.8, 9.6].map((seconds) => {
        drums.tick(seconds, 0.3, 1, false);
        return agitator.rotation.x;
      });
      const [before = 0, out = 0, peak = 0, back = 0, after = 0] = angles;
      expect(before).toBeCloseTo(0, 9);
      expect(out).toBeGreaterThan(1);
      expect(peak).toBeGreaterThan(out);
      expect(back).toBeLessThan(peak);
      expect(after).toBeCloseTo(0, 9);
    });
  });

  it('pulls both phosphor latches tight under pressure', () => {
    withDrums('phosphor', (drums) => {
      const left = part(drums, 'latch-left');
      const right = part(drums, 'latch-right');
      drums.tick(0, 0.5, 1, false);
      const proud = left.rotation.x;
      drums.tick(5, 0.5, 1, false);
      expect(proud).toBeLessThan(-0.2);
      expect(left.rotation.x).toBeGreaterThan(-0.05);
      expect(left.rotation.x).toBeLessThan(0);
      expect(right.rotation.x).toBe(left.rotation.x);
    });
  });

  it.each(VARIANTS)('raises the %s level with fill and hides an empty one', (variant) => {
    withDrums(variant, (drums) => {
      const column = part(drums, variant === 'sulfur' ? 'powder' : 'tally-column');
      const top = (fill: number): number => {
        drums.tick(4, fill, 0.6, false);
        drums.group.updateMatrixWorld(true);
        return new Box3().setFromObject(column, true).max.y;
      };
      const tops = [0.1, 0.35, 0.6, 1].map(top);
      for (let i = 1; i < tops.length; i += 1) expect(tops[i] ?? 0).toBeGreaterThan(tops[i - 1] ?? 0);
      expect(column.visible).toBe(true);
      if (variant === 'sulfur') expect(top(1)).toBeLessThan(0.95);
      else expect(part(drums, 'tally-follower').position.y).toBeCloseTo(top(1), 6);
      top(0);
      expect(column.visible).toBe(false);
      expect(column.scale.y).toBeGreaterThan(0);
    });
  });
});

describe.each(VARIANTS)('sealedDrums %s: robustness', (variant) => {
  it('ignores time under reduced motion but keeps reporting status', () => {
    withDrums(variant, (drums) => {
      const still = poseAt(drums, 0, 0.4, 0.7, true);
      for (const seconds of [0.3, 2.4, 7.9, 1234.5, Number.NaN]) {
        expect(poseAt(drums, seconds, 0.4, 0.7, true)).toEqual(still);
      }
      expect(distance(poseAt(drums, 0, 0.9, 0.7, true), still)).toBeGreaterThan(1e-3);
      expect(distance(poseAt(drums, 0, 0.4, 0.2, true), still)).toBeGreaterThan(1e-3);
    });
  });

  it('clamps out-of-range input and treats non-finite input as zero', () => {
    withDrums(variant, (drums) => {
      expect(poseAt(drums, 5, 9, 4)).toEqual(poseAt(drums, 5, 1, 1));
      expect(poseAt(drums, 5, -3, -1)).toEqual(poseAt(drums, 5, 0, 0));
      for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        expect(poseAt(drums, bad, 0.5, 1)).toEqual(poseAt(drums, 0, 0.5, 1));
        expect(poseAt(drums, 5, bad, bad)).toEqual(poseAt(drums, 5, 0, 0));
      }
      expect(poseAt(drums, Number.MAX_VALUE).every(Number.isFinite)).toBe(true);
      expect(poseAt(drums, -Number.MAX_VALUE).every(Number.isFinite)).toBe(true);
    });
  });

  it('accepts any numeric seed', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -1.5, 0, 2 ** 40]) {
      withDrums(variant, (drums) => {
        expect(snapshot(drums).every(Number.isFinite)).toBe(true);
      }, seed);
    }
  });

  it('creates and re-uploads nothing while ticking, and leaves the group transform alone', () => {
    withDrums(variant, (drums) => {
      drums.group.position.set(3, 2, 1);
      const state = () => meshes(drums).map((mesh) => ({
        mesh: mesh.uuid,
        geometry: mesh.geometry.uuid,
        versions: Object.values(mesh.geometry.attributes).map((a) => ('version' in a ? a.version : 0)),
        material: materialOf(mesh).uuid,
        materialVersion: materialOf(mesh).version,
        grain: materialOf(mesh).roughnessMap?.version ?? 0,
      }));
      const before = state();
      for (let i = 0; i < 2_000; i += 1) drums.tick(i * 0.037, (i % 11) / 10, (i % 7) / 6, i % 50 === 0);
      expect(state()).toEqual(before);
      expect(drums.group.position.toArray()).toEqual([3, 2, 1]);
    });
  });

  it('disposes each owned resource once, and nothing else', () => {
    const drums = sealedDrums(5, variant);
    const neighbour = sealedDrums(5, variant);
    const parent = new Group();
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    parent.add(drums.group, neighbour.group);

    const owned = meshes(drums);
    const geometries = new Set(owned.map((mesh) => mesh.geometry));
    const materials = new Set(owned.map(materialOf));
    const textures = new Set<Texture>();
    for (const material of materials) if (material.roughnessMap) textures.add(material.roughnessMap);
    for (const mesh of meshes(neighbour)) {
      expect(geometries.has(mesh.geometry)).toBe(false);
      expect(materials.has(materialOf(mesh))).toBe(false);
    }

    let released = 0;
    let foreign = 0;
    for (const geometry of geometries) geometry.addEventListener('dispose', () => { released += 1; });
    for (const material of materials) material.addEventListener('dispose', () => { released += 1; });
    for (const texture of textures) texture.addEventListener('dispose', () => { released += 1; });
    for (const mesh of [guest, ...meshes(neighbour)]) {
      mesh.geometry.addEventListener('dispose', () => { foreign += 1; });
      materialOf(mesh).addEventListener('dispose', () => { foreign += 1; });
    }
    drums.group.add(guest);

    drums.dispose();
    const total = geometries.size + materials.size + textures.size;
    expect(textures.size).toBe(1);
    expect(released).toBe(total);
    drums.dispose();
    expect(released).toBe(total);
    expect(foreign).toBe(0);
    expect(drums.group.parent).toBeNull();
    expect(neighbour.group.parent).toBe(parent);

    const frozen = snapshot(drums);
    drums.tick(5, 1, 1, false);
    expect(snapshot(drums)).toEqual(frozen);

    neighbour.dispose();
    guest.geometry.dispose();
    guest.material.dispose();
  });
});

describe('sealedDrums: unknown variant', () => {
  it.each(['plutonium', 'toString', ''])('rejects %j instead of showing another material', (name) => {
    expect(() => sealedDrums(1, name as DrumVariant)).toThrow(RangeError);
  });
});
