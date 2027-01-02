/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { surveyVeil, type SurveyVeil } from './surveyVeil';

const RADIUS = 1.15;
const HEIGHT = 0.98;
const LOOP = 120;
const EPISODE = 8;
const SEEDS = [0, 7, 4242, -19.5];

const MAJOR = 'survey-veil:sector-major';
const MINOR = 'survey-veil:sector-minor';
const FRINGES = 'survey-veil:fringes';
const CONTOURS = 'survey-veil:contours';
const NOISE = 'survey-veil:noise';

function meshesOf(veil: SurveyVeil): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  veil.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function part(veil: SurveyVeil, name: string): THREE.Mesh {
  const found = meshesOf(veil).find((mesh) => mesh.name === name);
  if (!found) throw new Error(`Missing part ${name}`);
  return found;
}

function noiseOf(veil: SurveyVeil): THREE.InstancedMesh {
  const mesh = part(veil, NOISE);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error('The noise must be instanced');
  return mesh;
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material: unknown = mesh.material;
  if (!(material instanceof THREE.MeshStandardMaterial)) throw new Error('Expected one PBR material');
  return material;
}

function attributeOf(mesh: THREE.Mesh, name: string): THREE.BufferAttribute {
  const attribute: unknown = mesh.geometry.getAttribute(name);
  if (!(attribute instanceof THREE.BufferAttribute)) throw new Error(`Missing attribute ${name}`);
  return attribute;
}

/** Facing area of the raster noise, in square local units. */
function noiseArea(veil: SurveyVeil): number {
  const noise = noiseOf(veil);
  const matrices = noise.instanceMatrix.array;
  let area = 0;
  for (let i = 0; i < noise.count; i += 1) {
    area += (matrices[i * 16] ?? 0) * (matrices[i * 16 + 5] ?? 0);
  }
  return area;
}

function snapshot(veil: SurveyVeil) {
  return {
    visible: veil.group.visible,
    noise: Array.from(noiseOf(veil).instanceMatrix.array),
    parts: meshesOf(veil).map((mesh) => ({
      name: mesh.name,
      position: mesh.position.toArray(),
      quaternion: mesh.quaternion.toArray(),
      opacity: materialOf(mesh).opacity,
      color: Array.from(attributeOf(mesh, 'color').array),
    })),
  };
}

function shapeOf(veil: SurveyVeil): number[][] {
  return meshesOf(veil).map((mesh) => Array.from(attributeOf(mesh, 'position').array));
}

function extent(veil: SurveyVeil): { radius: number; low: number; high: number } {
  veil.group.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  const instance = new THREE.Matrix4();
  const result = { radius: 0, low: Infinity, high: -Infinity };
  for (const mesh of meshesOf(veil)) {
    const position = attributeOf(mesh, 'position');
    const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      instance.identity();
      if (mesh instanceof THREE.InstancedMesh) mesh.getMatrixAt(copy, instance);
      instance.premultiply(mesh.matrixWorld);
      for (let v = 0; v < position.count; v += 1) {
        point.fromBufferAttribute(position, v).applyMatrix4(instance);
        result.radius = Math.max(result.radius, Math.hypot(point.x, point.z));
        result.low = Math.min(result.low, point.y);
        result.high = Math.max(result.high, point.y);
      }
    }
  }
  return result;
}

/** Time of the strongest raster noise within the first loss-of-lock episode. */
function findPeak(veil: SurveyVeil): { time: number; area: number } {
  let peak = { time: 0, area: 0 };
  for (let step = 0; step < EPISODE * 50; step += 1) {
    const time = step / 50;
    veil.tick(time, 1, false);
    const area = noiseArea(veil);
    if (area > peak.area) peak = { time, area };
  }
  return peak;
}

