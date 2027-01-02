/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.7–§14.8 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** The projected radius determines which octaves are visible. The derivative
 * of the height field supplies slope normals, ice and local cloud shadows. */
export const globeShader = /* glsl */ `
precision highp float;
precision highp int;

varying vec3 vLocal;
uniform vec3 lightDir;
uniform vec3 eyeDir;
uniform float time;
uniform float seed;
uniform float pixelRadius;
uniform int climate;
uniform bool settled;
uniform sampler2D cirrus;
uniform bool hasCirrus;
// Direction of the inhabited place on the ground, and the cloud over it. All zero without a clock.
uniform vec4 home;
uniform vec4 homeGround; // water film, snow, sand and ice at the inhabited place

const vec3 SUN = vec3(2.42, 2.35, 2.22);

const mat3 OCT = mat3( 0.000,  1.6240,  1.2180,
                      -1.624,  0.7308, -0.9744,
                      -1.218, -0.9744,  1.2992);

vec3 gOff, gMorph, gRnd;
vec2 gRot;
vec3 cDeep, cShal, cLandA, cLandB, cRock, cSnow, cGlac, cCloud, cAir, cTau, cDusk;
float pSea, pHasSea, pIceLat, pCloudThr, pThick, pIceBlock;

float sat(float x) { return clamp(x, 0.0, 1.0); }

float keep(float cellsPerPixel) { return 1.0 - smoothstep(0.25, 0.62, cellsPerPixel); }

float softMu(float m) { return 0.5 * (m + sqrt(m * m + 0.003)); }

vec4 hash4(vec4 x, vec4 y, float z) {
  vec4 a = fract(x * 0.1031), b = fract(y * 0.1031), c = vec4(fract(z * 0.1031));
  vec4 d = a * (c + 31.32) + b * (b + 31.32) + c * (a + 31.32);
  a += d; b += d; c += d;
  return fract((a + b) * c);
}

vec4 noised(vec3 x) {
  vec3 i = floor(x), f = x - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec4 X = i.x + vec4(0.0, 1.0, 0.0, 1.0);
  vec4 Y = i.y + vec4(0.0, 0.0, 1.0, 1.0);
  vec4 lo = hash4(X, Y, i.z), hi = hash4(X, Y, i.z + 1.0);
  vec4 m = mix(lo, hi, u.z), dz = hi - lo;
  vec2 ex = mix(m.xy, m.zw, u.y);
  vec2 ey = m.zw - m.xy;
  vec2 ez = mix(dz.xy, dz.zw, u.y);
  vec3 g = vec3(ex.y - ex.x, mix(ey.x, ey.y, u.x), mix(ez.x, ez.y, u.x));
  return vec4(mix(ex.x, ex.y, u.x) * 2.0 - 1.0, 2.0 * du * g);
}

vec4 terrain(vec3 p, float w, out float fine, out vec4 wv) {
  vec3 q = p * 1.7 + gOff;
  wv = noised(q * 0.62 + 19.7);
  q += 0.34 * wv.yzw;
  mat3 A = mat3(1.7);
  float f = 1.7, a = 1.0, h = 0.0;
  vec3 g = vec3(0.0);
  fine = 0.0;
  for (int i = 0; i < 6; i++) {
    float k = a * keep(f * w);
    if (k <= 0.0) break;
    vec4 n = noised(q);
    h += k * n.x;
    g += k * (n.yzw * A);
    if (i > 1) fine += k * n.x;
    q = OCT * q + 7.3;
    A = OCT * A;
    f *= 2.03;
    a *= 0.5;
  }
  return vec4(h, g);
}

float clouds(vec3 p, float w) {
  float over = home.w * exp(-5.0 * (1.0 - dot(p, home.xyz)));
  p.xz = mat2(gRot.x, gRot.y, -gRot.y, gRot.x) * p.xz;
  vec3 q = p * vec3(2.1, 3.5, 2.1) + gOff.zxy + gMorph;
  vec4 v = noised(q * 0.5 + 5.3);
  q += 0.55 * v.yzw;
  float s = 0.51 + 0.20 * v.x + 0.05 * cos(p.y * 11.0);
  float a = 0.5, f = 2.8;
  for (int i = 0; i < 5; i++) {
    float k = keep(f * w);
    if (k <= 0.0) break;
    float r = 1.0 - abs(noised(q).x);
    s += a * k * (r * r - 0.53);
    q = OCT * q + 3.1;
    f *= 2.03;
    a *= 0.5;
  }
  // Three planes keep the weather continuous through the poles. The
  // mirrored edges, changing latitude and individually seeded shear hide
  // the repeat even when a planet fills the viewport.
  float low = smoothstep(pCloudThr, pCloudThr + 0.30, s + 0.2 * over);
  if(!hasCirrus) return low;
  vec3 axes = p * p; axes *= axes;
  axes /= dot(axes,vec3(1.0));
  vec3 uvw = p * (0.50 + gRnd.x * 0.30) + gRnd.zxy + gMorph*0.17;
  uvw.xz += 0.032 * sin(uvw.yy * vec2(5.,7.) + gRnd.yz * 6.28);
  vec3 high = vec3(texture2D(cirrus, uvw.zy).r,texture2D(cirrus, uvw.xz).r,texture2D(cirrus, uvw.xy).r);
  float veil = smoothstep(0.008,0.82,dot(high,axes));
  float rim = climate==1 ? .84 : climate==2 ? .18 : .58+.25*gRnd.z;
  return 1.0-(1.0-low*rim)*(1.0-veil*(climate==2?.25:.92));
}

void setClimate() {
  vec3 r = gRnd;
  pHasSea = 1.0;
  pIceBlock = 0.95;
  cGlac = vec3(0.34, 0.58, 0.68);
  if (climate == 0) {
    pSea = 0.01 + 0.76 * (r.x - 0.5); pIceLat = 1.01 + 0.24 * (r.y - 0.5);
    pCloudThr = 0.57 + 0.28 * (r.z - 0.5); pThick = 0.020;
    cDeep  = mix(vec3(0.004, 0.065, 0.062), vec3(0.003, 0.014, 0.076), r.y);
    cShal  = mix(vec3(0.020, 0.33, 0.21),vec3(.035,.156,.31),r.y);
    cLandA = mix(vec3(0.014, 0.072, 0.031), vec3(0.109, 0.155, 0.052), r.z);
    cLandB = mix(vec3(.095,.116,.039),vec3(.38,.213,.088),r.y);
    cRock  = vec3(0.17, 0.14, 0.11);
    cSnow  = vec3(0.86, 0.90, 0.94);
    cCloud = vec3(0.87, 0.87, 0.88);
    cAir   = vec3(1.0);
    cTau   = vec3(0.040, 0.092, 0.200);
    cDusk  = vec3(1.30, 0.72, 0.42);
  } else if (climate == 1) {
    pSea = 0.02 + 0.24 * (r.x - 0.5); pIceLat = 0.93;
    pCloudThr = 0.45 + 0.06 * (r.z - 0.5); pThick = 0.026;
    cDeep  = mix(vec3(0.24, 0.13, 0.012), vec3(0.20, 0.15, 0.020), r.y);
    cShal  = vec3(0.62, 0.50, 0.10);
    cLandA = vec3(0.27, 0.18, 0.06);
    cLandB = vec3(0.50, 0.38, 0.14);
    cRock  = vec3(0.09, 0.055, 0.035);
    cSnow  = vec3(0.82, 0.80, 0.58);
    cGlac  = vec3(0.58, 0.60, 0.32);
    cCloud = vec3(0.80, 0.70, 0.43);
    cAir   = vec3(1.0, 0.80, 0.38);
    cTau   = vec3(0.070, 0.105, 0.210);
    cDusk  = vec3(1.25, 0.70, 0.40);
  } else if (climate == 2) {
    pSea = -0.10 + 0.20 * (r.x - 0.5); pHasSea = 0.0; pIceLat = 0.92;
    pCloudThr = 0.68 + 0.08 * (r.z - 0.5); pThick = 0.014;
    cDeep = cShal = vec3(0.10, 0.05, 0.03);
    cLandA = vec3(0.13, 0.065, 0.040);
    cLandB = mix(vec3(0.46, 0.20, 0.085), vec3(0.42, 0.24, 0.12), r.y);
    cRock  = vec3(0.30, 0.17, 0.11);
    cSnow  = vec3(0.84, 0.80, 0.76);
    cGlac  = vec3(0.56, 0.46, 0.42);
    cCloud = vec3(0.74, 0.56, 0.42);
    cAir   = vec3(1.0, 0.68, 0.44);
    cTau   = vec3(0.036, 0.048, 0.075);
    cDusk  = vec3(1.15, 0.80, 0.62);
  } else {
    pSea = 0.04 + 0.24 * (r.x - 0.5); pIceLat = 0.30 + 0.16 * (r.y - 0.5);
    pCloudThr = 0.53 + 0.06 * (r.z - 0.5); pThick = 0.018; pIceBlock = 0.60;
    cDeep  = vec3(0.012, 0.055, 0.085);
    cShal  = vec3(0.090, 0.340, 0.370);
    cLandA = vec3(0.40, 0.48, 0.54);
    cLandB = vec3(0.68, 0.73, 0.76);
    cRock  = vec3(0.16, 0.17, 0.19);
    cSnow  = vec3(0.85, 0.90, 0.95);
    cCloud = vec3(0.85, 0.88, 0.92);
    cAir   = vec3(0.80, 0.92, 1.0);
    cTau   = vec3(0.034, 0.074, 0.150);
    cDusk  = vec3(1.25, 0.76, 0.56);
  }
  cLandB *= mix(vec3(0.92, 1.00, 1.08), vec3(1.08, 0.98, 0.88), r.z);
}

void main() {
  vec3 N = normalize(vLocal), L = normalize(lightDir), V = normalize(eyeDir);
  float R = max(pixelRadius, 1.0);

  gRnd = fract(seed * vec3(91.7, 47.3, 143.1) + vec3(0.17, 0.61, 0.37));
  gOff = 64.0 * fract(seed * vec3(97.31, 57.73, 33.17) + vec3(0.13, 0.51, 0.79));

  float ph = time * (6.28318531 / 5100.0) * (0.7+0.7*gRnd.y);
  gRot = vec2(cos(ph * 5.0), sin(ph * 5.0));
  gMorph = 0.30 * vec3(sin(ph * 9.0), cos(ph * 7.0), sin(ph * 13.0 + 1.0));
  setClimate();

  float mu = dot(N, V);
  vec3 perp = N - V * mu;
  float r = length(perp);
  float Rb = 1.0 - pThick;
  float muB = sqrt(max(Rb * Rb - r * r, 0.0));
  vec3 B = normalize(perp + V * muB);
  float mv = muB / Rb;
  float cov = sat((Rb - r) * R + 0.5);
  float w = 1.0 / (R * sqrt(max(mv, 0.06)));
  float mu0 = dot(B, L);

  float amS = 1.0 / (softMu(mu0) + 0.06);
  float gate = smoothstep(-0.35, -0.05, mu0);
  vec3 sunT = exp(-cTau * amS) * gate;
  vec3 cloudT = exp(-cTau * amS * 0.72) * gate;
  float day = smoothstep(-0.17, 0.14, mu0);
  vec3 skyFill = (0.025 + 0.35 * cTau) * cAir * day;
  vec3 nightFill = vec3(0.021, 0.036, 0.059);

  float fine;
  vec4 wv;
  vec4 T = terrain(B, w, fine, wv);
  float e = T.x - pSea;
  float up = max(e, 0.0);
  float lat = abs(B.y);
  float det = 1.0 - smoothstep(0.012, 0.045, w);
  float edge = 0.010 + 0.8 * w;
  float land = mix(1.0, smoothstep(-edge, edge, e), pHasSea);
  float crack = det * (1.0 - smoothstep(0.0, 0.035, abs(fine)));

  float dry = 0.52 + 0.75 * wv.x + 0.9 * fine - 0.8 * abs(lat - 0.36);
  vec3 ground = mix(cLandA, cLandB, smoothstep(0.18, 0.68, dry));
  ground = mix(ground, cRock, smoothstep(0.40, 0.95, e + 0.5 * fine));
  ground *= 1.0 + 0.55 * clamp(fine, -0.5, 0.5);
  if (climate == 2) ground *= 1.0 - 0.35 * crack;

  vec3 water = mix(cDeep, cShal, exp(-11.0 * max(-e, 0.0)));
  // A local reading never recolours the far side or erases polar ice.
  float nearHome = smoothstep(.903,.993,dot(B,home.xyz));
  vec4 traces = homeGround * nearHome;
  ground *= 1. - .46 * traces.x;
  ground = mix(ground,vec3(.59,.29,.096),.78*traces.z);
  vec3 alb = mix(water, ground, land);

  float cold = lat + (climate==0?.24:.5) * up * land + 0.22 * fine + 0.06 * wv.x;
  float ice = smoothstep(pIceLat - 0.03 - w, pIceLat + 0.05 + w, cold);
  float margin = (1.-land) * (1.-smoothstep(.0,.22,-e));
  ice = max(ice, .91*traces.y*land + traces.w*margin);
  float blueIce = sat(0.65 * crack + 1.6 * ice * (1.0 - ice)
                      + 0.30 * (1.0 - smoothstep(-0.15, 0.0, e)) * pHasSea);
  alb = mix(alb, mix(cSnow, cGlac, blueIce), ice);

  vec3 gT = T.yzw - B * dot(T.yzw, B);
  vec3 n = normalize(B - 0.055 * max(land, 0.35 * ice) * gT);

  float cl = clouds(B, w);
  float sh = cl * 0.6;
  float shMix = smoothstep(14.0, 26.0, R);
  if (shMix > 0.0 && mu0 > -0.12) {
    float m = max(mu0, 0.0);
    float t = sqrt(m * m + 0.020) - m;
    sh = mix(sh, clouds(normalize(B + L * t), w * 4.0), shMix);
  }

  vec3 direct = SUN * sunT * (1.0 - 0.74 * sh);
  vec3 surf = alb * (direct * softMu(dot(n, L)) + SUN * skyFill + nightFill);

  vec3 H = L + V;
  H /= max(length(H), 1e-4);
  float fres = 0.02 + 0.98 * pow(1.0 - sat(dot(V, H)), 5.0);
  float glint = 12.0 * pow(sat(dot(B, H)), 90.0) * fres;
  surf += direct * glint * softMu(mu0) * (1.0 - land + .39 * land * traces.x) * (1.0 - ice);

  float town = settled && dot(home.xyz, home.xyz) > 0.5 ? exp(-240.0 * (1.0 - dot(B, home.xyz))) : 0.0;
  float dark = 1.0 - smoothstep(-0.10, 0.05, mu0);
  if (settled && mu0 < 0.08) {
    float kw = keep(21.0 * w), kd = keep(57.0 * w);
    float web = 0.2, dots = 0.2;
    if (kw > 0.0) web = mix(0.2, pow(max(1.0 - abs(noised(B * 21.0 + gOff).x), 0.0), 9.0), kw);
    if (kd > 0.0) dots = mix(0.2, smoothstep(0.12, 0.70, noised(B * 57.0 + gOff.yzx).x), kd);
    float pop = land * (1.0 - pIceBlock * ice)
              * (0.20 + 1.1 * exp(-7.0 * abs(e))) * smoothstep(-0.35, 0.45, wv.x);
    // The lamps thin out away from the inhabited place.
    if (dot(home.xyz, home.xyz) > 0.5) pop *= mix(0.16, 1.5, exp(-9.0 * (1.0 - dot(B, home.xyz))));
    vec3 lamp = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.84, 0.62), dots);
    surf += 1.3 * lamp * dark * pop * web * (0.25 + 2.2 * dots);
    surf += 1.5 * lamp * dark * town * (0.45 + 0.8 * web + 0.8 * dots);
  }

  float relief = clamp(1.0 - 0.75 * (sh - 0.6 * cl), 0.35, 1.15);
  vec3 cloudRad = cCloud * (SUN * cloudT * softMu(mu0 + 0.04) * relief
                            + SUN * skyFill + nightFill);
  surf = mix(surf, cloudRad, 0.94 * cl);
  // Under a cover the town still shows, as a glow in the cloud.
  surf += vec3(1.0, 0.66, 0.34) * (0.42 * dark * town * cl);

  float amV = 1.0 / (mv + 0.05);
  float alt = max(r - Rb, 0.0);
  float amRim = 40.0 * exp(-alt / (0.2 * pThick))
              * (1.0 - smoothstep(0.55, 1.0, alt / pThick));
  float c = -dot(L, V);
  float mie = 0.64 / pow(1.36 - 1.2 * c, 1.5);
  float phase = 0.75 * (1.0 + c * c) + 0.04 * mie;
  vec3 dusk = mix(vec3(1.0), cDusk, exp(-40.0 * mu0 * mu0));
  vec3 airLit = SUN * 0.40 * phase * day * dusk * exp(-cTau * amS * 0.6) * cAir;
  vec3 Tv = exp(-cTau * amV);
  vec3 body = surf * Tv + airLit * (1.0 - Tv);
  vec3 rim = airLit * (1.0 - exp(-cTau * amRim));
  vec3 col = mix(rim, body, cov);

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 0.94) * vec3(1.03, 1.00, 0.96);

  if (climate == 4) {
    // Annihilated worlds retain the former geography, reduced to cinders.
    float embers = 0.28 * crack * smoothstep(0.18, 0.76, abs(wv.x));
    col = vec3(lum * 0.22) + embers * vec3(1.0,0.12,0.025);
  }
  col *= min(1.0, 2.5 / max(max(col.r, max(col.g, col.b)), 1e-4));
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
