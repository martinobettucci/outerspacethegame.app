/** @verifies docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createExitTrace, EXIT_TRACE_CYCLE, type ExitTrace } from './exitTrace';

// Dimensions of the existing portal, restated here independently of the effect.
const APERTURE = 0.228;
const RING_OUTER = 0.325;
const RING_HALF_DEPTH = 0.0485;
const SWEEP = 4;
const DUST_LIFE = 6;

type Part = 'lamps' | 'chevrons' | 'dust';
const PARTS: readonly Part[] = ['lamps', 'chevrons', 'dust'];

const live: ExitTrace[] = [];
function create(): ExitTrace {
  const trace = createExitTrace();
  live.push(trace);
  return trace;
}
afterEach(() => {
  for (const trace of live.splice(0)) trace.dispose();
});

function at<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`Nothing at index ${index}`);
  return item;
}

function part(trace: ExitTrace, name: Part): THREE.InstancedMesh {
  const mesh = trace.group.getObjectByName(`exit-trace-${name}`);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`Missing batch ${name}`);
  return mesh;
}

const tintOf = (mesh: THREE.InstancedMesh): THREE.InstancedBufferAttribute =>
  mesh.geometry.getAttribute('color') as THREE.InstancedBufferAttribute;

const alphaOf = (mesh: THREE.InstancedMesh, index: number): number => tintOf(mesh).getW(index);

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from }, (_, i) => from + i);

const instances = (mesh: THREE.InstancedMesh): number[] => range(0, mesh.count);

/** Signal batches store housings in the first half and lenses in the second. */
const lenses = (mesh: THREE.InstancedMesh): number[] => range(mesh.count / 2, mesh.count);

function matrixOf(mesh: THREE.InstancedMesh, index: number): THREE.Matrix4 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
}

const centre = (mesh: THREE.InstancedMesh, index: number): THREE.Vector3 =>
  new THREE.Vector3().setFromMatrixPosition(matrixOf(mesh, index));

const scaleOf = (mesh: THREE.InstancedMesh, index: number): THREE.Vector3 =>
  new THREE.Vector3().setFromMatrixScale(matrixOf(mesh, index));

function vertices(mesh: THREE.InstancedMesh, index: number): THREE.Vector3[] {
  const matrix = matrixOf(mesh, index);
  const source = mesh.geometry.getAttribute('position');
  return range(0, source.count).map((i) =>
    new THREE.Vector3().fromBufferAttribute(source, i).applyMatrix4(matrix),
  );
}

const radial = ({ x, y }: THREE.Vector3): number => Math.hypot(x, y);

/** Unsigned angle between a point of the ring and the witness at its top. */
const fromWitness = ({ x, y }: THREE.Vector3): number => Math.abs(Math.atan2(x, y));

/** Everything that reaches the GPU, for exact comparisons between poses. */
const pose = (trace: ExitTrace): number[][] =>
  PARTS.flatMap((name) => {
    const mesh = part(trace, name);
    return [Array.from(mesh.instanceMatrix.array), Array.from(tintOf(mesh).array)];
  });

const versions = (trace: ExitTrace): number[] =>
  PARTS.flatMap((name) => {
    const mesh = part(trace, name);
    return [mesh.instanceMatrix.version, tintOf(mesh).version];
  });

function witnessOf(lamps: THREE.InstancedMesh, face: number): number {
  const candidates = lenses(lamps).filter((i) => Math.sign(centre(lamps, i).z) === face);
  return candidates.reduce((best, i) =>
    scaleOf(lamps, i).x > scaleOf(lamps, best).x ? i : best,
  );
}

/** Cyan lamps of one face, from the farthest to the closest to the witness. */
function cyanLamps(lamps: THREE.InstancedMesh, face: number): number[] {
  const witness = witnessOf(lamps, face);
  return lenses(lamps)
    .filter((i) => i !== witness && Math.sign(centre(lamps, i).z) === face)
    .sort((a, b) => fromWitness(centre(lamps, b)) - fromWitness(centre(lamps, a)));
}

/** The three chevrons as lens indices, nearest to the front viewer first. */
function chevronRanks(mesh: THREE.InstancedMesh): number[][] {
  const sorted = lenses(mesh).sort((a, b) => centre(mesh, b).z - centre(mesh, a).z);
  return [0, 6, 12].map((start) => sorted.slice(start, start + 6));
}

