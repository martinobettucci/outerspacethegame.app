/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

const FLOOR = 0.08,
  TAPER = 0.88,
  TAU = Math.PI * 2;
const RINGS = [
  [0.075, 7],
  [0.133, 12],
  [0.191, 16],
  [0.249, 20],
] as const; // [radius, lots], plus the central spire = 56
const LINKS = [
  [0, 1],
  [0, 3],
  [0, 5],
  [1, 2],
  [3, 4],
  [6, 7],
  [8, 9],
  [12, 13],
  [16, 17],
] as const; // skybridge lot pairs
const PALETTE = [
  [2.6, 1.35, 0.42],
  [2.4, 1.9, 1.2],
  [0.5, 1.7, 2.6],
  [1.6, 0.76, 0.35],
] as const; // linear HDR
const BLUE_REFLECTION = `#include <emissivemap_fragment>
{ vec3 eyeDir = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition);
  vec3 bounce = inverseTransformDirection(reflect(-eyeDir, normal), viewMatrix);
  float rim = pow(1. - saturate(dot(normal, eyeDir)), 3.);
  float band = smoothstep(-.2, .95, dot(bounce, normalize(vec3(-.6, -.35, .7))));
  totalEmissiveRadiance += vec3(.009, .028, .055) * (.12 + .3 * rim + .7 * band); }`;

interface Part {
  m: T.Matrix4;
  c: T.Color;
}
export interface SpireCity {
  lots: readonly { x: number; z: number; h: number }[];
  root: T.Group;
  tick(seconds: number, occupation: number, still: boolean): void;
}

function mulberry(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function part(
  x: number,
  y: number,
  z: number,
  yaw: number,
  sx: number,
  sy: number,
  sz: number,
  c: T.Color,
): Part {
  return {
    m: new T.Matrix4()
      .makeRotationY(yaw)
      .scale(new T.Vector3(sx, sy, sz))
      .setPosition(x, y, z),
    c,
  };
}
function block(taper: number): T.BufferGeometry {
  // unit box standing on y=0, top face scaled by taper
  const g = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0.5) p.setXYZ(i, p.getX(i) * taper, 1, p.getZ(i) * taper);
  g.computeVertexNormals();
  return g;
}
function batch<M extends T.Material>(name: string, geo: T.BufferGeometry, mat: M, parts: readonly Part[]) {
  const mesh = new T.InstancedMesh(geo, mat, parts.length);
  parts.forEach((p, i) => {
    mesh.setMatrixAt(i, p.m);
    mesh.setColorAt(i, p.c);
  });
  mesh.name = name;
  geo.addEventListener('dispose', () => mesh.dispose()); // a plain geometry/material traversal also frees instance buffers
  return mesh;
}
function neon(r: number, g: number, b: number): T.MeshStandardMaterial {
  return new T.MeshStandardMaterial({
    color: new T.Color(0.2, 0.24, 0.3),
    metalness: 0.4,
    roughness: 0.4,
    emissive: new T.Color(r, g, b),
  });
}

