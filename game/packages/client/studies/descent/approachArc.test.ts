/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import {
  APPROACH_GATE_PROGRESS,
  TOUCHDOWN_RADIUS,
  approachArc,
  type ApproachArc,
} from './approachArc';

type GuideMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const GATE_NAMES = ['approach-gate-1', 'approach-gate-2', 'approach-gate-3'];
const THREAT_NAMES = ['approach-threat-1', 'approach-threat-2', 'approach-threat-3'];
const SEEDS = [0, 1, 7, 42, 1337, -12, 0.25, 987654321];

function part(arc: ApproachArc, name: string): GuideMesh {
  const object = arc.group.getObjectByName(name);
  if (!(object instanceof THREE.Mesh)) throw new Error(`Missing mesh ${name}`);
  if (!(object.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error(`Mesh ${name} has no single PBR material`);
  }
  return object as GuideMesh;
}

function parts(arc: ApproachArc, names: readonly string[]): GuideMesh[] {
  return names.map((name) => part(arc, name));
}

function allParts(arc: ApproachArc): GuideMesh[] {
  return parts(arc, arc.group.children.map((child) => child.name));
}

function dotsOf(arc: ApproachArc): THREE.InstancedMesh {
  const object = arc.group.getObjectByName('approach-dots');
  if (!(object instanceof THREE.InstancedMesh)) throw new Error('Missing dots');
  return object;
}

function dotScales(arc: ApproachArc): number[] {
  const dots = dotsOf(arc);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  return Array.from({ length: dots.count }, (_, index) => {
    dots.getMatrixAt(index, matrix);
    return scale.setFromMatrixScale(matrix).x;
  });
}

function dotPositions(arc: ApproachArc): THREE.Vector3[] {
  const dots = dotsOf(arc);
  const matrix = new THREE.Matrix4();
  return Array.from({ length: dots.count }, (_, index) => {
    dots.getMatrixAt(index, matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  });
}

function opacities(arc: ApproachArc): number[] {
  return parts(arc, THREAT_NAMES).map((mesh) => mesh.material.opacity);
}

/** Everything a tick may change, as plain numbers. */
function snapshot(arc: ApproachArc): number[] {
  const values: number[] = [];
  for (const mesh of allParts(arc)) {
    const { position, quaternion, scale, material } = mesh;
    values.push(position.x, position.y, position.z);
    values.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    values.push(scale.x, scale.y, scale.z);
    values.push(mesh.visible ? 1 : 0, material.opacity, material.emissiveIntensity);
  }
  values.push(...Array.from(dotsOf(arc).instanceMatrix.array));
  return values;
}

/** Vertices of a mesh in the local space of the guide's group. */
function verticesInGroup(arc: ApproachArc, mesh: THREE.Mesh): THREE.Vector3[] {
  arc.group.updateMatrixWorld(true);
  const position = mesh.geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, index) =>
    new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld),
  );
}