describe('surveyVeil geometry', () => {
  it.each(SEEDS)('stays inside its cylinder at every sampled time (seed %s)', (seed) => {
    const veil = surveyVeil(seed);
    for (const time of [0, 1.7, 2.4, 3.1, 3.9, 4.8, 7.9, 31.3, 64.2, 119.9]) {
      veil.tick(time, 1, false);
      const { radius, low, high } = extent(veil);
      expect(radius).toBeLessThanOrEqual(RADIUS);
      expect(low).toBeGreaterThanOrEqual(0);
      expect(high).toBeLessThanOrEqual(HEIGHT);
      // It also fills that volume, so the silhouette keeps its intended size.
      expect(radius).toBeGreaterThan(1.1);
      expect(high).toBeGreaterThan(0.92);
    }
    veil.dispose();
  });

  it.each(SEEDS)('builds closed, outward-facing and finite surfaces (seed %s)', (seed) => {
    const veil = surveyVeil(seed);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const facing = new THREE.Vector3();
    for (const mesh of meshesOf(veil)) {
      const position = attributeOf(mesh, 'position');
      const normal = attributeOf(mesh, 'normal');
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error('Expected indexed geometry');
      expect(Array.from(position.array).every(Number.isFinite)).toBe(true);

      let worstNormal = 0;
      for (let v = 0; v < normal.count; v += 1) {
        const length = facing.fromBufferAttribute(normal, v).length();
        worstNormal = Math.max(worstNormal, Math.abs(length - 1));
      }
      expect(worstNormal).toBeLessThan(1e-4);

      let outOfRange = 0;
      let inverted = 0;
      for (let i = 0; i < index.count; i += 3) {
        const ia = index.getX(i);
        const ib = index.getX(i + 1);
        const ic = index.getX(i + 2);
        if (Math.max(ia, ib, ic) >= position.count) outOfRange += 1;
        a.fromBufferAttribute(position, ia);
        b.fromBufferAttribute(position, ib).sub(a);
        c.fromBufferAttribute(position, ic).sub(a);
        facing.fromBufferAttribute(normal, ia);
        if (b.cross(c).dot(facing) <= 0) inverted += 1;
      }
      expect(outOfRange).toBe(0);
      expect(inverted).toBe(0);
    }
    veil.dispose();
  });

  it.each(SEEDS)('splits the boundary into two separate sectors (seed %s)', (seed) => {
    const veil = surveyVeil(seed);
    const bins = new Array<boolean>(72).fill(false);
    for (const name of [MAJOR, MINOR]) {
      const position = attributeOf(part(veil, name), 'position');
      for (let v = 0; v < position.count; v += 1) {
        const azimuth = Math.atan2(position.getZ(v), position.getX(v)) + Math.PI;
        bins[Math.min(71, Math.floor((azimuth / (Math.PI * 2)) * 72))] = true;
      }
    }
    const splits = bins.filter((filled, i) => filled && !bins[(i + 1) % 72]).length;
    expect(splits).toBe(2);
    expect(bins.filter((filled) => !filled).length).toBeGreaterThanOrEqual(6);
    veil.dispose();
  });

  it('keeps contour traces low over the ground', () => {
    const veil = surveyVeil(7);
    const box = new THREE.Box3().setFromBufferAttribute(
      attributeOf(part(veil, CONTOURS), 'position'),
    );
    expect(box.min.y).toBeGreaterThan(0);
    expect(box.max.y).toBeLessThan(0.2);
    veil.dispose();
  });

  it('is reproducible for one seed and varies between seeds', () => {
    const first = surveyVeil(7);
    const twin = surveyVeil(7);
    const fractional = surveyVeil(7.5);
    const other = surveyVeil(8);
    first.tick(3.25, 0.8, false);
    twin.tick(3.25, 0.8, false);
    expect(shapeOf(twin)).toEqual(shapeOf(first));
    expect(snapshot(twin)).toEqual(snapshot(first));
    expect(shapeOf(other)).not.toEqual(shapeOf(first));
    expect(shapeOf(fractional)).not.toEqual(shapeOf(first));
    for (const veil of [first, twin, fractional, other]) veil.dispose();
  });
});

