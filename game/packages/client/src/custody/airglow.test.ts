/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { airglow, setAirglowSun, type Airglow, type AirglowClimate } from './airglow.js';

const CLIMATES: readonly AirglowClimate[] = ['temperate', 'cold', 'hot', 'poison'];
const TO_CAMERA = new THREE.Vector3(0, 0, 1);

function inspect(handle: Airglow) {
  const meshes: THREE.Mesh[] = [];
  handle.root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  const mesh = meshes[0];
  if (!mesh) throw new Error('the shell has no mesh');
  const material = mesh.material;
  if (!(material instanceof THREE.ShaderMaterial)) throw new Error('unexpected material');
  return { meshes, mesh, material, geometry: mesh.geometry };
}

function scalar(material: THREE.ShaderMaterial, name: string): number {
  const value: unknown = material.uniforms[name]?.value;
  if (typeof value !== 'number') throw new Error(`${name} is not a number`);
  return value;
}

function vector(material: THREE.ShaderMaterial, name: string): THREE.Vector3 {
  const value: unknown = material.uniforms[name]?.value;
  if (!(value instanceof THREE.Vector3)) throw new Error(`${name} is not a Vector3`);
  return value;
}

function snapshot(material: THREE.ShaderMaterial): string {
  return JSON.stringify(
    Object.entries(material.uniforms).map(([name, uniform]) => {
      const value: unknown = uniform.value;
      return [name, value instanceof THREE.Vector3 ? value.toArray() : value];
    }),
  );
}

function captures(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].flatMap((match) => (match[1] === undefined ? [] : [match[1]]));
}

const smoothstep = (low: number, high: number, x: number): number =>
  THREE.MathUtils.smoothstep(x, low, high);

/**
 * Statements mirrored by the CPU analogue below. Changing one of them in the
 * shader fails the suite until the analogue has been reviewed too.
 */
const MIRRORED_STATEMENTS: readonly string[] = [
  'vec3 limb = normalView - toCamera * dot(normalView, toCamera);',
  'float impact = uShellRatio * fresnel;',
  'if (impact <= uInnerStart) discard;',
  'float altitude = clamp((impact - 1.0) / (uShellRatio - 1.0), 0.0, 1.0);',
  'float edge = smoothstep(uInnerStart, uInnerFull, impact) * (1.0 - smoothstep(0.55, 1.0, altitude));',
  'float air = uDensity * exp(-altitude / uScaleHeight);',
  'float reddening = 1.6 * (1.0 - smoothstep(-0.05, 0.35, elevation));',
  'float lit = smoothstep(-0.10, 0.25, elevation);',
  'float rayleighPhase = 0.75 * (1.0 + sunFacing * sunFacing);',
  'vec3 day = (1.0 - exp(-uScatter * air)) * exp(-uScatter * reddening) * (1.4 * lit * rayleighPhase);',
  'float dawn = (elevation + 0.02) / 0.085;',
  'float forward = max(0.0, -sunFacing);',
  'vec3 sunrise = uSunrise * (exp(-dawn * dawn) * exp(-altitude / 0.14) * (0.55 + 1.9 * forward * forward));',
  'float oval = smoothstep(0.50, 0.78, polar) * (1.0 - smoothstep(0.94, 1.0, polar));',
  'float night = 1.0 - smoothstep(-0.32, -0.08, elevation);',
  'float fold = sin(objectDir.x * 5.0 + objectDir.z * 3.0 + uPhase * 3.0);',
  'float ripple = sin(objectDir.x * 11.0 - objectDir.z * 7.0 - uPhase * 5.0);',
  'float curtain = (altitude - (0.36 + 0.08 * fold)) / 0.20;',
  'float ribbon = exp(-curtain * curtain) * (0.72 + 0.28 * ripple);',
  'vec3 auroraTint = mix(uAuroraLow, uAuroraHigh, smoothstep(0.20, 0.65, altitude));',
  'vec3 aurora = auroraTint * (ribbon * oval * night * uAuroraGain);',
  'gl_FragColor = vec4((day + sunrise + aurora) * (edge * uGain), 1.0);',
];

interface Sample {
  impact: number;
  altitude: number;
  limbNormal: THREE.Vector3;
  day: THREE.Vector3;
  sunrise: THREE.Vector3;
  aurora: THREE.Vector3;
  total: THREE.Vector3;
}