/** Positive for closed solids whose faces are wound outwards. */
function signedVolume(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const vertex = (i: number): number => (index ? index.getX(i) : i);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let volume = 0;
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(position, vertex(i));
    b.fromBufferAttribute(position, vertex(i + 1));
    c.fromBufferAttribute(position, vertex(i + 2));
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

describe('corridor path', () => {
  const arc = approachArc(7);

  it('runs from the requested entry to the origin', () => {
    expect(arc.sample(0, new THREE.Vector3()).toArray()).toEqual([-3.9, 5.6, -1.7]);
    expect(arc.sample(1, new THREE.Vector3()).toArray()).toEqual([0, 0, 0]);
  });

  it('writes into the given vector and returns it', () => {
    const out = new THREE.Vector3(9, 9, 9);
    expect(arc.sample(0.5, out)).toBe(out);
    expect(out.x).not.toBe(9);
  });

  it('is quadratic: second differences are constant', () => {
    const step = 0.1;
    const second = (t: number): THREE.Vector3 =>
      arc
        .sample(t - step, new THREE.Vector3())
        .addScaledVector(arc.sample(t, new THREE.Vector3()), -2)
        .add(arc.sample(t + step, new THREE.Vector3()));
    const reference = second(0.1);
    for (const t of [0.3, 0.5, 0.7, 0.9]) {
      expect(second(t).distanceTo(reference)).toBeLessThan(1e-9);
    }
  });

  it('arrives vertically', () => {
    const near = arc.sample(0.9999, new THREE.Vector3());
    expect(near.y).toBeGreaterThan(0);
    expect(Math.hypot(near.x, near.z) / near.y).toBeLessThan(1e-3);
  });

  it('descends and closes in without ever climbing', () => {
    const previous = arc.sample(0, new THREE.Vector3());
    const current = new THREE.Vector3();
    for (let i = 1; i <= 200; i += 1) {
      arc.sample(i / 200, current);
      expect(current.y).toBeLessThan(previous.y);
      expect(Math.hypot(current.x, current.z)).toBeLessThan(Math.hypot(previous.x, previous.z));
      previous.copy(current);
    }
  });

  it('clamps its parameter and never reads bad data as a landing', () => {
    expect(arc.sample(-4, new THREE.Vector3()).toArray()).toEqual([-3.9, 5.6, -1.7]);
    expect(arc.sample(12, new THREE.Vector3()).toArray()).toEqual([0, 0, 0]);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      expect(arc.sample(bad, new THREE.Vector3()).toArray()).toEqual([-3.9, 5.6, -1.7]);
    }
  });
});