export function spireCity(seed: number): SpireCity {
  const rand = mulberry(seed),
    phase = rand() * TAU,
    white = new T.Color(1, 1, 1);
  const solids: Part[] = [],
    lights: Part[] = [],
    onset: number[] = [],
    lots: { x: number; z: number; h: number }[] = [];
  const pick = () => PALETTE[Math.floor(rand() * PALETTE.length)] ?? PALETTE[0];

  const raise = (
    x: number,
    z: number,
    yaw: number,
    w: number,
    d: number,
    h: number,
    skin: T.Color,
  ): void => {
    const tiers = h > 0.14 ? 3 : h > 0.07 ? 2 : 1,
      habit = rand(),
      hue = pick();
    let y = FLOOR,
      left = h;
    lots.push({ x, z, h });
    for (let k = 0; k < tiers; k++) {
      const th = k === tiers - 1 ? left : left * 0.58;
      solids.push(part(x, y, z, yaw, w, th, d, skin));
      for (let f = 0; f < 4; f++) {
        const across = f % 2 ? d : w,
          deep = f % 2 ? w : d,
          a = yaw + (f * Math.PI) / 2,
          cos = Math.cos(a),
          sin = Math.sin(a);
        const cols = Math.max(1, Math.floor((across * TAPER) / 0.0105)),
          rows = Math.floor((th - 0.006) / 0.012);
        for (let i = 0; i < cols * rows; i++) {
          if (rand() < 0.3) continue;
          const v = 0.008 + Math.floor(i / cols) * 0.012,
            u = ((i % cols) - (cols - 1) / 2) * 0.0105;
          const n = (deep / 2) * (1 - ((1 - TAPER) * v) / th) + 0.0008; // follow the slanted wall, clear of z-fighting
          const [r, g, b] = rand() < 0.8 ? hue : pick(),
            gain = 0.23 + 0.47 * rand();
          const c = new T.Color(r * gain, g * gain, b * gain);
          lights.push(part(x + u * cos + n * sin, y + v, z - u * sin + n * cos, a, 0.007, 0.0026, 1, c));
          onset.push(0.94 * (0.6 * habit + 0.4 * rand())); // whole buildings wake together, windows straggle
        }
      }
      y += th;
      left -= th;
      w *= 0.74;
      d *= 0.74;
    }
  };

  const crown = new T.Color(0.16, 0.21, 0.26);
  raise(0, 0, phase, 0.066, 0.066, 0.275, crown);
  solids.push(part(0, 0.355, 0, phase, 0.007, 0.093, 0.007, crown)); // mast
  for (const [radius, count] of RINGS) {
    const start = rand() * TAU,
      pitch = (TAU * radius) / count;
    for (let i = 0; i < count; i++) {
      const a = start + (i / count) * TAU + (rand() - 0.5) * 0.05,
        r = radius + (rand() - 0.5) * 0.008;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        yaw = Math.PI / 2 - a;
      const h = (0.022 + 0.26 * Math.exp(-((radius / 0.17) ** 2))) * (0.7 + 0.4 * rand());
      const skin = new T.Color(0.055, 0.074, 0.1).lerp(new T.Color(0.29, 0.25, 0.21), rand() * 0.85);
      raise(x, z, yaw, pitch * (0.5 + 0.12 * rand()), 0.034 + 0.01 * rand(), h, skin);
      if (h > 0.07 && rand() < 0.35) solids.push(part(x, FLOOR + h, z, yaw, 0.004, 0.03, 0.004, skin));
    }
  }
  const spans = LINKS.flatMap(([i, j]) => {
    const a = lots[i],
      b = lots[j];
    if (!a || !b) return [];
    const dx = b.x - a.x,
      dz = b.z - a.z,
      y = FLOOR + 0.78 * Math.min(a.h, b.h);
    return [
      part(
        (a.x + b.x) / 2,
        y,
        (a.z + b.z) / 2,
        -Math.atan2(dz, dx),
        Math.hypot(dx, dz),
        0.004,
        0.007,
        white,
      ),
    ];
  });
  const rig = [
    part(0, 0, 0, 0, 0.084, 0.003, 0.004, white),
    part(0, 0.009, 0, 0, 0.056, 0.002, 0.003, white),
  ];
  for (let i = 0; i < 6; i++)
    rig.push(part((i - 2.5) * 0.0155, 0, 0, 0, 0.003, 0.022 - 0.004 * Math.abs(i - 2.5), 0.003, white));
  const cabs = [
    [3, 1.5, 0.4],
    [0.6, 2.2, 3],
    [2.6, 2.4, 2],
  ].map(([r = 1, g = 1, b = 1]) => part(0, 0, 0, 0, 1, 1, 1, new T.Color(r, g, b)));

  const glass = new T.MeshStandardMaterial({ metalness: 0.5, roughness: 0.26 });
  glass.onBeforeCompile = (s) => {
    // Each facade uses the local metre scale of the instance. Filter
    // sub-pixel glazing when the whole city is a chart marker.
    s.vertexShader =
      'varying vec3 vBay;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    vBay=vec3(uv.x,uv.y*length(instanceMatrix[1].xyz),abs(normal.y));`,
      );
    s.fragmentShader =
      'varying vec3 vBay;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
    float storey=vBay.y/.006;
    float strip=abs(fract(storey)-.5);
    float ff=1.-smoothstep(.2,1.3,fwidth(storey));
    float trim=smoothstep(.43,.48,abs(vBay.x-.5));
    float fin=smoothstep(.378,.46,abs(fract(vBay.x*6.)-.5));
    float mullion=max(trim,max(smoothstep(.33,.46,strip),fin));
    vec3 plate=vec3(.31,.28,.23);
    vec3 bay=diffuseColor.rgb*vec3(.25,.42,.56);
    diffuseColor.rgb=mix(diffuseColor.rgb, mix(mix(bay,plate,.32),mix(bay,plate,mullion),ff),1.-vBay.z);
    diffuseColor.rgb*=1.-.44*smoothstep(.465,.48,strip)*ff;`,
      );
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', BLUE_REFLECTION);
  };
  const towers = batch('towers', block(TAPER), glass, solids);
  towers.castShadow = towers.receiveShadow = true;
  const windows = batch('windows', new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), lights);
  const tint = Float32Array.from(lights.flatMap(({ c }) => [c.r, c.g, c.b])),
    glow = new Float32Array(tint.length);
  const glowAttribute = (windows.instanceColor = new T.InstancedBufferAttribute(glow, 3));
  const bridges = batch('bridges', block(1), neon(0.45, 0.8, 1), spans);
  const antenna = batch('antenna', block(1), neon(0.25, 0.85, 1), rig);
  antenna.position.y = 0.392;
  const shuttles = batch(
    'shuttles',
    new T.ConeGeometry(0.5, 1, 6).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial(),
    cabs,
  );
  shuttles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shuttles.frustumCulled = false; // instances move, so a cached bounding sphere would go stale
  const beacon = batch('beacon', new T.SphereGeometry(0.007, 12, 8), neon(1, 0.16, 0.08), [
    part(0, 0.453, 0, 0, 1, 1, 1, white),
  ]);
  const root = new T.Group();
  root.name = 'spireCity';
  root.userData = { buildings: lots.length };
  root.add(towers, windows, bridges, antenna, shuttles, beacon);

  const pos = new T.Vector3(),
    ahead = new T.Vector3(),
    size = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    pose = new T.Matrix4();
  const fly = (out: T.Vector3, i: number, t: number): void => {
    const a = phase + (i * TAU) / 3 + 0.42 * t + 0.3 * Math.sin(0.17 * t + i * 2),
      r = 0.226 + 0.034 * Math.sin(2 * a + i);
    out.set(Math.cos(a) * r, 0.262 + 0.014 * i + 0.035 * Math.sin(2 * a - i * 1.9), Math.sin(a) * r);
  };
  let shown = -1;
  const tick = (seconds: number, occupation: number, still: boolean): void => {
    const occ = occupation > 0 ? Math.min(occupation, 1) : 0,
      power = occ * (2 - occ); // NaN counts as empty
    const t = still || !Number.isFinite(seconds) ? 0 : seconds;
    if (occ !== shown) {
      shown = occ;
      for (let j = 0; j < glow.length; j++)
        glow[j] = (tint[j] ?? 0) * T.MathUtils.clamp((occ - (onset[Math.floor(j / 3)] ?? 1)) / 0.06, 0, 1);
      glowAttribute.needsUpdate = true;
    }
    bridges.material.emissiveIntensity = 1.1 * power;
    antenna.material.emissiveIntensity = 2.2 * power;
    antenna.rotation.y = phase + 1.2 * Math.sin(0.7 * t + phase) * power;
    beacon.material.emissiveIntensity =
      power * (still ? 4 : 1 + 6 * Math.pow(0.5 + 0.5 * Math.sin(2.1 * t + phase), 6));
    shuttles.material.color.setScalar(power);
    for (let i = 0; i < 3; i++) {
      fly(pos, i, t);
      fly(ahead, i, t + 0.05);
      pose
        .lookAt(ahead, pos, up)
        .scale(size.set(0.008, 0.006, 0.024).multiplyScalar(power))
        .setPosition(pos);
      shuttles.setMatrixAt(i, pose);
    }
    shuttles.instanceMatrix.needsUpdate = true;
  };
  tick(0, 1, true);
  return { root, tick, lots };
}