/** CPU analogue of the fragment shader, with object and view axes aligned. Null means discard. */
function shade(
  material: THREE.ShaderMaterial,
  normal: THREE.Vector3,
  toCamera: THREE.Vector3,
  sun: THREE.Vector3,
): Sample | null {
  const ratio = scalar(material, 'uShellRatio');
  const innerStart = scalar(material, 'uInnerStart');
  const limb = normal.clone().addScaledVector(toCamera, -normal.dot(toCamera));
  const fresnel = limb.length();
  const impact = ratio * fresnel;
  if (impact <= innerStart) return null;

  const limbNormal = limb.divideScalar(fresnel);
  const altitude = THREE.MathUtils.clamp((impact - 1) / (ratio - 1), 0, 1);
  const edge =
    smoothstep(innerStart, scalar(material, 'uInnerFull'), impact) * (1 - smoothstep(0.55, 1, altitude));
  const elevation = limbNormal.dot(sun);
  const sunFacing = toCamera.dot(sun);

  const air = scalar(material, 'uDensity') * Math.exp(-altitude / scalar(material, 'uScaleHeight'));
  const reddening = 1.6 * (1 - smoothstep(-0.05, 0.35, elevation));
  const dayGain = 1.4 * smoothstep(-0.1, 0.25, elevation) * 0.75 * (1 + sunFacing * sunFacing);
  const channel = (beta: number): number =>
    (1 - Math.exp(-beta * air)) * Math.exp(-beta * reddening) * dayGain;
  const scatter = vector(material, 'uScatter');
  const day = new THREE.Vector3(channel(scatter.x), channel(scatter.y), channel(scatter.z));

  const dawn = (elevation + 0.02) / 0.085;
  const forward = Math.max(0, -sunFacing);
  const sunrise = vector(material, 'uSunrise')
    .clone()
    .multiplyScalar(
      Math.exp(-dawn * dawn) * Math.exp(-altitude / 0.14) * (0.55 + 1.9 * forward * forward),
    );

  const phase = scalar(material, 'uPhase');
  const polar = Math.abs(limbNormal.y);
  const oval = smoothstep(0.5, 0.78, polar) * (1 - smoothstep(0.94, 1, polar));
  const night = 1 - smoothstep(-0.32, -0.08, elevation);
  const fold = Math.sin(limbNormal.x * 5 + limbNormal.z * 3 + phase * 3);
  const ripple = Math.sin(limbNormal.x * 11 - limbNormal.z * 7 - phase * 5);
  const curtain = (altitude - (0.36 + 0.08 * fold)) / 0.2;
  const ribbon = Math.exp(-curtain * curtain) * (0.72 + 0.28 * ripple);
  const aurora = vector(material, 'uAuroraLow')
    .clone()
    .lerp(vector(material, 'uAuroraHigh'), smoothstep(0.2, 0.65, altitude))
    .multiplyScalar(ribbon * oval * night * scalar(material, 'uAuroraGain'));

  const total = day
    .clone()
    .add(sunrise)
    .add(aurora)
    .multiplyScalar(edge * scalar(material, 'uGain'));
  return { impact, altitude, limbNormal, day, sunrise, aurora, total };
}

/** Shell normal on the back face, for a ray passing at `altitude` over `outward`. */
function backFaceNormal(
  material: THREE.ShaderMaterial,
  outward: THREE.Vector3,
  altitude: number,
): THREE.Vector3 {
  const ratio = scalar(material, 'uShellRatio');
  const sine = (1 + altitude * (ratio - 1)) / ratio;
  return outward
    .clone()
    .multiplyScalar(sine)
    .addScaledVector(TO_CAMERA, -Math.sqrt(Math.max(0, 1 - sine * sine)));
}

/** Sun at the given elevation over `outward`, square to the view axis. */
function sunAt(outward: THREE.Vector3, elevation: number): THREE.Vector3 {
  const side = new THREE.Vector3().crossVectors(outward, TO_CAMERA).normalize();
  return outward
    .clone()
    .multiplyScalar(elevation)
    .addScaledVector(side, Math.sqrt(1 - elevation * elevation));
}

