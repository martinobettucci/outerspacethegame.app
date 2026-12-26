/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  LANDFALL_BOUNDS_RADIUS,
  LANDFALL_PERIODS,
  LANDFALL_STORMS,
  createLandfallFrame,
  cyclePhase,
  landfallFieldOfView,
  landfallFrame,
  landfallTraits,
  makeLandfall,
  orbitOrientation,
} from './landfall';
import type { Landfall, LandfallClimate, LandfallGrade } from './landfall';

const CLIMATES: readonly LandfallClimate[] = ['temperate', 'hot', 'cold', 'poison'];
const GRADES: readonly LandfallGrade[] = ['A', 'B', 'C', 'D', 'E', 'F'];

type Layer = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

function layersOf(landfall: Landfall): Layer[] {
  const layers: Layer[] = [];
  landfall.root.traverse((object) => {
    if (object instanceof THREE.Mesh) layers.push(object as Layer);
  });
  return layers;
}

function layer(landfall: Landfall, name: string): Layer {
  const found = layersOf(landfall).find((mesh) => mesh.name === name);
  if (!found) throw new Error(`Missing layer ${name}`);
  return found;
}

function uniformValue(mesh: Layer, name: string): unknown {
  const holder = mesh.material.uniforms[name];
  if (!holder) throw new Error(`Missing uniform ${name}`);
  return holder.value;
}

function flatten(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (value instanceof THREE.Color) return [value.r, value.g, value.b];
  if (value instanceof THREE.Vector2) return [value.x, value.y];
  if (value instanceof THREE.Vector3) return [value.x, value.y, value.z];
  if (value instanceof THREE.Vector4) return [value.x, value.y, value.z, value.w];
  throw new Error('Unexpected uniform type');
}

function snapshotOf(layers: readonly Layer[]): number[] {
  return layers.flatMap((mesh) => [
    mesh.quaternion.x,
    mesh.quaternion.y,
    mesh.quaternion.z,
    mesh.quaternion.w,
    ...Object.keys(mesh.material.uniforms)
      .sort()
      .flatMap((name) => flatten(uniformValue(mesh, name))),
  ]);
}

const snapshot = (landfall: Landfall): number[] => snapshotOf(layersOf(landfall));

/** Runs a check against a world and always releases it. */
function withWorld(
  check: (landfall: Landfall) => void,
  seed = 7,
  climate: LandfallClimate = 'temperate',
  grade: LandfallGrade = 'B',
): void {
  const landfall = makeLandfall(seed, climate, grade);
  try {
    check(landfall);
  } finally {
    landfall.dispose();
  }
}

describe('cyclePhase', () => {
  it('wraps positive and negative times into [0, 1)', () => {
    expect(cyclePhase(25, 10)).toBeCloseTo(0.5);
    expect(cyclePhase(-2.5, 10)).toBeCloseTo(0.75);
    for (const seconds of [0, -0, -1e-30, 10, -10, 1e12, -1e12, Number.MAX_VALUE]) {
      const phase = cyclePhase(seconds, 10);
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(1);
    }
  });

  it('falls back to zero for unusable input', () => {
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      expect(cyclePhase(bad, 10)).toBe(0);
      expect(cyclePhase(3, bad)).toBe(0);
    }
    expect(cyclePhase(3, 0)).toBe(0);
    expect(cyclePhase(3, -4)).toBe(0);
  });
});