describe('surveyVeil render cost and restraint', () => {
  it('stays within eight draw calls with untextured, single-pass PBR meshes', () => {
    const veil = surveyVeil(7);
    let drawables = 0;
    let triangles = 0;
    veil.group.traverse((object) => {
      if (object === veil.group) return;
      expect(object).toBeInstanceOf(THREE.Mesh);
      drawables += 1;
    });
    for (const mesh of meshesOf(veil)) {
      const material = materialOf(mesh);
      const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      triangles += ((mesh.geometry.getIndex()?.count ?? 0) / 3) * copies;
      expect(mesh.geometry.groups).toHaveLength(0);
      expect(material.side).toBe(THREE.FrontSide);
      expect(material.depthTest).toBe(true);
      expect(material.depthWrite).toBe(false);
      expect(Object.values(material).some((value) => value instanceof THREE.Texture)).toBe(false);
      expect(mesh.castShadow).toBe(false);
    }
    expect(drawables).toBeLessThanOrEqual(8);
    expect(triangles).toBeLessThan(12_000);
    veil.dispose();
  });

  it('leaves the terrain readable at full intensity', () => {
    const veil = surveyVeil(7);
    const disc = Math.PI * RADIUS * RADIUS;
    for (let time = 0; time < LOOP; time += 0.25) {
      veil.tick(time, 1, false);
      expect(noiseArea(veil) / disc).toBeLessThan(0.12);
      expect(materialOf(part(veil, NOISE)).opacity).toBeLessThanOrEqual(0.45);
      expect(materialOf(part(veil, FRINGES)).opacity).toBeLessThanOrEqual(0.5);
      expect(materialOf(part(veil, CONTOURS)).opacity).toBeLessThanOrEqual(0.5);
      expect(materialOf(part(veil, MAJOR)).opacity).toBeLessThanOrEqual(0.85);
    }
    for (const mesh of meshesOf(veil)) {
      expect(materialOf(mesh).emissiveIntensity).toBeLessThanOrEqual(1);
    }
    veil.dispose();
  });

  it('never intercepts picking', () => {
    const veil = surveyVeil(7);
    veil.tick(2.5, 1, false);
    veil.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const origin = new THREE.Vector3();
    const down = new THREE.Vector3(0, -1, 0);
    for (let x = -1.1; x <= 1.1; x += 0.1) {
      ray.set(origin.set(x, 3, 0.2), down);
      expect(ray.intersectObject(veil.group, true)).toHaveLength(0);
    }
    veil.dispose();
  });

  it('reuses every buffer, geometry and material across ticks', () => {
    const veil = surveyVeil(7);
    const resources = () =>
      meshesOf(veil).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...['position', 'normal', 'color'].flatMap((name) => {
          const attribute = attributeOf(mesh, name);
          return [attribute, attribute.array];
        }),
        ...(mesh instanceof THREE.InstancedMesh
          ? [mesh.instanceMatrix, mesh.instanceMatrix.array]
          : []),
      ]);
    const before = resources();
    for (let frame = 0; frame < 300; frame += 1) veil.tick(frame / 30, 0.9, frame % 50 === 0);
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
    veil.dispose();
  });
});

