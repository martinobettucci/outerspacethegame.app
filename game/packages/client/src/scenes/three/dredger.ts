/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import * as T from 'three';

interface Piece {
  meshes: T.InstancedMesh[];
  slot: number;
  start: number;
  span: number;
  angle: number;
  lane: number;
  swirl: number;
  jitter: number;
  size: number;
  turn: number;
  phase: number;
  axis: T.Vector3;
  base: T.Quaternion;
}

const TAU = Math.PI * 2;
const THROAT = 0.34; // funnel radius at the intake, world units
const FLARE = 1.35; // funnel profile exponent, shared with the shader
const RINGS = 3;
const SEGMENTS = 16;
const SEGMENT_ARC = Math.PI / 12;
const VANES = 10;
const { clamp, lerp, smoothstep } = T.MathUtils;

const FUNNEL_VERTEX = /* glsl */ `
  uniform float uLen, uMouth, uThroat, uFlare;
  varying vec3 vNormalV;
  varying vec3 vToEye;
  varying float vH;
  void main() {
    vH = clamp(position.y + 0.5, 0.0, 1.0);
    float spread = uMouth - uThroat;
    float r = uThroat + spread * pow(vH, uFlare);
    float slope = spread * uFlare * pow(vH, uFlare - 1.0) / uLen;
    vec4 view = modelViewMatrix * vec4(position.x * r, vH * uLen, position.z * r, 1.0);
    vNormalV = normalMatrix * normalize(vec3(position.x, -slope, position.z));
    vToEye = -view.xyz;
    gl_Position = projectionMatrix * view;
  }`;

const FUNNEL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLen, uAlpha, uPhase;
  varying vec3 vNormalV;
  varying vec3 vToEye;
  varying float vH;
  void main() {
    float facing = abs(dot(normalize(vNormalV), normalize(vToEye)));
    float rim = pow(1.0 - facing, 1.5) * smoothstep(0.0, 0.28, facing);
    float ends = smoothstep(0.0, 0.12, vH) * (1.0 - smoothstep(0.6, 1.0, vH));
    float flow = 0.5 + 0.5 * sin(vH * uLen * 3.2 + uPhase);
    gl_FragColor = vec4(uColor, uAlpha * ends * (0.05 + 0.2 * rim + 0.06 * flow * flow));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Seeded mulberry32 generator returning values in [0, 1). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Torn hull plate: an irregular outline, extruded and then creased. */
function shardGeometry(): T.BufferGeometry {
  const outline = new T.Shape([
    new T.Vector2(-0.2, -0.09),
    new T.Vector2(-0.04, -0.15),
    new T.Vector2(0.05, -0.08),
    new T.Vector2(0.21, -0.11),
    new T.Vector2(0.15, 0.05),
    new T.Vector2(0.18, 0.13),
    new T.Vector2(-0.02, 0.1),
    new T.Vector2(-0.15, 0.16),
  ]);
  const g = new T.ExtrudeGeometry(outline, { depth: 0.03, bevelEnabled: false });
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + 1.8 * pos.getX(i) ** 2);
  g.computeVertexNormals();
  return g.center();
}

/** Snapped length of L-section girder. */
function strutGeometry(): T.BufferGeometry {
  const profile = new T.Shape([
    new T.Vector2(0, 0),
    new T.Vector2(0.11, 0),
    new T.Vector2(0.11, 0.025),
    new T.Vector2(0.025, 0.025),
    new T.Vector2(0.025, 0.11),
    new T.Vector2(0, 0.11),
  ]);
  return new T.ExtrudeGeometry(profile, { depth: 0.46, bevelEnabled: false }).center();
}

/** Pressure canister with chamfered shoulders and a valve neck. */
function canisterGeometry(): T.BufferGeometry {
  return new T.LatheGeometry(
    [
      new T.Vector2(0, -0.24),
      new T.Vector2(0.09, -0.24),
      new T.Vector2(0.13, -0.19),
      new T.Vector2(0.13, 0.19),
      new T.Vector2(0.09, 0.24),
      new T.Vector2(0.05, 0.25),
      new T.Vector2(0.05, 0.3),
      new T.Vector2(0, 0.3),
    ],
    16,
  );
}