describe('landfallFrame', () => {
  it('is deterministic and changes with time', () => {
    expect(landfallFrame(12.5, false, false)).toEqual(landfallFrame(12.5, false, false));
    expect(landfallFrame(12.5, false, false)).not.toEqual(landfallFrame(13, false, false));
  });

  it('writes into the supplied target', () => {
    const target = createLandfallFrame();
    expect(landfallFrame(40, false, false, target)).toBe(target);
    expect(target).toEqual(landfallFrame(40, false, false));
  });

  it('treats non-finite times as zero', () => {
    const origin = landfallFrame(0, false, false);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      expect(landfallFrame(bad, false, false)).toEqual(origin);
    }
  });

  it('holds one still pose without a survey band under reduced motion', () => {
    const still = landfallFrame(0, false, true);
    expect(landfallFrame(8, false, true)).toEqual(still);
    expect(landfallFrame(98_765, false, true)).toEqual(still);
    expect(still.survey).toBe(0);
  });

  it('surveys only unsettled worlds and hides the band when it wraps', () => {
    const { scan } = LANDFALL_PERIODS;
    expect(landfallFrame(scan / 2, false, false).survey).toBe(1);
    expect(landfallFrame(scan / 2, true, false).survey).toBe(0);
    expect(landfallFrame(0, false, false).survey).toBe(0);
    expect(landfallFrame(scan - 1e-4, false, false).survey).toBeLessThan(1e-6);
  });

  it('stays bounded over very long sessions', () => {
    for (const seconds of [-1e9, 1e9, 1e15, Number.MAX_VALUE]) {
      const frame = landfallFrame(seconds, false, false);
      for (const value of Object.values(frame)) {
        expect(Number.isFinite(value)).toBe(true);
        expect(Math.abs(value)).toBeLessThanOrEqual(Math.PI * 4);
      }
    }
  });
});

describe('orbitOrientation', () => {
  it('matches the composed rotations', () => {
    const x = new THREE.Vector3(1, 0, 0);
    const y = new THREE.Vector3(0, 1, 0);
    for (const [node, inclination, angle] of [
      [0, 0, 0],
      [0.4, 0.3, 1.2],
      [-0.7, 0.5, 5.9],
      [2.1, -0.4, -3],
    ] as const) {
      const expected = new THREE.Quaternion()
        .setFromAxisAngle(y, node)
        .multiply(new THREE.Quaternion().setFromAxisAngle(x, inclination))
        .multiply(new THREE.Quaternion().setFromAxisAngle(y, angle));
      const actual = orbitOrientation(node, inclination, angle);
      expect(actual.length()).toBeCloseTo(1, 12);
      expect(actual.x).toBeCloseTo(expected.x, 12);
      expect(actual.y).toBeCloseTo(expected.y, 12);
      expect(actual.z).toBeCloseTo(expected.z, 12);
      expect(actual.w).toBeCloseTo(expected.w, 12);
    }
  });

  it('keeps an orbiting point in its plane at a constant radius', () => {
    const pole = new THREE.Vector3(0, 1, 0).applyQuaternion(orbitOrientation(0.3, 0.45, 0));
    for (let step = 0; step < 16; step += 1) {
      const orientation = orbitOrientation(0.3, 0.45, (step / 16) * Math.PI * 2);
      const point = new THREE.Vector3(0, 0, LANDFALL_BOUNDS_RADIUS).applyQuaternion(orientation);
      expect(point.length()).toBeCloseTo(LANDFALL_BOUNDS_RADIUS, 12);
      expect(point.dot(pole)).toBeCloseTo(0, 12);
    }
  });

  it('returns a unit quaternion for non-finite angles', () => {
    expect(orbitOrientation(Number.NaN, Infinity, -Infinity).toArray()).toEqual([0, 0, 0, 1]);
  });
});

describe('landfallFieldOfView', () => {
  const distance = new THREE.Vector3(1.25, 0.6, 3).length();

  it('encloses the bounds from the reference camera', () => {
    const half = THREE.MathUtils.degToRad(landfallFieldOfView(distance, 1) / 2);
    expect(Math.sin(half) * distance).toBeCloseTo(LANDFALL_BOUNDS_RADIUS, 10);
  });

  it('widens for portrait canvases only', () => {
    const square = landfallFieldOfView(distance, 1);
    expect(landfallFieldOfView(distance, 0.6)).toBeGreaterThan(square);
    expect(landfallFieldOfView(distance, 1.8)).toBe(square);
  });

  it('stays usable for invalid input', () => {
    for (const [d, a] of [
      [Number.NaN, 1],
      [0, 1],
      [3, 0],
      [3, Number.NaN],
    ] as const) {
      const fov = landfallFieldOfView(d, a);
      expect(fov).toBeGreaterThan(0);
      expect(fov).toBeLessThan(180);
    }
  });
});

