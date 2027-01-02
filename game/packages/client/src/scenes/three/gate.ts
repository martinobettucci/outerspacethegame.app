/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { createExitTrace } from './exitTrace';
import { Atelier, paint, type XYZ as V } from './atelier';

export type GateState = 'building' | 'charging' | 'active' | 'closed';
export interface GateReadout {
  status: string;
  admitted?: boolean;
  startedAt?: string | null;
  completesAt?: string | null;
}

// The unpowered coil can be complete while the worker is catching up.
// The deadline cannot grant passage. Only a fresh server report can.
export function gateState(gate: GateReadout, now: number): GateState {
  if (gate.status === 'active') return gate.admitted === false ? 'closed' : 'active';
  const start = Date.parse(gate.startedAt ?? ''),
    end = Date.parse(gate.completesAt ?? '');
  return Number.isFinite(end) &&
    Number.isFinite(start) &&
    end > start &&
    now - start >= (end - start) * 0.7
    ? 'charging'
    : 'building';
}

export const gateCaption: Record<GateState, string> = {
  building: 'Assembling frame',
  charging: 'Charging coils',
  active: 'Passage online',
  closed: 'Access closed',
};

const frenchGate: Record<GateState, string> = {
  building: 'Assemblage de la structure',
  charging: 'Charge des bobines',
  active: 'Passage ouvert',
  closed: 'Accès fermé',
};
export function gateLabel(mode: GateState, lang: 'fr' | 'en') {
  return (lang === 'fr' ? frenchGate : gateCaption)[mode];
}