function shadeLimb(
  material: THREE.ShaderMaterial,
  outward: THREE.Vector3,
  altitude: number,
  sun: THREE.Vector3,
): Sample {
  const sample = shade(material, backFaceNormal(material, outward, altitude), TO_CAMERA, sun);
  if (!sample) throw new Error('expected a lit fragment');
  return sample;
}

describe('render state', () => {
  it('uses one mesh with one material', () => {
    const { meshes, mesh, geometry } = inspect(airglow(2));
    expect(meshes).toHaveLength(1);
    expect(Array.isArray(mesh.material)).toBe(false);
    expect(geometry.groups).toHaveLength(0);
  });

  it('never hides a model: back faces, depth tested, no depth write, additive', () => {
    const { material } = inspect(airglow(2));
    expect(material.side).toBe(THREE.BackSide);
    expect(material.transparent).toBe(true);
    expect(material.depthTest).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.blending).toBe(THREE.CustomBlending);
    expect(material.blendEquation).toBe(THREE.AddEquation);
    expect(material.blendSrc).toBe(THREE.OneFactor);
    expect(material.blendDst).toBe(THREE.OneFactor);
    expect(material.blendSrcAlpha).toBe(THREE.ZeroFactor);
    expect(material.blendDstAlpha).toBe(THREE.OneFactor);
  });

  it('lets pointer rays through', () => {
    const { root } = airglow(2);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, 0, -1));
    expect(ray.intersectObject(root, true)).toHaveLength(0);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects radius %s', (radius) => {
    expect(() => airglow(radius)).toThrow(RangeError);
  });
});