describe('scene content', () => {
  it('stays within ten single-pass PBR draws', () => {
    const arc = approachArc(7);
    arc.tick(2, 0.5, 1, false);
    let drawables = 0;
    arc.group.traverse((object) => {
      if (object === arc.group) return;
      expect(object instanceof THREE.Mesh).toBe(true);
      drawables += 1;
    });
    expect(drawables).toBeLessThanOrEqual(10);

    for (const mesh of allParts(arc)) {
      const { material } = mesh;
      // three renders transparent double-sided materials twice.
      expect(material.transparent && material.side === THREE.DoubleSide).toBe(false);
      expect(material.map).toBeNull();
      expect(material.emissiveMap).toBeNull();
      expect(material.normalMap).toBeNull();
      expect(material.blending).toBe(THREE.NormalBlending);
      expect(mesh.castShadow).toBe(false);
    }
  });

  it('uses closed, outward-facing solids with finite data and a bounded size', () => {
    for (const seed of SEEDS) {
      const arc = approachArc(seed);
      const geometries = new Set(allParts(arc).map((mesh) => mesh.geometry));
      let vertices = 0;
      let worstNormal = 0;
      for (const geometry of geometries) {
        const position = geometry.getAttribute('position');
        const normal = geometry.getAttribute('normal');
        vertices += position.count;
        expect(normal.count).toBe(position.count);
        expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
        expect(Array.from(normal.array).every(Number.isFinite)).toBe(true);
        for (let i = 0; i < normal.count; i += 1) {
          const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
          worstNormal = Math.max(worstNormal, Math.abs(length - 1));
        }
        expect(signedVolume(geometry)).toBeGreaterThan(0);
      }
      expect(worstNormal).toBeLessThan(1e-4);
      expect(vertices).toBeLessThan(20000);
      arc.dispose();
    }
  });

  it('keeps the touchdown footprint clear inside an open crosshair', () => {
    const arc = approachArc(3);
    const entry = arc.sample(0, new THREE.Vector3());
    const heading = Math.atan2(entry.z, entry.x);
    const quarter = Math.PI / 2;
    let inner = Infinity;
    let outer = 0;
    let inGap = 0;
    for (const vertex of verticesInGroup(arc, part(arc, 'approach-crosshair'))) {
      expect(vertex.y >= 0 && vertex.y < 0.1).toBe(true);
      const radius = Math.hypot(vertex.x, vertex.z);
      inner = Math.min(inner, radius);
      outer = Math.max(outer, radius);
      const angle = Math.atan2(vertex.z, vertex.x) - heading;
      const fromAxis = Math.abs(angle - Math.round(angle / quarter) * quarter);
      // Between each tick and the neighbouring arcs, the ring stays open.
      if (fromAxis > 0.04 && fromAxis < 0.2) inGap += 1;
    }
    expect(inner).toBeGreaterThanOrEqual(TOUCHDOWN_RADIUS);
    expect(inner).toBeLessThan(TOUCHDOWN_RADIUS + 0.05);
    expect(outer).toBeLessThan(1.7);
    expect(inGap).toBe(0);
  });

  it('spreads the dots along the corridor, closer together near the ground', () => {
    const arc = approachArc(3);
    const positions = dotPositions(arc);
    const gaps = positions.slice(1).map((position, index) => {
      const previous = positions[index];
      if (!previous) throw new Error('Missing dot');
      return position.distanceTo(previous);
    });
    expect(positions.length).toBeGreaterThan(20);
    expect(Math.min(...gaps)).toBeGreaterThan(0.13);
    expect(gaps[0] ?? 0).toBeGreaterThan((gaps[gaps.length - 1] ?? Infinity) * 1.3);
  });

  it('centres each gate on the corridor and lets the marker through', () => {
    const arc = approachArc(3);
    const radii = (geometry: THREE.BufferGeometry): number[] => {
      const position = geometry.getAttribute('position');
      return Array.from({ length: position.count }, (_, i) =>
        Math.hypot(position.getX(i), position.getY(i)),
      );
    };
    const markerRadius = Math.max(...radii(part(arc, 'approach-marker').geometry));
    parts(arc, GATE_NAMES).forEach((gate, index) => {
      const expected = arc.sample(APPROACH_GATE_PROGRESS[index] ?? Number.NaN, new THREE.Vector3());
      expect(gate.position.distanceTo(expected)).toBeLessThan(1e-6);
      const opening = Math.min(...radii(gate.geometry)) * gate.scale.x;
      expect(opening).toBeGreaterThan(markerRadius * 1.2);
    });
  });

  it('stands threat cones above ground and outside the corridor for every seed', () => {
    const path = approachArc(0);
    const samples = Array.from({ length: 41 }, (_, i) => path.sample(i / 40, new THREE.Vector3()));
    for (const seed of SEEDS) {
      const arc = approachArc(seed);
      for (const cone of parts(arc, THREAT_NAMES)) {
        let lowest = Infinity;
        let nearest = Infinity;
        for (const vertex of verticesInGroup(arc, cone)) {
          lowest = Math.min(lowest, vertex.y);
          for (const point of samples) nearest = Math.min(nearest, vertex.distanceTo(point));
        }
        expect(lowest).toBeGreaterThanOrEqual(0);
        expect(nearest).toBeGreaterThan(0.6);
      }
    }
  });

  it('does not intercept picking', () => {
    const arc = approachArc(3);
    arc.tick(1, 0.5, 1, false);
    arc.group.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    for (const position of dotPositions(arc)) {
      raycaster.set(position.setY(10), down);
      expect(raycaster.intersectObject(arc.group, true)).toHaveLength(0);
    }
  });
});