describe('landfallTraits', () => {
  it('is deterministic and sensitive to the seed', () => {
    expect(landfallTraits(42, 'cold', 'D')).toEqual(landfallTraits(42, 'cold', 'D'));
    const offsets = [0, 1, 2, -1, 0.5, 0.25, 1e9].map((seed) =>
      landfallTraits(seed, 'cold', 'D').offset.join(),
    );
    expect(new Set(offsets).size).toBe(offsets.length);
  });

  it('falls back for invalid seeds, climates and grades', () => {
    const reference = landfallTraits(0, 'temperate', 'C');
    expect(landfallTraits(Number.NaN, 'temperate', 'C')).toEqual(reference);
    expect(landfallTraits(Infinity, 'temperate', 'C')).toEqual(reference);
    expect(landfallTraits(0, 'toString' as LandfallClimate, 'Z' as LandfallGrade)).toEqual(reference);
  });

  it('gets drier, barer and more rugged from A to F', () => {
    for (const climate of CLIMATES) {
      const worlds = GRADES.map((grade) => landfallTraits(3, climate, grade));
      worlds.slice(1).forEach((world, index) => {
        const better = worlds[index];
        if (!better) throw new Error('Missing grade');
        expect(world.sea).toBeLessThan(better.sea);
        expect(world.barren).toBeGreaterThan(better.barren);
        expect(Math.abs(world.relief)).toBeGreaterThan(Math.abs(better.relief));
      });
    }
  });

  it('places storm eyes on the unit sphere, winding by hemisphere', () => {
    for (const climate of CLIMATES) {
      const { storms } = landfallTraits(11, climate, 'A');
      expect(storms).toHaveLength(LANDFALL_STORMS);
      for (const storm of storms) {
        expect(Math.hypot(storm.x, storm.y, storm.z)).toBeCloseTo(1, 12);
        expect(Math.sign(storm.twist)).toBe(-Math.sign(storm.y));
      }
    }
  });
});

