/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { aerosolCurtain, type AerosolCurtain } from './aerosolCurtain';

const HALF_X = 4;
const HALF_Z = 3;
const FLOOR_Y = 0.15;
const CEILING_Y = 1.2;
const NOISE_PERIOD = 256;
const EPSILON = 1e-5;
const TAU = Math.PI * 2;
const SEEDS = [0, 1, 7, 42, 1337, -5, 0.25, 2 ** 40];

interface CurtainUniforms {
  uSeed: { value: THREE.Vector3 };
  uChurn: { value: number };
  uDrift: { value: Float32Array };
  uLayer: { value: Float32Array };
  uObscuration: { value: number };
  uColumn: { value: number };
}

interface CompiledShader {
  uniforms: Record<string, THREE.IUniform>;
  vertexShader: string;
  fragmentShader: string;
}

function at(values: ArrayLike<number>, index: number): number {
  const value = values[index];
  if (value === undefined) throw new Error(`no value at index ${index}`);
  return value;
}

function meshesOf(curtain: AerosolCurtain): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  curtain.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function meshNamed(curtain: AerosolCurtain, name: string): THREE.Mesh {
  const mesh = meshesOf(curtain).find((candidate) => candidate.name === `aerosol-curtain-${name}`);
  if (mesh === undefined) throw new Error(`missing mesh ${name}`);
  return mesh;
}

