/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';

/**
 * Engraved glass finder that surrounds the globe of the orbital inspection table.
 *
 * All drawing happens in the plane z = 0, in units of the globe radius, inside the
 * annulus 1.42..1.65. A fixed white scale is divided every 2 degrees. A carriage
 * bearing the amber index and a two-sided vernier turns against it.
 *
 * Heading 0 is +Y; headings grow clockwise as seen from +Z.
 */
export interface PolarSight {
  /** Attach to the scene, centred on the globe. Its own transform belongs to the host. */
  root: THREE.Group;
  /**
   * @param seconds time elapsed since the previous tick (a delta, not a clock)
   * @param tilt    commanded heading in degrees; any finite value, wrapped to one turn
   * @param reduced true places the carriage on the command without travel
   */
  tick: (seconds: number, tilt: number, reduced: boolean) => void;
  /** Releases every GPU resource created here and detaches the root. Safe to repeat. */
  dispose: () => void;
}

const DEG = Math.PI / 180;

/* ---------- Layout, in globe radii (1 px is about 0.0088 at a 375 px diameter) ---------- */

/** Mesh limits stay just inside the 1.42..1.65 contract to absorb float32 rounding. */
const GLASS_MESH = { inner: 1.4205, outer: 1.6495, segments: 256 } as const;
/** Painted limits; the distance to the mesh limits leaves room for edge smoothing. */
const GLASS_RIM = { inner: 1.4255, outer: 1.645 } as const;
/** Circle on which the fixed scale and the vernier meet. */
const READING_RADIUS = 1.5385;

const NOTCH_INNER = 1.545;
const NOTCH_STEP = 2;

const FROST = { inner: 1.446, outer: 1.535, start: 2.6, end: 40.2 } as const;
const FROST_SEGMENTS = 20;
const FROST_MARGIN = 0.008;

/**
 * Extended vernier: 10 divisions cover 19 scale divisions (38 degrees), so
 * successive marks fall 0.2 degree short of two scale divisions.
 */
const VERNIER_DIVISIONS = 10;
const VERNIER_STEP = (19 * NOTCH_STEP) / VERNIER_DIVISIONS;
const VERNIER_OUTER = 1.532;

/** Pointer mesh, including the smoothing margin and dark keyline around the amber core. */
const POINTER = { base: 1.44, apex: 1.553, halfWidth: 0.055 } as const;
const POINTER_KEYLINE_INSET = 0.006;
const POINTER_CORE_INSET = 0.012;

/** Extra quad size around a stroke so its smoothed edge is never cut by the mesh. */
const STROKE_MARGIN = 0.01;

/* ---------- Motion ---------- */

/** Natural frequency of the critically damped carriage, in 1/s. */
const RESPONSE = 9;
const SETTLED_DEGREES = 0.005;
const SETTLED_SPEED = 0.02;
/** Beyond this the carriage has settled anyway; keeps the arithmetic finite. */
const MAX_STEP_SECONDS = 10;

/* ---------- Paint ---------- */

const PAINT = {
  glass: 0x0d191d,
  edge: 0xb9cfd0,
  notch: 0xf6f8f6,
  frost: 0xcbd8d5,
  vernier: 0x081013,
  amber: 0xffb21a,
  keyline: 0x0a0d0e,
} as const;

/* ---------- Shaders ---------- */

const VERTEX_HEADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
// Direction towards the light in the view plane: upper left.
const vec2 LIGHT = vec2(-0.6, 0.8);
float facing(vec2 direction) {
  vec2 seen = (modelViewMatrix * vec4(direction, 0.0, 0.0)).xy;
  return dot(seen / max(length(seen), 1e-6), LIGHT);
}
`;

const FRAGMENT_HEADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
// Size of one screen pixel, expressed in the units of p.
float pixelSpan(vec2 p) {
  return max(0.70710678 * length(vec4(dFdx(p), dFdy(p))), 1e-6);
}
// Pixel coverage of a shape from its signed distance (negative inside).
float cover(float signedDistance, float px) {
  return clamp(0.5 - signedDistance / px, 0.0, 1.0);
}
`;

const PLATE_VERTEX = /* glsl */ `
${VERTEX_HEADER}
varying vec2 vPlane;
varying float vFacing;
void main() {
  vPlane = position.xy;
  vFacing = facing(position.xy);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const GLASS_FRAGMENT = /* glsl */ `
