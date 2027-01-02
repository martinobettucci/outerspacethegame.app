/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { AdditiveBlending, InstancedMesh, Light, Matrix4, Quaternion, Vector3 } from 'three';
import type { Group, Material } from 'three';
import { describe, expect, it, vi } from 'vitest';

import { MAX_CITY_PLOTS, cityWindows } from './cityWindows';
import type { CityPlot, CityWindows } from './cityWindows';

const HARDWARE = ['city-lamp-hardware', 'city-parking-hardware'] as const;
const LIGHTS = [
  'city-lamp-lens',
  'city-lamp-beam',
  'city-lamp-pool',
  'city-parking-light',
] as const;
const ALL_LAYERS = [...HARDWARE, ...LIGHTS];

const SINGLE: readonly CityPlot[] = [{ x: 0, z: 0 }];
const HALF_BUILDING = 0.35;

const grid = (columns: number, rows: number, spacing = 1): CityPlot[] =>
  Array.from({ length: columns * rows }, (_, index) => ({
    x: (index % columns) * spacing,
    z: Math.floor(index / columns) * spacing,
  }));

const layer = (city: CityWindows, name: string): InstancedMesh => {
  const found = city.root.getObjectByName(name);
  if (!(found instanceof InstancedMesh)) throw new Error(`Missing instanced layer ${name}`);
  return found;
};

const materialOf = (mesh: InstancedMesh): Material => {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!material) throw new Error(`Missing material on ${mesh.name}`);
  return material;
};

const colorsOf = (city: CityWindows, name: string): number[] => {
  const attribute = layer(city, name).instanceColor;
  if (!attribute) throw new Error(`Missing instance colours on ${name}`);
  return Array.from(attribute.array);
};

/** Brightness per instance: the strongest of its three colour channels. */
const brightness = (city: CityWindows, name: string): number[] => {
  const colors = colorsOf(city, name);
  return Array.from({ length: colors.length / 3 }, (_, index) =>
    Math.max(...colors.slice(index * 3, index * 3 + 3)),
  );
};

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

const litCount = (city: CityWindows, name: string): number =>
  brightness(city, name).filter((value) => value > 0).length;

const placements = (mesh: InstancedMesh): { position: Vector3; scale: Vector3 }[] =>
  Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(index, matrix);
    const position = new Vector3();
    const scale = new Vector3();
    matrix.decompose(position, new Quaternion(), scale);
    return { position, scale };
  });

/** Every vertex of every instance, in root space. */
const vertices = (mesh: InstancedMesh): Vector3[] => {
  const attribute = mesh.geometry.getAttribute('position');
  const matrix = new Matrix4();
  const result: Vector3[] = [];
  for (let instance = 0; instance < mesh.count; instance += 1) {
    mesh.getMatrixAt(instance, matrix);
    for (let vertex = 0; vertex < attribute.count; vertex += 1) {
      result.push(
        new Vector3(
          attribute.getX(vertex),
          attribute.getY(vertex),
          attribute.getZ(vertex),
        ).applyMatrix4(matrix),
      );
    }
  }
  return result;
};

const insideBuilding = (point: Vector3, plots: readonly CityPlot[]): boolean =>
  plots.some(
    (plot) =>
      Math.abs(point.x - plot.x) < HALF_BUILDING && Math.abs(point.z - plot.z) < HALF_BUILDING,
  );

const clearance = (point: Vector3, plots: readonly CityPlot[]): number =>
  Math.min(
    ...plots.map((plot) =>
      Math.hypot(
        Math.max(0, Math.abs(point.x - plot.x) - HALF_BUILDING),
        Math.max(0, Math.abs(point.z - plot.z) - HALF_BUILDING),
      ),
    ),
  );

describe('declaration', () => {
  it('matches the agreed factory signature', () => {
    const factory: (
      seed: number,
      plots: readonly { x: number; z: number }[],
    ) => {
      root: Group;
      tick: (
        seconds: number,
        loads: readonly number[],
        night: number,
        reduced: boolean,
      ) => void;
      dispose: () => void;
    } = cityWindows;
    const city = factory(1, SINGLE);
    expect(city.root.isGroup).toBe(true);
    expect(city.tick(0, [1], 1, false)).toBeUndefined();
    expect(city.dispose()).toBeUndefined();
  });
});