/** Time of greatest opacity of each lens during the first sweep. */
function peakTimes(trace: ExitTrace, mesh: THREE.InstancedMesh): (index: number) => number {
  const best = new Map<number, { alpha: number; time: number }>();
  for (let time = 0; time < SWEEP; time += 1 / 32) {
    trace.tick(time, false);
    for (const i of lenses(mesh)) {
      const alpha = alphaOf(mesh, i);
      if (alpha > (best.get(i)?.alpha ?? -1)) best.set(i, { alpha, time });
    }
  }
  return (index) => {
    const peak = best.get(index);
    if (peak === undefined) throw new Error(`No peak for lens ${index}`);
    return peak.time;
  };
}

function signedVolume(geometry: THREE.BufferGeometry): number {
  const source = geometry.getAttribute('position');
  const index = geometry.index;
  const vertex = (i: number): THREE.Vector3 =>
    new THREE.Vector3().fromBufferAttribute(source, index ? index.getX(i) : i);
  let volume = 0;
  for (let i = 0; i < (index?.count ?? source.count); i += 3) {
    volume += vertex(i).dot(vertex(i + 1).cross(vertex(i + 2))) / 6;
  }
  return volume;
}

const ascending = (values: number[]): number[] => [...values].sort((a, b) => a - b);

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

describe('exit trace batching', () => {
  it('draws the whole signal in three instanced calls sharing one plain material', () => {
    const trace = create();
    const meshes = PARTS.map((name) => part(trace, name));
    expect(trace.group.children).toEqual(meshes);
    expect(sum(meshes.map((mesh) => mesh.count))).toBeLessThanOrEqual(160);
    for (const mesh of meshes) {
      expect(tintOf(mesh)).toBeInstanceOf(THREE.InstancedBufferAttribute);
      expect(tintOf(mesh).itemSize).toBe(4);
      expect(tintOf(mesh).count).toBe(mesh.count);
    }

    const { material } = at(meshes, 0);
    expect(meshes.every((mesh) => mesh.material === material)).toBe(true);
    if (!(material instanceof THREE.MeshBasicMaterial)) throw new Error('Unexpected material');
    expect(material.map).toBeNull();
    expect(material.vertexColors).toBe(true);
    expect(material.transparent).toBe(true);
    expect(material.depthTest).toBe(true);
    expect(material.depthWrite).toBe(false);
  });

  it('uses closed, outward-facing solids so that front and rear are both drawn', () => {
    const trace = create();
    for (const name of PARTS) {
      const mesh = part(trace, name);
      expect(signedVolume(mesh.geometry)).toBeGreaterThan(0.1);
      for (const i of instances(mesh)) {
        expect(matrixOf(mesh, i).determinant()).toBeGreaterThan(0);
      }
    }
  });

  it('never intercepts a pointer aimed at the portal', () => {
    const trace = create();
    trace.group.updateMatrixWorld(true);
    const inwards = new THREE.Vector3(0, 0, -1);
    // Off-centre, so that no ray runs along an edge shared by two triangles.
    const nudge = new THREE.Vector3(0.0013, 0.0007, 0);
    for (const mesh of [part(trace, 'lamps'), part(trace, 'chevrons')]) {
      for (const i of lenses(mesh)) {
        const origin = centre(mesh, i).add(nudge).setZ(2);
        const raycaster = new THREE.Raycaster(origin, inwards);
        // The stock test proves that this ray really does cross the mark.
        const stock: THREE.Intersection[] = [];
        THREE.InstancedMesh.prototype.raycast.call(mesh, raycaster, stock);
        expect(stock.length).toBeGreaterThan(0);
        expect(raycaster.intersectObject(trace.group, true)).toHaveLength(0);
      }
    }
  });
});

