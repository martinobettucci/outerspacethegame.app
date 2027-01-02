/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { seaSurface, swellShader } from './sky/swell';
import { geology, type Climate } from './planetRelief';
import type { SkyLook } from './sky/skyLook';

// Each band covers four deep-water gravity waves. Screen derivatives
// transfer unresolved slope energy to specular variance at distant zooms.
const shore = /* glsl */ `varying vec2 vCoast;
uniform float ice;
uniform vec2 waveOrigin;
uniform vec4 swell;
uniform sampler2D shoals;
uniform float coastalWidth;
float fastIce(vec2 at) {
  if(ice<=.001) return 0.;
  vec2 uv=at/coastalWidth+.5;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  float bed=texture2D(shoals,uv).r*(1.-smoothstep(.41,.5,edge));
  float lip=.99-ice*.81+.045*sin(at.x*14.+sin(at.y*31.));
  return smoothstep(lip-.075,lip+.075,bed)*smoothstep(0.,.24,ice);
}`;

const waves = `${shore}
uniform vec3 toEye, sunDir;
uniform vec3 deep, sunColor, horizon;
uniform float clock, gale, rain, skylit, sparkle;

// At most one ring per cell, and one cell in three at a time: drops fall
// apart, never on a grid. Centre and age stay in plot space through a pan.
// The clock loops at 200 s, 330 whole ages: 203/330 closes on itself.
float rings(vec2 at) {
  vec2 cell=floor(at), local=fract(at)-.5;
  vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  vec3 key=fract((h.xxy+h.yzz)*h.zyx);
  float turn=key.z+clock*1.65, age=fract(turn), fell=floor(turn)*203./330.;
  vec2 lot=fract(key.xy+vec2(fell,fell*2.));
  float radius=length(local+.5*(fract(lot*vec2(3.,7.))-.5));
  float width=max(.021,.6*fwidth(radius));
  return step(lot.x,.34)*smoothstep(.0,.08,age)*(1.-age)*(1.-smoothstep(width,2.*width,abs(radius-age*.34)))
    *(1.-smoothstep(.10,.29,width));
}

const float METRES = 80.0;
const float LOOP   = 200.0;
const float BASE   = 0.031415927;

const vec4 AX = vec4(0.06264, 0.07078, 0.10105, 0.17387);
const vec4 AZ = vec4(0.02531, 0.06153, -0.07895, 0.01521);
const vec4 AW = vec4(26.0, 31.0, 36.0, 42.0);
const vec4 AS = vec4(0.045, 0.050, 0.048, 0.055);

const vec4 BX = vec4(0.13688, 0.33907, 0.44282, 0.46606);
const vec4 BZ = vec4(0.21078, -0.13016, 0.28757, -0.59653);
const vec4 BW = vec4(50.0, 60.0, 72.0, 87.0);
const vec4 BS = vec4(0.058, 0.060, 0.062, 0.060);

const vec4 CX = vec4(1.06957, 0.49893, 1.81708, 2.07842);
const vec4 CZ = vec4(0.26667, 1.44899, -1.18003, 2.15226);
const vec4 CW = vec4(105.0, 123.0, 147.0, 172.0);
const vec4 CS = vec4(0.060, 0.056, 0.056, 0.052);

const vec4 DX = vec4(4.18088, 0.72239, 7.56536, 5.74746);
const vec4 DZ = vec4(-0.88867, 5.88337, 3.85474, -10.36868);
const vec4 DW = vec4(206.0, 243.0, 291.0, 343.0);
const vec4 DS = vec4(0.050, 0.045, 0.044, 0.040);

const vec4 EX = vec4(13.38166, 21.53224, 14.19791, 50.14283);
const vec4 EZ = vec4(10.45488, -10.97117, 31.88892, -3.50652);
const vec4 EW = vec4(411.0, 491.0, 592.0, 714.0);
const vec4 ES = vec4(0.038, 0.034, 0.030, 0.026);

const vec4 GX = vec4(0.00985, 0.00959, 0.00597, 0.03275);
const vec4 GZ = vec4(0.00301, -0.01103, 0.02083, -0.00460);
const vec4 GW = vec4(2.0, 3.0, 4.0, 6.0);

vec4 phase(vec2 p, vec4 kx, vec4 kz, vec4 w, float t) {
    #ifdef BASALT
      w = max(vec4(1.), floor(w*.13+.5));
    #endif
    return kx * p.x + kz * p.y - w * t;
}

vec4 resolved(vec4 kx, vec4 kz, vec2 px, vec2 py) {
    vec4 a = kx * px.x + kz * px.y;
    vec4 b = kx * py.x + kz * py.y;
    return clamp(1.0 - 0.1 * (a * a + b * b), 0.0, 1.0);
}

float lost(vec4 s, vec4 f) {
    return 0.5 * dot(s * s, 1.0 - f * f);
}

float smoothPositive(float x, float e) {
    return 0.5 * (x + sqrt(x * x + e));
}

void main() {
    vec2 crossWind=vec2(-swell.y,swell.x);
    mat2 bearing=mat2(swell.xy,crossWind);
    vec2 lee=(vCoast+waveOrigin)*bearing;
    vec2 p=lee*METRES;
    float t = mod(clock, LOOP) * BASE;

    vec2 px=dFdx(p), py=dFdy(p);

    vec4 fA = resolved(AX, AZ, px, py);
    vec4 fB = resolved(BX, BZ, px, py);
    vec4 fC = resolved(CX, CZ, px, py);
    vec4 fD = resolved(DX, DZ, px, py);
    vec4 fE = resolved(EX, EZ, px, py);

    vec4 g = sin(phase(p, GX, GZ, GW, t));
    float gust = (0.7 + 1.15 * gale) * (1.0 + 0.25 * (g.x * g.y + g.z * g.w));

    vec4 a = phase(p, AX, AZ, AW, t);
    vec4 sa = sin(a), ca = cos(a);
    vec4 m = AS * fA * ca * (1.0 + 0.55 * sa);
    vec2 slope = vec2(dot(AX, m * vec4(14.802, 10.663, 7.799, 5.730)),
                      dot(AZ, m * vec4(14.802, 10.663, 7.799, 5.730)));
    vec2 q = p - vec2(dot(ca, vec4(0.618, 0.402, 0.295, 0.314)),
                      dot(ca, vec4(0.250, 0.350, -0.230, 0.027)));

    vec4 b = phase(q, BX, BZ, BW, t);
    vec4 sb = sin(b), cb = cos(b);
    m = BS * fB * cb * (1.0 + 0.55 * sb) * vec4(3.9789, 2.7534, 1.8939, 1.3210);
    slope += vec2(dot(BX, m), dot(BZ, m));
    q -= vec2(dot(cb, vec4(0.1257, 0.1542, 0.0985, 0.0488)),
              dot(cb, vec4(0.1935, -0.0592, 0.0640, -0.0625)));

    float height = dot(sa * fA, vec4(0.666, 0.533, 0.374, 0.315))
                 + dot(sb * fB, vec4(0.231, 0.165, 0.117, 0.079));
    float chop = gust * (1.0 + 0.12 * height);

    vec4 cc = cos(phase(q, CX, CZ, CW, t));
    m = chop * CS * fC * cc * vec4(0.90719, 0.65254, 0.46155, 0.33423);
    slope += vec2(dot(CX, m), dot(CZ, m));
    q -= vec2(dot(cc, vec4(0.0528, 0.0119, 0.0216, 0.0121)),
              dot(cc, vec4(0.0132, 0.0345, -0.0141, 0.0125)));

    m = chop * DS * fD * cos(phase(q, DX, DZ, DW, t))
      * vec4(0.23396, 0.16870, 0.11777, 0.08435);
    slope += vec2(dot(DX, m), dot(DZ, m));

    m = chop * ES * fE * cos(phase(q, EX, EZ, EW, t))
      * vec4(0.05889, 0.04138, 0.02865, 0.01989);
    slope += vec2(dot(EX, m), dot(EZ, m));

    slope+=swell.z*vec2(1.988*cos(2.8*lee.x-41.*swell.w),0.);
    slope+=swell.z*vec2(1.305,.522)*cos(4.5*lee.x+1.8*lee.y-56.*swell.w);
    slope=bearing*slope;
    float variance = 0.0035 + 0.011 * rain
        + 0.5 * (lost(AS, fA) + lost(BS, fB)
        + chop * chop * (lost(CS, fC) + lost(DS, fD) + lost(ES, fE)));
    float sigma = sqrt(variance);

    vec3 V = toEye, L = sunDir;
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
    float nv = min(smoothPositive(dot(N, V), 0.004), 1.0);

    float fresnel = 0.02 + 0.98 * pow(1.0 - nv, 5.0 * exp(-2.69 * sigma))
                  / (1.0 + 22.7 * sigma * sqrt(sigma));

    float day = smoothstep(-0.02, 0.10, L.y);
    float sunHeight = max(L.y, 0.0);

    float viewFlat = max(length(V.xz), 0.001);
    vec2 away = -V.xz / viewFlat;
    float toward = max(dot(away, L.xz), 0.0);
    float crest = clamp(0.5 + 0.28 * height, 0.0, 1.0);
    vec3 body = deep * (0.62 + 0.38 * sunHeight);
    body += deep * sunColor * vec3(0.55, 1.20, 1.05)
          * (day * crest * crest * (0.06 + 0.26 * toward));

    vec3 R = reflect(-V, N);
    float up = min(smoothPositive(R.y, 0.002 + 4.0 * variance), 1.0);
    float low = 1.0 - up;
    low *= low;
    low *= low;
    vec3 sky = horizon * mix(vec3(0.34, 0.50, 0.74), vec3(1.0), low);
    float glow = max(dot(R, L), 0.0);
    glow *= glow;
    glow *= glow;
    glow *= glow;
    sky += sunColor * (0.05 * day * glow);
    sky = mix(body, sky, smoothstep(-0.20, 0.10, R.y));

    vec3 color = mix(body, sky, fresnel);
    #ifdef BASALT
      float crack = smoothstep(.59,.89,crest+.09*gust);
      color*=vec3(1.,.51,.44);
      color+=vec3(1.63,.24,.012)*crack*crack;
    #endif

    vec3 H = L + V;
    H *= inversesqrt(max(dot(H, H), 0.0001));
    float hy = max(H.y, 0.2);
    vec2 miss = -H.xz / hy - slope;
    float density = exp(-0.5 * dot(miss, miss) / variance)
                  / (6.2831853 * variance);
    float s = 1.0 - clamp(dot(V, H), 0.0, 1.0);
    float s2 = s * s;
    float sunFresnel = 0.02 + 0.98 * s2 * s2 * s;
    float hy2 = hy * hy;
    // The glitter gathers in moving patches of ruffled water and never burns
    // out. When the sun and the eye are both high, every wave of the sea sends
    // the same dash: the glitter then fades to a faint shimmer.
    float glitter = day * sunFresnel * density / (4.0 * max(nv, 0.2) * hy2 * hy2);
    glitter *= mix(0.3, 1.0, smoothstep(-0.5, 0.7, g.x * g.y + g.z * g.w));
    float everywhere = smoothstep(0.84, 0.97, hy);
    color += sparkle * mix(1.0, 0.1, everywhere) * sunColor * glitter / (1.0 + 5.0 * glitter * max(sunColor.r, sunColor.b));

    float along = dot(vCoast * METRES, away);
    float path = smoothPositive(along, 160000.0);
    float haze = 1.0 - exp(-path * 0.00007);
    color = mix(color, horizon, haze);

    // The foaming waterline follows the same relief as the coast.
    vec2 puv=vCoast/coastalWidth+0.5;
    float edge=max(abs(puv.x-.5),abs(puv.y-.5));
    float bed=texture2D(shoals,puv+.115/coastalWidth*slope).r*(1.-smoothstep(.41,.5,edge));
    float shallows=smoothstep(.03,.61,bed), rim=smoothstep(.36,.79,bed+.085*height);
    float grains=smoothstep(.26,.65,abs(dot(g,vec4(.374,.531,-.14,.239)))+.22*gust);
    #ifdef BASALT
      color+=rim*vec3(.93,.083,.012)*grains;
    #else
      color=mix(color,deep*vec3(1.,1.91,1.66)+sky*.12,shallows*.74);
      color+=skylit*vec3(.46,.61,.62)*(.08+.48*grains+.3*gale)*rim;
      // Crests break in thin torn lines, never in patches.
      float torn=smoothstep(.05,.75,.5*dot(cc,vec4(.7,.5,.4,.3))+.5*g.w);
      color+=skylit*vec3(.34,.43,.45)*smoothstep(.96,1.34,.5+.28*height+.3*gale)*torn*gale;
      if(rain>.001) {
        float ripples=rings((vCoast+waveOrigin)*4.8);
        #ifndef LIGHT_SEA
          ripples+=.72*rings((vCoast+waveOrigin).yx*7.4+.36);
        #endif
        color+=skylit*rain*ripples*vec3(.3,.41,.45);
      }
      float frozen=fastIce(vCoast);
      if(frozen>.0) {
        float seam=abs(sin(vCoast.x*14.+3.*sin(vCoast.y*6.)));
        vec3 shelf=vec3(.44,.67,.81)*(.85+.15*smoothstep(.02,.17,seam));
        color=mix(color,shelf*(.23+.82*skylit),frozen);
      }
    #endif
    gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}`;