describe('seeding', () => {
  it('reproduces the same guide for the same seed', () => {
    const first = approachArc(42);
    const second = approachArc(42);
    first.tick(3.3, 0.6, 0.8, false);
    second.tick(3.3, 0.6, 0.8, false);
    expect(snapshot(first)).toEqual(snapshot(second));
    const colors = (arc: ApproachArc): number[] =>
      Array.from(part(arc, 'approach-housing').geometry.getAttribute('color').array);
    expect(colors(first)).toEqual(colors(second));
    expect(colors(first)).not.toEqual(colors(approachArc(43)));
  });

  it('varies threats but never the operational geometry', () => {
    const first = approachArc(1);
    const second = approachArc(2);
    const positions = (arc: ApproachArc, names: readonly string[]): number[] =>
      parts(arc, names).flatMap((mesh) => mesh.position.toArray());
    const dots = (arc: ApproachArc): number[] =>
      dotPositions(arc).flatMap((position) => position.toArray());
    expect(positions(first, THREAT_NAMES)).not.toEqual(positions(second, THREAT_NAMES));
    expect(positions(first, GATE_NAMES)).toEqual(positions(second, GATE_NAMES));
    expect(dots(first)).toEqual(dots(second));
  });

  it('accepts unusable seeds', () => {
    for (const seed of [Number.NaN, Infinity, -Infinity, 1e300]) {
      const arc = approachArc(seed);
      arc.tick(1, 0.5, 1, false);
      expect(snapshot(arc).every(Number.isFinite)).toBe(true);
    }
  });
});

describe('approach sequence', () => {
  it('slides the marker with the sampled position, facing the direction of travel', () => {
    const arc = approachArc(7);
    const marker = part(arc, 'approach-marker');
    const expected = new THREE.Vector3();
    const before = new THREE.Vector3();
    const travel = new THREE.Vector3();
    const facing = new THREE.Vector3();
    for (const progress of [0, 0.1, 0.24, 0.4, 0.54, 0.7, 0.8, 0.95, 1]) {
      arc.tick(progress * 20, progress, 0.4, false);
      arc.sample(progress, expected);
      expect(marker.position.distanceTo(expected)).toBeLessThan(1e-9);
      arc.sample(Math.max(0, progress - 1e-4), before);
      arc.sample(Math.min(1, progress + 1e-4), travel).sub(before).normalize();
      facing.set(0, 0, 1).applyQuaternion(marker.quaternion);
      expect(facing.dot(travel)).toBeGreaterThan(0.9999);
    }
  });

  it('keeps the marker above ground at touchdown', () => {
    const arc = approachArc(7);
    arc.tick(5, 1, 0, false);
    const heights = verticesInGroup(arc, part(arc, 'approach-marker')).map((vertex) => vertex.y);
    expect(Math.min(...heights)).toBeGreaterThan(0);
  });

  it('turns each latch once, in order, by the time the marker arrives', () => {
    const arc = approachArc(7);
    const gates = parts(arc, GATE_NAMES);
    arc.tick(0, 0, 0, false);
    const closed = gates.map((gate) => gate.quaternion.clone());
    const stages: readonly (readonly [number, readonly number[]])[] = [
      [0, [0, 0, 0]],
      [0.18, [0, 0, 0]],
      [0.24, [1, 0, 0]],
      [0.48, [1, 0, 0]],
      [0.54, [1, 1, 0]],
      [0.74, [1, 1, 0]],
      [0.8, [1, 1, 1]],
      [1, [1, 1, 1]],
    ];
    for (const [progress, open] of stages) {
      arc.tick(progress * 12, progress, 0, false);
      gates.forEach((gate, index) => {
        const rest = closed[index];
        if (!rest) throw new Error('Missing gate');
        expect(gate.quaternion.angleTo(rest)).toBeCloseTo(((open[index] ?? 0) * Math.PI) / 4, 5);
      });
    }
  });

  it('makes the next gate the brightest and quiets the cleared ones', () => {
    const arc = approachArc(7);
    const brightness = (progress: number): number[] => {
      arc.tick(1, progress, 0, false);
      return parts(arc, GATE_NAMES).map((gate) => gate.material.emissiveIntensity);
    };
    [0.2, 0.5, 0.77].forEach((progress, next) => {
      const levels = brightness(progress);
      expect(levels.indexOf(Math.max(...levels))).toBe(next);
    });
    expect(Math.max(...brightness(1))).toBeLessThan(0.3);
  });

  it('shrinks the dots behind the marker and lights the crosshair on arrival', () => {
    const arc = approachArc(7);
    const crosshair = part(arc, 'approach-crosshair').material;
    arc.tick(0, 0, 0, true);
    expect(dotScales(arc).every((scale) => Math.abs(scale - 1) < 1e-5)).toBe(true);
    const idle = crosshair.emissiveIntensity;

    arc.tick(0, 0.54, 0, true);
    const height = arc.sample(0.54, new THREE.Vector3()).y;
    const scales = dotScales(arc);
    dotPositions(arc).forEach((position, index) => {
      const scale = scales[index] ?? Number.NaN;
      if (position.y > height) expect(scale).toBeLessThan(0.7);
      else expect(scale).toBeCloseTo(1, 4);
    });

    arc.tick(0, 1, 0, true);
    expect(dotScales(arc).every((scale) => scale < 0.6)).toBe(true);
    expect(crosshair.emissiveIntensity).toBeGreaterThan(idle * 1.5);
  });

  it('sends a ripple towards the ground, only ahead of the marker', () => {
    const arc = approachArc(7);
    const largest = (seconds: number): { index: number; scale: number } => {
      arc.tick(seconds, 0, 0, false);
      const scales = dotScales(arc);
      const scale = Math.max(...scales);
      return { index: scales.indexOf(scale), scale };
    };
    const early = largest(1);
    const late = largest(3);
    expect(early.scale).toBeGreaterThan(1.05);
    expect(late.index).toBeGreaterThan(early.index);
    arc.tick(1, 1, 0, false);
    expect(Math.max(...dotScales(arc))).toBeLessThan(0.6);
  });
});

