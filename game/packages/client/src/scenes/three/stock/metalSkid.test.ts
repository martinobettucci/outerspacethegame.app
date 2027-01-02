/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  BoxGeometry,
  BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Scene,
  Vector3,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { METAL_SKID_ENVELOPE, metalSkid } from './metalSkid';
import type { MetalSkid, MetalSkidVariant } from './metalSkid';

const VARIANTS: readonly MetalSkidVariant[] = ['steel_l', 'steel_h', 'aluminium', 'gold'];
const PIECES: Readonly<Record<MetalSkidVariant, number>> = {
  steel_l: 20,
  steel_h: 5,
  aluminium: 9,
  gold: 34,
};
/** Four stations visited out and back, 2.4 s each. */
const LEG = 2.4;
const CYCLE = LEG * 6;

function part(skid: MetalSkid, name: string): Object3D {
  const found = skid.group.getObjectByName(`metal-skid/${name}`);
  if (!found) throw new Error(`missing part: ${name}`);
  return found;
}

function meshes(skid: MetalSkid): Mesh[] {
  const found: Mesh[] = [];
  skid.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function stockMeshes(skid: MetalSkid): InstancedMesh[] {
  return meshes(skid).filter((mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh);
}

function standardMaterials(skid: MetalSkid): Set<MeshStandardMaterial> {
  const found = new Set<MeshStandardMaterial>();
  for (const mesh of meshes(skid)) {
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!(material instanceof MeshStandardMaterial)) throw new Error('unexpected material');
      found.add(material);
    }
  }
  return found;
}

function geometriesOf(skid: MetalSkid): Set<BufferGeometry> {
  return new Set(meshes(skid).map((mesh) => mesh.geometry as BufferGeometry));
}

function pieceTotal(skid: MetalSkid): number {
  return stockMeshes(skid).reduce((sum, mesh) => sum + mesh.count, 0);
}

interface Bounds {
  min: Vector3;
  max: Vector3;
}

/** Exact bounds from every visible vertex, instances included. */
function exactBounds(skid: MetalSkid, selection: readonly Mesh[]): Bounds {
  skid.group.updateMatrixWorld(true);
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const point = new Vector3();
  const matrix = new Matrix4();
  const instance = new Matrix4();
  for (const mesh of selection) {
    if (!mesh.visible) continue;
    const position = (mesh.geometry as BufferGeometry).getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy++) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, instance);
        matrix.multiply(instance);
      }
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(matrix);
        min.min(point);
        max.max(point);
      }
    }
  }
  return { min, max };
}

/** Everything tick may change, as plain numbers (adding 0 folds -0 into 0). */
function pose(skid: MetalSkid): number[] {
  const indicator = part(skid, 'indicator') as Mesh;
  const values = [
    part(skid, 'body').position.y,
    part(skid, 'clamp').position.y,
    part(skid, 'carriage').position.x,
    part(skid, 'quill').position.y,
    part(skid, 'gauge').position.x,
    part(skid, 'plunger').position.y,
    indicator.scale.x,
    (indicator.material as MeshStandardMaterial).emissiveIntensity,
  ];
  for (const mesh of stockMeshes(skid)) {
    values.push(mesh.count, mesh.visible ? 1 : 0, ...Array.from(mesh.instanceMatrix.array));
  }
  return values.map((value) => value + 0);
}

/** Largest change between two poses; NaN if they are not comparable. */
function largestChange(from: readonly number[], to: readonly number[]): number {
  if (from.length !== to.length) return NaN;
  return to.reduce((most, value, i) => Math.max(most, Math.abs(value - (from[i] ?? NaN))), 0);
}

function probe(skid: MetalSkid): { x: number; y: number; width: number } {
  return {
    x: part(skid, 'carriage').position.x,
    y: part(skid, 'quill').position.y,
    width: part(skid, 'indicator').scale.x,
  };
}

