/** @verifies docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
import { InstancedMesh, Material, Mesh, Scene, ShaderMaterial } from 'three';
import type { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  createDropletSample,
  createSparkSample,
  createSteamRupture,
  createVapourSample,
  describeRupture,
  DROPLET_COUNT,
  JET_PUFFS,
  RUPTURE_BOUNDS,
  RUPTURE_DECK_Y,
  sampleDroplet,
  sampleSpark,
  sampleSparkFlash,
  sampleVapour,
  SPARK_BURST,
  SPARK_COUNT,
  SPARK_WINDOW,
} from './steamRupture';
import type { VapourSample } from './steamRupture';

const SEEDS = [0, 1, 2, 3, 7, 42, 1337, -5, 0.25, 987654321];
const SEVERITIES = [0.05, 0.5, 1];

function range(from: number, to: number, step: number): number[] {
  return Array.from({ length: Math.floor((to - from) / step) }, (_, i) => from + i * step);
}

function meshes(root: Group): Mesh[] {
  return root.children.filter((child): child is Mesh => child instanceof Mesh);
}

function findMesh(root: Group, name: string): Mesh {
  const found = root.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`Missing mesh ${name}`);
  return found;
}

function materialOf(mesh: Mesh): Material {
  if (Array.isArray(mesh.material)) throw new Error('Unexpected material array');
  return mesh.material;
}

/** Everything the GPU would receive, as comparable text. */
function snapshot(root: Group): string {
  return JSON.stringify(
    meshes(root).map((mesh) => {
      const material = materialOf(mesh);
      return {
        name: mesh.name,
        visible: mesh.visible,
        attributes: Object.entries(mesh.geometry.attributes).map(([name, attribute]) => [
          name,
          Array.from(attribute.array),
        ]),
        instances:
          mesh instanceof InstancedMesh
            ? [mesh.count, Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16)]
            : null,
        uniforms: material instanceof ShaderMaterial ? material.uniforms : null,
      };
    }),
  );
}

/** Upload counters: unchanged versions mean that no buffer was rewritten. */
function uploadVersions(root: Group): number[] {
  return meshes(root).flatMap((mesh) => {
    const versions = Object.values(mesh.geometry.attributes).map((attribute) =>
      'version' in attribute ? attribute.version : 0,
    );
    if (mesh instanceof InstancedMesh) {
      versions.push(mesh.instanceMatrix.version, mesh.instanceColor?.version ?? 0);
    }
    return versions;
  });
}

function lifetimes(seed: number, index: number, until: number): VapourSample[][] {
  const layout = describeRupture(seed);
  const byCycle = new Map<number, VapourSample[]>();
  for (const time of range(0, until, 0.01)) {
    const sample = sampleVapour(layout, index, time, 1, createVapourSample());
    const cycle = byCycle.get(sample.cycle) ?? [];
    cycle.push(sample);
    byCycle.set(sample.cycle, cycle);
  }
  // The first and last cycles are truncated by the sampling window.
  return [...byCycle.values()].slice(1, -1);
}