describe('threat cones', () => {
  it('are hidden at rest and without danger', () => {
    const arc = approachArc(7);
    const cones = parts(arc, THREAT_NAMES);
    expect(cones.some((cone) => cone.visible)).toBe(false);
    for (const [progress, danger] of [[0, 1], [1, 1], [0.5, 0]] as const) {
      arc.tick(2, progress, danger, false);
      expect(cones.some((cone) => cone.visible)).toBe(false);
      expect(Math.max(...opacities(arc))).toBeLessThan(1e-9);
    }
    arc.tick(2, 0.5, 1, false);
    expect(cones.every((cone) => cone.visible)).toBe(true);
  });

  it('grow with danger and fade progressively before touchdown', () => {
    const arc = approachArc(7);
    const strength = (progress: number, danger: number): number => {
      arc.tick(2, progress, danger, false);
      return opacities(arc).reduce((sum, value) => sum + value, 0);
    };
    expect(strength(0.5, 0.3)).toBeLessThan(strength(0.5, 0.6));
    expect(strength(0.5, 0.6)).toBeLessThan(strength(0.5, 1));
    expect(strength(0.95, 1)).toBeLessThan(strength(0.85, 1));
    expect(strength(0.99, 1)).toBeLessThan(strength(0.95, 1));
  });

  it('blip unevenly, slowly, and not in lockstep', () => {
    const step = 0.02;
    const level = 0.47; // Between the floor and the lowest possible peak.
    for (const seed of SEEDS) {
      const arc = approachArc(seed);
      const onsets: number[][] = [[], [], []];
      arc.tick(0, 0.5, 1, false);
      let previous = opacities(arc);
      for (let i = 1; i <= 1500; i += 1) {
        arc.tick(i * step, 0.5, 1, false);
        const current = opacities(arc);
        current.forEach((value, cone) => {
          if (value > level && (previous[cone] ?? 1) <= level) onsets[cone]?.push(i * step);
        });
        previous = current;
      }
      for (const times of onsets) {
        const gaps = times.slice(1).map((time, index) => time - (times[index] ?? 0));
        expect(gaps.length).toBeGreaterThan(5);
        expect(Math.min(...gaps)).toBeGreaterThan(0.9);
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.1);
      }
      expect(onsets[0]).not.toEqual(onsets[1]);
      expect(onsets[1]).not.toEqual(onsets[2]);
    }
  });
});