describe.each(VARIANTS)('metalSkid %s: construction', (variant) => {
  it('stays inside the envelope and touches the ground in every pose', () => {
    for (const seed of [1, 90210]) {
      const skid = metalSkid(seed, variant);
      const all = meshes(skid);
      const poses: [number, number, number, boolean][] = [
        [0, 0, 0, true],
        [0, 1, 1, true],
        [1.3, 0.02, 1, false],
        [4.1, 0.31, 1, false],
        [7.7, 0.58, 0.5, false],
        [11.2, 0.83, 1, false],
        [13.9, 1, 1, false],
      ];
      for (const [seconds, fill, activity, reduced] of poses) {
        skid.tick(seconds, fill, activity, reduced);
        const { min, max } = exactBounds(skid, all);
        expect(min.x).toBeGreaterThanOrEqual(-METAL_SKID_ENVELOPE.halfWidth - 1e-6);
        expect(max.x).toBeLessThanOrEqual(METAL_SKID_ENVELOPE.halfWidth + 1e-6);
        expect(min.z).toBeGreaterThanOrEqual(-METAL_SKID_ENVELOPE.halfDepth - 1e-6);
        expect(max.z).toBeLessThanOrEqual(METAL_SKID_ENVELOPE.halfDepth + 1e-6);
        expect(max.y).toBeLessThanOrEqual(METAL_SKID_ENVELOPE.height + 1e-6);
        expect(min.y).toBeCloseTo(0, 6);
      }
      skid.dispose();
    }
  });

  it('costs at most 18 draw calls with opaque, untextured PBR materials', () => {
    const skid = metalSkid(3, variant);
    skid.tick(2, 1, 1, false);
    const visible = meshes(skid).filter((mesh) => mesh.visible);
    expect(visible.length).toBeLessThanOrEqual(18);
    for (const mesh of visible) expect(Array.isArray(mesh.material)).toBe(false);
    for (const material of standardMaterials(skid)) {
      expect(material).not.toBeInstanceOf(MeshPhysicalMaterial);
      expect(material.transparent).toBe(false);
      expect(material.map).toBeNull();
      expect(material.roughness).toBeGreaterThan(0.1);
      expect(material.roughness).toBeLessThanOrEqual(1);
      expect(material.emissiveIntensity).toBeLessThanOrEqual(1);
      for (const channel of material.color.toArray()) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
    }
    skid.dispose();
  });

  it('builds finite geometry with unit normals and outward winding', () => {
    const skid = metalSkid(11, variant);
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const normal = new Vector3();
    const sum = new Vector3();
    for (const geometry of geometriesOf(skid)) {
      const position = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      if (!index) throw new Error('geometry should be indexed');
      expect(index.count).toBeGreaterThan(0);
      let badVertices = 0;
      let badTriangles = 0;
      for (let i = 0; i < position.count; i++) {
        a.fromBufferAttribute(position, i);
        normal.fromBufferAttribute(normals, i);
        if (!Number.isFinite(a.x + a.y + a.z)) badVertices++;
        if (Math.abs(normal.length() - 1) > 1e-4) badVertices++;
      }
      for (let i = 0; i < index.count; i += 3) {
        const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as const;
        a.fromBufferAttribute(position, ids[0]);
        b.fromBufferAttribute(position, ids[1]).sub(a);
        c.fromBufferAttribute(position, ids[2]).sub(a);
        sum.set(0, 0, 0);
        for (const id of ids) sum.add(normal.fromBufferAttribute(normals, id));
        if (b.cross(c).dot(sum) < -1e-9) badTriangles++;
      }
      expect(badVertices).toBe(0);
      expect(badTriangles).toBe(0);
    }
    skid.dispose();
  });

  it('is reproducible for a seed and varies between seeds', () => {
    const first = metalSkid(42, variant);
    const same = metalSkid(42, variant);
    const other = metalSkid(43, variant);
    const fractional = metalSkid(42.5, variant);
    for (const skid of [first, same, other, fractional]) skid.tick(5, 0.63, 0.8, false);
    expect(pose(same)).toEqual(pose(first));
    expect(pose(other)).not.toEqual(pose(first));
    expect(pose(fractional)).not.toEqual(pose(first));
    const colours = (skid: MetalSkid): number[] =>
      stockMeshes(skid).flatMap((mesh) => Array.from(mesh.instanceColor?.array ?? []));
    expect(colours(first).length).toBe(PIECES[variant] * 3);
    expect(colours(same)).toEqual(colours(first));
    for (const skid of [first, same, other, fractional]) skid.dispose();
  });
});