function assemble(level: number, a: Atelier, C: Record<keyof typeof paint, number>) {
  const L2 = level >= 2,
    L3 = level >= 3,
    D = Math.PI / 8,
    X = 0.405;
  const facing: V = [Math.PI / 2, 0, 0]; // drum axis Y -> Z
  // Ring frame: r = radial, s = tangential offset; rotation Z=t maps local X to radial and local Y to tangent.
  const q = (r: number, t: number, z: number, s = 0): V => [
    r * Math.cos(t) - s * Math.sin(t),
    r * Math.sin(t) + s * Math.cos(t),
    z,
  ];
  const seg = (c: number, r: number, t: number, z: number, size: V) =>
    a.box(c, q(r, t, z), size, [0, 0, t]);
  const glow = (c: number, r: number, t: number, z: number, size: V) =>
    a.lamp(c, q(r, t, z), size, [0, 0, t]);

  const openCore = [2, 3, 13],
    lateArmor = [2, 3, 5, 11, 13],
    chambers = [2, 5, 7, 9, 11, 14];
  for (let i = 0; i < 16; i++) {
    const t = i * D,
      odd = i % 2 === 1,
      armored = L2 || !lateArmor.includes(i);
    // Magnet core; alternating depth keeps the overlapping wedge faces apart
    if (L2 || !openCore.includes(i))
      seg(odd ? C.joint : C.carbon, 0.325, t, 0, [0.07, 0.135, odd ? 0.1 : 0.108]);
    // Longerons bridge the unfinished bays
    if (openCore.includes(i))
      for (const z of [-0.035, 0.035])
        a.beam(C.steel, q(0.34, t - D / 2, z), q(0.34, t + D / 2, z), 0.007);
    // Bronze coil clamp on each joint
    seg(C.brass, 0.325, t + D / 2, 0, [0.085, 0.014, 0.14]);
    if (armored && i % 8 !== 0) seg(i % 4 === 1 ? C.frost : C.pearl, 0.38, t, 0, [0.05, 0.125, 0.125]);
    if (!chambers.includes(i)) {
      if (armored) seg(i % 4 === 0 ? C.slate : C.pearl, 0.33, t, 0.062, [0.045, 0.095, 0.03]);
    } else if (L2) {
      // Inset plasma accelerator: tray, tangential glass tube, bronze collars
      seg(C.black, 0.33, t, 0.056, [0.045, 0.1, 0.026]);
      a.drum(C.glass, q(0.33, t, 0.076), 0.017, 0.08, 0.017, 12, [0, 0, t]);
      for (const s of [-0.042, 0.042])
        a.drum(C.brass, q(0.33, t, 0.076, s), 0.022, 0.012, 0.022, 12, [0, 0, t]);
      if (L3) glow(C.plasma, 0.33, t, 0.094, [0.01, 0.066, 0.008]);
    }
    // Bore emitters, innermost surface at r = .2755
    if (L2 && odd) seg(C.glass, 0.287, t, 0, [0.012, 0.085, 0.045]);
    if (L3 && odd) glow(C.blue, 0.279, t, 0, [0.007, 0.07, 0.026]);
    // Power conduits arc from spine to spine, above and below
    if (L2 && i % 8 >= 1 && i % 8 <= 6)
      a.beam(i < 8 ? C.brass : C.steel, q(0.423, t, 0.03), q(0.423, t + D, 0.03), 0.007);
  }

  for (const s of [-1, 1]) {
    const x = s * X;
    a.box(C.carbon, [x, 0, 0], [0.07, 0.78, 0.136]);
    for (let j = -2; j <= 2; j++) {
      const y = j * 0.15;
      if (j < 2) a.box(C.brass, [x, y + 0.075, 0], [0.084, 0.012, 0.146]);
      if (j === 0) {
        // Forward docking port
        a.box(C.slate, [x, 0, 0], [0.1, 0.125, 0.156]);
        a.drum(C.frost, [x, 0, 0.095], 0.04, 0.04, 0.04, 20, facing);
        a.drum(C.brass, [x, 0, 0.095], 0.03, 0.05, 0.03, 20, facing);
        a.drum(C.black, [x, 0, 0.095], 0.02, 0.054, 0.02, 16, facing);
      } else if (s > 0 && j === -2) {
        // East foot stays an exposed radiator stack
        for (let k = 0; k < 3; k++) a.box(C.frost, [x, -0.265 - k * 0.035, 0], [0.09, 0.012, 0.15]);
      } else if (L2 || s < 0 || j < 2) {
        a.box(C.pearl, [x, y, 0], [0.095, 0.125, 0.164]);
        for (const u of [-0.036, 0.036])
          for (const v of [-0.05, 0.05])
            a.drum(C.steel, [x + u, y + v, 0.083], 0.0045, 0.006, 0.0045, 6, facing);
      }
      if (L3 && Math.abs(j) === 1) a.lamp(C.blue, [s * 0.371, y, 0.083], [0.007, 0.06, 0.006]);
    }
    for (const g of [-1, 1]) {
      // Tapered terminal, bronze collar, docking throat
      a.drum(C.frost, [x, g * 0.395, 0], g > 0 ? 0.046 : 0.036, 0.04, g > 0 ? 0.036 : 0.046, 16);
      a.drum(C.brass, [x, g * 0.425, 0], 0.031, 0.03, 0.031, 16);
      a.drum(C.joint, [x, g * 0.442, 0], 0.023, 0.02, 0.023, 12);
      if (L2) a.beam(C.frost, [s * 0.39, g * 0.38, 0.045], [s * 0.151, g * 0.365, 0.045], 0.004);
    }
    if (L3) {
      a.lamp(C.ice, [x, 0, 0.1235], [0.022, 0.022, 0.006]);
      a.lamp(C.blue, [x, 0.4535, 0], [0.02, 0.006, 0.02]);
    }
  }

  if (!L2) return;
  // Docking gantries: side, height, reach
  const gantries: V[] = [
    [-1, 0.3, 0.3],
    [-1, -0.15, 0.18],
    [1, -0.15, 0.26],
  ];
  for (const [s, y, reach] of gantries) {
    const x = s * X,
      tip = 0.075 + reach;
    a.box(C.steel, [x, y, 0.075 + reach / 2], [0.026, 0.03, reach]);
    a.beam(C.carbon, [x, y - 0.11, 0.06], [x, y - 0.01, 0.07 + reach * 0.7], 0.008);
    a.drum(C.brass, [x, y, 0.1], 0.018, 0.05, 0.018, 14, [0, 0, Math.PI / 2]);
    a.box(C.pearl, [x, y, tip], [0.07, 0.04, 0.03]);
    for (const u of [-0.028, 0.028]) a.box(C.frost, [x + u, y, tip + 0.03], [0.012, 0.03, 0.05]);
    if (L3) a.lamp(s < 0 ? C.red : C.lime, [x, y, tip + 0.016], [0.028, 0.012, 0.006]);
  }

  // Observation bridge on the upper-east face of the ring
  const bx = 0.165;
  a.box(C.cobalt, [bx, 0.335, 0.09], [0.07, 0.05, 0.04]);
  a.box(C.pearl, [bx, 0.318, 0.142], [0.17, 0.022, 0.09]);
  a.box(C.glass, [bx, 0.346, 0.144], [0.15, 0.036, 0.07]);
  a.box(C.pearl, [bx, 0.369, 0.14], [0.162, 0.012, 0.082]);
  for (const k of [-1, 0, 1]) a.lamp(C.amber, [bx + k * 0.048, 0.346, 0.18], [0.036, 0.022, 0.005]);
  for (const k of [-0.5, 0.5])
    a.beam(C.brass, [bx + k * 0.048, 0.328, 0.18], [bx + k * 0.048, 0.364, 0.18], 0.003);
  a.beam(C.steel, [0.21, 0.37, 0.13], [0.21, 0.45, 0.13], 0.004, 0.0015);
}

