/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.7–§14.8 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import * as THREE from 'three';

const VERT = `
uniform vec4 uView;
varying vec2 vP;
varying float vPx;
void main() {
  vP = position.xy;
  float s = length(modelMatrix[0].xyz);
  vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.);
  c.xy += vP * s;
  gl_Position = projectionMatrix * c;
  vPx = 2. * gl_Position.w / (projectionMatrix[1][1] * uView.w * s);
}`;

const FRAG = `
uniform float uT;
varying vec2 vP;
varying float vPx;
// Gaussian line widened by pixel size and shutter travel m
vec3 line(vec3 d, float w, float m) {
  float s = w*w + .25*vPx*vPx + m*m/6.;
  return w * inversesqrt(s) * exp(-d*d/s);
}
void main() {
  float r = length(vP);
  float rb = length(vP * vec2(.88, 1.)); // horizontal TV bleed
  vec3 col;
#ifdef EXIT
  float q = max(1. - uT/LIFE, .001);
  float R = .42 * pow(q, .4);
  float m = .4*R / (q*LIFE*48.);
  float x = r - R;
  float a = atan(vP.y, vP.x + 1e-5);
  float phi = 9.*a + .8*sin(3.*a + 5.*uT) + 5.*x;
  float env = smoothstep(-.01, .03, x) * exp(-9.*max(x, 0.))
            * (.6 + .4*sin(4.*a + 1.));
  col = vec3(.35, .72, 1.) * (1.3*line(vec3(x), .009, m)
      + .13*line(vec3(rb - R), .07, m));
  col += vec3(.2, .4, .75) * env * line(vec3(.222*r*sin(.5*phi)), .006, 0.);
  col *= smoothstep(0., .08, uT) * smoothstep(0., .1, q);
  vec3 tilt = vP.y + vP.x*vec3(-.012, 0., .012);
  vec3 flare = exp(-abs(vP.x)*vec3(8., 5.5, 3.8))
      * (1.4*line(tilt, .007, 0.) + .1*line(vec3(vP.y), .05, 0.));
  flare += vec3(.3, .4, .5) * line(vec3(r), .045, 0.);
  col += flare * smoothstep(0., .04, uT) * exp(-7.*uT);
#else
  float e = exp(-5.*uT);
  float R = .06 + .72*(1. - e);
  float m = 3.6*e/48.;
  float x = R - r;
  float fade = 1. - uT/LIFE;
  float wake = smoothstep(-.01, .02, x) * exp(-7.*max(x, 0.))
             * (.5 + .5*cos(70.*x)*exp(-306.*vPx*vPx));
  col = vec3(.75, .88, 1.) * (1.2*line(r - R*vec3(.985, 1., 1.015), .008, m)
      + .14*line(vec3(rb - R), .08, m));
  col += vec3(.16, .28, .42) * wake;
  col *= fade*fade;
  col += vec3(.6, .48, .36) * exp(-22.*uT) * line(vec3(r), .05, 0.);
#endif
  col *= 1. - smoothstep(.8, 1., r);
  col /= 1. + .5*max(col.r, max(col.g, col.b));
  gl_FragColor = vec4(col, 0.);
  #include <colorspace_fragment>
}`;

export function aperture(exit: boolean): {
  mesh: THREE.Mesh;
  update(ageSeconds: number): boolean;
} {
  const delay = exit ? 0.1 : 0;
  const life = exit ? 1.2 : 0.8;
  const uT = { value: 0 };
  const uView = { value: new THREE.Vector4(0, 0, 1, 1) };
  const defines: Record<string, string> = { LIFE: life.toFixed(2) };
  if (exit) defines.EXIT = '1';
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { uT, uView },
      defines,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    }),
  );
  mesh.renderOrder = 12;
  mesh.visible = false;
  mesh.onBeforeRender = (r) => {
    r.getCurrentViewport(uView.value);
  };
  return {
    mesh,
    update(ageSeconds) {
      const t = ageSeconds - delay;
      mesh.visible = t >= 0 && t < life;
      uT.value = Math.min(Math.max(t, 0), life);
      return t < life;
    },
  };
}