/**
 * Debris-scoop cinematic. `from` (target) and `to` (intake) are in root-local space.
 * The pose depends only on the arguments, so progress can be scrubbed either way.
 * `still` is a reduced-motion mode: straight travel, no turning, swirl or flicker.
 */
export function dredger(seed: number): {
  root: T.Group;
  tick(t: number, from: T.Vector3, to: T.Vector3, progress: number, still: boolean): void;
} {
  const rnd = random(seed);
  const root = new T.Group();
  const rig = new T.Group(); // local +Y runs from the intake to the target
  const body = new T.Group();
  const intake = new T.Group();
  root.name = 'dredger';
  root.add(rig);
  body.add(intake);
  body.visible = false;

  // The light is dimmed, never hidden: changing the light count recompiles scene shaders.
  const light = new T.PointLight(0xcfeee6, 0, 4.5, 2);
  light.name = 'intake-light';
  light.position.set(0, 0.5, 0);
  rig.add(body, light);

  const metal = new T.MeshStandardMaterial({
    metalness: 0.55,
    roughness: 0.34,
    emissive: 0x2a3036,
    emissiveIntensity: 0.5,
  });
  const paint = new T.MeshStandardMaterial({ metalness: 0.2, roughness: 0.55 });
  const hull = new T.MeshStandardMaterial({ color: 0x7f8a92, metalness: 0.5, roughness: 0.45 });
  const bandMaterial = new T.MeshStandardMaterial({
    color: 0xd2a050,
    metalness: 0.35,
    roughness: 0.5,
    emissive: 0x5a3c10,
    emissiveIntensity: 0.5,
    transparent: true,
  });
  const lampMaterial = new T.MeshBasicMaterial();
  const uniforms = {
    uLen: { value: 1 },
    uMouth: { value: 1 },
    uThroat: { value: THROAT },
    uFlare: { value: FLARE },
    uAlpha: { value: 0 },
    uPhase: { value: 0 },
    uColor: { value: new T.Color(0x9fd2cb) },
  };
  const funnelMaterial = new T.ShaderMaterial({
    uniforms,
    vertexShader: FUNNEL_VERTEX,
    fragmentShader: FUNNEL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  funnelMaterial.forceSinglePass = true;

  const meshes: T.Mesh[] = [];
  const instancedMeshes: T.InstancedMesh[] = [];
  const register = <M extends T.Mesh>(mesh: M, name: string, parent: T.Group): M => {
    mesh.name = name;
    mesh.frustumCulled = false; // bounds change every tick
    meshes.push(mesh);
    parent.add(mesh);
    return mesh;
  };
  const instanced = (
    name: string,
    g: T.BufferGeometry,
    m: T.Material,
    count: number,
    parent: T.Group,
  ): T.InstancedMesh => {
    const mesh = register(new T.InstancedMesh(g, m, count), name, parent);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instancedMeshes.push(mesh);
    return mesh;
  };

  // Nine draw calls in total.
  const shards = instanced('cargo-shards', shardGeometry(), metal, 22, body);
  const struts = instanced('cargo-struts', strutGeometry(), metal, 12, body);
  const cans = instanced('cargo-canisters', canisterGeometry(), metal, 6, body);
  const sleeves = instanced(
    'cargo-sleeves',
    new T.CylinderGeometry(0.136, 0.136, 0.12, 16, 1, true),
    paint,
    6,
    body,
  );
  const bands = instanced('bands', new T.BoxGeometry(1, 0.07, 0.04), bandMaterial, RINGS * SEGMENTS, body);
  const vanes = instanced('vanes', new T.BoxGeometry(0.17, 0.3, 0.035), hull, VANES, intake);
  const lamps = instanced('lamps', new T.BoxGeometry(0.08, 0.05, 0.03), lampMaterial, VANES, intake);
  register(
    new T.Mesh(new T.TorusGeometry(0.5, 0.07, 10, 40).rotateX(Math.PI / 2), hull),
    'collar',
    intake,
  );
  const funnel = register(
    new T.Mesh(new T.CylinderGeometry(1, 1, 1, 48, 24, true), funnelMaterial),
    'funnel',
    body,
  );
  funnel.renderOrder = 1;

  const color = new T.Color();
  const pieces: Piece[] = [];
  const pick = (palette: readonly number[]): number =>
    palette[Math.floor(rnd() * palette.length)] ?? 0xffffff;
  const orderOffset = rnd();
  const addCargo = (targets: T.InstancedMesh[], count: number, minSize: number, maxSize: number): void => {
    for (let slot = 0; slot < count; slot++) {
      // The golden-ratio sequence spreads launches evenly and mixes the cargo types.
      const order = (pieces.length * 0.61803398875 + orderOffset) % 1;
      const cosine = rnd() * 2 - 1;
      const sine = Math.sqrt(1 - cosine * cosine);
      const heading = rnd() * TAU;
      pieces.push({
        meshes: targets,
        slot,
        start: 0.1 + 0.38 * order,
        span: 0.4 + 0.05 * rnd(),
        angle: rnd() * TAU,
        lane: 0.12 + 0.66 * Math.sqrt(rnd()),
        swirl: 1.4 + 1.2 * rnd(),
        jitter: rnd() - 0.5,
        size: lerp(minSize, maxSize, rnd()),
        turn: (rnd() < 0.5 ? -1 : 1) * (2.5 + 3 * rnd()),
        phase: rnd() * TAU,
        axis: new T.Vector3(sine * Math.cos(heading), cosine, sine * Math.sin(heading)),
        base: new T.Quaternion().setFromEuler(new T.Euler(rnd() * TAU, rnd() * TAU, rnd() * TAU)),
      });
    }
  };
  addCargo([shards], shards.count, 0.6, 1.25);
  addCargo([struts], struts.count, 0.6, 1.1);
  addCargo([cans, sleeves], cans.count, 0.85, 1.15);
  for (const mesh of [shards, struts, cans]) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.setColorAt(i, color.setHex(pick([0xf2f5f7, 0xdfe6ea, 0xcbd6dd, 0xe8d3bd])));
    }
  }
  for (let i = 0; i < sleeves.count; i++) {
    sleeves.setColorAt(i, color.setHex(pick([0xd98b3a, 0x4f9a94, 0xc9b458])));
  }

  // An oblique reference moves the unavoidable roll singularity off the cardinal directions.
  const oblique = new T.Vector3(0.36, 0.48, 0.8);
  const toOblique = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), oblique);
  const lampColor = new T.Color(0xbfeee2);
  const direction = new T.Vector3();
  const position = new T.Vector3();
  const scale = new T.Vector3();
  const quaternion = new T.Quaternion();
  const euler = new T.Euler();
  const matrix = new T.Matrix4();

  /** Places an instance on a ring: local X is tangent, Z radial, positive tilt flares outward. */
  const placeOnRing = (
    mesh: T.InstancedMesh,
    slot: number,
    angle: number,
    radius: number,
    y: number,
    tilt: number,
    width: number,
  ): void => {
    position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    quaternion.setFromEuler(euler.set(tilt, Math.PI / 2 - angle, 0, 'YXZ'));
    mesh.setMatrixAt(slot, matrix.compose(position, quaternion, scale.set(width, 1, 1)));
  };

  const tick = (t: number, from: T.Vector3, to: T.Vector3, progress: number, still: boolean): void => {
    const p = Number.isFinite(progress) ? clamp(progress, 0, 1) : 1;
    const len = direction.subVectors(from, to).length();
    if (p <= 0 || p >= 1 || !Number.isFinite(len) || len < 1e-3) {
      body.visible = false;
      light.intensity = 0;
      return;
    }
    const time = Number.isFinite(t) ? t : 0;
    const motion = still ? 0 : 1;
    const mouth = clamp(0.55 + 0.17 * len, 0.9, 2.2);
    body.visible = true;
    rig.position.copy(to);
    rig.quaternion.setFromUnitVectors(oblique, direction.divideScalar(len)).multiply(toOblique);

    // Cargo: eased axial travel, with radius following the funnel and swirl tightening inward.
    const appear = smoothstep(p, 0, 0.06);
    const depth = Math.min(1, len / 4);
    for (const c of pieces) {
      const u = clamp((p - c.start) / c.span, 0, 1);
      const s = u * u * (1.6 - 0.6 * u);
      const w = 1 - s;
      const bob = motion * 0.05 * w * Math.sin(time * 0.9 + c.phase);
      const radius = c.lane * (THROAT + (mouth - THROAT) * Math.pow(w, FLARE)) + bob;
      const angle = c.angle + motion * c.swirl * s * s;
      const y = w * (len + c.jitter * depth) + bob;
      position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      quaternion.setFromAxisAngle(c.axis, motion * (c.turn * u + Math.sign(c.turn) * 0.25 * time));
      quaternion.multiply(c.base);
      const size = u >= 1 ? 0 : c.size * appear * smoothstep(y, 0, 0.4);
      matrix.compose(position, quaternion, scale.setScalar(size));
      for (const mesh of c.meshes) mesh.setMatrixAt(c.slot, matrix);
    }

    // Targeting bands: close on the target, index round in detented steps, then clear.
    const bandAlpha = smoothstep(p, 0.015, 0.07) * (1 - smoothstep(p, 0.27, 0.36));
    bands.visible = bandAlpha > 0.001;
    if (bands.visible) {
      bandMaterial.opacity = 0.85 * bandAlpha;
      const close = still ? 1 : smoothstep(p, 0.03, 0.2);
      const detent = p * 22;
      const step = Math.floor(detent) + smoothstep(detent % 1, 0.55, 1);
      for (let k = 0; k < RINGS; k++) {
        const radius = mouth * (1.22 - 0.14 * close) * (k === 1 ? 1 : 0.93);
        const y = len + (k - 1) * (0.55 - 0.25 * close);
        const spin = motion * (k === 1 ? -1 : 1) * step * SEGMENT_ARC;
        const width = 2 * radius * Math.tan(SEGMENT_ARC / 2) * 0.94;
        for (let j = 0; j < SEGMENTS; j++) {
          const angle = Math.floor(j / 4) * (Math.PI / 2) + ((j % 4) - 1.5) * SEGMENT_ARC + spin;
          placeOnRing(bands, k * SEGMENTS + j, angle, radius, y, 0, width);
        }
      }
    }

    // Funnel: a faint normal-blended skin, not an additive beam.
    uniforms.uLen.value = len;
    uniforms.uMouth.value = mouth;
    uniforms.uAlpha.value = smoothstep(p, 0.06, 0.16) * (1 - smoothstep(p, 0.88, 0.97));
    uniforms.uPhase.value = (motion * time * 1.3) % TAU;
    funnel.visible = uniforms.uAlpha.value > 0.001;

    // Collector: vanes open, and lamps waver only while cargo arrives (each sine is below 3 Hz).
    const present = smoothstep(p, 0, 0.07) * (1 - smoothstep(p, 0.94, 1));
    const open = smoothstep(p, 0.04, 0.18) * (1 - smoothstep(p, 0.9, 0.97));
    const load = motion * smoothstep(p, 0.4, 0.6) * (1 - smoothstep(p, 0.9, 0.97));
    intake.scale.setScalar(Math.max(present, 0.001));
    let total = 0;
    for (let i = 0; i < VANES; i++) {
      const angle = (i / VANES) * TAU;
      const phase = i * 2.4;
      const waver = 0.16 * Math.sin(time * 13 + phase) + 0.1 * Math.sin(time * 17.9 + phase * 2.3);
      const level = 0.7 + load * waver;
      total += level;
      placeOnRing(vanes, i, angle, 0.56, 0.14, lerp(-0.45, 0.5, open), 1);
      placeOnRing(lamps, i, angle + Math.PI / VANES, 0.59, 0.03, 0, 1);
      lamps.setColorAt(i, color.copy(lampColor).multiplyScalar(level));
    }
    light.intensity = 2.4 * present * (total / VANES);
    for (const mesh of instancedMeshes) mesh.instanceMatrix.needsUpdate = true;
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };

  // Frees GPU buffers when root leaves its parent; Three.js re-uploads them if it is re-added.
  root.addEventListener('removed', () => {
    for (const mesh of meshes) mesh.geometry.dispose();
    for (const mesh of instancedMeshes) mesh.dispose();
    for (const m of [metal, paint, hull, bandMaterial, lampMaterial, funnelMaterial]) m.dispose();
  });

  return { root, tick };
}