describe('shader contract', () => {
  const { material } = inspect(airglow(1));
  const { vertexShader, fragmentShader } = material;
  const both = `${vertexShader}\n${fragmentShader}`;

  it('is GLSL 1 without textures', () => {
    expect(material.glslVersion).toBeNull();
    expect(fragmentShader).toContain('gl_FragColor');
    expect(both).not.toMatch(/#version|sampler2D|samplerCube|\btexture\w*\s*\(/);
    expect(both).not.toMatch(/^\s*(?:in|out|flat|layout)\b/m);
  });

  it('declares exactly the uniforms it is given', () => {
    const declared = captures(both, /^\s*uniform\s+\w+\s+(\w+)\s*;/gm);
    expect([...declared].sort()).toEqual(Object.keys(material.uniforms).sort());
  });

  it('reads the built-in orthographic uniform without declaring it', () => {
    expect(fragmentShader).toContain('isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vPositionView)');
    expect(both).not.toMatch(/uniform\s+bool\s+isOrthographic/);
  });

  it('declares the same varyings in both stages', () => {
    const pattern = /^\s*(varying\s+\w+\s+\w+)\s*;/gm;
    const vertex = captures(vertexShader, pattern);
    expect(vertex.length).toBeGreaterThan(0);
    expect(vertex).toEqual(captures(fragmentShader, pattern));
  });

  it('only includes chunks known to the installed Three version', () => {
    const chunks = captures(both, /#include\s+<(\w+)>/g);
    expect(chunks).toContain('tonemapping_fragment');
    expect(chunks).toContain('colorspace_fragment');
    for (const chunk of chunks) expect(Object.keys(THREE.ShaderChunk)).toContain(chunk);
  });

  it.each(MIRRORED_STATEMENTS)('still matches the CPU analogue: %s', (statement) => {
    expect(fragmentShader).toContain(statement);
  });
});

describe('normal orientation', () => {
  it('builds outward normals on a shell larger than the planet', () => {
    const radius = 3;
    const { geometry, material } = inspect(airglow(radius));
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const position = new THREE.Vector3();
    const normal = new THREE.Vector3();
    let worst = 1;
    for (let index = 0; index < positions.count; index += 1) {
      position.fromBufferAttribute(positions, index);
      normal.fromBufferAttribute(normals, index);
      worst = Math.min(worst, normal.dot(position) / position.length());
    }
    expect(worst).toBeGreaterThan(0.9999);
    expect(position.length()).toBeCloseTo(radius * scalar(material, 'uShellRatio'), 5);
  });

  it('keeps normals radial in view space once moved, turned and scaled', () => {
    const { root } = airglow(1);
    root.position.set(4, -2, 7);
    root.rotation.set(0.4, 1.1, -0.3);
    root.scale.setScalar(2.5);
    root.updateMatrixWorld(true);
    const camera = new THREE.OrthographicCamera();
    camera.position.set(12, 9, 15);
    camera.lookAt(root.position);
    camera.updateMatrixWorld(true);

    const view = camera.matrixWorld.clone().invert();
    const modelView = new THREE.Matrix4().multiplyMatrices(view, root.matrixWorld);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(modelView);
    const centre = new THREE.Vector3().applyMatrix4(modelView);
    const objectNormal = new THREE.Vector3(0.3, 0.8, -0.5).normalize();

    const radial = objectNormal.clone().applyMatrix4(modelView).sub(centre).normalize();
    const viewNormal = objectNormal.clone().applyMatrix3(normalMatrix).normalize();
    expect(viewNormal.distanceTo(radial)).toBeLessThan(1e-6);

    // `v * M` in GLSL multiplies by the transpose, which brings it back.
    const back = viewNormal.clone().applyMatrix3(normalMatrix.clone().transpose()).normalize();
    expect(back.distanceTo(objectNormal)).toBeLessThan(1e-6);
  });

  it('applies those transforms in the shader', () => {
    const { vertexShader, fragmentShader } = inspect(airglow(1)).material;
    expect(vertexShader).toContain('vNormalView = normalize(normalMatrix * normal);');
    expect(vertexShader).toContain('vSunView = (viewMatrix * vec4(uSunWorld, 0.0)).xyz;');
    expect(vertexShader).toContain('vObjectToView = normalMatrix;');
    expect(fragmentShader).toContain('normalize(limbNormal * vObjectToView)');
  });

  it('recovers the outward limb normal from a back face', () => {
    const { material } = inspect(airglow(1));
    const outward = new THREE.Vector3(0.6, 0.8, 0);
    expect(backFaceNormal(material, outward, 0.3).z).toBeLessThan(0);
    const sample = shadeLimb(material, outward, 0.3, sunAt(outward, 1));
    expect(sample.limbNormal.distanceTo(outward)).toBeLessThan(1e-6);
  });
});

describe('limb profile', () => {
  const outward = new THREE.Vector3(1, 0, 0);
  const noon = sunAt(outward, 1);

  it('draws nothing over the disc', () => {
    const { material } = inspect(airglow(1));
    const ratio = scalar(material, 'uShellRatio');
    const innerStart = scalar(material, 'uInnerStart');
    for (let step = 0; step <= 100; step += 1) {
      const sine = ((innerStart - 1e-6) * step) / 100 / ratio;
      const normal = new THREE.Vector3(sine, 0, -Math.sqrt(1 - sine * sine));
      expect(shade(material, normal, TO_CAMERA, noon)).toBeNull();
    }
  });

  it('fades steadily from the horizon to zero at the top', () => {
    const { material } = inspect(airglow(1));
    let previous = Number.POSITIVE_INFINITY;
    for (let step = 0; step < 20; step += 1) {
      const blue = shadeLimb(material, outward, step / 20, noon).total.z;
      expect(blue).toBeLessThan(previous);
      expect(blue).toBeGreaterThan(0);
      previous = blue;
    }
    expect(shadeLimb(material, outward, 1, noon).total.length()).toBeCloseTo(0, 9);
  });

  it('is pale at the horizon and bluer above it', () => {
    const { material } = inspect(airglow(1));
    const low = shadeLimb(material, outward, 0, noon).day;
    const high = shadeLimb(material, outward, 0.5, noon).day;
    expect(low.z).toBeGreaterThan(low.x);
    expect(high.z / high.x).toBeGreaterThan((low.z / low.x) * 1.5);
  });

  it('measures the true ray distance under perspective', () => {
    const { material } = inspect(airglow(1));
    const ratio = scalar(material, 'uShellRatio');
    const centre = new THREE.Vector3(0.3, -0.2, -6);
    const ray = new THREE.Vector3(1.33, -0.2, -6).normalize();
    const along = centre.dot(ray);
    const distance = new THREE.Vector3().crossVectors(centre, ray).length();
    const hit = ray.clone().multiplyScalar(along + Math.sqrt(ratio * ratio - distance * distance));
    const normal = hit.sub(centre).divideScalar(ratio);
    const sample = shade(material, normal, ray.clone().negate(), noon);
    expect(sample?.impact).toBeCloseTo(distance, 9);
  });
});

describe('sunlight', () => {
  const equator = new THREE.Vector3(1, 0, 0);
  const polar = new THREE.Vector3(Math.sqrt(1 - 0.85 * 0.85), 0.85, 0);

  it('confines the sunrise to the terminator', () => {
    const { material } = inspect(airglow(1));
    const glow = (elevation: number): number =>
      shadeLimb(material, equator, 0, sunAt(equator, elevation)).sunrise.x;
    expect(glow(-0.02)).toBeGreaterThan(0.4);
    expect(glow(0.3)).toBeLessThan(glow(-0.02) / 100);
    expect(glow(-0.3)).toBeLessThan(glow(-0.02) / 100);
  });

  it('lights the whole ring when the sun is behind the planet', () => {
    const { material } = inspect(airglow(1));
    const behind = TO_CAMERA.clone().negate();
    const backlit = shadeLimb(material, equator, 0, behind).sunrise.x;
    const opposite = shadeLimb(material, equator.clone().negate(), 0, behind).sunrise.x;
    expect(backlit).toBeCloseTo(opposite, 9);
    expect(backlit).toBeGreaterThan(shadeLimb(material, equator, 0, sunAt(equator, 0)).sunrise.x);
  });

  it('normalises and copies the direction it is given', () => {
    const handle = airglow(1);
    const direction = new THREE.Vector3(0, -4, 0);
    setAirglowSun(handle.root, direction);
    direction.set(9, 9, 9);
    expect(vector(inspect(handle).material, 'uSunWorld').toArray()).toEqual([0, -1, 0]);
  });

  it('rejects a direction without a usable length', () => {
    const { root } = airglow(1);
    expect(() => setAirglowSun(root, new THREE.Vector3())).toThrow(RangeError);
    expect(() => setAirglowSun(root, new THREE.Vector3(Number.NaN, 0, 1))).toThrow(RangeError);
  });

  describe.each(CLIMATES)('%s', (climate) => {
    const handle = airglow(1);
    handle.tick(12, climate, false, false);
    const { material } = inspect(handle);

    it('has finite, positive settings', () => {
      for (const name of ['uDensity', 'uScaleHeight', 'uAuroraGain', 'uGain']) {
        expect(scalar(material, name)).toBeGreaterThan(0);
        expect(Number.isFinite(scalar(material, name))).toBe(true);
      }
      for (const name of ['uScatter', 'uSunrise', 'uAuroraLow', 'uAuroraHigh']) {
        for (const component of vector(material, name).toArray()) {
          expect(component).toBeGreaterThan(0);
          expect(Number.isFinite(component)).toBe(true);
        }
      }
    });

    it('is lit by day and dark at the night equator', () => {
      expect(shadeLimb(material, equator, 0.1, sunAt(equator, 1)).total.length()).toBeGreaterThan(0.2);
      expect(shadeLimb(material, equator, 0.1, sunAt(equator, -1)).total.length()).toBeLessThan(1e-9);
    });

    it('shows an aurora at the night pole only', () => {
      const atNight = shadeLimb(material, polar, 0.36, sunAt(polar, -0.9)).aurora.length();
      expect(atNight).toBeGreaterThan(0.01);
      expect(atNight).toBeLessThan(0.7);
      for (const elevation of [-0.05, 0, 0.4, 0.9]) {
        expect(shadeLimb(material, polar, 0.36, sunAt(polar, elevation)).aurora.length()).toBe(0);
      }
    });
  });

  it('gives every climate its own look', () => {
    const handle = airglow(1);
    const { material } = inspect(handle);
    const looks = CLIMATES.map((climate) => {
      handle.tick(0, climate, false, false);
      return snapshot(material);
    });
    expect(new Set(looks).size).toBe(CLIMATES.length);
  });
});

describe('time', () => {
  it('depends on the arguments alone, not on earlier calls', () => {
    const fresh = airglow(1);
    const used = airglow(1);
    used.tick(3, 'poison', true, false);
    used.tick(900, 'hot', false, true);
    used.tick(47, 'cold', false, false);
    fresh.tick(47, 'cold', false, false);
    expect(snapshot(inspect(used).material)).toBe(snapshot(inspect(fresh).material));
  });

  it('loops without losing precision at epoch-sized times', () => {
    const handle = airglow(1);
    const { material } = inspect(handle);
    handle.tick(10, 'temperate', false, false);
    const phase = scalar(material, 'uPhase');
    handle.tick(240 * 7_000_000 + 10, 'temperate', false, false);
    expect(scalar(material, 'uPhase')).toBeCloseTo(phase, 9);
    handle.tick(-230, 'temperate', false, false);
    expect(scalar(material, 'uPhase')).toBeCloseTo(phase, 9);
  });

  it('only uses whole multiples of the phase, so the loop has no seam', () => {
    const factors = captures(inspect(airglow(1)).material.fragmentShader, /uPhase \* ([\d.]+)/g);
    expect(factors.length).toBeGreaterThan(0);
    for (const factor of factors) expect(Number.isInteger(Number(factor))).toBe(true);
  });

  it('moves normally, and stands still when motion is reduced or the world is held', () => {
    const handle = airglow(1);
    const { material } = inspect(handle);
    const at = (seconds: number, held: boolean, reduced: boolean): string => {
      handle.tick(seconds, 'temperate', held, reduced);
      return snapshot(material);
    };
    expect(at(1, false, false)).not.toBe(at(50, false, false));
    expect(at(1, false, true)).toBe(at(50, false, true));
    expect(at(1, true, false)).toBe(at(50, true, false));
  });

  it('dims a held world, and does not dim for reduced motion', () => {
    const handle = airglow(1);
    const { material } = inspect(handle);
    handle.tick(5, 'temperate', false, true);
    expect(scalar(material, 'uGain')).toBe(1);
    handle.tick(5, 'temperate', true, false);
    expect(scalar(material, 'uGain')).toBeLessThan(1);
    expect(scalar(material, 'uGain')).toBeGreaterThan(0);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])('survives a time of %s', (seconds) => {
    const handle = airglow(1);
    handle.tick(seconds, 'temperate', false, false);
    expect(Number.isFinite(scalar(inspect(handle).material, 'uPhase'))).toBe(true);
  });
});

describe('resources', () => {
  it('reuses every uniform object from one tick to the next', () => {
    const handle = airglow(1);
    const { material } = inspect(handle);
    const vectorNames = ['uSunWorld', 'uScatter', 'uSunrise', 'uAuroraLow', 'uAuroraHigh'];
    const uniforms = Object.values(material.uniforms);
    const vectors = vectorNames.map((name) => vector(material, name));
    const version = material.version;
    for (let step = 0; step < 40; step += 1) {
      const climate = CLIMATES[step % CLIMATES.length] ?? 'temperate';
      handle.tick(step, climate, step % 3 === 0, step % 5 === 0);
    }
    Object.values(material.uniforms).forEach((uniform, index) => {
      expect(uniform).toBe(uniforms[index]);
    });
    vectorNames.forEach((name, index) => {
      expect(vector(material, name)).toBe(vectors[index]);
    });
    expect(material.version).toBe(version);
  });

  it('keeps instances independent and the climate table intact', () => {
    const first = airglow(1);
    const second = airglow(1);
    first.tick(0, 'hot', false, false);
    const expected = snapshot(inspect(first).material);
    vector(inspect(first).material, 'uScatter').set(9, 9, 9);
    second.tick(0, 'hot', false, false);
    expect(snapshot(inspect(second).material)).toBe(expected);
  });

  it('frees geometry and material once and leaves the scene', () => {
    const handle = airglow(1);
    const { geometry, material } = inspect(handle);
    const scene = new THREE.Scene();
    scene.add(handle.root);
    const onGeometry = vi.fn();
    const onMaterial = vi.fn();
    geometry.addEventListener('dispose', onGeometry);
    material.addEventListener('dispose', onMaterial);

    handle.dispose();
    handle.dispose();

    expect(onGeometry).toHaveBeenCalledTimes(1);
    expect(onMaterial).toHaveBeenCalledTimes(1);
    expect(handle.root.parent).toBeNull();
    expect(scene.children).toHaveLength(0);
  });

  it('ignores calls made after disposal', () => {
    const handle = airglow(1);
    const { material } = inspect(handle);
    handle.dispose();
    const before = snapshot(material);
    handle.tick(30, 'poison', true, false);
    setAirglowSun(handle.root, new THREE.Vector3(0, 1, 0));
    expect(snapshot(material)).toBe(before);
  });
});