describe('bounds', () => {
  it('keeps vapour on the tile, above the deck and below the ceiling', () => {
    let widest = 0;
    let lowest = Infinity;
    let highest = -Infinity;
    const sample = createVapourSample();
    for (const seed of SEEDS) {
      const layout = describeRupture(seed);
      for (const severity of SEVERITIES) {
        for (const time of range(0, 9, 0.17)) {
          for (let index = 0; index < layout.vapourCount; index += 1) {
            const s = sampleVapour(layout, index, time, severity, sample);
            const extent = s.radius * (1 + s.stretch);
            widest = Math.max(widest, Math.abs(s.x) + extent, Math.abs(s.z) + extent);
            lowest = Math.min(lowest, s.y - extent);
            highest = Math.max(highest, s.y + extent);
          }
        }
      }
    }
    expect(widest).toBeLessThanOrEqual(RUPTURE_BOUNDS.halfTile + 1e-9);
    expect(lowest).toBeGreaterThanOrEqual(RUPTURE_BOUNDS.minY);
    expect(highest).toBeLessThanOrEqual(RUPTURE_BOUNDS.maxY);
  });

  it('keeps droplets and sparks on the tile and above the deck', () => {
    let widest = 0;
    let lowest = Infinity;
    const droplet = createDropletSample();
    const spark = createSparkSample();
    for (const seed of SEEDS) {
      const layout = describeRupture(seed);
      for (const time of range(0, 20, 0.02)) {
        for (let index = 0; index < DROPLET_COUNT; index += 1) {
          const s = sampleDroplet(layout, index, time, 1, droplet);
          widest = Math.max(widest, Math.abs(s.x) + s.size * 1.5, Math.abs(s.z) + s.size * 1.5);
          lowest = Math.min(lowest, s.y);
        }
        for (let index = 0; index < SPARK_COUNT; index += 1) {
          const s = sampleSpark(layout, index, time, 1, spark);
          if (s.brightness === 0) continue;
          widest = Math.max(widest, Math.abs(s.x) + 0.02, Math.abs(s.z) + 0.02);
          lowest = Math.min(lowest, s.y);
        }
      }
    }
    expect(widest).toBeLessThan(RUPTURE_BOUNDS.halfTile);
    expect(lowest).toBeGreaterThanOrEqual(RUPTURE_DECK_Y - 1e-9);
  });

  it('keeps the prop on the tile with its mouth at the anchor', () => {
    const effect = createSteamRupture(42);
    const { geometry } = findMesh(effect.root, 'rupture-pipes');
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    expect(box).not.toBeNull();
    if (box === null) return;
    expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThanOrEqual(0.5);
    expect(box.min.y).toBeGreaterThanOrEqual(RUPTURE_DECK_Y - 1e-6);
    effect.dispose();
  });

  it('emits fresh vapour at the outlet anchor', () => {
    let farthest = 0;
    let fresh = 0;
    const sample = createVapourSample();
    const layout = describeRupture(42);
    for (const time of range(0, 6, 0.01)) {
      for (let index = 0; index < layout.jetPuffCount; index += 1) {
        const s = sampleVapour(layout, index, time, 1, sample);
        if (s.age > 0.01) continue;
        fresh += 1;
        farthest = Math.max(farthest, Math.hypot(s.x, s.y, s.z));
      }
    }
    expect(fresh).toBeGreaterThan(0);
    expect(farthest).toBeLessThan(0.08);
  });

  it('never lets two droplets touch', () => {
    let smallestGap = Infinity;
    for (const seed of SEEDS) {
      const layout = describeRupture(seed);
      for (const time of range(0, 15, 0.05)) {
        const live = Array.from({ length: DROPLET_COUNT }, (_, index) =>
          sampleDroplet(layout, index, time, 1, createDropletSample()),
        ).filter((s) => s.size > 0);
        live.forEach((a, i) => {
          for (const b of live.slice(i + 1)) {
            const distance = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
            smallestGap = Math.min(smallestGap, distance - a.size - b.size);
          }
        });
      }
    }
    expect(smallestGap).toBeGreaterThan(0);
  });
});

