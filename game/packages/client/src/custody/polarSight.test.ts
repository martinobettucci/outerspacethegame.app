/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { polarSight } from './polarSight';

type Sight = ReturnType<typeof polarSight>;

const CLEAR = 1.42;
const OUTER = 1.65;
const FRAME = 1 / 60;

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) found.push(node);
  });
  return found;
}

function meshNamed(sight: Sight, name: string): THREE.Mesh {
  const mesh = meshesOf(sight.root).find((candidate) => candidate.name === name);
  if (!mesh) throw new Error(`missing mesh ${name}`);
  return mesh;
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/** World-space vertices of a mesh, transforms up to date. */
function worldVertices(mesh: THREE.Mesh): THREE.Vector3[] {
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
  );
}

type Triangle = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];

function worldTriangles(mesh: THREE.Mesh): Triangle[] {
  const vertices = worldVertices(mesh);
  const index = mesh.geometry.getIndex();
  if (!index) throw new Error(`${mesh.name} must be indexed`);
  const vertex = (i: number): THREE.Vector3 => {
    const found = vertices[index.getX(i)];
    if (!found) throw new Error(`${mesh.name} has an index out of range`);
    return found;
  };
  const triangles: Triangle[] = [];
  for (let i = 0; i < index.count; i += 3) {
    triangles.push([vertex(i), vertex(i + 1), vertex(i + 2)]);
  }
  return triangles;
}

/** Twice the signed area of (a, b, origin-relative c) in the XY plane. */
function turn(a: THREE.Vector3, b: THREE.Vector3, cx: number, cy: number): number {
  return (b.x - a.x) * (cy - a.y) - (b.y - a.y) * (cx - a.x);
}

function edgeDistance(a: THREE.Vector3, b: THREE.Vector3): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const along = lengthSquared === 0 ? 0 : -(a.x * dx + a.y * dy) / lengthSquared;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(a.x + t * dx, a.y + t * dy);
}

/** Distance from the axis to the closest point of the whole triangle, not only its vertices. */
function axisDistance([a, b, c]: Triangle): number {
  const sides = [turn(a, b, 0, 0), turn(b, c, 0, 0), turn(c, a, 0, 0)];
  if (sides.every((side) => side >= 0) || sides.every((side) => side <= 0)) return 0;
  return Math.min(edgeDistance(a, b), edgeDistance(b, c), edgeDistance(c, a));
}

function extent(sight: Sight): { nearest: number; farthest: number; depth: number } {
  let nearest = Infinity;
  let farthest = 0;
  let depth = 0;
  for (const mesh of meshesOf(sight.root)) {
    for (const triangle of worldTriangles(mesh)) {
      nearest = Math.min(nearest, axisDistance(triangle));
      for (const vertex of triangle) {
        farthest = Math.max(farthest, Math.hypot(vertex.x, vertex.y));
        depth = Math.max(depth, Math.abs(vertex.z));
      }
    }
  }
  return { nearest, farthest, depth };
}

function clockwiseHeading(x: number, y: number): number {
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

function separation(a: number, b: number): number {
  const difference = Math.abs(a - b) % 360;
  return Math.min(difference, 360 - difference);
}

/** Heading of the amber pointer as drawn, in degrees clockwise from +Y. */
function shownHeading(sight: Sight): number {
  const centre = new THREE.Vector3();
  for (const vertex of worldVertices(meshNamed(sight, 'polar-sight-pointer'))) centre.add(vertex);
  return clockwiseHeading(centre.x, centre.y);
}

/** Heading of each engraved stroke; strokes are quads of four consecutive vertices. */
function strokeHeadings(mesh: THREE.Mesh): number[] {
  const vertices = worldVertices(mesh);
  const headings: number[] = [];
  for (let i = 0; i < vertices.length; i += 4) {
    const centre = new THREE.Vector3();
    for (const vertex of vertices.slice(i, i + 4)) centre.add(vertex);
    headings.push(clockwiseHeading(centre.x, centre.y));
  }
  return headings;
}

function advance(sight: Sight, frames: number, tilt: number, seconds = FRAME): void {
  for (let i = 0; i < frames; i += 1) sight.tick(seconds, tilt, false);
}

describe('polarSight construction', () => {
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects radius %s', (radius) => {
    expect(() => polarSight(radius)).toThrow(RangeError);
  });

  it('stays within five single-pass draw calls', () => {
    const sight = polarSight(1);
    const meshes = meshesOf(sight.root);
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.length).toBeLessThanOrEqual(5);
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.geometry.groups).toHaveLength(0);
      for (const material of materialsOf(mesh)) {
        expect(material.side).toBe(THREE.FrontSide);
        expect(material.transparent).toBe(true);
        expect(material.depthWrite).toBe(false);
      }
    }
    sight.dispose();
  });

  it('gives every coplanar layer its own draw order', () => {
    const sight = polarSight(1);
    const orders = meshesOf(sight.root).map((mesh) => mesh.renderOrder);
    expect(new Set(orders).size).toBe(orders.length);
    sight.dispose();
  });

  it('faces a camera on +Z with every triangle', () => {
    const sight = polarSight(2);
    for (const mesh of meshesOf(sight.root)) {
      for (const [a, b, c] of worldTriangles(mesh)) {
        expect(turn(a, b, c.x, c.y)).toBeGreaterThan(0);
      }
    }
    sight.dispose();
  });

  it('lets picking rays through', () => {
    const sight = polarSight(1);
    sight.root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.5, 6), new THREE.Vector3(0, 0, -1));
    expect(ray.intersectObject(sight.root, true)).toHaveLength(0);
    sight.dispose();
  });
});