describe('render budget', () => {
  it('uses six instanced meshes and no Three light at the maximum size', () => {
    const city = cityWindows(7, grid(16, 8));
    let drawables = 0;
    city.root.traverse((object) => {
      expect(object).not.toBeInstanceOf(Light);
      if (object === city.root) return;
      expect(object).toBeInstanceOf(InstancedMesh);
      drawables += 1;
    });
    expect(drawables).toBe(6);
    expect(city.root.children.map((child) => child.name).sort()).toEqual([...ALL_LAYERS].sort());
  });

  it('blends light additively without writing depth or drawing twice', () => {
    const city = cityWindows(7, SINGLE);
    for (const name of LIGHTS) {
      const material = materialOf(layer(city, name));
      expect(material.blending).toBe(AdditiveBlending);
      expect(material.transparent).toBe(true);
      expect(material.depthWrite).toBe(false);
      expect(material.depthTest).toBe(true);
    }
  });

  it('accepts 128 plots and rejects more', () => {
    expect(() => cityWindows(1, grid(16, 8))).not.toThrow();
    expect(() => cityWindows(1, grid(MAX_CITY_PLOTS + 1, 1))).toThrow(RangeError);
  });

  it('rejects non-finite coordinates', () => {
    expect(() => cityWindows(1, [{ x: Number.NaN, z: 0 }])).toThrow(RangeError);
    expect(() => cityWindows(1, [{ x: 0, z: Infinity }])).toThrow(RangeError);
  });

  it('returns an inert root for a colony without plots', () => {
    const city = cityWindows(1, []);
    expect(city.root.children).toHaveLength(0);
    expect(() => city.tick(0, [], 1, false)).not.toThrow();
    expect(() => city.dispose()).not.toThrow();
  });
});

describe('placement', () => {
  it('hangs one lamp over each corner of an isolated plot', () => {
    const city = cityWindows(3, [{ x: 4, z: -2 }]);
    const lamps = placements(layer(city, 'city-lamp-hardware'));
    expect(lamps).toHaveLength(4);
    for (const { position } of lamps) {
      expect(Math.abs(position.x - 4)).toBeCloseTo(0.5, 6);
      expect(Math.abs(position.z + 2)).toBeCloseTo(0.5, 6);
      expect(position.y).toBe(0);
    }
  });

  it.each([
    { name: 'two adjacent plots', plots: grid(2, 1), lamps: 6 },
    { name: 'a 2 x 2 block', plots: grid(2, 2), lamps: 9 },
    { name: 'plots split by a narrow gap', plots: grid(2, 1, 1.1), lamps: 6 },
    { name: 'distant plots', plots: grid(2, 1, 3), lamps: 8 },
  ])('shares corner lamps between $name', ({ plots, lamps }) => {
    const city = cityWindows(3, plots);
    expect(layer(city, 'city-lamp-hardware').count).toBe(lamps);
    expect(layer(city, 'city-parking-hardware').count).toBe(plots.length * 4);
  });

  it('stands each mast on the verge of a plot, not in the crossing', () => {
    const city = cityWindows(3, SINGLE);
    const base = vertices(layer(city, 'city-lamp-hardware')).filter((point) => point.y < 1e-6);
    expect(base.length).toBeGreaterThan(0);
    for (const point of base) {
      for (const offset of [Math.abs(point.x), Math.abs(point.z)]) {
        expect(offset).toBeGreaterThan(0.4);
        expect(offset).toBeLessThan(0.44);
      }
    }
  });

  it('keeps all geometry above ground, low, and out of buildings', () => {
    const plots = grid(3, 3);
    const city = cityWindows(11, plots);
    for (const name of ALL_LAYERS) {
      for (const point of vertices(layer(city, name))) {
        expect(point.y).toBeGreaterThanOrEqual(-1e-6);
        expect(point.y).toBeLessThan(0.31);
        expect(insideBuilding(point, plots)).toBe(false);
      }
    }
  });

  it('lays ground light at y = 0.015', () => {
    const city = cityWindows(11, grid(2, 2));
    for (const name of ['city-lamp-pool', 'city-parking-light']) {
      for (const point of vertices(layer(city, name))) expect(point.y).toBeCloseTo(0.015, 6);
    }
  });

  it('shrinks pools that would otherwise reach a staggered building', () => {
    const plots = [
      { x: 0, z: 0 },
      { x: 0.5, z: 1 },
    ];
    const city = cityWindows(11, plots);
    const pools = placements(layer(city, 'city-lamp-pool'));
    expect(pools.some(({ scale }) => scale.x < 0.19)).toBe(true);
    for (const { position, scale } of pools) {
      expect(scale.x).toBeLessThanOrEqual(clearance(position, plots));
    }
  });

  it('fades pools to zero at the rim', () => {
    const city = cityWindows(1, SINGLE);
    const { geometry } = layer(city, 'city-lamp-pool');
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    let rimVertices = 0;
    for (let index = 0; index < position.count; index += 1) {
      const radius = Math.hypot(position.getX(index), position.getZ(index));
      if (radius < 0.999) {
        expect(color.getX(index)).toBeGreaterThan(0);
      } else {
        expect(color.getX(index)).toBe(0);
        rimVertices += 1;
      }
    }
    expect(rimVertices).toBe(24);
  });

  it('does not intercept picking', () => {
    const city = cityWindows(1, SINGLE);
    for (const name of ALL_LAYERS) {
      const intersections: never[] = [];
      layer(city, name).raycast(undefined as never, intersections);
      expect(intersections).toHaveLength(0);
    }
  });
});