describe('metalSkid: variant silhouettes', () => {
  it('gives light steel a narrow tall stack and heavy steel a wide one', () => {
    const light = metalSkid(5, 'steel_l');
    const heavy = metalSkid(5, 'steel_h');
    light.tick(0, 1, 0, true);
    heavy.tick(0, 1, 0, true);
    const lightBounds = exactBounds(light, stockMeshes(light));
    const heavyBounds = exactBounds(heavy, stockMeshes(heavy));
    const lightWidth = lightBounds.max.x - lightBounds.min.x;
    const heavyWidth = heavyBounds.max.x - heavyBounds.min.x;
    expect(heavyWidth).toBeGreaterThan(lightWidth * 1.4);
    expect(lightBounds.max.y).toBeGreaterThan(heavyBounds.max.y);
    light.dispose();
    heavy.dispose();
  });

  it('gives aluminium three tubes that are open along their axis', () => {
    const skid = metalSkid(5, 'aluminium');
    skid.tick(0, 1, 0, true);
    const tubes = stockMeshes(skid).filter((mesh) => mesh.count === 1);
    expect(tubes).toHaveLength(3);
    for (const tube of tubes) {
      const position = (tube.geometry as BufferGeometry).getAttribute('position');
      let nearest = Infinity;
      for (let i = 0; i < position.count; i++) {
        nearest = Math.min(nearest, Math.hypot(position.getX(i), position.getY(i)));
      }
      expect(nearest).toBeGreaterThan(0.08);
    }
    skid.dispose();
  });

  it('nests gold ingots by inverting some of them', () => {
    const skid = metalSkid(5, 'gold');
    skid.tick(0, 1, 0, true);
    const matrix = new Matrix4();
    let inverted = 0;
    for (const mesh of stockMeshes(skid)) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        expect(matrix.determinant()).toBeCloseTo(1, 5);
        if ((matrix.elements[5] ?? 0) < 0) inverted++;
      }
    }
    expect(inverted).toBe(12);
    skid.dispose();
  });
});

describe.each(VARIANTS)('metalSkid %s: fill', (variant) => {
  it('goes from an empty sled to a complete stack without losing a piece', () => {
    const skid = metalSkid(8, variant);
    skid.tick(0, 0, 0, false);
    expect(pieceTotal(skid)).toBe(0);
    expect(stockMeshes(skid).every((mesh) => !mesh.visible)).toBe(true);
    let previous = 0;
    for (let step = 1; step <= 200; step++) {
      skid.tick(0, step / 200, 0, false);
      const total = pieceTotal(skid);
      expect(total).toBeGreaterThanOrEqual(Math.max(1, previous));
      previous = total;
    }
    expect(previous).toBe(PIECES[variant]);
    skid.dispose();
  });

  it('keeps the clamp on or above the stock', () => {
    const skid = metalSkid(8, variant);
    for (let step = 1; step <= 40; step++) {
      skid.tick(0, step / 40, 0, true);
      const top = exactBounds(skid, stockMeshes(skid)).max.y;
      const contact = part(skid, 'clamp').getWorldPosition(new Vector3()).y;
      expect(contact).toBeGreaterThanOrEqual(top - 1e-6);
    }
    const top = exactBounds(skid, stockMeshes(skid)).max.y;
    expect(part(skid, 'clamp').getWorldPosition(new Vector3()).y).toBeCloseTo(top, 5);
    skid.dispose();
  });

  it('moves the clamp continuously while fill rises', () => {
    const skid = metalSkid(8, variant);
    skid.tick(0, 0, 0, true);
    let previous = part(skid, 'clamp').position.y;
    let largest = 0;
    let lowest = 0;
    for (let step = 1; step <= 2000; step++) {
      skid.tick(0, step / 2000, 0, true);
      const y = part(skid, 'clamp').position.y;
      largest = Math.max(largest, y - previous);
      lowest = Math.min(lowest, y - previous);
      previous = y;
    }
    expect(lowest).toBeGreaterThanOrEqual(-1e-12);
    expect(largest).toBeLessThan(0.012);
    skid.dispose();
  });

  it('slides the last piece home from the front', () => {
    const skid = metalSkid(8, variant);
    const count = PIECES[variant];
    const reach = (fill: number): number => {
      skid.tick(0, fill, 0, true);
      let sum = 0;
      for (const mesh of stockMeshes(skid)) {
        for (let i = 0; i < mesh.count; i++) sum += mesh.instanceMatrix.array[i * 16 + 14] ?? 0;
      }
      return sum;
    };
    const arriving = reach((count - 0.9) / count);
    const halfway = reach((count - 0.5) / count);
    const seated = reach(1);
    expect(arriving).toBeGreaterThan(halfway);
    expect(halfway).toBeGreaterThan(seated);
    expect(arriving - seated).toBeLessThanOrEqual(0.09 + 1e-5);
    skid.dispose();
  });

  it('drives the gauge and compresses the suspension', () => {
    const skid = metalSkid(8, variant);
    const read = (fill: number): [number, number] => {
      skid.tick(0, fill, 0, true);
      return [part(skid, 'gauge').position.x, part(skid, 'body').position.y];
    };
    const [emptyGauge, emptyBody] = read(0);
    const [halfGauge, halfBody] = read(0.5);
    const [fullGauge, fullBody] = read(1);
    expect(emptyGauge).toBeLessThan(halfGauge);
    expect(halfGauge).toBeCloseTo(0, 9);
    expect(halfGauge).toBeLessThan(fullGauge);
    expect(emptyBody).toBeCloseTo(0, 9);
    expect(halfBody).toBeLessThan(emptyBody);
    expect(fullBody).toBeLessThan(halfBody);
    skid.dispose();
  });
});