/** Concentrate vertices around the island. The distant edge still reaches
 * 45 plots. A single sea mesh serves the whole field. */
function waterGrid(light: boolean) {
  const n = light ? 64 : 104;
  const g = new T.PlaneGeometry(2, 2, n, n);
  const position = g.getAttribute('position');
  const stretch = (u: number) => u * 10 + Math.sign(u) * 35 * Math.max(0, (Math.abs(u) - .8) * 5) ** 2;
  for (let i = 0; i < position.count; i++) position.setXY(i, stretch(position.getX(i)), stretch(position.getY(i)));
  return g;
}

export function ocean(climate: Climate, light = false, offset?: { x: number; z: number }) {
  const surface = seaSurface(offset);
  const sky = geology[climate];
  const n = 320;
  const shoals = new T.DataTexture(new Uint8Array(n * n), n, n, T.RedFormat);
  shoals.minFilter = shoals.magFilter = T.LinearFilter;
  shoals.needsUpdate = true;
  const uniforms = {
    shoals: { value: shoals },
    swell: { value: surface.swell },
    waveOrigin: { value: new T.Vector2(offset?.x ?? 0, offset?.z ?? 0) },
    ice: { value: 0 },
    coastalWidth: { value: 1 },
    toEye: { value: new T.Vector3() },
    sunDir: { value: new T.Vector3() },
    deep: { value: new T.Color(sky.sea) },
    sunColor: { value: new T.Color(sky.sun).multiplyScalar(3.2) },
    horizon: { value: new T.Color(sky.ambient).multiplyScalar(1.32) },
    clock: { value: 0 },
    gale: { value: 0.26 },
    rain: { value: 0 },
    skylit: { value: 1 },
    sparkle: { value: 1 },
  };
  const shader = new T.ShaderMaterial({
    defines: { ...(climate === 'hot' && { BASALT: 1 }), ...(light && { LIGHT_SEA: 1 }) },
    uniforms,
    vertexShader: `
      ${shore}
      ${swellShader.replace('uniform vec4 swell;', '')}
      void main(){
        vCoast=vec2(position.x,-position.y);
        float locked=fastIce(vCoast);
        float raise=mix(seaRise(vCoast+waveOrigin),.006,locked);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,raise,1.);
      }`,
    fragmentShader: waves,
  });
  const sea = new T.Mesh(waterGrid(light), shader);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.51;
  sea.renderOrder = -1;
  sea.raycast = () => {};
  function chart(width: number, height: (x: number, z: number) => number) {
    uniforms.coastalWidth.value = width;
    const values = shoals.image.data;
    for (let i = 0; i < n * n; i++) {
      const x = (((i % n) + 0.5) / n - 0.5) * width,
        z = ((Math.floor(i / n) + 0.5) / n - 0.5) * width;
      values[i] = Math.round(255 * T.MathUtils.smoothstep(height(x, z), -0.99, -0.37));
    }
    shoals.needsUpdate = true;
  }
  const day = { deep: uniforms.deep.value.clone(), horizon: uniforms.horizon.value.clone() };
  return {
    sea,
    surface,
    chart,
    /** The light, the wind and the rain of the sky over this sea. */
    weather(look: SkyLook) {
      const { light } = look;
      surface.set(look);
      uniforms.ice.value = climate === 'cold' ? look.ice : 0;
      uniforms.sunColor.value.setRGB(...light.colour).multiplyScalar(1.13 * light.power);
      uniforms.horizon.value.copy(day.horizon).lerp(new T.Color(...look.haze).multiplyScalar(1.5), Math.min(1, 0.2 + 0.8 * Math.max(1 - look.day, look.twilight))).multiplyScalar(look.ambient ** 0.4);
      uniforms.deep.value.copy(day.deep).multiplyScalar(0.36 + 0.78 * look.ambient);
      uniforms.gale.value = look.gale;
      uniforms.rain.value = look.rain * (climate === 'temperate' || climate === 'poison' ? 1 : 0);
      uniforms.skylit.value = look.ambient;
      // A covered sun lights the sea and no longer glitters on it.
      uniforms.sparkle.value = Math.max(0, 1 - 1.3 * look.cover) ** 2;
    },
    update: (s: number, camera: T.Camera, sun: T.DirectionalLight) => {
      surface.time(s);
      uniforms.clock.value = s % 200;
      camera.getWorldDirection(uniforms.toEye.value).negate();
      uniforms.sunDir.value.copy(sun.position).normalize();
    },
  };
}