describe('makeLandfall', () => {
  it('produces identical worlds from identical input', () => {
    withWorld((first) => {
      withWorld((second) => {
        first.sample(31.4, true, false);
        second.sample(31.4, true, false);
        expect(snapshot(first)).toEqual(snapshot(second));
      });
    });
  });

  it('does not depend on the order of samples', () => {
    withWorld((landfall) => {
      landfall.sample(20, false, false);
      const expected = snapshot(landfall);
      landfall.sample(900, true, false);
      expect(snapshot(landfall)).not.toEqual(expected);
      landfall.sample(5, false, true);
      landfall.sample(20, false, false);
      expect(snapshot(landfall)).toEqual(expected);
    });
  });

  it('keeps every uniform finite for all worlds and hostile input', () => {
    for (const climate of CLIMATES) {
      for (const grade of GRADES) {
        for (const seed of [0, -17, Number.NaN, Infinity, Number.MAX_VALUE]) {
          withWorld(
            (landfall) => {
              for (const seconds of [0, -3, 1e15, Number.NaN, -Infinity]) {
                landfall.sample(seconds, true, false);
                expect(snapshot(landfall).every(Number.isFinite)).toBe(true);
              }
            },
            seed,
            climate,
            grade,
          );
        }
      }
    }
  });

  it('freezes under reduced motion but still reports settlement', () => {
    withWorld((landfall) => {
      landfall.sample(3, false, true);
      const still = snapshot(landfall);
      landfall.sample(300, false, true);
      expect(snapshot(landfall)).toEqual(still);

      const surface = layer(landfall, 'landfall-surface');
      expect(uniformValue(surface, 'uSettled')).toBe(0);
      landfall.sample(300, true, true);
      expect(uniformValue(surface, 'uSettled')).toBe(1);
    });
  });

  it('keeps the sun fixed relative to the root while layers rotate', () => {
    withWorld((landfall) => {
      const reference = uniformValue(layer(landfall, 'landfall-air'), 'uSun') as THREE.Vector3;
      for (const seconds of [0, 47, 211]) {
        landfall.sample(seconds, false, false);
        for (const mesh of layersOf(landfall)) {
          const sun = (uniformValue(mesh, 'uSun') as THREE.Vector3)
            .clone()
            .applyQuaternion(mesh.quaternion);
          expect(sun.distanceTo(reference)).toBeLessThan(1e-12);
        }
      }
    });
  });

  it('aligns ground shadows with the cloud deck', () => {
    withWorld((landfall) => {
      landfall.sample(333, false, false);
      const surface = layer(landfall, 'landfall-surface');
      const clouds = layer(landfall, 'landfall-clouds');
      const turn = uniformValue(surface, 'uCloudTurn') as THREE.Vector2;
      const point = new THREE.Vector3(0.48, 0.6, -0.64);
      // Same expression as the surface shader.
      const inDeck = new THREE.Vector3(
        turn.x * point.x + turn.y * point.z,
        point.y,
        turn.x * point.z - turn.y * point.x,
      );
      const fromGround = point.clone().applyQuaternion(surface.quaternion);
      expect(inDeck.applyQuaternion(clouds.quaternion).distanceTo(fromGround)).toBeLessThan(1e-12);
    });
  });

  it('gives each climate its own palette and shader variant', () => {
    const palettes = new Set<string>();
    const variants = new Set<unknown>();
    for (const climate of CLIMATES) {
      withWorld(
        (landfall) => {
          const surface = layer(landfall, 'landfall-surface');
          palettes.add(
            ['uDeep', 'uLow', 'uMid', 'uPeak', 'uHaze']
              .flatMap((name) => flatten(uniformValue(surface, name)))
              .join(),
          );
          variants.add(surface.material.defines?.['LF_CLIMATE']);
        },
        5,
        climate,
      );
    }
    expect(palettes.size).toBe(CLIMATES.length);
    expect(variants.size).toBe(CLIMATES.length);
  });

  it('stays within four draws, two geometries and the declared bounds', () => {
    withWorld((landfall) => {
      const layers = layersOf(landfall);
      expect(layers).toHaveLength(4);
      expect(new Set(layers.map((mesh) => mesh.geometry)).size).toBe(2);
      for (const mesh of layers) {
        mesh.geometry.computeBoundingBox();
        const position = mesh.geometry.getAttribute('position');
        const point = new THREE.Vector3();
        let radius = 0;
        for (let index = 0; index < position.count; index += 1) {
          point.fromBufferAttribute(position, index);
          radius = Math.max(radius, point.length() * mesh.scale.x);
        }
        expect(radius).toBeLessThanOrEqual(LANDFALL_BOUNDS_RADIUS + 1e-6);
      }
    });
  });

  it('writes transparent layers without depth', () => {
    withWorld((landfall) => {
      for (const mesh of layersOf(landfall)) {
        const isGround = mesh.name === 'landfall-surface';
        expect(mesh.material.transparent).toBe(!isGround);
        expect(mesh.material.depthWrite).toBe(isGround);
      }
    });
  });

  it('reuses every object while sampling', () => {
    withWorld((landfall) => {
      const objects = (): unknown[] =>
        layersOf(landfall).flatMap((mesh) => [
          mesh,
          mesh.geometry,
          mesh.material,
          mesh.quaternion,
          ...Object.values(mesh.material.uniforms),
          ...Object.values(mesh.material.uniforms)
            .map((holder): unknown => holder.value)
            .filter((value) => typeof value === 'object'),
        ]);
      const before = objects();
      for (let step = 0; step < 50; step += 1) landfall.sample(step * 1.7, step % 2 === 0, false);
      const after = objects();
      expect(after).toHaveLength(before.length);
      expect(after.every((object, index) => object === before[index])).toBe(true);
    });
  });
});