describe('surveyVeil motion', () => {
  it.each(SEEDS)('goes quiet, loses its lock, then recovers (seed %s)', (seed) => {
    const veil = surveyVeil(seed);
    const peak = findPeak(veil);
    const fringe = materialOf(part(veil, FRINGES));
    const contour = materialOf(part(veil, CONTOURS));

    veil.tick(0.4, 1, false);
    const quiet = { area: noiseArea(veil), fringe: fringe.opacity, contour: contour.opacity };
    expect(quiet.fringe).toBeGreaterThan(0);

    veil.tick(peak.time, 1, false);
    expect(peak.time).toBeGreaterThan(1.2);
    expect(noiseArea(veil)).toBeGreaterThan(quiet.area * 2.5);
    expect(fringe.opacity).toBeLessThan(quiet.fringe * 0.8);
    expect(contour.opacity).toBeLessThan(quiet.contour * 0.8);

    veil.tick(7.5, 1, false);
    expect(noiseArea(veil)).toBeLessThan(peak.area * 0.5);
    expect(fringe.opacity).toBeCloseTo(quiet.fringe, 6);
    expect(contour.opacity).toBeCloseTo(quiet.contour, 6);
    veil.dispose();
  });

  it('shears the two sectors in opposition', () => {
    const veil = surveyVeil(7);
    const major = part(veil, MAJOR);
    const minor = part(veil, MINOR);
    let travel = 0;
    for (let time = 0; time < 24; time += 0.1) {
      veil.tick(time, 1, false);
      expect(major.position.y + minor.position.y).toBeCloseTo(0, 10);
      expect(major.rotation.y + minor.rotation.y).toBeCloseTo(0, 10);
      travel = Math.max(travel, Math.abs(major.position.y));
    }
    expect(travel).toBeGreaterThan(0.005);
    expect(travel).toBeLessThan(0.05);
    veil.dispose();
  });

  it('moves light along the fringes', () => {
    const veil = surveyVeil(7);
    const color = attributeOf(part(veil, FRINGES), 'color');
    veil.tick(0, 1, false);
    const before = Array.from(color.array);
    veil.tick(1, 1, false);
    const change = Math.max(...before.map((value, i) => Math.abs(value - (color.array[i] ?? 0))));
    expect(change).toBeGreaterThan(0.05);
    veil.dispose();
  });

  it('gives the same picture whatever the frame rate', () => {
    const fast = surveyVeil(7);
    const slow = surveyVeil(7);
    const direct = surveyVeil(7);
    for (let frame = 0; frame <= 480; frame += 1) fast.tick(frame / 144, 1, false);
    for (let frame = 0; frame <= 3; frame += 1) slow.tick(frame * 1.1, 1, false);
    for (const veil of [fast, slow, direct]) veil.tick(3.25, 1, false);
    expect(snapshot(fast)).toEqual(snapshot(direct));
    expect(snapshot(slow)).toEqual(snapshot(direct));
    for (const veil of [fast, slow, direct]) veil.dispose();
  });

  it('has no jump between frames, including at the loop seam', () => {
    const veil = surveyVeil(7);
    const major = part(veil, MAJOR);
    const fringe = materialOf(part(veil, FRINGES));
    veil.tick(0, 1, false);
    let height = major.position.y;
    let opacity = fringe.opacity;
    let heightStep = 0;
    let opacityStep = 0;
    for (let frame = 1; frame <= (LOOP + 2) * 60; frame += 1) {
      veil.tick(frame / 60, 1, false);
      heightStep = Math.max(heightStep, Math.abs(major.position.y - height));
      opacityStep = Math.max(opacityStep, Math.abs(fringe.opacity - opacity));
      height = major.position.y;
      opacity = fringe.opacity;
    }
    expect(heightStep).toBeLessThan(0.006);
    expect(opacityStep).toBeLessThan(0.04);
    veil.dispose();
  });

  it.each(SEEDS)('keeps noise surges under three flashes a second (seed %s)', (seed) => {
    const rate = 30;
    const veil = surveyVeil(seed);
    const noise = materialOf(part(veil, NOISE));
    const signal: number[] = [];
    for (let frame = 0; frame < LOOP * rate; frame += 1) {
      veil.tick(frame / rate, 1, false);
      signal.push(noiseArea(veil) * noise.opacity);
    }
    const threshold = Math.max(...signal) * 0.1;
    const reversals: number[] = [];
    let direction = 1;
    let extreme = signal[0] ?? 0;
    signal.forEach((value, frame) => {
      if ((value - extreme) * direction > 0) {
        extreme = value;
      } else if ((extreme - value) * direction > threshold) {
        reversals.push(frame);
        direction = -direction;
        extreme = value;
      }
    });
    expect(reversals.length).toBeGreaterThan(0);
    // A flash is a pair of opposing changes, so a seventh reversal must fall outside the second.
    const tooDense = reversals.filter((frame, i) => {
      const seventh = reversals[i + 6];
      return seventh !== undefined && seventh - frame < rate;
    });
    expect(tooDense).toHaveLength(0);
    veil.dispose();
  });
});