describe('identity', () => {
  it('fans two or three jets out in an arc, both variants being reachable', () => {
    const counts = new Set<number>();
    for (const seed of range(0, 40, 1)) {
      const { jets } = describeRupture(seed);
      counts.add(jets.length);
      jets.slice(1).forEach((jet, i) => {
        expect(jet.azimuth - (jets[i]?.azimuth ?? Infinity)).toBeGreaterThan(0.5);
      });
    }
    expect([...counts].sort()).toEqual([2, 3]);
  });

  it('reproduces a seed exactly and varies between seeds', () => {
    const render = (seed: number): string => {
      const effect = createSteamRupture(seed);
      effect.update(12.34, 0.8, false);
      const state = snapshot(effect.root);
      effect.dispose();
      return state;
    };
    expect(render(7)).toBe(render(7));
    expect(render(7)).not.toBe(render(8));
    expect(render(0.25)).not.toBe(render(0.75));
  });

  it('depends on absolute time only, not on the history of updates', () => {
    const direct = createSteamRupture(3);
    const wandering = createSteamRupture(3);
    direct.update(5, 0.7, false);
    wandering.update(900, 1, false);
    wandering.update(-4, 0.2, true);
    wandering.update(0, 0, false);
    wandering.update(5, 0.7, false);

    const visibleVapour = (root: Group): number[][] => {
      const { geometry } = findMesh(root, 'rupture-vapour');
      const count = 'instanceCount' in geometry ? Number(geometry.instanceCount) : 0;
      expect(count).toBeGreaterThan(0);
      return ['aPlacement', 'aFlow', 'aLook'].map((name) =>
        Array.from(geometry.getAttribute(name).array).slice(0, count * 4),
      );
    };
    expect(visibleVapour(wandering.root)).toEqual(visibleVapour(direct.root));
    direct.dispose();
    wandering.dispose();
  });

  it('keeps the same objects and buffers across updates', () => {
    const effect = createSteamRupture(1);
    const collect = (): unknown[] =>
      meshes(effect.root).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...Object.values(mesh.geometry.attributes).map((attribute) => attribute.array),
      ]);
    const before = collect();
    for (const time of range(0, 5, 0.25)) effect.update(time, 1, false);
    const after = collect();
    expect(after).toHaveLength(before.length);
    after.forEach((item, i) => expect(item).toBe(before[i]));
    effect.dispose();
  });

  it('does not share resources between instances', () => {
    const first = createSteamRupture(9);
    const second = createSteamRupture(9);
    const owned = new Set(
      meshes(first.root).flatMap((mesh): unknown[] => [mesh.geometry, mesh.material]),
    );
    for (const mesh of meshes(second.root)) {
      expect(owned.has(mesh.geometry)).toBe(false);
      expect(owned.has(mesh.material)).toBe(false);
    }
    first.dispose();
    second.dispose();
  });

  it('never writes depth from a transparent layer', () => {
    const effect = createSteamRupture(1);
    const transparent = meshes(effect.root).map(materialOf).filter((m) => m.transparent);
    expect(transparent).toHaveLength(3);
    for (const material of transparent) expect(material.depthWrite).toBe(false);
    effect.dispose();
  });
});

describe('lifetime', () => {
  const tailIndex = describeRupture(42).jetPuffCount + 3;

  it.each([
    ['jet', 5, 14],
    ['tail', tailIndex, 22],
  ])('expands, cools and fades each %s puff', (_kind, index, until) => {
    const cycles = lifetimes(42, index, until);
    expect(cycles.length).toBeGreaterThan(1);
    for (const cycle of cycles) {
      cycle.slice(1).forEach((sample, i) => {
        const previous = cycle[i];
        if (previous === undefined) throw new Error('Missing sample');
        expect(sample.radius).toBeGreaterThan(previous.radius);
        expect(sample.heat).toBeLessThan(previous.heat);
      });
      // Invisible at both ends, so that recycling a puff can never pop.
      expect(cycle[0]?.opacity).toBeLessThan(0.02);
      expect(cycle.at(-1)?.opacity).toBeLessThan(0.02);
      expect(Math.max(...cycle.map((sample) => sample.opacity))).toBeGreaterThan(0.05);
    }
  });

  it('releases every resource exactly once and detaches the root', () => {
    const scene = new Scene();
    const effect = createSteamRupture(4);
    scene.add(effect.root);
    effect.update(1, 1, false);
    const spies = meshes(effect.root).flatMap((mesh) => {
      const resources = [
        vi.spyOn(mesh.geometry, 'dispose'),
        vi.spyOn(materialOf(mesh), 'dispose'),
      ];
      return mesh instanceof InstancedMesh
        ? [...resources, vi.spyOn(mesh, 'dispose')]
        : resources;
    });

    effect.dispose();
    effect.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(scene.children).toHaveLength(0);

    const versions = uploadVersions(effect.root);
    effect.update(2, 1, false);
    expect(effect.root.visible).toBe(false);
    expect(uploadVersions(effect.root)).toEqual(versions);
  });
});