${FRAGMENT_HEADER}
uniform vec3 uGlass;
uniform vec3 uEdge;
uniform vec2 uRim;
uniform float uReading;
varying vec2 vPlane;
varying float vFacing;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vPlane);
  float px = pixelSpan(vPlane);
  float body = cover(uRim.x - r, px) * cover(r - uRim.y, px);

  // Two polished bevels catch the light on opposite sides of the ring.
  float innerBevel = 1.0 - smoothstep(0.0, 0.013, r - uRim.x);
  float outerBevel = 1.0 - smoothstep(0.0, 0.016, uRim.y - r);
  float glint = innerBevel * (0.5 - 0.42 * vFacing) + outerBevel * (0.5 + 0.42 * vFacing);

  float hairline = cover(abs(r - uReading) - 0.0022, px);
  float sheen = 0.035 * (0.5 + 0.5 * vFacing);

  vec3 color = mix(uGlass, uEdge, clamp(sheen + 0.62 * glint + 0.5 * hairline, 0.0, 1.0));
  gl_FragColor = vec4(color, body * mix(0.76, 0.92, clamp(glint, 0.0, 1.0)));
  #include <colorspace_fragment>
}
`;

const FROST_FRAGMENT = /* glsl */ `
${FRAGMENT_HEADER}
uniform vec3 uFrost;
uniform vec2 uBand;
uniform vec2 uSpan;
varying vec2 vPlane;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vPlane);
  float px = pixelSpan(vPlane);
  float angle = abs(atan(vPlane.x, vPlane.y));
  float radial = max(uBand.x - r, r - uBand.y);
  float lateral = max(uSpan.x - angle, angle - uSpan.y) * r;
  gl_FragColor = vec4(uFrost, 0.88 * cover(radial, px) * cover(lateral, px));
  #include <colorspace_fragment>
}
`;

const STROKE_VERTEX = /* glsl */ `
${VERTEX_HEADER}
// xy: position from the stroke centre (across, along); zw: painted half size.
attribute vec4 stroke;
attribute vec2 across;
varying vec4 vStroke;
varying float vFacing;
void main() {
  vStroke = stroke;
  vFacing = facing(across);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const STROKE_FRAGMENT = /* glsl */ `
${FRAGMENT_HEADER}
uniform vec3 uInk;
uniform float uRelief;
varying vec4 vStroke;
varying float vFacing;
void main() {
  #include <logdepthbuf_fragment>
  vec2 beyond = abs(vStroke.xy) - vStroke.zw;
  float px = pixelSpan(vStroke.xy);
  // In a groove, the wall farthest from the light is the one that faces it.
  float wall = clamp(vStroke.x / vStroke.z, -1.0, 1.0);
  vec3 color = uInk * (1.0 - uRelief * wall * vFacing);
  gl_FragColor = vec4(color, 0.97 * cover(beyond.x, px) * cover(beyond.y, px));
  #include <colorspace_fragment>
}
`;

const POINTER_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 edges;
varying vec3 vEdges;
varying vec2 vPlane;
void main() {
  vEdges = edges;
  vPlane = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const POINTER_FRAGMENT = /* glsl */ `
${FRAGMENT_HEADER}
uniform vec3 uAmber;
uniform vec3 uKeyline;
uniform vec2 uInset;
varying vec3 vEdges;
varying vec2 vPlane;
void main() {
  #include <logdepthbuf_fragment>
  float depth = min(vEdges.x, min(vEdges.y, vEdges.z));
  float px = pixelSpan(vPlane);
  float body = cover(uInset.x - depth, px);
  float core = cover(uInset.y - depth, px);
  gl_FragColor = vec4(mix(uKeyline, uAmber, core), body * mix(0.85, 1.0, core));
  #include <colorspace_fragment>
}
`;

/* ---------- Geometry ---------- */

interface Arc {
  inner: number;
  outer: number;
  /** Clockwise headings in degrees, start < end. */
  start: number;
  end: number;
  segments: number;
}

interface Stroke {
  /** Clockwise heading in degrees. */
  heading: number;
  inner: number;
  outer: number;
  halfWidth: number;
}

function arcGeometry(arcs: readonly Arc[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (const arc of arcs) {
    const first = positions.length / 3;
    const step = ((arc.end - arc.start) * DEG) / arc.segments;
    // Chords cut inside their circle: push the vertices out so the chord midpoints,
    // not just the vertices, respect the inner radius.
    const inner = arc.inner / Math.cos(step / 2);

    for (let i = 0; i <= arc.segments; i += 1) {
      const angle = arc.start * DEG + i * step;
      const x = Math.sin(angle);
      const y = Math.cos(angle);
      positions.push(x * inner, y * inner, 0, x * arc.outer, y * arc.outer, 0);
    }
    for (let i = 0; i < arc.segments; i += 1) {
      const a = first + i * 2;
      indices.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

const QUAD_CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

function strokeGeometry(strokes: readonly Stroke[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const locals: number[] = [];
  const across: number[] = [];
  const indices: number[] = [];

  for (const { heading, inner, outer, halfWidth } of strokes) {
    const first = positions.length / 3;
    const sin = Math.sin(heading * DEG);
    const cos = Math.cos(heading * DEG);
    const middle = (inner + outer) / 2;
    const halfLength = (outer - inner) / 2;

    for (const [sideX, sideY] of QUAD_CORNERS) {
      const x = sideX * (halfWidth + STROKE_MARGIN);
      const y = sideY * (halfLength + STROKE_MARGIN);
      const radial = middle + y;
      positions.push(cos * x + sin * radial, -sin * x + cos * radial, 0);
      locals.push(x, y, halfWidth, halfLength);
      across.push(cos, -sin);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('stroke', new THREE.Float32BufferAttribute(locals, 4));
  geometry.setAttribute('across', new THREE.Float32BufferAttribute(across, 2));
  geometry.setIndex(indices);
  return geometry;
}

function pointerGeometry(): THREE.BufferGeometry {
  const { base, apex, halfWidth } = POINTER;
  const height = apex - base;
  // Each vertex carries its altitude to the opposite edge; interpolation then gives
  // the exact distance to all three edges at every fragment.
  const sideAltitude = (2 * halfWidth * height) / Math.hypot(halfWidth, height);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-halfWidth, base, 0, halfWidth, base, 0, 0, apex, 0], 3),
  );
  geometry.setAttribute(
    'edges',
    new THREE.Float32BufferAttribute([sideAltitude, 0, 0, 0, sideAltitude, 0, 0, 0, height], 3),
  );
  geometry.setIndex([0, 1, 2]);
  return geometry;
}

function scaleStrokes(): Stroke[] {
  const strokes: Stroke[] = [];
  for (let heading = 0; heading < 360; heading += NOTCH_STEP) {
    let outer = 1.573;
    let halfWidth = 0.0044;
    if (heading % 90 === 0) {
      outer = 1.624;
      halfWidth = 0.01;
    } else if (heading % 30 === 0) {
      outer = 1.612;
      halfWidth = 0.007;
    } else if (heading % 10 === 0) {
      outer = 1.594;
      halfWidth = 0.0055;
    }
    strokes.push({ heading, inner: NOTCH_INNER, outer, halfWidth });
  }
  return strokes;
}

function vernierStrokes(): Stroke[] {
  const strokes: Stroke[] = [];
  for (let division = 1; division <= VERNIER_DIVISIONS; division += 1) {
    let inner = 1.496;
    let halfWidth = 0.0044;
    if (division === VERNIER_DIVISIONS) {
      inner = 1.458;
      halfWidth = 0.0062;
    } else if (division * 2 === VERNIER_DIVISIONS) {
      inner = 1.475;
      halfWidth = 0.0052;
    }
    const heading = division * VERNIER_STEP;
    strokes.push(
      { heading, inner, outer: VERNIER_OUTER, halfWidth },
      { heading: -heading, inner, outer: VERNIER_OUTER, halfWidth },
    );
  }
  return strokes;
}

function frostArcs(): Arc[] {
  const angularMargin = FROST_MARGIN / FROST.inner / DEG;
  const start = FROST.start - angularMargin;
  const end = FROST.end + angularMargin;
  const band = {
    inner: FROST.inner - FROST_MARGIN,
    outer: FROST.outer + FROST_MARGIN,
    segments: FROST_SEGMENTS,
  };
  return [
    { ...band, start, end },
    { ...band, start: -end, end: -start },
  ];
}

/* ---------- Materials ---------- */

type Uniforms = Record<string, THREE.IUniform>;

function paint(vertexShader: string, fragmentShader: string, uniforms: Uniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    // Layers are coplanar: draw order separates them, so none may write depth.
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    // Instrument paint keeps its contrast whatever the exposure of the globe.
    toneMapped: false,
  });
}

const color = (hex: number): THREE.IUniform<THREE.Color> => ({ value: new THREE.Color(hex) });
const pair = (x: number, y: number): THREE.IUniform<THREE.Vector2> => ({ value: new THREE.Vector2(x, y) });

/* ---------- Angles ---------- */

/** Wraps to [0, 360). */
function wrapTurn(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/** Wraps to [-180, 180). */
function wrapHalfTurn(degrees: number): number {
  const turn = wrapTurn(degrees);
  return turn >= 180 ? turn - 360 : turn;
}

/** The finder is decoration for picking purposes: rays go through to the scene. */
function ignoreRays(): void {
  // Intentionally reports no intersection.
}

export function polarSight(radius: number): PolarSight {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('polarSight: radius must be a finite number greater than 0');
  }

  const root = new THREE.Group();
  root.name = 'polar-sight';

  // Plain Object3D nodes: a nested Group would reset the renderOrder the host sets on root.
  const dial = new THREE.Object3D();
  dial.name = 'polar-sight-dial';
  dial.scale.setScalar(radius);
  const carriage = new THREE.Object3D();
  carriage.name = 'polar-sight-carriage';
  dial.add(carriage);
  root.add(dial);

  const owned: Array<{ dispose: () => void }> = [];
  let layer = 0;
  const addLayer = (
    parent: THREE.Object3D,
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.ShaderMaterial,
  ): void => {
    const mesh = new THREE.Mesh(geometry, material);
    layer += 1;
    mesh.name = `polar-sight-${name}`;
    mesh.renderOrder = layer;
    mesh.raycast = ignoreRays;
    parent.add(mesh);
    owned.push(geometry, material);
  };

  // One draw call per layer, back to front.
  addLayer(
    dial,
    'glass',
    arcGeometry([{ ...GLASS_MESH, start: 0, end: 360 }]),
    paint(PLATE_VERTEX, GLASS_FRAGMENT, {
      uGlass: color(PAINT.glass),
      uEdge: color(PAINT.edge),
      uRim: pair(GLASS_RIM.inner, GLASS_RIM.outer),
      uReading: { value: READING_RADIUS },
    }),
  );
  addLayer(
    dial,
    'notches',
    strokeGeometry(scaleStrokes()),
    paint(STROKE_VERTEX, STROKE_FRAGMENT, { uInk: color(PAINT.notch), uRelief: { value: 0.12 } }),
  );
  addLayer(
    carriage,
    'frost',
    arcGeometry(frostArcs()),
    paint(PLATE_VERTEX, FROST_FRAGMENT, {
      uFrost: color(PAINT.frost),
      uBand: pair(FROST.inner, FROST.outer),
      uSpan: pair(FROST.start * DEG, FROST.end * DEG),
    }),
  );
  addLayer(
    carriage,
    'vernier',
    strokeGeometry(vernierStrokes()),
    paint(STROKE_VERTEX, STROKE_FRAGMENT, { uInk: color(PAINT.vernier), uRelief: { value: 0.3 } }),
  );
  addLayer(
    carriage,
    'pointer',
    pointerGeometry(),
    paint(POINTER_VERTEX, POINTER_FRAGMENT, {
      uAmber: color(PAINT.amber),
      uKeyline: color(PAINT.keyline),
      uInset: pair(POINTER_KEYLINE_INSET, POINTER_CORE_INSET),
    }),
  );

  let target = 0;
  /** Shown heading minus commanded heading, in degrees. */
  let offset = 0;
  /** Degrees per second. */
  let velocity = 0;
  let disposed = false;

  const tick = (seconds: number, tilt: number, reduced: boolean): void => {
    if (disposed) return;

    if (Number.isFinite(tilt)) {
      const next = wrapTurn(tilt);
      if (next !== target) {
        // Re-express the shown heading from the new command, along the shorter way round.
        offset = wrapHalfTurn(target + offset - next);
        target = next;
      }
    }

    if (reduced) {
      offset = 0;
      velocity = 0;
    } else if (offset !== 0 || velocity !== 0) {
      const step = Number.isFinite(seconds) ? Math.min(Math.max(seconds, 0), MAX_STEP_SECONDS) : 0;
      // Closed-form critically damped motion: the result does not depend on frame rate.
      const decay = Math.exp(-RESPONSE * step);
      const drive = (velocity + RESPONSE * offset) * step;
      offset = (offset + drive) * decay;
      velocity = (velocity - RESPONSE * drive) * decay;
      if (Math.abs(offset) < SETTLED_DEGREES && Math.abs(velocity) < SETTLED_SPEED) {
        offset = 0;
        velocity = 0;
      }
    }

    carriage.rotation.z = -wrapTurn(target + offset) * DEG;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    // Only our own subtree goes: anything the host added to root stays the host's.
    root.remove(dial);
    for (const resource of owned) resource.dispose();
    owned.length = 0;
  };

  return { root, tick, dispose };
}