describe('polarSight bounds', () => {
  it.each([0.01, 1, 6371])('keeps the aperture clear during hot updates at radius %s', (radius) => {
    const sight = polarSight(radius);
    const commands = [0, 0.1, 47.3, 180, 359.9, -725, 12];
    for (const [i, tilt] of commands.entries()) {
      sight.tick(FRAME, tilt, i % 3 === 2);
      const { nearest, farthest, depth } = extent(sight);
      expect(nearest).toBeGreaterThanOrEqual(CLEAR * radius);
      expect(farthest).toBeLessThanOrEqual(OUTER * radius);
      expect(farthest).toBeGreaterThan(1.645 * radius);
      expect(depth / radius).toBeCloseTo(0, 9);
    }
    sight.dispose();
  });

  it('spans 375 px from the specified viewpoint', () => {
    const radius = 3;
    const viewport = 375;
    const sight = polarSight(radius);
    const fov = 2 * Math.atan(OUTER / 6) * (180 / Math.PI);
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    camera.position.set(0, 0, 6 * radius);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);

    let reach = 0;
    for (const vertex of worldVertices(meshNamed(sight, 'polar-sight-glass'))) {
      vertex.project(camera);
      reach = Math.max(reach, Math.hypot(vertex.x, vertex.y));
    }
    const diameter = reach * viewport;
    expect(diameter).toBeGreaterThan(374);
    expect(diameter).toBeLessThanOrEqual(375);
    sight.dispose();
  });
});

describe('polarSight reading', () => {
  it.each([0, 90, 180, 270, 33.4])('points clockwise from +Y at %s degrees', (tilt) => {
    const sight = polarSight(1);
    sight.tick(0, tilt, true);
    expect(separation(shownHeading(sight), tilt)).toBeLessThan(1e-4);
    sight.dispose();
  });

  it('keeps the scale fixed while the carriage turns', () => {
    const sight = polarSight(1);
    const notches = meshNamed(sight, 'polar-sight-notches');
    const before = strokeHeadings(notches);
    sight.tick(0, 123.4, true);
    expect(strokeHeadings(notches)).toEqual(before);
    expect(before).toHaveLength(180);
    sight.dispose();
  });

  it('resolves 0.2 degree through vernier coincidence on both sides', () => {
    const sight = polarSight(1);
    // 14.6 is 0.6 past a division: third mark clockwise, seventh mark (2.0 - 0.6) the other way.
    sight.tick(0, 14.6, true);
    const notches = strokeHeadings(meshNamed(sight, 'polar-sight-notches'));
    const aligned = strokeHeadings(meshNamed(sight, 'polar-sight-vernier'))
      .filter((mark) => notches.some((notch) => separation(mark, notch) < 0.01))
      .sort((a, b) => a - b);
    expect(aligned).toHaveLength(2);
    expect(aligned[0]).toBeCloseTo(26, 3);
    expect(aligned[1]).toBeCloseTo(348, 3);
    sight.dispose();
  });
});

