/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

export type Burn = (seconds: number, heat: number, thrust: number, brake: number) => void;

const TAU = Math.PI * 2;
const JET_LENGTH = 10; // proxy box, local units; the plume itself never exceeds 9
const JET_HALF = 2;

// uS = (wrapped flow phase, heat, thrust, brake). Phase is only used at integer multiples, so it wraps seamlessly.
const HEAD = /* glsl */ `
uniform vec4 uS; uniform vec3 uTint; uniform float uSeed;
float plume(){ return (2.5+6.5*uS.z)*(1.-.55*uS.w); }
float hot(){ return smoothstep(.6,1.,uS.y); }
vec3 film(vec3 c){ return 7.*(1.-exp(-c/7.)); }
`;

// Rays are built in view space, so perspective, ortho and distant world origins all work.
const VERT = /* glsl */ `
varying vec3 vP, vD;
void main(){
  vec4 v = modelViewMatrix*vec4(position,1.);
  vec3 c = modelViewMatrix[0].xyz;
  vec3 d = projectionMatrix[3][3]<.5 ? v.xyz : vec3(0.,0.,-1e3*length(c));
  vP = position;
  vD = (vec4(d,0.)*modelViewMatrix).xyz/dot(c,c); // inverse of rotation * uniform scale
  gl_Position = projectionMatrix*v;
  #ifdef JET
  // Depth-test the volume at its axis rather than at the far side of its proxy box.
  vec4 a = projectionMatrix*modelViewMatrix*vec4(position.x-.35,0.,0.,1.);
  float z = a.w>0. ? clamp(a.z/a.w,-.999,1.) : -.999;
  gl_Position.z = z*gl_Position.w;
  #endif
}`;

const DISK = /* glsl */ `
varying vec3 vP, vD;
void main(){
  vec2 p = vP.zy;
  float r = length(p), px = length(fwidth(p)), h = hot(), heat2 = uS.y*uS.y;
  float blade = .5+.5*cos(48.*atan(p.y,p.x)+7.*r+2.*uS.x+uSeed);
  // Fade the vanes to their mean before they can alias.
  float vane = mix(.35, blade*blade*blade, 1.-smoothstep(1.,3.,48.*px/max(r,.05)));
  float hub = smoothstep(.1,.26,r), body = hub*(1.-smoothstep(.7,.98,r));
  float k = (r-.36)/.24, face = smoothstep(0.,.25,normalize(vD).x);
  vec3 c = uTint*body*(.12+vane)*(.35*heat2+.15*uS.z+1.6*h);
  c += vec3(.93,.95,1.)*hub*exp(-k*k)*mix(1.,vane,.45)*10.*h;
  float s = (r-1.)*6.5;
  c += uTint*vec3(1.25,.75,1.1)*exp(-s*s)*(1.-smoothstep(1.1,1.45,r))
     * (.5*h+.05*heat2+.12*uS.z);
  gl_FragColor = vec4(film(c*face), 1.-smoothstep(.97,1.,r));
}`;

const JET = /* glsl */ `
varying vec3 vP, vD;
void main(){
  // March from the back face toward the eye, stopping at the box entry or the camera.
  vec3 b = -normalize(vD), s = step(0.,b)*2.-1.;
  b = s*max(abs(b),1e-4);
  vec3 e = (s*vec3(5.,2.,2.)-(vP+vec3(5.,0.,0.)))/b;
  float dt = max(min(min(e.x,min(e.y,e.z)),length(vD)),0.)/24.;
  float len = plume(), cell = (.95+.35*uS.z)*(1.-.35*uS.w), h = hot();
  vec3 sum = vec3(0.);
  for(int i=0;i<24;i++){
    vec3 p = vP+b*dt*(float(i)+.5);
    float x = -p.x, a = clamp(x/len,0.,1.), r2 = dot(p.yz,p.yz);
    float fall = smoothstep(0.,.3,x)*(1.-a)*(1.-a)*exp(-1.3*a)*(1.-smoothstep(1.6,3.8,r2));
    fall *= 1.-.8*exp(-14.*r2-1.5*x); // hollow root keeps the hub dark
    fall *= 1.+.13*sin(1.7*x+2.6*p.y-5.*uS.x+uSeed)*sin(1.1*x+2.1*p.z-3.*uS.x+2.*uSeed);
    float f = 6.2831853*x/cell-2.4;
    float w = .5+(.3+.25*uS.w)*a;
    float q = r2*(1.+.22*sin(f)*exp(-2.*a))/(w*w); // shock cells bend the lookup radius
    vec3 m = .5+.5*cos(f+vec3(-.35,0.,.35));       // slight spectral split per cell
    vec3 c = uTint*1.1*exp(-2.4*q);
    c += uTint*vec3(1.3,.6,1.1)*.3*exp(-1.1*q);
    c += vec3(.93,.95,1.)*(.25+2.*h)*exp(-9.*q-4.*a);
    c += mix(uTint,vec3(1.),.5)*m*m*.9*exp(-7.*q-2.2*a);
    sum += c*fall;
  }
  float gain = 2.2*uS.z/(1.+3.*pow(abs(b.x),6.)); // tame the long end-on path
  gl_FragColor = vec4(film(sum*dt*gain),0.);
}`;