describe('frame stability', () => {
  it('depends on the inputs, not on the frames that led to them', () => {
    const smooth = approachArc(11);
    const jump = approachArc(11);
    for (let frame = 0; frame <= 960; frame += 1) {
      smooth.tick(frame / 240, frame / 960, 0.7, false);
    }
    smooth.tick(2.5, 0.63, 0.7, false);
    jump.tick(2.5, 0.63, 0.7, false);
    expect(snapshot(smooth)).toEqual(snapshot(jump));
  });

  it('moves in small steps at a high refresh rate', () => {
    const arc = approachArc(11);
    arc.tick(0, 0.5, 1, false);
    let previous = snapshot(arc);
    let largest = 0;
    for (let frame = 1; frame <= 240 * 9; frame += 1) {
      arc.tick(frame / 240, 0.5, 1, false);
      const current = snapshot(arc);
      for (let i = 0; i < current.length; i += 1) {
        largest = Math.max(largest, Math.abs((current[i] ?? 0) - (previous[i] ?? 0)));
      }
      previous = current;
    }
    expect(largest).toBeGreaterThan(0);
    expect(largest).toBeLessThan(0.05);
  });

  it('creates every resource once and reuses it', () => {
    const arc = approachArc(11);
    const resources = (): unknown[] => [
      ...arc.group.children,
      ...allParts(arc).flatMap((mesh) => [mesh.geometry, mesh.material]),
      dotsOf(arc).instanceMatrix,
      dotsOf(arc).instanceMatrix.array,
    ];
    const versions = (): number[] => allParts(arc).map((mesh) => mesh.material.version);
    const before = resources();
    const versionsBefore = versions();
    for (let frame = 0; frame < 600; frame += 1) {
      arc.tick(frame / 60, frame / 600, (frame % 100) / 100, frame % 200 > 100);
    }
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, index) => resource === before[index])).toBe(true);
    // Materials never ask three to re-examine their shader program.
    expect(versions()).toEqual(versionsBefore);
  });

  it('skips the instance upload when nothing moved', () => {
    const arc = approachArc(11);
    arc.tick(1, 0.4, 0.5, true);
    const { version } = dotsOf(arc).instanceMatrix;
    arc.tick(2, 0.4, 0.9, true);
    expect(dotsOf(arc).instanceMatrix.version).toBe(version);
    arc.tick(3, 0.6, 0.9, true);
    expect(dotsOf(arc).instanceMatrix.version).toBeGreaterThan(version);
  });

  it('keeps emitted light restrained and opacity valid', () => {
    const arc = approachArc(11);
    let brightest = 0;
    for (let i = 0; i <= 400; i += 1) {
      arc.tick(i * 0.05, i / 400, 1, false);
      for (const { material } of allParts(arc)) {
        const { r, g, b } = material.emissive;
        brightest = Math.max(brightest, Math.max(r, g, b) * material.emissiveIntensity);
        expect(material.opacity >= 0 && material.opacity <= 1).toBe(true);
      }
    }
    expect(brightest).toBeLessThan(0.6);
  });
});

describe('invalid inputs', () => {
  it('holds the last valid state when a value is not finite', () => {
    const arc = approachArc(5);
    arc.tick(4.2, 0.5, 0.7, false);
    const held = snapshot(arc);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      arc.tick(bad, bad, bad, false);
      expect(snapshot(arc)).toEqual(held);
    }
  });

  it('clamps progress and danger', () => {
    const arc = approachArc(5);
    arc.tick(1, 1, 1, false);
    const landed = snapshot(arc);
    arc.tick(1, 6, 9, false);
    expect(snapshot(arc)).toEqual(landed);
    arc.tick(1, 0, 0, false);
    const entry = snapshot(arc);
    arc.tick(1, -6, -9, false);
    expect(snapshot(arc)).toEqual(entry);
    arc.tick(1, 0.5, 1, false);
    const exposed = snapshot(arc);
    arc.tick(1, 0.5, 9, false);
    expect(snapshot(arc)).toEqual(exposed);
  });

  it('stays finite with negative or enormous clocks', () => {
    const arc = approachArc(5);
    for (const seconds of [-1, -1e6, 1e9, Number.MAX_VALUE, -Number.MAX_VALUE]) {
      arc.tick(seconds, 0.5, 1, false);
      expect(snapshot(arc).every(Number.isFinite)).toBe(true);
    }
  });
});