describe('metalSkid: inspection sequence', () => {
  it('travels, plunges, focuses, releases and retracts in that order', () => {
    const skid = metalSkid(21, 'steel_h');
    const sample = (seconds: number): ReturnType<typeof probe> => {
      skid.tick(seconds, 0.8, 1, false);
      return probe(skid);
    };
    // First departure after a standstill.
    let start = -1;
    let before = sample(0);
    let resting = false;
    for (let i = 1; i <= 300 && start < 0; i++) {
      const now = sample(i * 0.02);
      const moved = Math.abs(now.x - before.x);
      if (resting && moved > 1e-6) start = (i - 1) * 0.02;
      if (moved < 1e-12) resting = true;
      before = now;
    }
    expect(start).toBeGreaterThanOrEqual(0);

    const departure = sample(start);
    const travelling = sample(start + 0.4);
    const inspecting = sample(start + 1.6);
    const leaving = sample(start + 2.28);

    expect(Math.abs(travelling.x - departure.x)).toBeGreaterThan(0.005);
    expect(travelling.y).toBeCloseTo(departure.y, 6);
    expect(travelling.width).toBeCloseTo(1, 6);

    expect(Math.abs(inspecting.x - departure.x)).toBeGreaterThan(0.1);
    expect(inspecting.y).toBeCloseTo(departure.y - 0.1, 6);
    expect(inspecting.width).toBeCloseTo(0.22, 6);

    expect(leaving.x).toBeCloseTo(inspecting.x, 9);
    expect(leaving.y).toBeCloseTo(departure.y, 6);
    expect(leaving.width).toBeCloseTo(1, 6);
    skid.dispose();
  });

  it('never travels with the quill down nor focuses before it is seated', () => {
    const skid = metalSkid(77, 'aluminium');
    const samples = Array.from({ length: 721 }, (_, i) => {
      skid.tick(i * 0.02, 0.7, 1, false);
      return probe(skid);
    });
    const raised = Math.max(...samples.map((s) => s.y));
    const lowered = Math.min(...samples.map((s) => s.y));
    expect(raised - lowered).toBeCloseTo(0.1, 6);
    const stations = new Set<number>();
    samples.forEach((now, i) => {
      const before = samples[i - 1];
      if (before && Math.abs(now.x - before.x) > 1e-5) expect(now.y).toBeGreaterThan(raised - 1e-3);
      if (now.width < 0.9) expect(now.y).toBeLessThan(lowered + 1e-3);
      if (now.width < 0.221) stations.add(Math.round(now.x * 1000));
    });
    expect(stations.size).toBe(4);
    skid.dispose();
  });

  it.each(VARIANTS)('never drives the probe into a full %s stack', (variant) => {
    const skid = metalSkid(4, variant);
    const tip = [part(skid, 'quill') as Mesh];
    for (let i = 0; i < 60; i++) {
      skid.tick((i / 60) * CYCLE, 1, 1, false);
      const lowest = exactBounds(skid, tip).min.y;
      const top = exactBounds(skid, stockMeshes(skid)).max.y;
      expect(lowest).toBeGreaterThan(top + 0.03);
    }
    skid.dispose();
  });

  it('moves smoothly at a high refresh rate and closes its loop', () => {
    const skid = metalSkid(9, 'gold');
    skid.tick(0, 0.5, 1, false);
    const origin = probe(skid);
    let before = origin;
    let largest = 0;
    for (let i = 1; i <= CYCLE * 240; i++) {
      skid.tick(i / 240, 0.5, 1, false);
      const now = probe(skid);
      largest = Math.max(largest, Math.abs(now.x - before.x), Math.abs(now.y - before.y));
      before = now;
    }
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThan(0.004);
    skid.tick(CYCLE, 0.5, 1, false);
    const closed = probe(skid);
    expect(closed.x).toBeCloseTo(origin.x, 9);
    expect(closed.y).toBeCloseTo(origin.y, 9);
    expect(closed.width).toBeCloseTo(origin.width, 9);
    skid.dispose();
  });

  it('scales reach with activity, continuously, even at a large time', () => {
    const skid = metalSkid(9, 'steel_l');
    const seconds = 86_400 * 30 + 1.7;
    skid.tick(seconds, 0.5, 0, false);
    let before = pose(skid);
    let largest = 0;
    for (let i = 1; i <= 1000; i++) {
      skid.tick(seconds, 0.5, i / 1000, false);
      const now = pose(skid);
      largest = Math.max(largest, largestChange(before, now));
      before = now;
    }
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThan(0.002);
    skid.dispose();
  });

  it('parks completely when there is no activity', () => {
    const skid = metalSkid(9, 'steel_h');
    skid.tick(0, 0.4, 0, false);
    const parked = pose(skid);
    for (const seconds of [0.7, 3.3, 9.9, 1234.5]) {
      skid.tick(seconds, 0.4, 0, false);
      expect(pose(skid)).toEqual(parked);
    }
    expect(probe(skid).width).toBe(1);
    skid.dispose();
  });
});