// Map symbol: one billboard, stretched along the projected axis, round when seen end-on.
const LOD_VERT = /* glsl */ `
varying vec2 vQ, vA;
void main(){
  vec4 o = modelViewMatrix*vec4(0.,0.,0.,1.);
  vec3 a = -modelViewMatrix[0].xyz;
  float s = length(a); a /= s;
  vec3 v = projectionMatrix[3][3]<.5 ? normalize(o.xyz) : vec3(0.,0.,-1.);
  float g = dot(a,v);
  vec2 k = (a-v*g).xy;
  float f = length(k);
  vec2 n = f>1e-3 ? k/f : vec2(1.,0.);
  vA = vec2(1.+.45*f*plume(), smoothstep(-.2,.3,-g));
  vQ = vec2(mix(-1.7,1.7*vA.x,position.x*.5+.5), 1.7*position.y);
  o.xy += s*(n*vQ.x+vec2(-n.y,n.x)*vQ.y);
  gl_Position = projectionMatrix*o;
}`;

const LOD_FRAG = /* glsl */ `
varying vec2 vQ, vA;
void main(){
  vec2 p = vec2(vQ.x>0. ? vQ.x/vA.x : vQ.x, vQ.y);
  float r2 = dot(p,p), win = max(0.,1.-r2/2.89), h = hot();
  float jet = exp(-r2*(4.-1.5*uS.w))*uS.z;
  jet *= 1.+.03*(vA.x-1.)*sin(2.*vQ.x-5.*uS.x+uSeed);
  float core = exp(-5.*dot(vQ,vQ))*vA.y;
  vec3 c = uTint*(1.4*jet+.25*uS.y*uS.y*core)+vec3(.93,.95,1.)*4.*h*core;
  gl_FragColor = vec4(film(c*win*win),0.);
}`;

export function nozzle(
  origin: [number, number, number],
  radius: number,
  color: number,
  seed: number,
  detailed: boolean,
): T.Group {
  const group = new T.Group();
  group.position.set(origin[0], origin[1], origin[2]);
  group.scale.setScalar(radius);

  const state = new T.Vector4();
  const uniforms = {
    // shared by reference between this nozzle's materials
    uS: { value: state },
    uTint: { value: new T.Color(0.3, 0.2, 1).lerp(new T.Color(color), 0.45) },
    uSeed: { value: (seed * 2.399963) % TAU },
  };
  const add = (
    name: string,
    geometry: T.BufferGeometry,
    vert: string,
    frag: string,
    side: T.Side,
    defines: Record<string, string> = {},
  ): T.Mesh<T.BufferGeometry, T.ShaderMaterial> => {
    // Premultiplied output: alpha is coverage, so alpha 0 is purely additive light.
    const mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        defines,
        side,
        vertexShader: HEAD + vert,
        fragmentShader: HEAD + frag,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.name = name;
    mesh.raycast = () => {}; // light should not intercept unit picking
    group.add(mesh);
    return mesh;
  };

  let burn: Burn;
  if (detailed) {
    const disk = add(
      'emitter',
      new T.CircleGeometry(1.5, 48).rotateY(-Math.PI / 2),
      VERT,
      DISK,
      T.FrontSide,
    );
    disk.material.polygonOffset = true;
    disk.material.polygonOffsetFactor = -1;
    disk.material.polygonOffsetUnits = -2;
    const box = new T.BoxGeometry(JET_LENGTH, JET_HALF * 2, JET_HALF * 2).translate(-JET_LENGTH / 2, 0, 0);
    const jet = add('jet', box, VERT, JET, T.BackSide, { JET: '' });
    burn = (seconds, heat, thrust, brake) => {
      state.set((seconds * 2.5) % TAU, heat, thrust, brake);
      disk.visible = heat > 0 || brake > 0;
      jet.visible = thrust > 0;
    };
  } else {
    const quad = new T.PlaneGeometry(2, 2);
    quad.boundingSphere = new T.Sphere(new T.Vector3(), 9); // covers the shader-stretched quad
    const lod = add('lod', quad, LOD_VERT, LOD_FRAG, T.DoubleSide);
    burn = (seconds, heat, thrust, brake) => {
      state.set((seconds * 2.5) % TAU, heat, thrust, brake);
      lod.visible = heat > 0 || thrust > 0;
    };
  }
  burn(0, 0, 0, 0);
  group.userData.burn = burn;
  return group;
}