describe('reduced motion', () => {
  it('does not change with time', () => {
    const arc = approachArc(9);
    arc.tick(0, 0.45, 0.8, true);
    const still = snapshot(arc);
    for (const seconds of [0.016, 0.5, 1.7, 12, 3600]) {
      arc.tick(seconds, 0.45, 0.8, true);
      expect(snapshot(arc)).toEqual(still);
    }
  });

  it('still reports progress and danger', () => {
    const arc = approachArc(9);
    arc.tick(0, 0.45, 0.2, true);
    const mild = opacities(arc);
    arc.tick(0, 0.7, 0.9, true);
    opacities(arc).forEach((value, index) => expect(value).toBeGreaterThan(mild[index] ?? 1));
    const expected = arc.sample(0.7, new THREE.Vector3());
    expect(part(arc, 'approach-marker').position.distanceTo(expected)).toBeLessThan(1e-9);
  });

  it('switches latches without an intermediate angle', () => {
    const arc = approachArc(9);
    const gate = part(arc, 'approach-gate-1');
    arc.tick(0, 0, 0, true);
    const closed = gate.quaternion.clone();
    arc.tick(0, 0.23, 0, true);
    expect(gate.quaternion.angleTo(closed)).toBeCloseTo(0, 5);
    arc.tick(0, 0.24, 0, true);
    expect(gate.quaternion.angleTo(closed)).toBeCloseTo(Math.PI / 4, 5);
  });
});

describe('disposal', () => {
  it('releases each owned resource exactly once', () => {
    const arc = approachArc(5);
    const meshes = allParts(arc);
    const geometries = [...new Set(meshes.map((mesh) => mesh.geometry))];
    const materials = [...new Set(meshes.map((mesh) => mesh.material))];
    const spies = [
      ...geometries.map((geometry) => vi.spyOn(geometry, 'dispose')),
      ...materials.map((material) => vi.spyOn(material, 'dispose')),
      vi.spyOn(dotsOf(arc), 'dispose'),
    ];
    arc.dispose();
    arc.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(arc.group.children).toHaveLength(0);
  });

  it('leaves the parent, other guides and foreign children alone', () => {
    const parent = new THREE.Group();
    const arc = approachArc(5);
    const other = approachArc(5);
    parent.add(arc.group, other.group);
    const craft = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    arc.group.add(craft);
    const otherParts = allParts(other);
    const spies = [
      vi.spyOn(craft.geometry, 'dispose'),
      vi.spyOn(craft.material, 'dispose'),
      ...otherParts.map((mesh) => vi.spyOn(mesh.geometry, 'dispose')),
      ...otherParts.map((mesh) => vi.spyOn(mesh.material, 'dispose')),
    ];
    arc.dispose();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(arc.group.parent === parent).toBe(true);
    expect(arc.group.children).toHaveLength(1);
    expect(arc.group.children[0] === craft).toBe(true);
    expect(other.group.children).toHaveLength(otherParts.length);
  });

  it('ignores later ticks and keeps sampling', () => {
    const arc = approachArc(5);
    const marker = part(arc, 'approach-marker');
    arc.tick(1, 0.3, 0.5, false);
    const position = marker.position.clone();
    arc.dispose();
    expect(() => arc.tick(2, 0.9, 1, false)).not.toThrow();
    expect(marker.position.equals(position)).toBe(true);
    expect(arc.sample(1, new THREE.Vector3()).toArray()).toEqual([0, 0, 0]);
  });
});