describe('surveyVeil inputs', () => {
  it('is hidden before the first tick and whenever intensity is off or invalid', () => {
    const veil = surveyVeil(7);
    expect(veil.group.visible).toBe(false);
    for (const intensity of [0, -0, -3, Number.NaN, Infinity, -Infinity]) {
      veil.tick(1, 1, false);
      expect(veil.group.visible).toBe(true);
      veil.tick(1, intensity, false);
      expect(veil.group.visible).toBe(false);
    }
    veil.dispose();
  });

  it('scales opacity with intensity and clamps above one', () => {
    const veil = surveyVeil(7);
    veil.tick(0.4, 1, false);
    const full = meshesOf(veil).map((mesh) => materialOf(mesh).opacity);
    veil.tick(0.4, 0.5, false);
    meshesOf(veil).forEach((mesh, i) => {
      expect(materialOf(mesh).opacity).toBeCloseTo((full[i] ?? 0) / 2, 10);
    });
    veil.tick(0.4, 40, false);
    expect(meshesOf(veil).map((mesh) => materialOf(mesh).opacity)).toEqual(full);
    veil.dispose();
  });

  it('holds the last valid time when the clock is not finite', () => {
    const veil = surveyVeil(7);
    veil.tick(3.25, 1, false);
    const held = snapshot(veil);
    for (const seconds of [Number.NaN, Infinity, -Infinity]) {
      veil.tick(seconds, 1, false);
      expect(snapshot(veil)).toEqual(held);
    }
    veil.dispose();
  });

  it('wraps long and negative times onto the same loop', () => {
    const veil = surveyVeil(7);
    veil.tick(3.25, 1, false);
    const reference = snapshot(veil);
    for (const seconds of [3.25 + LOOP, 3.25 - LOOP, 3.25 + LOOP * 1000]) {
      veil.tick(50, 1, false);
      veil.tick(seconds, 1, false);
      expect(snapshot(veil)).toEqual(reference);
    }
    veil.dispose();
  });

  it('accepts any seed and any finite time without producing invalid numbers', () => {
    for (const seed of [Number.NaN, Infinity, -Infinity, -1, 0.25, 2 ** 53, Number.MAX_VALUE]) {
      const veil = surveyVeil(seed);
      for (const seconds of [0, -1e-9, 1.7e9, Number.MAX_VALUE, -Number.MAX_VALUE]) {
        veil.tick(seconds, 1, false);
        const { noise, parts } = snapshot(veil);
        expect(noise.every(Number.isFinite)).toBe(true);
        for (const { position, quaternion, opacity, color } of parts) {
          expect([...position, ...quaternion, opacity].every(Number.isFinite)).toBe(true);
          expect(color.every((value) => value >= 0 && value <= 1)).toBe(true);
        }
      }
      veil.dispose();
    }
  });

  it("leaves the caller's transform alone", () => {
    const veil = surveyVeil(7);
    veil.group.position.set(3, 2, 1);
    veil.group.rotation.set(0.1, 0.2, 0.3);
    veil.group.scale.setScalar(0.4);
    const matrix = () => {
      veil.group.updateMatrix();
      return veil.group.matrix.toArray();
    };
    const before = matrix();
    veil.tick(2, 1, false);
    veil.tick(5, 0.3, true);
    expect(matrix()).toEqual(before);
    veil.dispose();
  });
});