describe('exit trace geometry', () => {
  it('seats every lamp on the metal band, on both faces', () => {
    const lamps = part(create(), 'lamps');
    for (const i of instances(lamps)) {
      for (const vertex of vertices(lamps, i)) {
        expect(radial(vertex)).toBeGreaterThan(APERTURE);
        expect(radial(vertex)).toBeLessThan(RING_OUTER);
        expect(Math.abs(vertex.z)).toBeGreaterThan(RING_HALF_DEPTH);
        expect(Math.abs(vertex.z)).toBeLessThan(0.07);
      }
    }
    expect(cyanLamps(lamps, 1)).toHaveLength(16);
    expect(cyanLamps(lamps, -1)).toHaveLength(16);
  });

  it('distinguishes the ochre witness by size and position as well as colour', () => {
    const lamps = part(create(), 'lamps');
    const tint = tintOf(lamps);
    for (const face of [1, -1]) {
      const witness = witnessOf(lamps, face);
      expect(fromWitness(centre(lamps, witness))).toBeCloseTo(0, 6);
      expect(tint.getX(witness)).toBeGreaterThan(tint.getY(witness));
      expect(tint.getY(witness)).toBeGreaterThan(tint.getZ(witness));
      for (const i of cyanLamps(lamps, face)) {
        expect(scaleOf(lamps, witness).x).toBeGreaterThan(2 * scaleOf(lamps, i).x);
        expect(tint.getZ(i)).toBeGreaterThan(tint.getX(i));
      }
    }
  });

  it('points every lamp both towards the witness and into the aperture', () => {
    const lamps = part(create(), 'lamps');
    for (const face of [1, -1]) {
      for (const i of cyanLamps(lamps, face)) {
        const origin = centre(lamps, i);
        const nose = new THREE.Vector3(0, 1, 0).applyMatrix4(matrixOf(lamps, i));
        expect(fromWitness(nose)).toBeLessThan(fromWitness(origin));
        expect(radial(nose)).toBeLessThan(radial(origin));
      }
    }
  });

  it('nests three raked chevrons that recede and shrink along -Z', () => {
    const mesh = part(create(), 'chevrons');
    const summary = chevronRanks(mesh).map((rank) => {
      const points = rank.map((i) => centre(mesh, i));
      const byX = [...points].sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
      const inner = at(byX, 0);
      const outer = at(byX, 5);
      // Apex up in the plane, and deeper than the tips when seen from the side.
      expect(inner.y).toBeGreaterThan(outer.y);
      expect(inner.z).toBeLessThan(outer.z);
      for (const { x, y } of points) {
        const mirrored = points.some((other) => Math.hypot(other.x + x, other.y - y) < 1e-6);
        expect(mirrored).toBe(true);
      }
      return { width: Math.abs(outer.x), nearest: outer.z, deepest: inner.z };
    });
    for (const k of [1, 2]) {
      expect(at(summary, k).width).toBeLessThan(at(summary, k - 1).width);
      expect(at(summary, k).nearest).toBeLessThan(at(summary, k - 1).deepest);
    }
  });

  it('keeps chevrons inside the aperture, with marks clear of the screen on each side', () => {
    const mesh = part(create(), 'chevrons');
    for (const i of instances(mesh)) {
      for (const vertex of vertices(mesh, i)) {
        expect(radial(vertex)).toBeLessThan(APERTURE);
        expect(vertex.z).toBeGreaterThan(-0.2);
        expect(vertex.z).toBeLessThan(0.07);
      }
    }
    chevronRanks(mesh).forEach((rank, k) => {
      const depths = rank.flatMap((i) => vertices(mesh, i).map(({ z }) => z));
      if (k === 0) expect(Math.min(...depths)).toBeGreaterThan(0);
      else expect(Math.max(...depths)).toBeLessThan(0);
    });
  });

  it.each([
    ['front', 1],
    ['rear', -1],
  ])('projects a nested, lamp-lit signal to an oblique %s camera', (_label, face) => {
    const trace = create();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 10);
    camera.position.set(0.6, 0.4, 2.1 * face);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);

    const chevrons = part(trace, 'chevrons');
    const widths = chevronRanks(chevrons).map((rank) => {
      const xs = rank.map((i) => centre(chevrons, i).project(camera).x);
      return Math.max(...xs) - Math.min(...xs);
    });
    expect(at(widths, 0)).toBeGreaterThan(at(widths, 1));
    expect(at(widths, 1)).toBeGreaterThan(at(widths, 2));
    expect(at(widths, 2)).toBeGreaterThan(0.02);

    const lamps = part(trace, 'lamps');
    const facing = [witnessOf(lamps, face), ...cyanLamps(lamps, face)];
    for (const i of facing) {
      const { x, y } = centre(lamps, i).project(camera);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1);
    }
  });
});