describe('polarSight motion', () => {
  it('travels to the command without overshoot, then rests on it', () => {
    const sight = polarSight(1);
    let previous = 0;
    for (let i = 0; i < 120; i += 1) {
      sight.tick(FRAME, 90, false);
      const heading = shownHeading(sight);
      expect(heading).toBeGreaterThanOrEqual(previous - 1e-6);
      expect(heading).toBeLessThanOrEqual(90 + 1e-6);
      if (i === 0) expect(heading).toBeLessThan(10);
      previous = heading;
    }
    expect(previous).toBeCloseTo(90, 6);
    sight.dispose();
  });

  it('gives the same heading at any frame rate', () => {
    const headings = [1, 15, 36].map((frames) => {
      const sight = polarSight(1);
      advance(sight, frames, 90, 0.25 / frames);
      const heading = shownHeading(sight);
      sight.dispose();
      return heading;
    });
    const [single, coarse, fine] = headings;
    if (single === undefined || coarse === undefined || fine === undefined)
      throw new Error('missing sample');
    expect(single).toBeGreaterThan(1);
    expect(single).toBeLessThan(89);
    expect(coarse).toBeCloseTo(single, 6);
    expect(fine).toBeCloseTo(single, 6);
  });

  it('crosses north by the shorter way', () => {
    const sight = polarSight(1);
    sight.tick(0, 350, true);
    let previous = -10;
    for (let i = 0; i < 120; i += 1) {
      sight.tick(FRAME, 10, false);
      const heading = shownHeading(sight);
      const signed = heading > 180 ? heading - 360 : heading;
      expect(signed).toBeGreaterThanOrEqual(previous - 1e-6);
      expect(signed).toBeLessThanOrEqual(10 + 1e-6);
      previous = signed;
    }
    expect(previous).toBeCloseTo(10, 6);
    sight.dispose();
  });

  it('does not move without a new command', () => {
    const sight = polarSight(1);
    advance(sight, 180, 10);
    const settled = shownHeading(sight);
    advance(sight, 60, 10);
    advance(sight, 60, 370);
    expect(shownHeading(sight)).toBe(settled);
    sight.dispose();
  });

  it.each([0, FRAME, 5])('places the heading at once in reduced motion (delta %s)', (seconds) => {
    const sight = polarSight(1);
    advance(sight, 5, 200);
    sight.tick(seconds, 75, true);
    const placed = shownHeading(sight);
    expect(placed).toBeCloseTo(75, 6);
    // No leftover speed may show up when normal motion resumes.
    advance(sight, 10, 75);
    expect(shownHeading(sight)).toBe(placed);
    sight.dispose();
  });

  it('ignores invalid commands and time steps', () => {
    const sight = polarSight(1);
    sight.tick(0, 40, true);
    sight.tick(FRAME, Number.NaN, false);
    sight.tick(FRAME, Number.POSITIVE_INFINITY, true);
    expect(shownHeading(sight)).toBeCloseTo(40, 6);

    for (const seconds of [Number.NaN, -1, Number.POSITIVE_INFINITY]) sight.tick(seconds, 80, false);
    expect(shownHeading(sight)).toBeCloseTo(40, 6);

    sight.tick(Number.MAX_VALUE, 80, false);
    expect(shownHeading(sight)).toBeCloseTo(80, 6);
    sight.dispose();
  });
});

describe('polarSight ownership', () => {
  it('reuses the same resources across hot updates', () => {
    const sight = polarSight(1);
    const snapshot = () =>
      meshesOf(sight.root).map((mesh) => ({
        geometry: mesh.geometry.uuid,
        materials: materialsOf(mesh).map((material) => `${material.uuid}:${material.version}`),
        uploads: Object.values(mesh.geometry.attributes).map((attribute) =>
          attribute instanceof THREE.BufferAttribute ? attribute.version : -1,
        ),
      }));
    const before = snapshot();
    for (let i = 0; i < 500; i += 1) sight.tick(FRAME, i * 7.3, i % 50 === 0);
    expect(snapshot()).toEqual(before);
    sight.dispose();
  });

  it('releases each of its resources once and leaves the host alone', () => {
    const scene = new THREE.Scene();
    const sight = polarSight(1);
    const other = polarSight(1);
    const hostMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());

    const watch = (mesh: THREE.Mesh) =>
      [mesh.geometry, ...materialsOf(mesh)].map((resource) => {
        const released = vi.fn();
        // Geometry and material share the event name but not a common typed emitter.
        if (resource instanceof THREE.BufferGeometry) resource.addEventListener('dispose', released);
        else resource.addEventListener('dispose', released);
        return released;
      });
    const own = meshesOf(sight.root).flatMap(watch);
    const foreign = [...meshesOf(other.root), hostMesh].flatMap(watch);

    sight.root.add(hostMesh);
    scene.add(sight.root, other.root);

    sight.dispose();
    sight.dispose();

    for (const released of own) expect(released).toHaveBeenCalledTimes(1);
    for (const released of foreign) expect(released).not.toHaveBeenCalled();
    expect(scene.children).toEqual([other.root]);
    expect(sight.root.children).toEqual([hostMesh]);
    expect(() => sight.tick(FRAME, 90, false)).not.toThrow();

    other.dispose();
    hostMesh.geometry.dispose();
    for (const material of materialsOf(hostMesh)) material.dispose();
  });
});