describe('idle state', () => {
  const expectDark = (city: CityWindows): void => {
    for (const name of LIGHTS) {
      expect(layer(city, name).visible).toBe(false);
      expect(colorsOf(city, name).every((value) => value === 0)).toBe(true);
    }
    for (const name of HARDWARE) {
      expect(layer(city, name).visible).toBe(true);
      expect(layer(city, name).count).toBeGreaterThan(0);
    }
  };

  it('is dark before the first tick', () => {
    expectDark(cityWindows(5, SINGLE));
  });

  it('returns to dark by day, at zero load, and for unusable input', () => {
    const city = cityWindows(5, SINGLE);
    const darkStates: [readonly number[], number][] = [
      [[1], 0],
      [[0], 1],
      [[], 1],
      [[Number.NaN], 1],
      [[1], Number.NaN],
      [[-3], 1],
    ];
    for (const [loads, night] of darkStates) {
      city.tick(10, [1], 1, false);
      for (const name of LIGHTS) expect(layer(city, name).visible).toBe(true);
      city.tick(11, loads, night, false);
      expectDark(city);
    }
  });
});

describe('lighting response', () => {
  it.each([
    { load: 0.25, zones: 1 },
    { load: 0.5, zones: 2 },
    { load: 0.75, zones: 3 },
    { load: 1, zones: 4 },
  ])('lights $zones of 4 zones at load $load', ({ load, zones }) => {
    const city = cityWindows(9, SINGLE);
    city.tick(0, [load], 1, true);
    expect(litCount(city, 'city-parking-light')).toBe(zones);
    expect(litCount(city, 'city-lamp-pool')).toBe(zones);
  });

  it('keeps total light proportional between whole zones', () => {
    const city = cityWindows(9, SINGLE);
    city.tick(0, [1], 1, true);
    const full = sum(brightness(city, 'city-parking-light'));
    for (const load of [0.1, 0.33, 0.6, 0.9]) {
      city.tick(0, [load], 1, true);
      expect(sum(brightness(city, 'city-parking-light')) / full).toBeCloseTo(load, 5);
    }
  });

  it('drives each plot from its own load', () => {
    const city = cityWindows(9, grid(2, 1));
    city.tick(0, [0, 1], 1, true);
    const markers = brightness(city, 'city-parking-light');
    expect(markers.slice(0, 4).every((value) => value === 0)).toBe(true);
    expect(markers.slice(4).every((value) => value > 0)).toBe(true);
    // The two lamps on the common edge serve the busy plot as well.
    expect(litCount(city, 'city-lamp-pool')).toBe(4);
  });

  it('fades in smoothly and monotonically with night', () => {
    const city = cityWindows(9, SINGLE);
    city.tick(0, [1], 1, true);
    const full = sum(brightness(city, 'city-lamp-lens'));
    let previous = 0;
    for (let step = 0; step <= 100; step += 1) {
      city.tick(0, [1], step / 100, true);
      const level = sum(brightness(city, 'city-lamp-lens')) / full;
      expect(level).toBeGreaterThanOrEqual(previous);
      expect(level - previous).toBeLessThan(0.02);
      previous = level;
    }
    expect(previous).toBeCloseTo(1, 6);
  });

  it('clamps excessive input and stays within the glow limits', () => {
    const city = cityWindows(9, SINGLE);
    city.tick(0, [50], 9, true);
    expect(Math.max(...brightness(city, 'city-lamp-pool'))).toBeLessThanOrEqual(0.2001);
    expect(Math.max(...brightness(city, 'city-lamp-beam'))).toBeLessThanOrEqual(0.0701);
    expect(Math.max(...brightness(city, 'city-lamp-lens'))).toBeLessThanOrEqual(1.0001);
  });
});