describe('freeze', () => {
  it('is hidden before the first update', () => {
    const effect = createSteamRupture(1);
    expect(effect.root.visible).toBe(false);
    effect.dispose();
  });

  it.each([0, -1, Number.NaN])('hides everything and writes nothing at severity %s', (severity) => {
    const effect = createSteamRupture(1);
    effect.update(1, 1, false);
    expect(effect.root.visible).toBe(true);
    const versions = uploadVersions(effect.root);
    const state = snapshot(effect.root);
    for (const time of [2, 3, 4]) effect.update(time, severity, false);
    expect(effect.root.visible).toBe(false);
    expect(uploadVersions(effect.root)).toEqual(versions);
    expect(snapshot(effect.root)).toBe(state);

    effect.update(5, 1, false);
    expect(effect.root.visible).toBe(true);
    expect(snapshot(effect.root)).not.toBe(state);
    effect.dispose();
  });

  it('holds one pose under reduced motion, without sparks', () => {
    const effect = createSteamRupture(6);
    effect.update(0, 0.9, true);
    const state = snapshot(effect.root);
    const versions = uploadVersions(effect.root);
    for (const time of range(0, 10, 0.1)) effect.update(time, 0.9, true);
    expect(snapshot(effect.root)).toBe(state);
    expect(uploadVersions(effect.root)).toEqual(versions);
    expect(findMesh(effect.root, 'rupture-vapour').visible).toBe(true);
    expect(findMesh(effect.root, 'rupture-sparks').visible).toBe(false);

    effect.update(0, 0.3, true);
    expect(snapshot(effect.root)).not.toBe(state);
    effect.dispose();
  });

  it('does not upload again while time is paused', () => {
    const effect = createSteamRupture(6);
    effect.update(3, 1, false);
    const versions = uploadVersions(effect.root);
    effect.update(3, 1, false);
    expect(uploadVersions(effect.root)).toEqual(versions);
    effect.dispose();
  });

  it('survives a non-finite clock', () => {
    const effect = createSteamRupture(6);
    effect.update(Number.POSITIVE_INFINITY, 1, false);
    const { array } = findMesh(effect.root, 'rupture-vapour').geometry.getAttribute('aPlacement');
    expect(Array.from(array).every(Number.isFinite)).toBe(true);
    effect.dispose();
  });
});

describe('phase', () => {
  it('spreads emission so that no jet ever runs dry', () => {
    const sample = createVapourSample();
    let largestGap = 0;
    for (const seed of SEEDS) {
      const layout = describeRupture(seed);
      for (const time of [0, 1.3, 50, 4000.7]) {
        layout.jets.forEach((_, jet) => {
          const ages: number[] = [];
          for (let index = jet; index < layout.jetPuffCount; index += layout.jets.length) {
            ages.push(sampleVapour(layout, index, time, 1, sample).age);
          }
          expect(ages).toHaveLength(JET_PUFFS);
          ages.sort((a, b) => a - b);
          ages.slice(1).forEach((age, i) => {
            largestGap = Math.max(largestGap, age - (ages[i] ?? 0));
          });
        });
      }
    }
    expect(largestGap).toBeLessThan(1.61 / JET_PUFFS);
  });

  it('gives every jet its own pressure rhythm', () => {
    for (const seed of SEEDS) {
      const rates = describeRupture(seed).jets.map((jet) => jet.pulseRate);
      expect(new Set(rates).size).toBe(rates.length);
    }
  });

  it('sparks in short bursts, well under three flashes per second', () => {
    const step = 0.005;
    for (const seed of SEEDS) {
      const layout = describeRupture(seed);
      const starts: number[] = [];
      let lit = 0;
      let wasLit = false;
      const times = range(0, SPARK_WINDOW * 30, step);
      for (const time of times) {
        const isLit = sampleSparkFlash(layout, time, 1) > 0;
        if (isLit) lit += 1;
        if (isLit && !wasLit) starts.push(time);
        wasLit = isLit;
      }
      expect(starts.length).toBeGreaterThan(20);
      expect(lit / times.length).toBeLessThan((SPARK_BURST / SPARK_WINDOW) * 1.1);
      starts.slice(1).forEach((start, i) => {
        expect(start - (starts[i] ?? -Infinity)).toBeGreaterThan(0.8);
      });
    }
  });

  it('grows denser with severity and starts from almost nothing', () => {
    const layout = describeRupture(42);
    const total = (severity: number): number => {
      let sum = 0;
      for (let index = 0; index < layout.vapourCount; index += 1) {
        sum += sampleVapour(layout, index, 5, severity, createVapourSample()).opacity;
      }
      return sum;
    };
    const levels = [0, 0.001, 0.25, 0.5, 0.75, 1].map(total);
    expect(levels[0]).toBe(0);
    expect(levels[1]).toBeLessThan(0.05);
    levels.slice(1).forEach((level, i) => expect(level).toBeGreaterThan(levels[i] ?? Infinity));
  });
});