const fragmentShader = `
precision highp float;
varying vec2 vUv;
uniform float clockSeconds;
uniform float ignition;
uniform float oneWay;

float hash13(vec3 q) {
  q = fract(q * 0.1031);
  q += dot(q, q.zyx + 31.32);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec3 q) {
  vec3 i = floor(q), f = fract(q);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 e = vec2(0.0, 1.0);
  vec4 a = vec4(hash13(i), hash13(i + e.yxx), hash13(i + e.xyx), hash13(i + e.yyx));
  vec4 b = vec4(hash13(i + e.xxy), hash13(i + e.yxy), hash13(i + e.xyy), hash13(i + e.yyy));
  vec4 m = mix(a, b, f.z);
  vec2 n = mix(m.xz, m.yw, f.x);
  return mix(n.x, n.y, f.y);
}
float ridge(float n) { return clamp(1.0 - abs(2.0 * n - 1.0), 0.0, 1.0); }
float gauss(float x, float w) { float q = x / w; return exp(-q * q); }
float fold(float x, float w) {
  float d = max(x, 0.0);
  return smoothstep(-w, 0.0, x) * exp(-7.0 * d) / sqrt(1.0 + d / w);
}

void main() {
  float t = clockSeconds;
  float ign = clamp(ignition, 0.0, 1.0);
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  vec2 dir = p / sqrt(dot(p, p) + 0.0036);

  float env = 4.0 * ign * (1.0 - ign);
  float front = mix(-0.05, 1.25, ign);
  float reveal = 1.0 - smoothstep(front - 0.22, front + 0.04, r);
  float trough = env * gauss(r - front, 0.11);
  float lip = env * gauss(r - front + 0.13, 0.022);
  float rimGate = smoothstep(0.0, 0.35, ign);
  float auroraGate = smoothstep(0.35, 0.9, ign) * reveal;

  float n1 = vnoise(vec3(p * 1.7 + 4.3, t * 0.07));
  vec2 bent = dir + vec2(-dir.y, dir.x) * (n1 - 0.5) * 0.55 * (1.0 - min(r, 1.0));
  float well = 1.0 / (r + 0.07 * trough + 0.30);
  float n2 = vnoise(vec3(bent * 11.0 + 17.0, well * 1.3 - t * 0.11));
  float n3 = vnoise(vec3(bent * 2.4 + 31.0, r * 2.2 - t * 0.06));
  float n4 = vnoise(vec3(p * 5.5 + (n2 - 0.5) * 0.9 + 53.0, t * 0.21));

  float strand = ridge(n2);
  float span = smoothstep(0.10, 0.45, r);
  float broad = pow(strand, 3.0) * span * mix(0.15, 1.0, r * r);
  float fine = pow(strand, 14.0) * span * smoothstep(0.38, 0.66, n1);

  float x = r - mix(0.44, 0.74, n3);
  float curtain = smoothstep(-0.04, 0.06, x) * exp(-5.5 * max(x, 0.0));
  curtain *= 0.35 + 0.65 * strand;
  float zap = pow(ridge(n4), 18.0) + 0.10 * pow(ridge(n4), 5.0);
  zap *= smoothstep(0.34, 0.62, n2) * smoothstep(0.05, 0.45, curtain);

  float arcA = fold(0.900 + 0.050 * (n1 - 0.5) - r, 0.009) * smoothstep(0.36, 0.66, n3);
  float arcB = fold(0.870 + 0.090 * (n3 - 0.5) - r, 0.013) * smoothstep(0.34, 0.64, n1);
  float caustic = arcA + 0.7 * arcB + 2.5 * arcA * arcB;
  float photon = gauss(r - 0.27 - 0.05 * (n1 - 0.5), 0.013) * smoothstep(0.35, 0.7, n3);

  vec3 auroraTint = mix(vec3(0.08, 0.85, 0.62), vec3(0.42, 0.20, 1.10), smoothstep(0.0, 0.28, x));
  vec3 glow = mix(vec3(0.07, 0.10, 0.55), vec3(0.16, 0.48, 1.05), r) * broad * 0.9 * reveal;
  glow += vec3(0.85, 1.10, 1.50) * fine * 0.8 * reveal;
  glow += auroraTint * curtain * 0.75 * auroraGate;
  glow += vec3(1.10, 1.70, 2.60) * zap * 1.7 * auroraGate;
  glow += vec3(0.75, 1.20, 2.10) * caustic * 2.0 * rimGate;
  glow += vec3(0.45, 0.55, 1.50) * photon * 0.6 * reveal;
  glow *= (1.0 - 0.8 * trough) * (1.0 + 0.05 * sin(t * 0.5));
  glow += vec3(0.50, 0.80, 1.60) * lip * (0.35 + 0.65 * strand);

  vec3 body = mix(vec3(0.005, 0.006, 0.040), vec3(0.022, 0.045, 0.210), smoothstep(0.05, 0.90, r));
  body *= 1.0 - 0.8 * trough;
  float bodyA = mix(0.88, 0.42, smoothstep(0.12, 0.85, r)) * reveal;
  float glowA = 1.0 - exp(-1.2 * max(glow.r, max(glow.g, glow.b)));
  float alpha = 1.0 - (1.0 - bodyA) * (1.0 - glowA);

  vec3 color = (body * bodyA + glow) / max(alpha, 0.0001);
  // Copper corona around a cooler hollow. The same signal survives the
  // pause pose and remains legible at the minimum galaxy-chart diameter.
  if (oneWay > 0.5) {
    float radiance = dot(color,vec3(0.13,0.44,0.43));
    float brass = smoothstep(0.18,0.69,r);
    vec3 rarefied = mix(vec3(0.018,0.19,0.24),vec3(1.58,0.60,0.09),brass);
    color = rarefied * radiance + vec3(0.58,0.19,0.042)*brass*lip;
  }
  float peak = max(color.r, max(color.g, color.b));
  color *= 3.4 * (1.0 - exp(-peak / 3.4)) / max(peak, 0.0001);
  alpha *= 1.0 - smoothstep(0.94, 1.0, r);
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
}
`;
const vertexShader = `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;

export function gateModel(state: GateState, oneWay = false) {
  const a = new Atelier(16, 3.8);
  const closed = state === 'closed',
    online = state === 'active' || closed;
  const light = closed ? paint.amber : paint.blue;
  assemble(
    online ? 3 : state === 'charging' ? 2 : 1,
    a,
    closed ? { ...paint, blue: light, ice: paint.ochre, plasma: paint.red } : paint,
  );
  if (state === 'charging') {
    for (let i = 0; i < 8; i++) {
      const d = ((i + 0.5) * Math.PI) / 4;
      a.lamp(
        paint.amber,
        [0.285 * Math.cos(d), 0.285 * Math.sin(d), 0.023],
        [0.009, 0.076, 0.008],
        [0, 0, d],
      );
    }
  }
  const model = a.finish('Gate · ' + state);
  const trace = oneWay && online ? createExitTrace() : null;
  if (trace) {
    trace.group.scale.setScalar(1.19);
    trace.tick(0, true);
    model.add(trace.group);
  }
  const uniforms = { clockSeconds: { value: 0 }, ignition: { value: 1 }, oneWay:{value:trace?1:0} };
  if (online) {
    const material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    material.forceSinglePass = true;
    const aperture = new T.Mesh(new T.PlaneGeometry(0.598, 0.598), material);
    aperture.name = 'Transit aperture';
    model.add(aperture);
    if (closed) {
      for (const sign of [-1, 1]) {
        const bar = new Atelier(8);
        bar.lamp(paint.amber, [0, 0, sign * 0.028], [0.466, 0.022, 0.005], [0, 0, sign * Math.PI * 0.25]);
        model.add(bar.finish('Locked'));
      }
    }
  }
  return {
    model,
    tick(seconds: number, ignition = 1, still = false) {
      trace?.tick(seconds, still);
      uniforms.clockSeconds.value = still ? 0 : seconds;
      uniforms.ignition.value = ignition;
    },
  };
}