describe('metalSkid: absolute time', () => {
  it.each(VARIANTS)('gives %s the same pose however a moment is reached', (variant) => {
    const direct = metalSkid(6, variant);
    const wandering = metalSkid(6, variant);
    const route: [number, number, number, boolean][] = [
      [900, 1, 1, false],
      [2, 0.1, 0.2, true],
      [-40, 0, 1, false],
      [33.3, 0.95, 0.6, false],
      [0, 0.47, 0, false],
    ];
    for (const [seconds, fill, activity, reduced] of route) {
      wandering.tick(seconds, fill, activity, reduced);
    }
    for (const seconds of [6.25, 1.5, -3.75, 6.25]) {
      direct.tick(seconds, 0.62, 0.9, false);
      wandering.tick(seconds, 0.62, 0.9, false);
      wandering.tick(seconds, 0.62, 0.9, false);
      expect(pose(wandering)).toEqual(pose(direct));
    }
    direct.dispose();
    wandering.dispose();
  });
});

describe('metalSkid: reduced motion', () => {
  it.each(VARIANTS)('freezes %s in time', (variant) => {
    const skid = metalSkid(13, variant);
    skid.tick(0, 0.55, 0.8, true);
    const still = pose(skid);
    for (const seconds of [0.016, 1, 5.5, 14, 1e6, -8]) {
      skid.tick(seconds, 0.55, 0.8, true);
      expect(pose(skid)).toEqual(still);
    }
    skid.dispose();
  });

  it('still tells fill and activity apart', () => {
    const skid = metalSkid(13, 'steel_l');
    skid.tick(0, 0.2, 0, true);
    const idle = probe(skid);
    const few = pieceTotal(skid);
    skid.tick(0, 0.9, 1, true);
    const busy = probe(skid);
    expect(pieceTotal(skid)).toBeGreaterThan(few);
    expect(busy.x).toBeGreaterThan(idle.x);
    expect(busy.y).toBeLessThan(idle.y);
    expect(busy.width).toBeLessThan(idle.width);
    skid.dispose();
  });
});

describe('metalSkid: invalid inputs', () => {
  it('treats NaN as zero and clamps out-of-range values', () => {
    const skid = metalSkid(2, 'aluminium');
    const reference = metalSkid(2, 'aluminium');
    const cases: [[number, number, number], [number, number, number]][] = [
      [[NaN, NaN, NaN], [0, 0, 0]],
      [[Infinity, 0.5, 1], [0, 0.5, 1]],
      [[-Infinity, 0.5, 1], [0, 0.5, 1]],
      [[3, 7, 12], [3, 1, 1]],
      [[3, -7, -12], [3, 0, 0]],
      [[3, Infinity, -Infinity], [3, 1, 0]],
    ];
    for (const [given, expected] of cases) {
      skid.tick(...given, false);
      reference.tick(...expected, false);
      expect(pose(skid)).toEqual(pose(reference));
      expect(pose(skid).every((value) => Number.isFinite(value))).toBe(true);
    }
    skid.tick(Number.MAX_VALUE, 0.5, 1, false);
    expect(pose(skid).every((value) => Number.isFinite(value))).toBe(true);
    skid.dispose();
    reference.dispose();
  });

  it('accepts any seed', () => {
    for (const seed of [NaN, Infinity, -Infinity, -17, 0.25, Number.MAX_VALUE]) {
      const skid = metalSkid(seed, 'steel_h');
      skid.tick(1, 0.5, 1, false);
      expect(pose(skid).every((value) => Number.isFinite(value))).toBe(true);
      skid.dispose();
    }
  });

  it('falls back to light steel for an unknown variant', () => {
    const unknown = metalSkid(2, 'toString' as unknown as MetalSkidVariant);
    unknown.tick(0, 1, 0, true);
    expect(unknown.group.name).toBe('metal-skid:steel_l');
    expect(pieceTotal(unknown)).toBe(PIECES.steel_l);
    unknown.dispose();
  });
});