describe('exit trace motion', () => {
  it('runs the light up both arms, through the witness, then into the aperture', () => {
    const trace = create();
    const lamps = part(trace, 'lamps');
    const chevrons = part(trace, 'chevrons');
    const lampPeak = peakTimes(trace, lamps);
    const chevronPeak = peakTimes(trace, chevrons);

    for (const face of [1, -1]) {
      const order = cyanLamps(lamps, face).map(lampPeak);
      expect(order).toEqual(ascending(order));
      // Eight distinct beats: the two arms fire in unison.
      expect(new Set(order).size).toBe(8);

      let previous = lampPeak(witnessOf(lamps, face));
      expect(previous).toBeGreaterThan(at(order, 15));
      for (const rank of chevronRanks(chevrons)) {
        const times = rank.map(chevronPeak);
        expect(new Set(times).size).toBe(1);
        expect(at(times, 0)).toBeGreaterThan(previous);
        previous = at(times, 0);
      }
    }
  });

  it('keeps opacity bounded, smooth and far below any flashing threshold', () => {
    const trace = create();
    const tracks = [part(trace, 'lamps'), part(trace, 'chevrons')].flatMap((mesh) =>
      lenses(mesh).map((index) => ({ mesh, index, samples: [] as number[] })),
    );
    for (let frame = 0; frame < EXIT_TRACE_CYCLE * 60; frame++) {
      trace.tick(frame / 60, false);
      for (const { mesh, index, samples } of tracks) samples.push(alphaOf(mesh, index));
    }

    for (const { samples } of tracks) {
      const low = Math.min(...samples);
      const high = Math.max(...samples);
      expect(low).toBeGreaterThan(0.1);
      expect(high).toBeLessThan(0.9);
      expect(high - low).toBeGreaterThan(0.2);

      const middle = (low + high) / 2;
      let rises = 0;
      let steepest = 0;
      samples.forEach((value, i) => {
        const before = at(samples, (i + samples.length - 1) % samples.length);
        if (before < middle && value >= middle) rises++;
        steepest = Math.max(steepest, Math.abs(value - before));
      });
      expect(rises).toBe(EXIT_TRACE_CYCLE / SWEEP);
      expect(steepest).toBeLessThan(0.08);
    }
  });

  it('keeps the witness lit throughout the sweep', () => {
    const trace = create();
    const lamps = part(trace, 'lamps');
    const witnesses = [witnessOf(lamps, 1), witnessOf(lamps, -1)];
    for (let time = 0; time < SWEEP; time += 1 / 16) {
      trace.tick(time, false);
      for (const i of witnesses) expect(alphaOf(lamps, i)).toBeGreaterThan(0.55);
    }
  });

  it('bounds the dust in space, scale and opacity, clear of the metal', () => {
    const trace = create();
    const dust = part(trace, 'dust');
    for (let time = 0; time < DUST_LIFE; time += 1 / 8) {
      trace.tick(time, false);
      const alphas = instances(dust).map((i) => alphaOf(dust, i));
      expect(Math.min(...alphas)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...alphas)).toBeLessThan(0.35);

      const scales = instances(dust).map((i) => scaleOf(dust, i));
      expect(Math.min(...scales.map(({ x }) => x))).toBeGreaterThan(0.001);
      expect(Math.max(...scales.map(({ x }) => x))).toBeLessThan(0.003);
      expect(Math.min(...scales.map(({ x, y }) => y / x))).toBeGreaterThan(0.999);
      expect(Math.max(...scales.map(({ x, y }) => y / x))).toBeLessThan(5.001);

      const points = instances(dust).flatMap((i) => vertices(dust, i));
      const withinRing = points.filter(({ z }) => Math.abs(z) <= RING_HALF_DEPTH);
      expect(withinRing.length).toBeGreaterThan(0);
      expect(Math.max(...withinRing.map(radial))).toBeLessThan(APERTURE);
      expect(Math.max(...points.map(radial))).toBeLessThan(RING_OUTER);
      expect(Math.min(...points.map(({ z }) => z))).toBeGreaterThan(-0.23);
      expect(Math.max(...points.map(({ z }) => z))).toBeLessThan(0.1);
    }
  });

  it('sends each grain obliquely away, losing speed, length and light', () => {
    interface Sample {
      point: THREE.Vector3;
      length: number;
      alpha: number;
    }
    const trace = create();
    const dust = part(trace, 'dust');
    const tracks = instances(dust).map((): Sample[] => []);
    for (let step = 0; step < DUST_LIFE * 16; step++) {
      trace.tick(step / 16, false);
      tracks.forEach((track, i) => {
        track.push({
          point: centre(dust, i),
          length: scaleOf(dust, i).y,
          alpha: alphaOf(dust, i),
        });
      });
    }

    for (const track of tracks) {
      const births = range(0, track.length).filter((i) => {
        const before = at(track, (i + track.length - 1) % track.length);
        return at(track, i).point.z > before.point.z;
      });
      expect(births).toHaveLength(1);

      const birth = at(births, 0);
      const life = [...track.slice(birth), ...track.slice(0, birth)];
      const first = at(life, 0);
      const last = at(life, life.length - 1);
      // The jump back to the start happens while the grain is invisible.
      expect(first.alpha).toBeLessThan(0.01);
      expect(last.alpha).toBeLessThan(0.01);

      const path = last.point.clone().sub(first.point);
      expect(path.x).toBeGreaterThan(0);
      expect(path.y).toBeLessThan(0);
      expect(path.z).toBeLessThan(-0.2);
      expect(radial(path) / Math.abs(path.z)).toBeGreaterThan(0.3);

      let previousStride = Infinity;
      for (let i = 1; i < life.length; i++) {
        const stride = at(life, i).point.distanceTo(at(life, i - 1).point);
        expect(stride).toBeLessThan(previousStride);
        expect(at(life, i).length).toBeLessThan(at(life, i - 1).length);
        previousStride = stride;
      }
    }
  });

  it('changes visibly over two seconds', () => {
    const trace = create();
    const lamps = part(trace, 'lamps');
    const dust = part(trace, 'dust');
    trace.tick(0, false);
    const alphas = lenses(lamps).map((i) => alphaOf(lamps, i));
    const points = instances(dust).map((i) => centre(dust, i));
    trace.tick(2, false);

    const changed = lenses(lamps).filter(
      (i, k) => Math.abs(alphaOf(lamps, i) - at(alphas, k)) > 0.25,
    );
    expect(changed.length).toBeGreaterThanOrEqual(8);
    points.forEach((point, i) => {
      expect(centre(dust, i).distanceTo(point)).toBeGreaterThan(0.02);
    });
  });
});

