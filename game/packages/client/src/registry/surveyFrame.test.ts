/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildArcSweep,
  DRAW_BUDGET,
  HOVER_RADIUS,
  makeSeededRandom,
  makeSurveyFrame,
  MAX_STATIONS,
  normaliseTotal,
  PHOSPHOR,
  sampleAimPoint,
  sampleBearingTransition,
  sampleGlint,
  sampleLimbReading,
  samplePhosphor,
  sampleStationBearing,
  sampleSway,
  sampleSweepAngle,
  SCAN_OPACITY,
  shortestTurn,
  SURVEY_CAMERA,
  SURVEY_MOTION,
  type SurveyFrame,
} from './surveyFrame.js';

const TURN = Math.PI * 2;
const DEGREE = Math.PI / 180;

const frames: SurveyFrame[] = [];

function makeFrame(seed = 7): SurveyFrame {
  const frame = makeSurveyFrame(seed);
  frames.push(frame);
  return frame;
}

afterEach(() => {
  for (const frame of frames.splice(0)) frame.dispose();
});

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function visibleMeshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverseVisible((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function findObject(root: THREE.Object3D, name: string): THREE.Object3D {
  const object = root.getObjectByName(name);
  if (object === undefined) throw new Error(`Missing object ${name}`);
  return object;
}

function findInstanced(root: THREE.Object3D, name: string): THREE.InstancedMesh {
  const object = findObject(root, name);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return object;
}

function shaderOf(mesh: THREE.Mesh): THREE.ShaderMaterial {
  if (!(mesh.material instanceof THREE.ShaderMaterial)) {
    throw new Error(`${mesh.name} has no shader material`);
  }
  return mesh.material;
}

function materialsOf(root: THREE.Object3D): THREE.ShaderMaterial[] {
  return [...new Set(meshesOf(root).map(shaderOf))];
}

function uniformValue(root: THREE.Object3D, meshName: string, uniform: string): unknown {
  const mesh = findObject(root, meshName);
  if (!(mesh instanceof THREE.Mesh)) throw new Error(`${meshName} is not a mesh`);
  return shaderOf(mesh).uniforms[uniform]?.value;
}

function forEachWorldVertex(mesh: THREE.Mesh, visit: (point: THREE.Vector3) => void): void {
  const positions = mesh.geometry.getAttribute('position');
  const world = new THREE.Matrix4();
  const point = new THREE.Vector3();
  const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
  for (let instance = 0; instance < count; instance += 1) {
    if (mesh instanceof THREE.InstancedMesh) {
      mesh.getMatrixAt(instance, world);
      world.premultiply(mesh.matrixWorld);
    } else {
      world.copy(mesh.matrixWorld);
    }
    for (let index = 0; index < positions.count; index += 1) {
      visit(point.fromBufferAttribute(positions, index).applyMatrix4(world));
    }
  }
}

function triangleCount(mesh: THREE.Mesh): number {
  const { geometry } = mesh;
  const elements = geometry.index?.count ?? geometry.getAttribute('position').count;
  return (elements / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
}

function inspectionCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(SURVEY_CAMERA.verticalFov, 1, 0.1, 100);
  const [x, y, z] = SURVEY_CAMERA.position;
  camera.position.set(x, y, z);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  return camera;
}

/** Everything that can change on screen: poses, counts and uniforms. */
function snapshot(root: THREE.Object3D): string {
  root.updateMatrixWorld(true);
  const poses = visibleMeshesOf(root).map((mesh) => [
    mesh.name,
    mesh.matrixWorld.toArray(),
    mesh instanceof THREE.InstancedMesh ? mesh.count : 1,
  ]);
  const uniforms = materialsOf(root).map((material) =>
    Object.entries(material.uniforms).map(([name, uniform]) => [name, uniform.value]),
  );
  return JSON.stringify({ poses, uniforms });
}

function triangles(geometry: THREE.BufferGeometry): [number, number, number][] {
  const { index } = geometry;
  if (index === null) throw new Error('Expected indexed geometry');
  return Array.from({ length: index.count / 3 }, (_, face) => [
    index.getX(face * 3),
    index.getX(face * 3 + 1),
    index.getX(face * 3 + 2),
  ]);
}

function signedVolume(geometry: THREE.BufferGeometry): number {
  const positions = geometry.getAttribute('position');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  return triangles(geometry).reduce((sum, [ia, ib, ic]) => {
    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);
    return sum + a.dot(b.cross(c)) / 6;
  }, 0);
}

describe('stations and bearings', () => {
  it('normalises the number of filed positions', () => {
    expect(normaliseTotal(3)).toBe(3);
    expect(normaliseTotal(3.9)).toBe(3);
    expect(normaliseTotal(-2)).toBe(0);
    expect(normaliseTotal(12)).toBe(MAX_STATIONS);
    expect(normaliseTotal(Number.NaN)).toBe(0);
    expect(normaliseTotal(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('gives every index its own bearing, away from its neighbours and the cardinals', () => {
    for (let total = 1; total <= MAX_STATIONS; total += 1) {
      const bearings = Array.from({ length: total }, (_, index) => {
        const bearing = sampleStationBearing(index, total);
        if (bearing === null) throw new Error('Expected a bearing');
        return bearing;
      });
      bearings.forEach((bearing, index) => {
        const offCardinal = Math.abs(Math.sin(2 * bearing));
        expect(offCardinal).toBeGreaterThan(Math.sin(10 * DEGREE));
        bearings.slice(index + 1).forEach((other) => {
          expect(Math.abs(shortestTurn(bearing, other))).toBeGreaterThan(71 * DEGREE);
        });
      });
    }
  });

  it('identifies nothing for an index outside the set', () => {
    for (const [selected, total] of [
      [-1, 5],
      [5, 5],
      [3, 3],
      [0, 0],
      [1.5, 5],
      [Number.NaN, 5],
    ] as const) {
      expect(sampleStationBearing(selected, total)).toBeNull();
    }
  });

  it('reads each index on a distinct long division of the limb', () => {
    const readings = [0, 1, 2, 3, 4].map((index) => Math.round(sampleLimbReading(index) / DEGREE));
    expect(readings).toEqual([-20, -10, 0, 10, 20]);
  });

  it('turns the shorter way round and lands exactly', () => {
    expect(shortestTurn(350 * DEGREE, 10 * DEGREE)).toBeCloseTo(20 * DEGREE, 10);
    expect(shortestTurn(10 * DEGREE, 350 * DEGREE)).toBeCloseTo(-20 * DEGREE, 10);
    const from = 312 * DEGREE;
    const to = 24 * DEGREE;
    expect(sampleBearingTransition(from, to, 0)).toBeCloseTo(from, 10);
    expect(shortestTurn(sampleBearingTransition(from, to, 1), to)).toBeCloseTo(0, 10);
    expect(sampleBearingTransition(from, to, 0.5)).toBeCloseTo(348 * DEGREE, 10);
  });
});

describe('motion sampling', () => {
  it('wraps the sweep once per period at a constant pace', () => {
    const { sweepPeriod } = SURVEY_MOTION;
    const steps = 360;
    for (let step = 0; step < steps; step += 1) {
      const seconds = (step / steps) * sweepPeriod;
      const angle = sampleSweepAngle(seconds, 0.4, false);
      const next = sampleSweepAngle(seconds + sweepPeriod / steps, 0.4, false);
      expect(angle).toBeGreaterThanOrEqual(0);
      expect(angle).toBeLessThan(TURN);
      expect(shortestTurn(angle, next)).toBeCloseTo(TURN / steps, 8);
    }
    const late = sampleSweepAngle(sweepPeriod * 1000 + 2, 0.4, false);
    expect(shortestTurn(sampleSweepAngle(2, 0.4, false), late)).toBeCloseTo(0, 6);
    expect(sampleSweepAngle(-1, 0, false)).toBeCloseTo(TURN * (1 - 1 / sweepPeriod), 8);
  });

  it('rests the reduced line on the visible hemisphere', () => {
    const angle = sampleSweepAngle(123, 2, true);
    expect(angle).toBe(sampleSweepAngle(987, 5, true));
    const cameraLongitude = Math.atan2(SURVEY_CAMERA.position[0], SURVEY_CAMERA.position[2]);
    expect(Math.abs(shortestTurn(cameraLongitude, angle))).toBeLessThan(60 * DEGREE);
  });

  it('keeps the phosphor short, trailing and strictly decaying', () => {
    expect(samplePhosphor(-0.01)).toBe(0);
    expect(samplePhosphor(0)).toBe(0);
    expect(samplePhosphor(PHOSPHOR.span)).toBe(0);
    expect(samplePhosphor(Number.NaN)).toBe(0);
    let previous = 1;
    for (let step = 1; step < 100; step += 1) {
      const value = samplePhosphor((step / 100) * PHOSPHOR.span);
      expect(value).toBeLessThan(previous);
      expect(value).toBeGreaterThan(0);
      previous = value;
    }
    expect(PHOSPHOR.span).toBeLessThan(TURN / 12);
  });

  it('never flashes', () => {
    const step = 1 / 60;
    for (let seconds = 0; seconds < 60; seconds += step) {
      const now = sampleGlint(seconds, 1.2, false);
      const next = sampleGlint(seconds + step, 1.2, false);
      expect(now).toBeGreaterThan(0.3);
      expect(now).toBeLessThan(0.55);
      expect(Math.abs(next - now) / step).toBeLessThan(0.1);
    }
    expect(sampleGlint(0, 1, true)).toBe(sampleGlint(50, 4, true));
    // Even with every scan component stacked, the planet stays visible.
    const clear = Object.values(SCAN_OPACITY).reduce((rest, alpha) => rest * (1 - alpha), 1);
    expect(clear).toBeGreaterThan(0.3);
  });

  it('bounds the sway and stops it in reduced mode', () => {
    for (let seconds = 0; seconds < 40; seconds += 0.25) {
      expect(Math.abs(sampleSway(seconds, 13, 0.3, false))).toBeLessThanOrEqual(
        SURVEY_MOTION.swayAmplitude,
      );
      expect(sampleSway(seconds, 13, 0.3, true)).toBe(0);
    }
  });

  it('produces a reproducible unit sequence from any seed', () => {
    for (const seed of [0, 1, -5, 2 ** 40, Number.NaN]) {
      const first = makeSeededRandom(seed);
      const second = makeSeededRandom(seed);
      for (let draw = 0; draw < 50; draw += 1) {
        const value = first();
        expect(value).toBe(second());
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    }
  });
});

describe('arc sweep geometry', () => {
  const profile = [
    [1, 0],
    [1.2, 0],
    [1.2, 0.1],
    [1, 0.1],
  ] as const;

  it.each([
    ['capped arc', 30 * DEGREE],
    ['closed ring', Math.PI],
  ])('builds an outward, watertight %s', (_, halfSpan) => {
    const geometry = buildArcSweep(profile, halfSpan, 256);
    // Pappus: section area × centroid radius × swept angle.
    const expected = 0.02 * 1.1 * 2 * halfSpan;
    expect(signedVolume(geometry) / expected).toBeCloseTo(1, 3);
    geometry.dispose();
  });

  it('agrees with its stored unit normals, including a grooved section', () => {
    const grooved = [
      [1, 0],
      [1.2, 0],
      [1.2, 0.1],
      [1.12, 0.1],
      [1.11, 0.06],
      [1.09, 0.06],
      [1.08, 0.1],
      [1, 0.1],
    ] as const;
    const geometry = buildArcSweep(grooved, 0.5, 24);
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const [a, b, c, normal] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
    ];
    for (const [ia, ib, ic] of triangles(geometry)) {
      a.fromBufferAttribute(positions, ia);
      b.fromBufferAttribute(positions, ib).sub(a);
      c.fromBufferAttribute(positions, ic).sub(a);
      normal.fromBufferAttribute(normals, ia);
      expect(normal.length()).toBeCloseTo(1, 5);
      expect(b.cross(c).normalize().dot(normal)).toBeGreaterThan(0.99);
    }
    geometry.dispose();
  });
});

describe('composition', () => {
  it('keeps the scan layer clear of the unit planet, even at facet centres', () => {
    const { root } = makeFrame();
    const scan = findObject(root, 'survey-scan') as THREE.Mesh;
    const positions = scan.geometry.getAttribute('position');
    const corner = new THREE.Vector3();
    const centre = new THREE.Vector3();
    let nearest = Number.POSITIVE_INFINITY;
    for (const face of triangles(scan.geometry)) {
      centre.set(0, 0, 0);
      for (const index of face) {
        corner.fromBufferAttribute(positions, index);
        expect(corner.length()).toBeCloseTo(HOVER_RADIUS, 5);
        centre.add(corner);
      }
      nearest = Math.min(nearest, centre.divideScalar(3).length());
    }
    expect(nearest).toBeGreaterThan(1.012);
  });

  it('keeps the whole instrument above the scan layer and inside a square view', () => {
    const { root, sample } = makeFrame();
    const camera = inspectionCamera();
    const projected = new THREE.Vector3();
    let nearest = Number.POSITIVE_INFINITY;
    let widest = 0;
    for (let selected = 0; selected < MAX_STATIONS; selected += 1) {
      for (const seconds of [0, 3.3, 8.1]) {
        // A later time than the settle delay, so each station is reached.
        sample(selected * 100 + seconds, selected, MAX_STATIONS, false);
        sample(selected * 100 + seconds + SURVEY_MOTION.settleSeconds, selected, MAX_STATIONS, false);
        root.updateMatrixWorld(true);
        for (const mesh of visibleMeshesOf(root)) {
          if (mesh.name === 'survey-scan') continue;
          forEachWorldVertex(mesh, (point) => {
            nearest = Math.min(nearest, point.length());
            projected.copy(point).project(camera);
            widest = Math.max(widest, Math.abs(projected.x), Math.abs(projected.y));
          });
        }
      }
    }
    expect(nearest).toBeGreaterThan(HOVER_RADIUS);
    expect(widest).toBeLessThan(0.95);
  });

  it('points the sight at the selected bearing, over the planet', () => {
    const { root, sample } = makeFrame();
    const camera = inspectionCamera();
    const distance = Math.hypot(...SURVEY_CAMERA.position);
    const halfFov = (SURVEY_CAMERA.verticalFov / 2) * DEGREE;
    const planetEdge = Math.tan(Math.asin(1 / distance)) / Math.tan(halfFov);
    const centre = new THREE.Vector3();
    for (let total = 1; total <= MAX_STATIONS; total += 1) {
      for (let selected = 0; selected < total; selected += 1) {
        sample(0, selected, total, true);
        root.updateMatrixWorld(true);
        findObject(root, 'survey-sight').getWorldPosition(centre).project(camera);
        const bearing = sampleStationBearing(selected, total) ?? Number.NaN;
        expect(shortestTurn(bearing, Math.atan2(centre.x, centre.y))).toBeCloseTo(0, 5);
        expect(Math.hypot(centre.x, centre.y)).toBeLessThan(planetEdge * 0.85);

        const aim = sampleAimPoint(bearing);
        expect(aim.length()).toBeCloseTo(HOVER_RADIUS, 8);
        aim.project(camera);
        expect(aim.x).toBeCloseTo(centre.x, 5);
        expect(aim.y).toBeCloseTo(centre.y, 5);
      }
    }
  });

  it('gives parallax between the sight and its aimed point', () => {
    const { root, sample } = makeFrame();
    const camera = inspectionCamera();
    const offsets = [0, 2, 4, 6, 8].map((seconds) => {
      sample(seconds, 1, 4, false);
      root.updateMatrixWorld(true);
      const centre = findObject(root, 'survey-sight').getWorldPosition(new THREE.Vector3());
      const aim = sampleAimPoint(sampleStationBearing(1, 4) ?? 0).project(camera);
      return centre.project(camera).x - aim.x;
    });
    expect(Math.max(...offsets) - Math.min(...offsets)).toBeGreaterThan(0.002);
    expect(Math.max(...offsets.map(Math.abs))).toBeLessThan(0.04);
  });

  it('counts the result in strokes and shows every filed station', () => {
    const { root, sample } = makeFrame();
    for (let total = 1; total <= MAX_STATIONS; total += 1) {
      for (let selected = 0; selected < total; selected += 1) {
        sample(0, selected, total, true);
        expect(findInstanced(root, 'survey-tally').count).toBe(selected + 1);
        expect(findInstanced(root, 'survey-stations').count).toBe(total);
      }
    }
  });

  it('marks four cardinals, with a doubled north', () => {
    const ticks = findInstanced(makeFrame().root, 'survey-orbital-ticks');
    const tones = ticks.geometry.getAttribute('aTone');
    const matrix = new THREE.Matrix4();
    const bearings: number[] = [];
    for (let index = 0; index < ticks.count; index += 1) {
      if (tones.getX(index) < 0.7) continue;
      ticks.getMatrixAt(index, matrix);
      const place = new THREE.Vector3().setFromMatrixPosition(matrix);
      bearings.push(Math.round(Math.atan2(place.x, place.y) / DEGREE));
    }
    expect(bearings.map(Math.abs).sort((a, b) => a - b)).toEqual([0, 0, 90, 90, 180]);
  });

  it('hides the sight, not the frame, when nothing is selected', () => {
    const { root, sample } = makeFrame();
    sample(1, 2, 5, false);
    sample(2, -1, 5, false);
    expect(findObject(root, 'survey-index-arm').visible).toBe(false);
    expect(uniformValue(root, 'survey-scan', 'uAimShown')).toBe(0);
    expect(findInstanced(root, 'survey-stations').visible).toBe(true);
    sample(3, 0, 0, false);
    expect(findInstanced(root, 'survey-stations').visible).toBe(false);
  });
});

describe('sampling the frame', () => {
  const sightBearing = (root: THREE.Object3D): number =>
    -(findObject(root, 'survey-sextant').rotation.z + findObject(root, 'survey-index-arm').rotation.z);

  it('settles continuously on a new selection', () => {
    const { root, sample } = makeFrame();
    const from = sampleStationBearing(0, 5) ?? Number.NaN;
    const to = sampleStationBearing(1, 5) ?? Number.NaN;
    sample(0, 0, 5, false);
    expect(sightBearing(root)).toBeCloseTo(from, 10);
    sample(1, 1, 5, false);
    expect(sightBearing(root)).toBeCloseTo(from, 10);
    let previous = from;
    for (let frame = 1; frame <= 96; frame += 1) {
      sample(1 + frame / 60, 1, 5, false);
      const bearing = sightBearing(root);
      expect(bearing).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(bearing - previous).toBeLessThan(2 * DEGREE);
      previous = bearing;
    }
    sample(1 + SURVEY_MOTION.settleSeconds + 0.01, 1, 5, false);
    expect(sightBearing(root)).toBeCloseTo(to, 10);
  });

  it('snaps when time runs backwards', () => {
    const { root, sample } = makeFrame();
    sample(10, 0, 5, false);
    sample(4, 3, 5, false);
    expect(sightBearing(root)).toBeCloseTo(sampleStationBearing(3, 5) ?? Number.NaN, 10);
  });

  it('is perfectly still in reduced mode, whatever the time or history', () => {
    const { root, sample } = makeFrame();
    sample(0, 1, 5, true);
    const still = snapshot(root);
    for (const seconds of [0.4, 3.7, 1e6]) {
      sample(seconds, 1, 5, true);
      expect(snapshot(root)).toBe(still);
    }
    sample(1e6 + 1, 4, 5, false);
    expect(snapshot(root)).not.toBe(still);
    sample(1e6 + 1.2, 1, 5, true);
    expect(snapshot(root)).toBe(still);
  });

  it('is deterministic per seed and varies between seeds', () => {
    const [first, twin, other] = [makeFrame(11), makeFrame(11), makeFrame(12)];
    for (const frame of [first, twin, other]) frame.sample(5, 2, 4, false);
    expect(snapshot(twin.root)).toBe(snapshot(first.root));
    expect(snapshot(other.root)).not.toBe(snapshot(first.root));
  });

  it('keeps finite poses for invalid input', () => {
    const { root, sample } = makeFrame(Number.NaN);
    sample(2, 0, 3, false);
    sample(Number.NaN, 1, 3, false);
    sample(Number.POSITIVE_INFINITY, Number.NaN, Number.NaN, false);
    root.updateMatrixWorld(true);
    for (const mesh of meshesOf(root)) {
      expect(mesh.matrixWorld.toArray().every(Number.isFinite)).toBe(true);
    }
  });
});

describe('rendering budget', () => {
  it('stays within the draw and triangle budgets at its busiest', () => {
    const { root, sample } = makeFrame();
    sample(0, MAX_STATIONS - 1, MAX_STATIONS, false);
    const meshes = visibleMeshesOf(root);
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.geometry.groups.length === 0 || !Array.isArray(mesh.material)).toBe(true);
    }
    expect(meshes).toHaveLength(13);
    expect(meshes.length).toBeLessThanOrEqual(DRAW_BUDGET);
    expect(meshes.reduce((sum, mesh) => sum + triangleCount(mesh), 0)).toBeLessThan(24_000);
    expect(materialsOf(root)).toHaveLength(5);
  });

  it('adds no light and never intercepts picking', () => {
    const { root, sample } = makeFrame();
    sample(0, 0, 5, true);
    root.updateMatrixWorld(true);
    root.traverse((object) => expect(object).not.toBeInstanceOf(THREE.Light));
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(), inspectionCamera());
    expect(raycaster.intersectObject(root, true)).toHaveLength(0);
  });

  it('draws solid brass first, then depth-tested transparent layers in order', () => {
    const { root } = makeFrame();
    for (const material of materialsOf(root)) {
      expect(material.depthTest).toBe(true);
      expect(material.blending).toBe(THREE.NormalBlending);
      expect(material.side).toBe(THREE.FrontSide);
      expect(material.depthWrite).toBe(!material.transparent);
      expect(material.transparent).toBe(material.name !== 'survey-brass');
    }
    const orders = [
      'survey-scan',
      'survey-orbital-ticks',
      'survey-limb-marks',
      'survey-tally',
      'survey-lens',
    ].map((name) => findObject(root, name).renderOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
    expect(new Set(orders).size).toBe(orders.length);
  });

  it('declares in each shader exactly the uniforms it supplies', () => {
    for (const material of materialsOf(makeFrame().root)) {
      const source = `${material.vertexShader}\n${material.fragmentShader}`;
      const declared = [...source.matchAll(/uniform\s+\w+\s+(\w+)\s*;/g)].map((match) => match[1]);
      expect([...new Set(declared)].sort()).toEqual(Object.keys(material.uniforms).sort());
    }
  });

  it('uploads nothing and creates nothing while the selection is stable', () => {
    const { root, sample } = makeFrame();
    sample(0, 2, 5, false);
    const instancedMeshes = meshesOf(root).filter((mesh) => mesh instanceof THREE.InstancedMesh);
    const versions = instancedMeshes.map((mesh) => mesh.instanceMatrix.version);
    const geometries = meshesOf(root).map((mesh) => mesh.geometry);
    for (let frame = 1; frame <= 600; frame += 1) sample(frame / 60, 2, 5, false);
    expect(instancedMeshes.map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
    meshesOf(root).forEach((mesh, index) => expect(mesh.geometry).toBe(geometries[index]));
  });
});

describe('disposal', () => {
  it('frees each geometry, material and instance buffer exactly once', () => {
    const frame = makeSurveyFrame(3);
    const meshes = meshesOf(frame.root);
    const spies = [...new Set(meshes.map((mesh) => mesh.geometry))].map((geometry) =>
      vi.spyOn(geometry, 'dispose'),
    );
    const materialSpies = materialsOf(frame.root).map((material) => vi.spyOn(material, 'dispose'));
    const instanceSpies = meshes
      .filter((mesh) => mesh instanceof THREE.InstancedMesh)
      .map((mesh) => vi.spyOn(mesh, 'dispose'));
    expect(instanceSpies.length).toBeGreaterThan(0);

    frame.dispose();
    frame.dispose();

    for (const spy of [...spies, ...materialSpies, ...instanceSpies]) {
      expect(spy).toHaveBeenCalledTimes(1);
    }
  });

  it('detaches from the scene without touching its neighbours', () => {
    const scene = new THREE.Scene();
    const planet = new THREE.Object3D();
    const frame = makeSurveyFrame(3);
    scene.add(planet, frame.root);
    frame.dispose();
    expect(scene.children).toEqual([planet]);
    expect(frame.root.children).toHaveLength(0);
  });

  it('ignores samples after disposal and leaves other frames alive', () => {
    const frame = makeSurveyFrame(3);
    const survivor = makeFrame(3);
    frame.dispose();
    expect(() => frame.sample(1, 0, 5, false)).not.toThrow();
    survivor.sample(1, 0, 5, false);
    expect(visibleMeshesOf(survivor.root)).toHaveLength(13);
  });
});