describe('motion', () => {
  it('shimmers slowly within 2.5 % of the still level', () => {
    const city = cityWindows(21, SINGLE);
    city.tick(0, [1], 1, true);
    const still = brightness(city, 'city-lamp-lens')[0] ?? 0;
    expect(still).toBeGreaterThan(0);

    const samples = Array.from({ length: 30 * 60 }, (_, frame) => {
      city.tick(frame / 30, [1], 1, false);
      return (brightness(city, 'city-lamp-lens')[0] ?? 0) / still;
    });
    const low = Math.min(...samples);
    const high = Math.max(...samples);
    expect(low).toBeGreaterThanOrEqual(0.9749);
    expect(high).toBeLessThanOrEqual(1.0251);
    expect(high - low).toBeGreaterThan(0.01);

    const largestStep = samples.reduce((largest, sample, index) => {
      const before = samples[index - 1] ?? sample;
      return Math.max(largest, Math.abs(sample - before));
    }, 0);
    expect(largestStep).toBeLessThan(0.001);
  });

  it('is completely still, and uploads nothing, in reduced mode', () => {
    const city = cityWindows(21, grid(2, 2));
    const loads = [0.2, 0.4, 0.7, 1];
    city.tick(0, loads, 0.8, true);
    const before = LIGHTS.map((name) => colorsOf(city, name));
    const versions = LIGHTS.map((name) => layer(city, name).instanceColor?.version);
    for (const seconds of [0.016, 1, 37.5, 90_000, Number.NaN]) {
      city.tick(seconds, loads, 0.8, true);
    }
    expect(LIGHTS.map((name) => colorsOf(city, name))).toEqual(before);
    expect(LIGHTS.map((name) => layer(city, name).instanceColor?.version)).toEqual(versions);
  });
});

describe('repeatability', () => {
  const snapshot = (city: CityWindows): number[][] => [
    ...ALL_LAYERS.map((name) => Array.from(layer(city, name).instanceMatrix.array)),
    ...LIGHTS.map((name) => colorsOf(city, name)),
  ];

  it('rebuilds the same city from the same inputs', () => {
    const plots = grid(3, 2);
    const loads = [0.1, 0.3, 0.5, 0.7, 0.9, 1];
    const first = cityWindows(42, plots);
    const second = cityWindows(42, plots);
    // A different history must not matter: tick() keeps no lighting state.
    second.tick(3, [1, 1], 0.2, false);
    first.tick(12.5, loads, 0.9, false);
    second.tick(12.5, loads, 0.9, false);
    expect(snapshot(second)).toEqual(snapshot(first));
  });

  it('varies with the seed', () => {
    const plots = grid(3, 2);
    expect(snapshot(cityWindows(42, plots))).not.toEqual(snapshot(cityWindows(43, plots)));
  });

  it('leaves caller data untouched', () => {
    const plots = Object.freeze(grid(2, 2).map((plot) => Object.freeze(plot)));
    const loads = Object.freeze([0.5, 0.5, 0.5, 0.5]);
    const city = cityWindows(42, plots);
    expect(() => city.tick(1, loads, 1, false)).not.toThrow();
  });
});

describe('dispose', () => {
  it('releases every GPU resource exactly once and becomes inert', () => {
    const city = cityWindows(2, SINGLE);
    const meshes = ALL_LAYERS.map((name) => layer(city, name));
    const released = vi.fn();
    for (const mesh of meshes) {
      mesh.addEventListener('dispose', released);
      mesh.geometry.addEventListener('dispose', released);
      materialOf(mesh).addEventListener('dispose', released);
    }

    city.dispose();
    city.dispose();
    expect(released).toHaveBeenCalledTimes(ALL_LAYERS.length * 3);
    expect(city.root.children).toHaveLength(0);

    city.tick(0, [1], 1, false);
    for (const mesh of meshes.slice(HARDWARE.length)) expect(mesh.visible).toBe(false);
  });

  it('does not affect another city', () => {
    const first = cityWindows(2, SINGLE);
    const second = cityWindows(2, SINGLE);
    first.dispose();
    second.tick(0, [1], 1, true);
    expect(second.root.children).toHaveLength(6);
    expect(litCount(second, 'city-lamp-pool')).toBe(4);
  });
});