describe('exit trace clock', () => {
  it('is invariant under whole cycles, however large or negative', () => {
    const trace = create();
    // Dyadic times keep the shifted clocks exactly representable.
    for (const time of [0, 1.375, 5.5, 11.9375]) {
      trace.tick(time, false);
      const reference = pose(trace);
      for (const cycles of [1, -3, 1_000_000]) {
        trace.tick(time + 0.5, false);
        trace.tick(time + cycles * EXIT_TRACE_CYCLE, false);
        expect(pose(trace)).toEqual(reference);
      }
    }
  });

  it('crosses the cycle seam without a visible jump', () => {
    const trace = create();
    const read = (): number[] =>
      PARTS.flatMap((name) => {
        const mesh = part(trace, name);
        return instances(mesh).map((i) => alphaOf(mesh, i));
      });
    trace.tick(EXIT_TRACE_CYCLE - 1e-4, false);
    const before = read();
    trace.tick(EXIT_TRACE_CYCLE, false);
    read().forEach((alpha, i) => {
      expect(Math.abs(alpha - at(before, i))).toBeLessThan(0.01);
    });
  });

  it('resets deterministically, whatever was shown before', () => {
    const used = create();
    for (const time of [3.1, 900, -7, 0.2]) used.tick(time, false);
    used.tick(4, true);
    for (const time of [0, 2.5]) {
      const fresh = create();
      fresh.tick(time, false);
      used.tick(time, false);
      expect(pose(used)).toEqual(pose(fresh));
    }
  });

  it('treats a non-finite clock as zero', () => {
    const trace = create();
    trace.tick(0, false);
    const origin = pose(trace);
    expect(origin.flat().every((value) => Number.isFinite(value))).toBe(true);
    for (const time of [Number.NaN, Infinity, -Infinity]) {
      trace.tick(1, false);
      trace.tick(time, false);
      expect(pose(trace)).toEqual(origin);
    }
  });

  it('uploads signal matrices once and nothing at all for a paused clock', () => {
    const trace = create();
    const signals = [part(trace, 'lamps'), part(trace, 'chevrons')];
    const seated = signals.map((mesh) => mesh.instanceMatrix.version);
    trace.tick(1, false);
    const paused = versions(trace);
    trace.tick(1, false);
    expect(versions(trace)).toEqual(paused);
    trace.tick(2, false);
    expect(versions(trace)).not.toEqual(paused);
    expect(signals.map((mesh) => mesh.instanceMatrix.version)).toEqual(seated);
  });
});

