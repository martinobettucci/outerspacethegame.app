/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { randomFrom } from './atelier';
import type { Climate } from './planetRelief';
import type { SkyLook } from './sky/skyLook';
import { GUST_RATE, windPulse } from './sky/wind';

type Gust = Pick<SkyLook, 'squall' | 'grit' | 'heading' | 'gale' | 'ambient'>;

const vertexShader = /* glsl */ `
${windPulse}
attribute vec4 aTrack;
uniform vec2 uHalf,uLee;
uniform float uTime,uDust,uTwigs,uGale;
varying vec3 vForm;
varying float vOpacity;
void main() {
  vec2 side=vec2(-uLee.y,uLee.x);
  // Start close to the windward tree line, turn over and land. The fade
  // hides the reset even when a missing frame spans the end of the loop.
  float cycles=48.+floor(56.*aTrack.w);
  float a=fract(uTime/200.*cycles+aTrack.x);
  vec2 shore=uHalf+.27;
  vec2 origin=shore*vec2(cos(6.283185*aTrack.y),sin(6.283185*aTrack.y));
  origin-=uLee*max(0.,2.*dot(origin,uLee));
  float gust=windPulse(origin,uLee,uTime*${GUST_RATE});
  float lift=4.*a*(1.-a)*(.58+.42*gust);
  vec2 track=origin+uLee*a*(.94+2.35*uGale)*(.68+.5*aTrack.z);
  track+=side*.062*sin(12.56637*a+6.283185*aTrack.x);
  float fade=smoothstep(.0,.14,a)*(1.-smoothstep(.72,1.,a));
  vec3 p;
  vForm=position;
  if(position.z<.5) {
    // A fork tumbling about two axes, with one shorter split.
    float turn=6.283185*(aTrack.y+3.*a);
    vec2 rod=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*position.xy;
    float roll=turn*.64+aTrack.z*6.283185;
    vec2 xz=track+uLee*rod.x+side*rod.y*sin(roll);
    p=vec3(xz.x,.08+lift*(.22+.42*aTrack.z)+rod.y*cos(roll),xz.y);
    vOpacity=uTwigs*fade*(.58+.42*gust)*step(aTrack.w,.23);
  } else {
    vec2 xz=track+uLee*position.x*(.09+.23*aTrack.w);
    p=vec3(xz.x,.047+lift*(.026+.13*aTrack.w)+position.y*.054,xz.y);
    vOpacity=uDust*fade*(.28+.72*gust);
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uTint,uBark;
uniform float uLight;
varying vec3 vForm;
varying float vOpacity;
void main() {
  float dust=step(.5,vForm.z);
  float shape=1.-smoothstep(.04,1.,dot(vForm.xy,vForm.xy));
  float alpha=vOpacity*mix(1.,.34*shape*shape,dust);
  if(alpha<.005) discard;
  gl_FragColor=vec4(uLight*mix(uBark,uTint,dust),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One instance combines a low wisp with an occasional broken twig.
 * Nothing accumulates here. The ground takes its sand from the reading. */
export function stormDebris(width: number, depth: number, seed: number, climate: Climate, light: boolean) {
  const count = Math.min(196, 16 * (width + depth)) / (light ? 2 : 1);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([
    -.056, -.008, 0, .057, -.004, 0, .057, .005, 0, -.056, .008, 0,
    -.007, 0, 0, .006, 0, 0, .034, .032, 0, .026, .035, 0,
    -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1,
  ], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);
  geometry.setAttribute('aTrack', new T.InstancedBufferAttribute(
    Float32Array.from({ length: count * 4 }, randomFrom(seed ^ 0x5bad)), 4,
  ));
  geometry.instanceCount = count;
  const tint = { hot: 0xf0af6c, cold: 0xd4e7ef, poison: 0x9ca562, temperate: 0xb9a687 };
  const uniforms = {
    uHalf: { value: new T.Vector2(width / 2, depth / 2) }, uLee: { value: new T.Vector2(1, 0) },
    uTint: { value: new T.Color(tint[climate]) }, uBark: { value: new T.Color(climate === 'poison' ? 0x50662c : 0x63401e) },
    uTime: { value: 0 }, uGale: { value: 0 }, uLight: { value: 1 }, uTwigs: { value: 0 }, uDust: { value: 0 },
  };
  const root = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
    side: T.DoubleSide, forceSinglePass: true,
  }));
  root.name = 'storm-debris';
  root.visible = root.frustumCulled = false;
  root.raycast = () => {};
  return {
    root,
    tick(seconds: number, still: boolean, look: Gust) {
      const dust = Math.max(look.grit, (climate === 'hot' ? 1 : .6) * look.squall);
      root.visible = !still && dust > .005;
      if (!root.visible) return;
      uniforms.uTime.value = seconds % 200;
      uniforms.uLee.value.set(Math.cos(look.heading), Math.sin(look.heading));
      uniforms.uGale.value = look.gale;
      uniforms.uLight.value = .22 + .78 * look.ambient;
      uniforms.uTwigs.value = climate === 'hot' ? 0 : look.squall;
      uniforms.uDust.value = dust;
    },
  };
}
