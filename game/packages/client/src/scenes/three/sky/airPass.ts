/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';
import type { SkyLook } from './skyLook';

/** Cloud shadows, mist on the low ground, dust and warm shimmer. They need the
 * place of each pixel, so they are added in the last pass from its depth: no
 * object and no draw call more, whatever the number of buildings. */
export const airGLSL = /* glsl */ `
uniform sampler2D airNoise;
uniform mat4 airPlace;
uniform vec4 airShade;   // contrast of the shadows, slant x, slant z, clock
uniform vec4 airVapour;  // mist, dust, shimmer, half size of the plots
uniform vec4 airDrift;   // travel of the clouds xz, travel of the mist xz
uniform vec2 airWind;
uniform vec3 airTint;
vec3 airAt(vec2 uv){
  vec4 p=airPlace*vec4(vec3(uv,texture2D(zBuffer,uv).r)*2.-1.,1.);
  return p.xyz/p.w;
}
vec2 airBend(vec2 uv){
  if(airVapour.z<.01)return uv;
  float wave=sin(uv.y*190.-airShade.w*3.1)+.6*sin(uv.y*83.+uv.x*31.-airShade.w*2.2);
  vec3 at=airAt(uv);
  float out_=smoothstep(airVapour.w*.75,airVapour.w+1.6,max(abs(at.x),abs(at.z)));
  return uv+vec2(wave*pixel.x*airVapour.z*(.35+1.7*out_),0.);
}
vec3 airOver(vec3 c,vec2 uv){
  vec3 at=airAt(uv);
  float glow=smoothstep(.9,1.8,max(c.r,max(c.g,c.b)));
  if(airShade.x>.004){
    vec2 q=(at.xz-at.y*airShade.yz)*.047+airDrift.xy;
    float cloud=.66*texture2D(airNoise,q).r+.34*texture2D(airNoise,q*2.+.37).r;
    c*=1.-airShade.x*.62*smoothstep(.43,.63,cloud)*(1.-glow);
  }
  float edge=length(max(abs(at.xz)-airVapour.w,0.));
  if(airVapour.x>.004){
    vec2 q=at.xz*.085+airDrift.zw;
    float wisp=texture2D(airNoise,q).g*.62+texture2D(airNoise,q*3.-airDrift.zw).r*.38;
    float low=exp(-3.6*max(at.y+.06,0.));
    float bank=mix(.38,1.,smoothstep(0.,1.5,edge));
    float dense=airVapour.x*low*bank*smoothstep(.2,.8,wisp)*1.05;
    c=mix(c,airTint*(.7+.42*wisp),min(.78,dense)*(1.-.75*glow));
  }
  if(airVapour.y>.004){
    vec2 along=vec2(dot(at.xz,airWind),dot(at.xz,vec2(-airWind.y,airWind.x)));
    vec2 q=vec2(along.x*.05,along.y*.17)-vec2(airShade.w*.11,0.);
    float gust=texture2D(airNoise,q).r*.6+texture2D(airNoise,q*2.+.21).g*.4;
    float bank=mix(.3,1.,smoothstep(0.,2.2,edge))*exp(-.55*max(at.y,0.));
    c=mix(c,airTint*(.72+.6*gust),min(.8,airVapour.y*bank*smoothstep(.2,.78,gust)*1.25)*(1.-.75*glow));
  }
  return c;
}`;

let field: Uint8Array<ArrayBuffer> | undefined;
const SIZE = 256;
/** Two soft cloud fields that repeat without a seam. The same for every view. */
function clouds() {
  if (field) return field;
  field = new Uint8Array(SIZE * SIZE * 4);
  const bit = (x: number, y: number, k: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 974634721);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const layer = (x: number, y: number, cells: number, k: number) => {
    const u = (x / SIZE) * cells, v = (y / SIZE) * cells, i = Math.floor(u), j = Math.floor(v);
    const ease = (t: number) => t * t * (3 - 2 * t), a = ease(u - i), b = ease(v - j);
    const at = (p: number, q: number) => bit((i + p) % cells, (j + q) % cells, k);
    return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
  };
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      for (let c = 0; c < 2; c++) {
        let sum = 0;
        for (let o = 0; o < 5; o++) sum += layer(x, y, 4 << o, c * 8 + o) * 0.5 ** (o + 1);
        field[(y * SIZE + x) * 4 + c] = Math.round((255 * sum) / (1 - 0.5 ** 5));
      }
  return field;
}

export type AirPass = ReturnType<typeof airPass>;
/** `half`: half of the longer side of the plots. `frame` leads from the scene to
 * the ground of the plots, when that ground has its own scale. */
export function airPass(half: number, frame?: T.Matrix4) {
  const noise = new T.DataTexture(clouds(), SIZE, SIZE);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.magFilter = T.LinearFilter;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  const place = new T.Matrix4(), shade = new T.Vector4(), vapour = new T.Vector4(0, 0, 0, half), drift = new T.Vector4();
  const wind = new T.Vector2(1, 0), tint = new T.Color();
  let before: number | undefined;
  return {
    uniforms: {
      airNoise: { value: noise }, airPlace: { value: place }, airShade: { value: shade }, airVapour: { value: vapour },
      airDrift: { value: drift }, airWind: { value: wind }, airTint: { value: tint },
    },
    /** `seconds` stands still under reduced motion: the clouds stay, unmoved. */
    set(look: SkyLook, heading: number, seconds: number, veil: T.Color) {
      const step = before === undefined ? 0 : Math.min(0.25, Math.max(0, seconds - before));
      before = seconds;
      const { light } = look, x = Math.cos(heading), z = Math.sin(heading), pace = 0.0016 + 0.0075 * look.gale;
      wind.set(x, z);
      drift.set((drift.x - x * pace * step) % 1, (drift.y - z * pace * step) % 1, (drift.z - x * pace * 0.7 * step) % 1, (drift.w - z * pace * 0.7 * step) % 1);
      shade.set(look.patches * (0.35 + 0.65 * look.day), light.x / light.y, light.z / light.y, seconds % 600);
      vapour.set(look.mist, look.grit, look.shimmer * look.day, half);
      tint.copy(veil);
    },
    see(camera: T.Camera) {
      place.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      if (frame) place.premultiply(frame);
    },
    dispose: () => noise.dispose(),
  };
}