describe('exit trace reduced motion', () => {
  it('holds one frozen frame, shown from creation and free of uploads', () => {
    const trace = create();
    const still = pose(trace);
    const uploads = versions(trace);
    for (const time of [0, 3.7, 99, Number.NaN]) {
      trace.tick(time, true);
      expect(pose(trace)).toEqual(still);
    }
    expect(versions(trace)).toEqual(uploads);

    trace.tick(2, false);
    expect(pose(trace)).not.toEqual(still);
    trace.tick(2, true);
    expect(pose(trace)).toEqual(still);
  });

  it('still tells direction: lamps build to the witness, chevrons fade with depth', () => {
    const trace = create();
    trace.tick(0, true);
    const lamps = part(trace, 'lamps');
    for (const face of [1, -1]) {
      const ramp = cyanLamps(lamps, face).map((i) => alphaOf(lamps, i));
      expect(ramp).toEqual(ascending(ramp));
      expect(at(ramp, 15) - at(ramp, 0)).toBeGreaterThan(0.15);
      expect(alphaOf(lamps, witnessOf(lamps, face))).toBeGreaterThan(at(ramp, 15));
    }

    const chevrons = part(trace, 'chevrons');
    const depths = chevronRanks(chevrons).map((rank) => alphaOf(chevrons, at(rank, 0)));
    expect(at(depths, 0)).toBeGreaterThan(at(depths, 1));
    expect(at(depths, 1)).toBeGreaterThan(at(depths, 2));
    expect(at(depths, 2)).toBeGreaterThan(0.2);
  });

  it('is quieter than the moving signal yet keeps the plume present', () => {
    const trace = create();
    const dust = part(trace, 'dust');
    const lights = [part(trace, 'lamps'), part(trace, 'chevrons')].flatMap((mesh) =>
      lenses(mesh).map((index) => ({ mesh, index, still: alphaOf(mesh, index), peak: 0 })),
    );
    const stillDust = instances(dust).map((i) => alphaOf(dust, i));
    expect(stillDust.filter((alpha) => alpha > 0.05).length).toBeGreaterThan(12);

    for (let time = 0; time < SWEEP; time += 1 / 32) {
      trace.tick(time, false);
      for (const light of lights) {
        light.peak = Math.max(light.peak, alphaOf(light.mesh, light.index));
      }
    }
    for (const { still, peak } of lights) expect(still).toBeLessThan(peak - 0.1);

    trace.tick(0, false);
    const movingDust = instances(dust).map((i) => alphaOf(dust, i));
    expect(sum(stillDust)).toBeLessThan(0.7 * sum(movingDust));
  });
});

describe('exit trace lifetime', () => {
  function spyOnRelease(trace: ExitTrace) {
    const meshes = PARTS.map((name) => part(trace, name));
    const { material } = at(meshes, 0);
    if (Array.isArray(material)) throw new Error('Unexpected material list');
    return [
      vi.spyOn(material, 'dispose'),
      ...meshes.map((mesh) => vi.spyOn(mesh, 'dispose')),
      ...meshes.map((mesh) => vi.spyOn(mesh.geometry, 'dispose')),
    ];
  }

  it('releases the shared material and every buffer exactly once', () => {
    const trace = create();
    const parent = new THREE.Group();
    parent.add(trace.group);
    const releases = spyOnRelease(trace);
    trace.dispose();
    trace.dispose();
    for (const release of releases) expect(release).toHaveBeenCalledTimes(1);
    expect(trace.group.children).toHaveLength(0);
    // Mounting belongs to the caller, so the empty group stays where it was put.
    expect(trace.group.parent === parent).toBe(true);
  });

  it('ignores ticks after disposal', () => {
    const trace = create();
    const dust = part(trace, 'dust');
    trace.tick(1, false);
    const matrices = Array.from(dust.instanceMatrix.array);
    const { version } = dust.instanceMatrix;
    trace.dispose();
    trace.tick(3, false);
    trace.tick(3, true);
    expect(Array.from(dust.instanceMatrix.array)).toEqual(matrices);
    expect(dust.instanceMatrix.version).toBe(version);
  });

  it('leaves a sibling portal untouched', () => {
    const lost = create();
    const kept = create();
    const releases = spyOnRelease(kept);
    kept.tick(1, false);
    const before = pose(kept);
    lost.dispose();
    for (const release of releases) expect(release).not.toHaveBeenCalled();
    expect(pose(kept)).toEqual(before);
    kept.tick(2, false);
    expect(pose(kept)).not.toEqual(before);
  });
});