describe('metalSkid: resources', () => {
  it.each(VARIANTS)('creates nothing and rewrites no static buffer in %s ticks', (variant) => {
    const skid = metalSkid(31, variant);
    const inventory = (): unknown[] => {
      const list: unknown[] = [];
      skid.group.traverse((object) => {
        list.push(object, object.position, object.scale, object.children.length);
        if (!(object instanceof Mesh)) return;
        const geometry = object.geometry as BufferGeometry;
        list.push(geometry, object.material, geometry.getIndex());
        for (const name of ['position', 'normal', 'color']) {
          const attribute = geometry.getAttribute(name);
          if (!(attribute instanceof BufferAttribute)) throw new Error('unexpected attribute');
          list.push(attribute, attribute.array, attribute.version);
        }
        if (object instanceof InstancedMesh) {
          list.push(object.instanceMatrix, object.instanceMatrix.array, object.instanceColor);
        }
      });
      return list;
    };
    const before = inventory();
    const versions = [...standardMaterials(skid)].map((material) => material.version);
    for (let i = 0; i < 500; i++) skid.tick(i * 0.037, (i % 101) / 100, (i % 7) / 6, i % 50 === 0);
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((entry, index) => Object.is(entry, before[index]))).toBe(true);
    expect([...standardMaterials(skid)].map((material) => material.version)).toEqual(versions);
    skid.dispose();
  });

  it('uploads instance matrices only when the stock changes', () => {
    const skid = metalSkid(31, 'gold');
    const versions = (): number[] => stockMeshes(skid).map((mesh) => mesh.instanceMatrix.version);
    skid.tick(0, 0.42, 1, false);
    const settled = versions();
    for (let i = 1; i < 200; i++) skid.tick(i / 60, 0.42, 1, false);
    expect(versions()).toEqual(settled);
    skid.tick(4, 0.43, 1, false);
    expect(versions()).not.toEqual(settled);
    skid.dispose();
  });

  it('shares no resource between two skids', () => {
    const a = metalSkid(1, 'steel_h');
    const b = metalSkid(1, 'steel_h');
    const owned = new Set<unknown>([...geometriesOf(a), ...standardMaterials(a)]);
    for (const resource of [...geometriesOf(b), ...standardMaterials(b)]) {
      expect(owned.has(resource)).toBe(false);
    }
    a.dispose();
    b.dispose();
  });

  it.each(VARIANTS)('disposes each %s resource exactly once and nothing else', (variant) => {
    const skid = metalSkid(31, variant);
    const scene = new Scene();
    scene.add(skid.group);
    const owned = [
      ...[...geometriesOf(skid)].map((geometry) => vi.spyOn(geometry, 'dispose')),
      ...[...standardMaterials(skid)].map((material) => vi.spyOn(material, 'dispose')),
      ...stockMeshes(skid).map((mesh) => vi.spyOn(mesh, 'dispose')),
    ];
    const guest = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    const guestGeometry = vi.spyOn(guest.geometry, 'dispose');
    const guestMaterial = vi.spyOn(guest.material, 'dispose');
    skid.group.add(guest);

    skid.dispose();
    skid.dispose();

    for (const spy of owned) expect(spy).toHaveBeenCalledTimes(1);
    expect(guestGeometry).not.toHaveBeenCalled();
    expect(guestMaterial).not.toHaveBeenCalled();
    expect(guest.parent).toBe(skid.group);
    expect(skid.group.parent).toBeNull();
    guest.geometry.dispose();
    guest.material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const skid = metalSkid(31, 'steel_l');
    skid.tick(1, 0.3, 0.5, false);
    const last = pose(skid);
    skid.dispose();
    expect(() => skid.tick(9, 1, 1, false)).not.toThrow();
    expect(pose(skid)).toEqual(last);
  });
});
