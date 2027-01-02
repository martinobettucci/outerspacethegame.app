/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** Local Schwarzschild deflection approximation with front and rear plasma
 * crossings. Premultiplied linear output is blended over the actual deep sky. */
export const diskShader = /* glsl */ `
precision highp float;

varying vec2 vUv;
uniform float time;
uniform float widthPx;

#define DISK_GAIN   6.0
#define DISK_TEMP   3.9
#define DISK_TAU    2.8
#define BEAMING     2.4
#define SPIN        1.1
#define TURBULENCE  6.0
#define GLOW_GAIN   1.0
#define STAR_GAIN   0.55

#define TWO_PI  6.2831853
#define ONE_PI  3.1415927
#define RS      0.3849
#define R_IN    1.1547
#define R_OUT   4.0
#define SIN_I   0.224951
#define COS_I   0.974370
#define SIN_R   0.374607
#define COS_R   0.927184
#define CYCLE   6.0

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float ringNoise(vec2 x, float period, float seed) {
  vec2 i = floor(x);
  vec2 f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, period);
  float y1 = mod(i.y + 1.0, period);
  float a = hash13(vec3(i.x,       y0, seed));
  float b = hash13(vec3(i.x + 1.0, y0, seed));
  float c = hash13(vec3(i.x,       y1, seed));
  float d = hash13(vec3(i.x + 1.0, y1, seed));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float plasma(float r, float th, float tau, float seed, float fpR, float fpA) {
  float omega = SPIN / (r * sqrt(r));
  float shear = abs(1.5 * omega * tau / r);
  float turn  = (th - omega * tau) / TWO_PI;
  float sum = 0.0, amp = 0.5, fr = 2.5, per = 8.0;
  for (int o = 0; o < 4; o++) {
    float fw   = fr * fpR + per / TWO_PI * (fpA + shear * fpR);
    float keep = 1.0 - smoothstep(0.35, 0.95, fw);
    if (keep > 0.0) {
      sum += amp * keep *
             (ringNoise(vec2(r * fr, turn * per), per, seed) - 0.5);
    }
    amp *= 0.56; fr *= 2.0; per *= 2.0; seed += 17.0;
  }
  return sum;
}

vec3 heat(float kK) {
  return exp(-vec3(0.0, 4.45, 10.6) * (1.0 / max(kK, 0.9) - 0.1538));
}

float deflection(float u) {
  return -log(1.0 - u) - u * (0.2302 + u * (0.0637 + u * 0.1063));
}

float pathRadius(float b, float ca) {
  float k = 0.5 * RS * (1.0 - ca) / max(1.0 + ca, 1e-5);
  float s = b * b / max(1.0 - ca * ca, 1e-5);
  return s / (sqrt(k * k + s) + k);
}

void addDisk(float r, vec2 d, float x, float fpR, float fpA, float mask,
             inout vec3 col, inout float trans) {
  float h   = max(0.5 * fpR, 1e-4);
  float cov = clamp((min(r + h, R_OUT) - max(r - h, R_IN)) / (2.0 * h), 0.0, 1.0);
  cov *= mask;
  if (cov < 0.002) return;

  float rc = clamp(r, R_IN + min(h, 0.35), R_OUT - min(h, 1.4));
  float th = atan(d.y, d.x);

  float cyc = time / CYCLE;
  float f0  = fract(cyc);
  float f1  = fract(cyc + 0.5);
  float s0  = mod(floor(cyc), 64.0);
  float s1  = mod(floor(cyc + 0.5), 64.0) + 64.0;
  float w0  = 1.0 - abs(2.0 * f0 - 1.0);
  float w1  = 1.0 - w0;
  float n   = w0 * plasma(rc, th, (f0 - 0.5) * CYCLE, s0, fpR, fpA)
            + w1 * plasma(rc, th, (f1 - 0.5) * CYCLE, s1, fpR, fpA);
  n /= sqrt(w0 * w0 + w1 * w1);

  float arm = sin(2.0 * th + 6.0 * log(rc) - TWO_PI * time / 8.0);
  arm *= 1.0 - smoothstep(0.5, 2.5, 6.0 * fpR / rc);
  float dens = clamp(exp(TURBULENCE * n + 0.22 * arm), 0.08, 4.0);

  float orbit = sqrt(0.5 * RS / (rc * rc * rc));
  float g = sqrt(1.0 - 1.5 * RS / rc) / max(1.0 - orbit * COS_I * x, 0.3);

  float q    = R_IN / rc;
  float edge = smoothstep(R_IN, R_IN * 1.18, rc)
             * (1.0 - smoothstep(R_OUT * 0.55, R_OUT, rc));
  float a    = cov * (1.0 - exp(-DISK_TAU * edge * dens * sqrt(q)));
  float kK   = DISK_TEMP * pow(q, 0.62) * g * (0.90 + 0.10 * min(dens, 2.0));
  float rad  = DISK_GAIN * pow(q, 1.8) * pow(g, BEAMING) * (0.45 + 0.55 * dens);

  col   += trans * a * rad * heat(kK);
  trans *= 1.0 - a;
}

vec3 stars(vec2 p, float px) {
  const float CELL = 0.55;
  vec2 id = floor(p / CELL);
  vec2 f  = p - id * CELL;
  float pick = hash13(vec3(id + 40.0, 3.0));
  if (pick > 0.38) return vec3(0.0);
  vec2 c = CELL * (0.2 + 0.6 * vec2(hash13(vec3(id + 40.0, 11.0)),
                                    hash13(vec3(id + 40.0, 23.0))));
  float m    = hash13(vec3(id + 40.0, 37.0));
  float sig  = max(0.020, 0.6 * px);
  float gain = 0.020 / sig;
  vec2  e    = f - c;
  vec3 tint  = heat(mix(3.2, 11.0, hash13(vec3(id + 40.0, 51.0))));
  tint /= max(tint.r, max(tint.g, tint.b));
  return tint * (0.06 + 1.6 * m * m * m * m) * gain * gain
       * exp(-0.5 * dot(e, e) / (sig * sig));
}

vec4 shade(vec2 uv, float px) {
  vec2 p = (uv - 0.5) / 0.11;
  vec2 q = vec2(COS_R * p.x + SIN_R * p.y, -SIN_R * p.x + COS_R * p.y);
  float b = max(length(q), 1e-4);
  vec2  e = q / b;

  float fade = 1.0 - smoothstep(0.86, 0.995, 2.0 * length(uv - 0.5));
  if (fade <= 0.0) return vec4(0.0);
  float outside = smoothstep(1.0 - 0.5 * px, 1.0 + 0.5 * px, b);

  float den  = sqrt(SIN_I * SIN_I + COS_I * COS_I * e.y * e.y);
  float cPsi = -COS_I * e.y / den;
  float sPsi = SIN_I / den;
  float psi  = acos(clamp(cPsi, -1.0, 1.0));
  vec2  d    = vec2(e.x * sPsi, COS_I * cPsi - SIN_I * e.y * sPsi);

  float bend = deflection(min(1.0 / b, 0.9990));
  float fpA  = px / b * (4.445 * d.x * d.x + 0.225 * d.y * d.y);

  vec3  col   = vec3(0.0);
  float trans = 1.0;

  float ang1 = min(psi, ONE_PI + bend - psi);
  float r1   = pathRadius(b, cos(ang1));
  float fp1  = px * length(vec2(d.x, d.y * (d.y > 0.0 ? 4.445 : 2.4)));
  addDisk(r1, d, q.x, fp1, fpA, 1.0, col, trans);

  if (b > 1.0 - px) {
    float ang2 = clamp(bend - psi, 0.02, 3.0);
    float r2   = pathRadius(b, cos(ang2));
    float fp2  = px * r2 / b * (1.0 + 1.0 / (max(b - 1.0, 0.0) + px));
    addDisk(r2, -d, q.x, fp2, fpA, outside, col, trans);
  }

  float sig  = max(0.012, 0.5 * px);
  float ring = (b - 1.008) / sig;
  float side = 1.0 + 0.6 * e.x;
  col += trans * outside * 2.6 * side * side * (0.012 / sig)
       * exp(-0.5 * ring * ring) * heat(3.1 * (0.85 + 0.25 * e.x));

  if (STAR_GAIN > 0.0 && outside > 0.0) {
    col += trans * outside * STAR_GAIN * stars(p * (1.0 - 1.7 / (b * b)), px);
  }

  float skirt = length(vec2(q.x, 2.2 * q.y));
  vec3 glow = 0.110 * exp(-2.4 * max(b - 1.0, 0.0)) * heat(2.7)
            + 0.075 * exp(-0.85 * skirt)            * heat(2.1)
            + 0.022 * exp(-0.80 * b)                * heat(1.5);
  col += GLOW_GAIN * glow * mix(0.10, 1.0, outside) * (1.0 + 0.35 * e.x);

  float alpha = 1.0 - trans * outside;
  return vec4(col, alpha) * fade;
}

void main() {
  float w = max(widthPx, 1.0);

  float n  = w < 48.0 ? 3.0 : (w < 128.0 ? 2.0 : 1.0);
  float px = 1.0 / (0.11 * w * n);
  vec4 sum = vec4(0.0);
  for (int j = 0; j < 3; j++) {
    if (float(j) >= n) break;
    for (int i = 0; i < 3; i++) {
      if (float(i) >= n) break;
      vec2 o = (vec2(float(i), float(j)) + 0.5) / n - 0.5;
      sum += shade(vUv + o / w, px);
    }
  }
  gl_FragColor = sum / (n * n);
}
`;