describe('surveyVeil reduced motion', () => {
  it('shows one fixed picture, whatever the time or what came before', () => {
    const fresh = surveyVeil(7);
    const used = surveyVeil(7);
    fresh.tick(0, 0.8, true);
    const still = snapshot(fresh);
    for (let time = 0; time < 10; time += 0.5) used.tick(time, 1, false);
    for (const seconds of [0, 2.5, 61.3, Number.NaN]) {
      used.tick(seconds, 0.8, true);
      expect(snapshot(used)).toEqual(still);
    }
    // The picture still carries the interference cue.
    expect(fresh.group.visible).toBe(true);
    expect(noiseArea(fresh)).toBeGreaterThan(0.01);
    expect(part(fresh, MAJOR).position.y).toBe(0);
    fresh.dispose();
    used.dispose();
  });

  it('uploads nothing while the picture is unchanged', () => {
    const veil = surveyVeil(7);
    const versions = () => [
      noiseOf(veil).instanceMatrix.version,
      ...meshesOf(veil).map((mesh) => attributeOf(mesh, 'color').version),
    ];
    veil.tick(0, 1, true);
    const settled = versions();
    for (let frame = 1; frame < 120; frame += 1) veil.tick(frame / 60, 1, true);
    expect(versions()).toEqual(settled);

    veil.tick(2, 0, true);
    veil.tick(2, 1, true);
    expect(versions()).toEqual(settled);

    veil.tick(2.5, 1, false);
    expect(versions()).not.toEqual(settled);
    veil.dispose();
  });

  it('still honours intensity', () => {
    const veil = surveyVeil(7);
    veil.tick(0, 1, true);
    const full = materialOf(part(veil, MAJOR)).opacity;
    veil.tick(0, 0.25, true);
    expect(materialOf(part(veil, MAJOR)).opacity).toBeCloseTo(full / 4, 10);
    veil.tick(0, 0, true);
    expect(veil.group.visible).toBe(false);
    veil.dispose();
  });
});

describe('surveyVeil disposal', () => {
  it('frees each owned resource exactly once', () => {
    const veil = surveyVeil(7);
    veil.tick(1, 1, false);
    const owned = new Set<{ dispose: () => unknown }>();
    for (const mesh of meshesOf(veil)) {
      owned.add(mesh.geometry);
      owned.add(materialOf(mesh));
    }
    owned.add(noiseOf(veil));
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    veil.dispose();
    veil.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(veil.group.children).toHaveLength(0);
    expect(veil.group.visible).toBe(false);
  });

  it("leaves the caller's objects and scene graph in place", () => {
    const veil = surveyVeil(7);
    const parent = new THREE.Group();
    const guest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const geometrySpy = vi.spyOn(guest.geometry, 'dispose');
    const materialSpy = vi.spyOn(guest.material, 'dispose');
    parent.add(veil.group);
    veil.group.add(guest);
    veil.dispose();
    expect(veil.group.children).toEqual([guest]);
    expect(veil.group.parent).toBe(parent);
    expect(geometrySpy).not.toHaveBeenCalled();
    expect(materialSpy).not.toHaveBeenCalled();
    guest.geometry.dispose();
    guest.material.dispose();
  });

  it('ignores later ticks and does not affect another veil', () => {
    const gone = surveyVeil(7);
    const alive = surveyVeil(7);
    alive.tick(3.25, 1, false);
    const before = snapshot(alive);
    gone.dispose();
    expect(() => gone.tick(1, 1, false)).not.toThrow();
    expect(gone.group.visible).toBe(false);
    alive.tick(4, 1, false);
    alive.tick(3.25, 1, false);
    expect(snapshot(alive)).toEqual(before);
    alive.dispose();
  });
});