describe('shaders', () => {
  it('declares exactly the uniforms that are supplied', () => {
    withWorld((landfall) => {
      for (const { material } of layersOf(landfall)) {
        const source = `${material.vertexShader}\n${material.fragmentShader}`;
        const declared = [...source.matchAll(/^\s*uniform\s+\w+\s+(\w+)/gm)].map((match) => match[1]);
        expect(new Set(declared).size).toBe(declared.length);
        expect([...declared].sort()).toEqual(Object.keys(material.uniforms).sort());
      }
    });
  });

  it('sizes the storm array like the shader', () => {
    withWorld((landfall) => {
      const { material } = layer(landfall, 'landfall-surface');
      expect(material.fragmentShader).toContain(`uStorms[${LANDFALL_STORMS}]`);
      expect(material.uniforms['uStorms']?.value).toHaveLength(LANDFALL_STORMS);
    });
  });

  it('uses GLSL1 syntax and chunks known to this version of three', () => {
    const chunks = THREE.ShaderChunk as unknown as Record<string, string | undefined>;
    withWorld((landfall) => {
      for (const { material } of layersOf(landfall)) {
        const source = `${material.vertexShader}\n${material.fragmentShader}`;
        expect(material.glslVersion).toBeNull();
        expect(source).not.toMatch(/#version|\bundefined\b|\bNaN\b|\btexture\s*\(/);
        expect(source.split('{')).toHaveLength(source.split('}').length);
        expect(source.split('(')).toHaveLength(source.split(')').length);

        const includes = [...source.matchAll(/#include <(\w+)>/g)].map((match) => match[1] ?? '');
        expect(includes).toEqual(expect.arrayContaining(['tonemapping_fragment', 'colorspace_fragment']));
        for (const name of includes) expect(chunks[name], name).toBeTypeOf('string');
      }
    });
  });
});

describe('dispose', () => {
  it('releases each geometry and material once and detaches the root', () => {
    const landfall = makeLandfall(9, 'poison', 'E');
    const scene = new THREE.Scene();
    scene.add(landfall.root);

    const layers = layersOf(landfall);
    const geometries = [...new Set(layers.map((mesh) => mesh.geometry))];
    const materials = [...new Set(layers.map((mesh) => mesh.material))];
    const released = vi.fn();
    for (const geometry of geometries) geometry.addEventListener('dispose', () => released(geometry));
    for (const material of materials) material.addEventListener('dispose', () => released(material));

    landfall.dispose();
    landfall.dispose();

    expect(released).toHaveBeenCalledTimes(geometries.length + materials.length);
    expect(new Set(released.mock.calls.map((call) => call[0])).size).toBe(
      geometries.length + materials.length,
    );
    expect(landfall.root.parent).toBeNull();
    expect(landfall.root.children).toHaveLength(0);
  });

  it('ignores samples after disposal', () => {
    const landfall = makeLandfall(9, 'hot', 'C');
    const layers = layersOf(landfall);
    const before = snapshotOf(layers);
    landfall.dispose();
    expect(() => landfall.sample(77, true, false)).not.toThrow();
    expect(snapshotOf(layers)).toEqual(before);
  });

  it('does not affect other worlds', () => {
    withWorld((survivor) => {
      const released = vi.fn();
      for (const mesh of layersOf(survivor)) {
        mesh.geometry.addEventListener('dispose', released);
        mesh.material.addEventListener('dispose', released);
      }
      makeLandfall(7, 'temperate', 'B').dispose();
      expect(released).not.toHaveBeenCalled();
    });
  });
});