function flockNamed(curtain: AerosolCurtain, name: 'billows' | 'wisps'): THREE.InstancedMesh {
  const mesh = meshNamed(curtain, name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function flocksOf(curtain: AerosolCurtain): THREE.InstancedMesh[] {
  return [flockNamed(curtain, 'billows'), flockNamed(curtain, 'wisps')];
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  if (!(mesh.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error(`${mesh.name} does not use a standard material`);
  }
  return mesh.material;
}

/** Runs the material's compile hook on the real Three.js shader, without WebGL. */
function compile(material: THREE.MeshStandardMaterial): CompiledShader {
  const source = THREE.ShaderLib.standard;
  const shader: CompiledShader = {
    uniforms: THREE.UniformsUtils.clone(source.uniforms) as Record<string, THREE.IUniform>,
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  };
  material.onBeforeCompile(
    shader as unknown as Parameters<typeof material.onBeforeCompile>[0],
    undefined as unknown as THREE.WebGLRenderer,
  );
  return shader;
}

/** The live uniform objects the renderer would read. */
function uniformsOf(curtain: AerosolCurtain): CurtainUniforms {
  const { uniforms } = compile(materialOf(meshNamed(curtain, 'lower-strata')));
  return uniforms as unknown as CurtainUniforms;
}

function bodyOf(flock: THREE.InstancedMesh): THREE.InstancedBufferAttribute {
  const attribute = flock.geometry.getAttribute('aBody');
  if (!(attribute instanceof THREE.InstancedBufferAttribute)) throw new Error('missing aBody');
  return attribute;
}

interface InstanceState {
  x: number;
  y: number;
  z: number;
  phase: number;
  fade: number;
}

function instancesOf(flock: THREE.InstancedMesh): InstanceState[] {
  const matrices = flock.instanceMatrix.array;
  const body = bodyOf(flock).array;
  return Array.from({ length: flock.count }, (_, index) => ({
    x: at(matrices, index * 16 + 12),
    y: at(matrices, index * 16 + 13),
    z: at(matrices, index * 16 + 14),
    phase: at(body, index * 3),
    fade: at(body, index * 3 + 1),
  }));
}

/** Everything that defines the picture, as plain numbers. */
function snapshot(curtain: AerosolCurtain): number[] {
  const uniforms = uniformsOf(curtain);
  return [
    ...uniforms.uSeed.value.toArray(),
    uniforms.uChurn.value,
    ...uniforms.uDrift.value,
    ...uniforms.uLayer.value,
    uniforms.uObscuration.value,
    uniforms.uColumn.value,
    ...flocksOf(curtain).flatMap((flock) => [
      ...Array.from(flock.instanceMatrix.array),
      ...Array.from(bodyOf(flock).array),
    ]),
  ];
}

function isDrawn(curtain: AerosolCurtain): boolean {
  return meshesOf(curtain).every((mesh) => {
    for (let node: THREE.Object3D | null = mesh; node !== null; node = node.parent) {
      if (!node.visible) return false;
    }
    return true;
  });
}

describe('structure and budget', () => {
  it('stays below eight draw calls, with nothing but meshes', () => {
    const curtain = aerosolCurtain(1);
    const meshes = meshesOf(curtain);
    expect(meshes).toHaveLength(4);
    for (const mesh of meshes) {
      const material = materialOf(mesh);
      // A two-sided transparent material doubles its draw calls without this flag.
      expect(material.side !== THREE.DoubleSide || material.forceSinglePass).toBe(true);
      expect(mesh.geometry.groups).toHaveLength(0);
    }
    curtain.group.traverse((object) => {
      expect(object instanceof THREE.Light).toBe(false);
      expect(object instanceof THREE.Sprite).toBe(false);
      expect(object instanceof THREE.Points).toBe(false);
    });
  });

  it('keeps the triangle count modest', () => {
    const triangles = meshesOf(aerosolCurtain(1)).reduce((total, mesh) => {
      const { index } = mesh.geometry;
      const corners = index?.count ?? mesh.geometry.getAttribute('position').count;
      const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      return total + (corners / 3) * copies;
    }, 0);
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThan(50_000);
  });

  it('uses lit, transparent, texture-free materials that do not write depth', () => {
    for (const mesh of meshesOf(aerosolCurtain(1))) {
      const material = materialOf(mesh);
      expect(material.transparent).toBe(true);
      expect(material.depthWrite).toBe(false);
      expect(material.depthTest).toBe(true);
      expect(material.metalness).toBe(0);
      expect(Object.values(material).some((value) => value instanceof THREE.Texture)).toBe(false);
    }
  });

  it('gives every mesh the same bounds, enclosing the whole bank', () => {
    const corner = new THREE.Vector3(HALF_X, CEILING_Y, HALF_Z);
    const centers = meshesOf(aerosolCurtain(1)).map((mesh) => {
      const sphere =
        mesh instanceof THREE.InstancedMesh ? mesh.boundingSphere : mesh.geometry.boundingSphere;
      if (sphere === null) throw new Error('bounds must be set explicitly');
      expect(sphere.center.distanceTo(corner)).toBeLessThanOrEqual(sphere.radius + EPSILON);
      return sphere.center.toArray();
    });
    for (const center of centers) expect(center).toEqual(centers[0]);
  });

  it('creates its meshes in back-to-front order', () => {
    const curtain = aerosolCurtain(1);
    const ids = ['lower-strata', 'billows', 'upper-strata', 'wisps'].map(
      (name) => meshNamed(curtain, name).id,
    );
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    for (const mesh of meshesOf(curtain)) expect(mesh.renderOrder).toBe(0);
  });

  it('lets pointer picking through', () => {
    const curtain = aerosolCurtain(1);
    curtain.tick(3, 1, false);
    curtain.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(curtain.group, true)).toEqual([]);
  });
});

describe('strata geometry', () => {
  it.each(['lower-strata', 'upper-strata'])('%s fills the footprint, facing up', (name) => {
    const { geometry } = meshNamed(aerosolCurtain(3), name);
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    if (index === null) throw new Error('strata must be indexed');

    const box = new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute);
    expect(box.min.x).toBeCloseTo(-HALF_X, 5);
    expect(box.max.x).toBeCloseTo(HALF_X, 5);
    expect(box.min.z).toBeCloseTo(-HALF_Z, 5);
    expect(box.max.z).toBeCloseTo(HALF_Z, 5);

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let previousHeight = -Infinity;
    let downward = 0;
    let outOfOrder = 0;
    for (let corner = 0; corner < index.count; corner += 3) {
      a.fromBufferAttribute(position, index.getX(corner));
      b.fromBufferAttribute(position, index.getX(corner + 1));
      c.fromBufferAttribute(position, index.getX(corner + 2));
      if (a.y < previousHeight) outOfOrder += 1;
      previousHeight = a.y;
      if (b.sub(a).cross(c.sub(a)).y <= 0) downward += 1;
    }
    expect(downward).toBe(0);
    expect(outOfOrder).toBe(0);
  });

  it('cannot be displaced out of the altitude band', () => {
    const curtain = aerosolCurtain(3);
    const traits = uniformsOf(curtain).uLayer.value;
    const seen = new Set<number>();
    for (const name of ['lower-strata', 'upper-strata']) {
      const { geometry } = meshNamed(curtain, name);
      const position = geometry.getAttribute('position');
      const layer = geometry.getAttribute('aLayer');
      for (let vertex = 0; vertex < position.count; vertex += 1) {
        const id = layer.getX(vertex);
        if (seen.has(id)) continue;
        seen.add(id);
        const relief = at(traits, id * 4);
        expect(relief).toBeGreaterThan(0);
        expect(position.getY(vertex) - relief).toBeGreaterThanOrEqual(FLOOR_Y - EPSILON);
        expect(position.getY(vertex) + relief).toBeLessThanOrEqual(CEILING_Y + EPSILON);
      }
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('obscuration', () => {
  it('draws nothing before the first tick or at zero', () => {
    const curtain = aerosolCurtain(1);
    expect(isDrawn(curtain)).toBe(false);
    curtain.tick(1, 0.8, false);
    expect(isDrawn(curtain)).toBe(true);
    curtain.tick(2, 0, false);
    expect(isDrawn(curtain)).toBe(false);
    expect(uniformsOf(curtain).uColumn.value).toBe(0);
    expect(uniformsOf(curtain).uObscuration.value).toBe(0);
  });

  it('thickens monotonically', () => {
    const curtain = aerosolCurtain(1);
    const uniforms = uniformsOf(curtain);
    const columns = [0, 0.1, 0.25, 0.5, 0.75, 1].map((obscuration) => {
      curtain.tick(4, obscuration, false);
      return uniforms.uColumn.value;
    });
    for (let index = 1; index < columns.length; index += 1) {
      expect(at(columns, index)).toBeGreaterThan(at(columns, index - 1));
    }
  });

  it('is near-opaque at one, even through its thinnest spots', () => {
    const curtain = aerosolCurtain(1);
    curtain.tick(4, 1, false);
    const { uColumn, uLayer } = uniformsOf(curtain);
    let weights = 0;
    let thinnest = 0;
    for (let layer = 0; layer < uLayer.value.length / 4; layer += 1) {
      const weight = at(uLayer.value, layer * 4 + 1);
      const floor = at(uLayer.value, layer * 4 + 2);
      expect(floor).toBeLessThan(1); // below 1, density still varies: no flat wall
      weights += weight;
      thinnest += weight * floor;
    }
    expect(weights).toBeCloseTo(1, 5);
    // Beer-Lambert transmittance, looking straight down away from the rim.
    expect(Math.exp(-uColumn.value * thinnest)).toBeLessThan(0.05);
  });

  it('leaves the visibility and transform of the group to the host', () => {
    const curtain = aerosolCurtain(1);
    curtain.group.visible = false;
    curtain.group.position.set(5, 6, 7);
    curtain.tick(1, 1, false);
    expect(curtain.group.visible).toBe(false);
    curtain.group.visible = true;
    curtain.tick(2, 0, false);
    expect(curtain.group.visible).toBe(true);
    expect(curtain.group.position.toArray()).toEqual([5, 6, 7]);
  });
});

describe('motion', () => {
  it('drifts every layer toward +X at a constant pace, faster with height', () => {
    const curtain = aerosolCurtain(9);
    const { uDrift } = uniformsOf(curtain);
    const samples = [0, 10, 20, 40].map((seconds) => {
      curtain.tick(seconds, 1, false);
      return Array.from(uDrift.value);
    });
    const [start, ten, twenty, forty] = samples;
    if (!start || !ten || !twenty || !forty) throw new Error('missing samples');
    let below = 0;
    for (let layer = 0; layer < start.length; layer += 1) {
      const step = at(ten, layer) - at(start, layer);
      expect(step).toBeGreaterThan(below);
      expect(at(twenty, layer) - at(ten, layer)).toBeCloseTo(step, 4);
      expect(at(forty, layer) - at(twenty, layer)).toBeCloseTo(2 * step, 4);
      below = step;
    }
    // The pattern is sampled upwind of each point, hence travels toward +X.
    const { vertexShader } = compile(materialOf(meshNamed(curtain, 'lower-strata')));
    expect(vertexShader).toMatch(/ground\.x \* [\d.]+ - uDrift\[layer\]/);
  });

  it('carries billows and wisps toward +X and only returns them while invisible', () => {
    const curtain = aerosolCurtain(21);
    const flocks = flocksOf(curtain);
    curtain.tick(0, 1, false);
    let previous = flocks.map(instancesOf);
    let returns = 0;
    for (let step = 1; step <= 480; step += 1) {
      curtain.tick(step * 0.25, 1, false);
      const current = flocks.map(instancesOf);
      current.forEach((instances, flock) => {
        instances.forEach((instance, index) => {
          const before = previous[flock]?.[index];
          if (before === undefined) throw new Error('missing instance');
          const travelled = instance.x - before.x;
          if (travelled > 0) {
            expect(travelled).toBeLessThan(0.1);
          } else {
            returns += 1;
            expect(before.fade).toBeLessThan(0.03);
            expect(instance.fade).toBeLessThan(0.03);
          }
          expect(Math.abs(instance.y - before.y)).toBeLessThan(0.01);
          expect(instance.z).toBe(before.z);
        });
      });
      previous = current;
    }
    expect(returns).toBeGreaterThan(0);
  });

  it('rolls billows forward', () => {
    const curtain = aerosolCurtain(5);
    const billows = flockNamed(curtain, 'billows');
    curtain.tick(10, 1, false);
    const before = instancesOf(billows);
    curtain.tick(11, 1, false);
    instancesOf(billows).forEach((instance, index) => {
      const start = before[index];
      if (start === undefined) throw new Error('missing instance');
      const turned = (instance.phase - start.phase + TAU) % TAU;
      expect(turned).toBeGreaterThan(0.05);
      expect(turned).toBeLessThan(1);
    });
  });

  it.each(SEEDS)('keeps every instance inside the bank (seed %d)', (seed) => {
    const curtain = aerosolCurtain(seed);
    for (const seconds of [-50, 0, 3.3, 17, 90, 1234.5, 86_400]) {
      curtain.tick(seconds, 1, false);
      for (const flock of flocksOf(curtain)) {
        const m = flock.instanceMatrix.array;
        instancesOf(flock).forEach((instance, index) => {
          const o = index * 16;
          const reach = (row: number): number =>
            Math.abs(at(m, o + row)) + Math.abs(at(m, o + 4 + row)) + Math.abs(at(m, o + 8 + row));
          expect(Math.abs(instance.x) + reach(0)).toBeLessThanOrEqual(HALF_X + EPSILON);
          expect(instance.y - reach(1)).toBeGreaterThanOrEqual(FLOOR_Y - EPSILON);
          expect(instance.y + reach(1)).toBeLessThanOrEqual(CEILING_Y + EPSILON);
          expect(Math.abs(instance.z) + reach(2)).toBeLessThanOrEqual(HALF_Z + EPSILON);
          expect(instance.fade).toBeGreaterThanOrEqual(0);
          expect(instance.fade).toBeLessThanOrEqual(1);
        });
      }
    }
  });

  it('models instances within the unit cube, undulation included', () => {
    const curtain = aerosolCurtain(1);
    const extents = (name: 'billows' | 'wisps'): THREE.Vector3 => {
      const position = flockNamed(curtain, name).geometry.getAttribute('position');
      const extent = new THREE.Vector3();
      for (let vertex = 0; vertex < position.count; vertex += 1) {
        extent.x = Math.max(extent.x, Math.abs(position.getX(vertex)));
        extent.y = Math.max(extent.y, Math.abs(position.getY(vertex)));
        extent.z = Math.max(extent.z, Math.abs(position.getZ(vertex)));
      }
      return extent;
    };
    const billow = extents('billows');
    expect(Math.max(billow.x, billow.y, billow.z)).toBeLessThanOrEqual(1 + EPSILON);
    const wisp = extents('wisps');
    expect(wisp.x).toBeLessThanOrEqual(1 + EPSILON);
    expect(wisp.y).toBeLessThanOrEqual(0.55 + EPSILON);
    expect(wisp.z).toBeLessThanOrEqual(1 + EPSILON);
  });

  it('does not depend on the frame rate or on past frames', () => {
    const smooth = aerosolCurtain(77);
    const slow = aerosolCurtain(77);
    const jump = aerosolCurtain(77);
    for (let frame = 0; frame <= 1440; frame += 1) smooth.tick(frame / 144, 0.7, false);
    for (let frame = 0; frame <= 20; frame += 1) slow.tick(frame / 2, 0.7, false);
    jump.tick(10, 0.7, false);
    expect(snapshot(smooth)).toEqual(snapshot(jump));
    expect(snapshot(slow)).toEqual(snapshot(jump));
  });

  it('resumes at the current time after being hidden', () => {
    const curtain = aerosolCurtain(8);
    const reference = aerosolCurtain(8);
    curtain.tick(1, 1, false);
    curtain.tick(50, 0, false);
    curtain.tick(60, 1, false);
    reference.tick(60, 1, false);
    expect(snapshot(curtain)).toEqual(snapshot(reference));
  });
});

describe('reduced motion', () => {
  it('holds one pose, without buffer uploads, while obscuration still responds', () => {
    const curtain = aerosolCurtain(4);
    curtain.tick(12, 0.6, false);
    curtain.tick(12, 0.6, true);
    const still = snapshot(curtain);
    const versions = flocksOf(curtain).map((flock) => flock.instanceMatrix.version);
    for (const seconds of [13, 60, 3600, -4]) {
      curtain.tick(seconds, 0.6, true);
      expect(snapshot(curtain)).toEqual(still);
    }
    expect(flocksOf(curtain).map((flock) => flock.instanceMatrix.version)).toEqual(versions);

    const column = uniformsOf(curtain).uColumn.value;
    curtain.tick(70, 1, true);
    expect(uniformsOf(curtain).uColumn.value).toBeGreaterThan(column);
    curtain.tick(71, 0, true);
    expect(isDrawn(curtain)).toBe(false);
  });

  it('shows the same pose whenever it is enabled and rejoins the clock afterwards', () => {
    const early = aerosolCurtain(4);
    const late = aerosolCurtain(4);
    early.tick(0, 1, true);
    late.tick(500, 1, false);
    late.tick(501, 1, true);
    expect(snapshot(early)).toEqual(snapshot(late));

    early.tick(502, 1, false);
    late.tick(502, 1, false);
    expect(snapshot(early)).toEqual(snapshot(late));
    late.tick(503, 1, false);
    expect(snapshot(late)).not.toEqual(snapshot(early));
  });
});

describe('robustness', () => {
  it.each([Number.NaN, Infinity, -Infinity])('ignores %d as an input', (invalid) => {
    const curtain = aerosolCurtain(6);
    curtain.tick(invalid, invalid, false);
    expect(isDrawn(curtain)).toBe(false);

    curtain.tick(5, 0.5, false);
    const valid = snapshot(curtain);
    curtain.tick(invalid, 0.5, false);
    expect(snapshot(curtain)).toEqual(valid);
    curtain.tick(5, invalid, false);
    expect(snapshot(curtain)).toEqual(valid);
    expect(isDrawn(curtain)).toBe(true);
  });

  it('clamps obscuration', () => {
    const curtain = aerosolCurtain(6);
    const { uObscuration } = uniformsOf(curtain);
    curtain.tick(1, 25, false);
    expect(uObscuration.value).toBe(1);
    curtain.tick(1, -3, false);
    expect(uObscuration.value).toBe(0);
    expect(isDrawn(curtain)).toBe(false);
  });

  it.each([-1e4, 1.8e9, 1e12, Number.MAX_VALUE, -Number.MAX_VALUE])(
    'stays finite and wrapped at %d seconds',
    (seconds) => {
      const curtain = aerosolCurtain(6);
      curtain.tick(seconds, 1, false);
      expect(snapshot(curtain).every(Number.isFinite)).toBe(true);
      const { uDrift, uChurn } = uniformsOf(curtain);
      for (const value of [...uDrift.value, uChurn.value]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(NOISE_PERIOD);
      }
    },
  );

  it('is fully determined by its seed', () => {
    const picture = (seed: number): number[] => {
      const curtain = aerosolCurtain(seed);
      curtain.tick(15, 0.9, false);
      return snapshot(curtain);
    };
    expect(picture(12)).toEqual(picture(12));
    expect(picture(12)).not.toEqual(picture(13));
    expect(picture(0.1)).not.toEqual(picture(0.2));
    expect(picture(-0)).toEqual(picture(0));
    expect(picture(Number.NaN)).toEqual(picture(0));
    expect(picture(Infinity)).toEqual(picture(0));
  });

  it('keeps curtains independent of each other', () => {
    const first = aerosolCurtain(2);
    const second = aerosolCurtain(2);
    first.tick(5, 1, false);
    const before = snapshot(first);
    second.tick(80, 0.3, false);
    second.dispose();
    expect(snapshot(first)).toEqual(before);
  });
});

describe('resource invariants', () => {
  it('reuses every object and buffer from frame to frame', () => {
    const curtain = aerosolCurtain(31);
    const uniforms = uniformsOf(curtain);
    const inventory = (): unknown[] => [
      ...meshesOf(curtain).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.geometry.index,
        ...Object.values(mesh.geometry.attributes),
        ...Object.values(mesh.geometry.attributes).map((attribute) => attribute.array),
      ]),
      ...flocksOf(curtain).flatMap((flock) => [flock.instanceMatrix, flock.instanceMatrix.array]),
      uniforms.uDrift.value,
      uniforms.uLayer.value,
      uniforms.uSeed.value,
    ];
    const materialVersions = (): number[] =>
      meshesOf(curtain).map((mesh) => materialOf(mesh).version);

    const before = inventory();
    const versions = materialVersions();
    for (let frame = 0; frame < 600; frame += 1) {
      curtain.tick(frame / 60, 0.5 + 0.5 * Math.sin(frame / 40), frame % 100 > 80);
    }
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, index) => resource === before[index])).toBe(true);
    // A bumped version would mean a shader recompilation.
    expect(materialVersions()).toEqual(versions);
  });

  it('uploads instance buffers only when the pose changes on screen', () => {
    const curtain = aerosolCurtain(31);
    const { instanceMatrix } = flockNamed(curtain, 'wisps');
    curtain.tick(1, 1, false);
    const { version } = instanceMatrix;
    curtain.tick(1, 0.5, false);
    curtain.tick(2, 0, false);
    expect(instanceMatrix.version).toBe(version);
    curtain.tick(3, 1, false);
    expect(instanceMatrix.version).toBeGreaterThan(version);
  });
});

describe('shader specialisation', () => {
  const surfaces = ['lower-strata', 'billows', 'wisps'];

  it.each(surfaces)('%s patches the standard shader consistently', (name) => {
    const { uniforms, vertexShader, fragmentShader } = compile(
      materialOf(meshNamed(aerosolCurtain(1), name)),
    );
    expect(vertexShader).toContain('transformed');
    expect(vertexShader).toContain('objectNormal = normalize(');
    expect(fragmentShader).toContain('diffuseColor.a *= curtainAlpha');
    expect(fragmentShader).toContain('totalEmissiveRadiance *= diffuseColor.rgb');

    const names = (source: string, pattern: RegExp): string[] =>
      [...source.matchAll(pattern)].map((match) => match[1] ?? '');
    const declared = names(vertexShader + fragmentShader, /uniform \w+ (u[A-Z]\w*)/g);
    expect(declared.length).toBeGreaterThan(0);
    for (const uniform of declared) expect(uniforms).toHaveProperty(uniform);

    const varyings = /varying (\w+ v(?:Medium|Field|Traits|Billow|Ribbon));/g;
    expect(names(fragmentShader, varyings).sort()).toEqual(names(vertexShader, varyings).sort());
  });

  it.each(surfaces)('%s supplies every attribute its shader reads', (name) => {
    const mesh = meshNamed(aerosolCurtain(1), name);
    const { vertexShader } = compile(materialOf(mesh));
    const required = [...vertexShader.matchAll(/attribute \w+ (a[A-Z]\w*)/g)];
    expect(required.length).toBeGreaterThan(0);
    for (const match of required) {
      expect(Object.keys(mesh.geometry.attributes)).toContain(match[1]);
    }
  });

  it('samples no texture and no depth', () => {
    for (const name of surfaces) {
      const patched = compile(materialOf(meshNamed(aerosolCurtain(1), name)));
      const original = THREE.ShaderLib.standard;
      const count = (source: string): number => source.split(/sampler|texture2D/).length;
      expect(count(patched.vertexShader)).toBe(count(original.vertexShader));
      expect(count(patched.fragmentShader)).toBe(count(original.fragmentShader));
    }
  });

  it('caches one distinct program per surface, shared between curtains', () => {
    const keys = (seed: number): string[] => {
      const curtain = aerosolCurtain(seed);
      return surfaces.map((name) => materialOf(meshNamed(curtain, name)).customProgramCacheKey());
    };
    expect(new Set(keys(1)).size).toBe(surfaces.length);
    expect(keys(1)).toEqual(keys(2));
  });

  it('reports an incompatible Three.js shader instead of drawing solid sheets', () => {
    const material = materialOf(meshNamed(aerosolCurtain(1), 'wisps'));
    const shader = { uniforms: {}, vertexShader: 'void main() {}', fragmentShader: '' };
    expect(() =>
      material.onBeforeCompile(
        shader as unknown as Parameters<typeof material.onBeforeCompile>[0],
        undefined as unknown as THREE.WebGLRenderer,
      ),
    ).toThrow(/shader chunk/);
  });
});

describe('disposal', () => {
  it('releases each owned resource exactly once', () => {
    const curtain = aerosolCurtain(1);
    const meshes = meshesOf(curtain);
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set(meshes.map(materialOf));
    const flocks = flocksOf(curtain);
    const onGeometry = vi.fn();
    const onMaterial = vi.fn();
    const onFlock = vi.fn();
    for (const geometry of geometries) geometry.addEventListener('dispose', onGeometry);
    for (const material of materials) material.addEventListener('dispose', onMaterial);
    for (const flock of flocks) flock.addEventListener('dispose', onFlock);

    curtain.dispose();
    curtain.dispose();

    expect(onGeometry).toHaveBeenCalledTimes(4);
    expect(onMaterial).toHaveBeenCalledTimes(3);
    expect(onFlock).toHaveBeenCalledTimes(2);
    expect(meshesOf(curtain)).toHaveLength(0);
  });

  it('spares what belongs to the host', () => {
    const scene = new THREE.Scene();
    const curtain = aerosolCurtain(1);
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshBasicMaterial();
    const guest = new THREE.Mesh(geometry, material);
    const disposed = vi.fn();
    geometry.addEventListener('dispose', disposed);
    material.addEventListener('dispose', disposed);
    curtain.group.add(guest);
    scene.add(curtain.group);

    curtain.dispose();

    expect(disposed).not.toHaveBeenCalled();
    expect(guest.parent).toBe(curtain.group);
    expect(curtain.group.parent).toBe(scene);
  });

  it('ignores ticks after disposal', () => {
    const curtain = aerosolCurtain(1);
    const { instanceMatrix } = flockNamed(curtain, 'billows');
    curtain.tick(1, 1, false);
    const { version } = instanceMatrix;
    curtain.dispose();
    expect(() => curtain.tick(2, 1, false)).not.toThrow();
    expect(instanceMatrix.version).toBe(version);
    expect(curtain.group.children).toHaveLength(0);
  });
});
