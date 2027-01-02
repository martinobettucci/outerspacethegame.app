/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §§14.1, 14.115 | docs/ASSET_PIPELINE.md §10.1 */
import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Quality } from './quality';

/** A lamp whose light is seen in the dust. The cone looks straight down. */
export interface Shaft { at: T.Vector3; color: T.Color; power: number; spread: number }
/** An opening on daylight: centre, half size, and where the beam goes. */
export interface Opening { at: T.Vector3; half: T.Vector2; way: T.Vector3; color: T.Color; power: number }
export const SHAFTS = 8, OPENINGS = 3;

const vs = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
const space = `
uniform sampler2D depth; uniform mat4 unproject; uniform vec3 eye; uniform vec2 pixel; uniform float back;
varying vec2 uv0;
vec3 view(vec2 p){float z=texture2D(depth,p).r;vec4 c=unproject*vec4(vec3(p,z)*2.-1.,1.);return c.xyz/c.w;}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;

const around = `${space}
uniform sampler2D grain; uniform float clock,dust; uniform mat4 project;
uniform vec4 lamp[${SHAFTS}]; uniform vec4 lampHue[${SHAFTS}];
uniform vec4 gate[${OPENINGS}]; uniform vec4 gateWay[${OPENINGS}]; uniform vec4 gateHue[${OPENINGS}];
void main(){
  vec3 p=view(uv0);
  vec3 l=view(uv0-vec2(pixel.x,0.)), r=view(uv0+vec2(pixel.x,0.)), d=view(uv0-vec2(0.,pixel.y)), u=view(uv0+vec2(0.,pixel.y));
  vec3 hx=abs(p.z-l.z)<abs(r.z-p.z)?p-l:r-p, hy=abs(p.z-d.z)<abs(u.z-p.z)?p-d:u-p;
  vec3 n=normalize(cross(hx,hy));
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), turn=ign*6.283, sum=0.;
  for(int i=0;i<SHADE;i++){
    float k=(float(i)+.5)/float(SHADE), a=turn+float(i)*2.39996, rad=mix(.06,1.35,k*k);
    vec2 o=vec2(cos(a),sin(a))*rad*abs(project[1][1])/-p.z*.5; o.x*=project[0][0]/project[1][1];
    vec3 q=view(uv0+o)-p; float len=length(q);
    sum+=max(0.,dot(n,q)/(len+.02)-.09)*(1.-smoothstep(rad*.9+.15,rad*2.2+.5,len));
  }
  float ao=clamp(1.-sum/float(SHADE)*2.1,.12,1.);
  // Light in the dust, from the cut to the first solid thing.
  vec3 at=p+eye, ray=normalize(p);
  float t0=(-.4-eye.z)/ray.z, t1=min(length(p),(-back-6.-eye.z)/ray.z);
  vec3 glow=vec3(0.);
  if(t1>t0){
    const int N=DUST; float st=(t1-t0)/float(N), jit=ign;
    for(int i=0;i<N;i++){
      vec3 q=eye+ray*(t0+(float(i)+jit)*st);
      float mote=.35+1.3*texture2D(grain,q.xy*.045+vec2(clock*.004,-clock*.002)+q.z*.021).r*texture2D(grain,q.xz*.06-vec2(clock*.003,0.)).b;
      vec3 here=vec3(0.);
      for(int j=0;j<${SHAFTS};j++){
        vec3 v=q-lamp[j].xyz; float down=-v.y;
        if(down<=0.||lamp[j].w<=0.)continue;
        float wide=.35+down*lampHue[j].w, rr=dot(v.xz,v.xz)/(wide*wide);
        here+=lampHue[j].rgb*lamp[j].w*exp(-rr*2.6)/(1.+.10*down*down)*.9;
      }
      for(int j=0;j<${OPENINGS};j++){
        if(gateWay[j].w<=0.)continue;
        float s=(q.z-gate[j].z)/gateWay[j].z;
        if(s<0.)continue;
        vec2 off=abs(q.xy-(gate[j].xy+gateWay[j].xy*s))-vec2(gate[j].w,gateHue[j].w)-s*.05;
        float soft=.25+s*.10;
        here+=gateHue[j].rgb*gateWay[j].w*(1.-smoothstep(-soft,soft,off.x))*(1.-smoothstep(-soft,soft,off.y))*exp(-s*.075);
      }
      glow+=here*mote*st;
    }
  }
  gl_FragColor=vec4(glow*dust,ao);
}`;

const soften = `${space} uniform sampler2D image; uniform vec2 way;
void main(){
  float z=view(uv0).z, lean=1.6/(1.+9.*(abs(z-view(uv0+way).z)+abs(z-view(uv0-way).z))); vec4 s=vec4(0.); float w=0.;
  for(int i=-3;i<=3;i++){vec2 q=uv0+way*float(i); float g=exp(-float(i*i)*.16)*exp(-abs(view(q).z-z)*lean)+1e-4; s+=texture2D(image,q)*g; w+=g;}
  gl_FragColor=s/w;
}`;
const bright = `uniform sampler2D image; uniform vec2 pixel; uniform float cut; varying vec2 uv0;
void main(){vec3 c=vec3(0.);
  for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5)*2.*pixel; vec3 s=min(texture2D(image,uv0+o).rgb,vec3(24.)); c+=s*smoothstep(cut,cut*2.2,max(s.r,max(s.g,s.b))+1e-4)/4.;}
  gl_FragColor=vec4(c,1.);}`;
const spread = `uniform sampler2D image; uniform vec2 way; varying vec2 uv0;
void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)*.09);c+=texture2D(image,uv0+way*float(i)).rgb*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`;

const develop = `${space}
uniform sampler2D image,air,bloomA,bloomB,bloomC,grain; uniform mat4 project;
uniform float exposure,clock,haze; uniform vec3 hazeLow,hazeHigh;
// A bright lamp in one point of the picture must not leave a flake on the floor.
vec3 dim(vec2 p){vec3 c=texture2D(image,p).rgb;return c/max(1.,max(c.r,max(c.g,c.b))/1.1);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec3 p=view(uv0), at=p+eye; vec3 c=texture2D(image,uv0).rgb; vec4 a=texture2D(air,uv0);
  float raw=texture2D(depth,uv0).r;
  float lum=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(a.a,1.,smoothstep(1.2,4.,lum));
  // The polished lane gives back what stands above it. Towards the edge of the
  // picture the reflection fades: what is outside of it cannot be mirrored.
  #if MIRROR > 0
  if(abs(at.y)<.05&&at.z<-.25&&at.z>-back-1.){
    vec3 ray=normalize(p); ray.y=-ray.y;
    vec2 rough=(vec2(texture2D(grain,at.xz*.22).g,texture2D(grain,at.xz*.22+.4).b)-.5);
    ray.xy+=rough*vec2(.010,.016);
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), len=.12+.03*j; vec3 hit=vec3(0.); float got=0.;
    for(int i=0;i<MIRROR;i++){
      vec3 q=p+ray*len; vec4 s=project*vec4(q,1.); vec2 w=s.xy/s.w*.5+.5;
      if(w.x<0.||w.x>1.||w.y>1.)break;
      float dz=view(w).z-q.z;
      if(dz>.02&&dz<.25+len*.12){
        float a0=len/GROW-.03, b0=len;
        for(int k=0;k<5;k++){float m0=(a0+b0)*.5;vec3 q1=p+ray*m0;vec4 s1=project*vec4(q1,1.);w=s1.xy/s1.w*.5+.5;if(view(w).z-q1.z>.02)b0=m0;else a0=m0;}
        float soft=len*.0016; hit=(dim(w)*2.+dim(w+vec2(soft,soft*2.))+dim(w-vec2(soft,soft*2.))+dim(w+vec2(0.,soft*4.))+dim(w-vec2(0.,soft*4.)))/6.;
        vec2 rim=smoothstep(vec2(0.),vec2(.10,.06),min(w,1.-w)); got=(1.-smoothstep(5.,16.,len))*rim.x*rim.y;break;}
      len*=GROW; len+=.03;
    }
    float path=1.-smoothstep(1.1,3.6,abs(at.z+4.4));
    float oil=smoothstep(.60,.80,texture2D(grain,at.xz*.031+.17).b*.5+texture2D(grain,at.xz*.19).g*.55);
    float fres=.10+.65*pow(1.-clamp(-normalize(p).y,0.,1.),5.);
    float k=got*clamp(fres*(.3+.5*path+.5*oil),0.,.5);
    c=c*(1.-.35*k)+min(hit,vec3(.8))*k*.62;
  }
  #endif
  float far=max(0.,-at.z-3.);
  float fog=1.-exp(-min(far,back+3.)*haze);
  vec3 veil=mix(hazeLow,hazeHigh,smoothstep(0.,12.,at.y));
  c=mix(c,veil,fog*step(at.z,-.2));
  c+=a.rgb;
  c+=texture2D(bloomA,uv0).rgb*.22+texture2D(bloomB,uv0).rgb*.20+texture2D(bloomC,uv0).rgb*.16;
  vec2 xy=uv0*2.-1.;
  c*=exposure*(1.-.30*pow(dot(xy*vec2(.78,.72),xy*vec2(.78,.72)),1.5));
  c=film(c);
  float y=dot(c,vec3(.2126,.7152,.0722));
  // Cold shadows, warm lights: the print of the game's pictures.
  c=mix(c,c*vec3(.86,1.0,1.13)+vec3(-.002,.002,.009),(1.-smoothstep(0.,.42,y))*.75);
  c=mix(c,c*vec3(1.05,1.0,.93),smoothstep(.35,.95,y)*.6);
  c=mix(vec3(y),c,1.08);
  c=mix(c,c*c*(3.-2.*c),.22);
  c+=(hash(gl_FragCoord.xy+fract(clock)*61.)-.5)*.0025;
  gl_FragColor=vec4(max(c,0.),1.);
  #include <colorspace_fragment>
}`;

/** The picture of the side view: contact shade, light in the dust, depth haze,
 * floor reflections and print. One pass over the scene, the rest on screen. */
export class Lens {
  private hdr: T.WebGLRenderTarget;
  private air: T.WebGLRenderTarget;
  private airB: T.WebGLRenderTarget;
  private glow: T.WebGLRenderTarget[];
  private quad = new FullScreenQuad();
  private u = {
    depth: { value: null as T.Texture | null }, unproject: { value: new T.Matrix4() }, project: { value: new T.Matrix4() }, eye: { value: new T.Vector3() },
    pixel: { value: new T.Vector2() }, back: { value: 26 }, grain: { value: null as T.Texture | null }, clock: { value: 0 }, dust: { value: 0.012 },
    lamp: { value: Array.from({ length: SHAFTS }, () => new T.Vector4()) }, lampHue: { value: Array.from({ length: SHAFTS }, () => new T.Vector4()) },
    gate: { value: Array.from({ length: OPENINGS }, () => new T.Vector4()) }, gateWay: { value: Array.from({ length: OPENINGS }, () => new T.Vector4(0, 0, 1, 0)) }, gateHue: { value: Array.from({ length: OPENINGS }, () => new T.Vector4()) },
    image: { value: null as T.Texture | null }, airT: { value: null as T.Texture | null }, way: { value: new T.Vector2() }, cut: { value: 1.15 },
    bloomA: { value: null as T.Texture | null }, bloomB: { value: null as T.Texture | null }, bloomC: { value: null as T.Texture | null },
    exposure: { value: 1 }, haze: { value: 0.03 }, hazeLow: { value: new T.Color(0x24384a) }, hazeHigh: { value: new T.Color(0x16222e) },
  };
  private shaders: Record<'around' | 'soften' | 'bright' | 'spread' | 'develop', T.ShaderMaterial>;
  private full = true;
  constructor(private renderer: T.WebGLRenderer, grain: T.Texture, quality: Quality) {
    const rt = (extra: T.RenderTargetOptions = {}) => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, ...extra });
    this.hdr = rt({ depthBuffer: true, samples: quality.samples });
    this.hdr.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    this.air = rt(); this.airB = rt();
    this.glow = Array.from({ length: 6 }, () => rt());
    this.u.grain.value = grain;
    const make = (fragmentShader: string) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader, uniforms: { ...this.u, air: this.u.airT }, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.shaders = { around: make(around), soften: make(soften), bright: make(bright), spread: make(spread), develop: make(develop) };
    this.tune(quality);
  }
  /** Fewer steps for a weaker card. Without shade and dust their passes are not drawn at all. */
  tune(q: Quality) {
    const steps = { SHADE: Math.max(1, q.shade), DUST: Math.max(1, q.dust), MIRROR: q.mirror, GROW: q.mirror > 0 ? (114 ** (1 / q.mirror)).toFixed(3) : '1.2' };
    for (const m of [this.shaders.around, this.shaders.develop]) { m.defines = { ...steps }; m.needsUpdate = true; }
    this.full = q.shade > 0;
    if (this.hdr.samples !== q.samples) { this.hdr.samples = q.samples; this.hdr.dispose(); }
    for (const t of [this.air, this.airB]) t.dispose();
  }
  set(o: { back?: number; exposure?: number; haze?: number; dust?: number; hazeLow?: number; hazeHigh?: number }) {
    if (o.back !== undefined) this.u.back.value = o.back;
    if (o.exposure !== undefined) this.u.exposure.value = o.exposure;
    if (o.haze !== undefined) this.u.haze.value = o.haze;
    if (o.dust !== undefined) this.u.dust.value = o.dust;
    if (o.hazeLow !== undefined) this.u.hazeLow.value.set(o.hazeLow);
    if (o.hazeHigh !== undefined) this.u.hazeHigh.value.set(o.hazeHigh);
  }
  lights(shafts: readonly Shaft[], openings: readonly Opening[]) {
    this.u.lamp.value.forEach((v, i) => {
      const s = shafts[i];
      if (!s) { v.w = 0; return; }
      v.set(s.at.x, s.at.y, s.at.z, s.power);
      this.u.lampHue.value[i]!.set(s.color.r, s.color.g, s.color.b, s.spread);
    });
    this.u.gate.value.forEach((v, i) => {
      const o = openings[i];
      if (!o) { this.u.gateWay.value[i]!.w = 0; return; }
      v.set(o.at.x, o.at.y, o.at.z, o.half.x);
      this.u.gateWay.value[i]!.set(o.way.x, o.way.y, o.way.z, o.power);
      this.u.gateHue.value[i]!.set(o.color.r, o.color.g, o.color.b, o.half.y);
    });
  }
  /** No shade and no dust: open air everywhere. */
  private clear() {
    this.renderer.setRenderTarget(this.air);
    this.renderer.getClearColor(this.kept);
    const alpha = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear();
    this.renderer.setClearColor(this.kept, alpha);
  }
  /** Asks the card to prepare the drawings of the room and of the print, without
   * waiting for them. Each one is tied to the kind of picture it is drawn on. */
  prepare(scene: T.Scene, camera: T.Camera) {
    const { renderer: r, shaders: s } = this, sheet = new T.Mesh(this.sheet), before = r.getRenderTarget();
    r.setRenderTarget(this.hdr);
    r.compile(scene, camera);
    for (const [name, material] of Object.entries(s)) {
      sheet.material = material;
      r.setRenderTarget(name === 'develop' ? null : this.air);
      r.compile(sheet, camera);
    }
    r.setRenderTarget(before);
  }
  private sheet = new T.PlaneGeometry(2, 2);
  private kept = new T.Color();
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.quad.render(this.renderer);
  }
  draw(scene: T.Scene, camera: T.PerspectiveCamera, seconds: number) {
    const { renderer: r, u, shaders: s } = this, w = r.domElement.width, h = r.domElement.height;
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.hdr.setSize(w, h); this.air.setSize(hw, hh); this.airB.setSize(hw, hh);
    this.glow.forEach((g, i) => { const k = [4, 8, 20][i >> 1]!; g.setSize(Math.ceil(w / k), Math.ceil(h / k)); });
    r.setRenderTarget(this.hdr);
    r.render(scene, camera);
    u.depth.value = this.hdr.depthTexture;
    u.unproject.value.copy(camera.projectionMatrixInverse);
    u.project.value.copy(camera.projectionMatrix);
    u.eye.value.copy(camera.position);
    u.clock.value = seconds;
    u.pixel.value.set(1 / hw, 1 / hh);
    if (this.full) this.pass(s.around, this.air);
    else this.clear();
    if (this.full) for (const [from, to, x, y] of [[this.air, this.airB, 1.3 / hw, 0], [this.airB, this.air, 0, 1.3 / hh]] as const) {
      u.image.value = from.texture; u.way.value.set(x, y);
      this.pass(s.soften, to);
    }
    u.image.value = this.hdr.texture; u.pixel.value.set(1 / w, 1 / h);
    this.pass(s.bright, this.glow[0]!);
    for (let i = 0; i < 3; i++) {
      const a = this.glow[i * 2]!, b = this.glow[i * 2 + 1]!;
      if (i) { u.image.value = this.glow[i * 2 - 2]!.texture; u.way.value.set(0.4 / a.width, 0); this.pass(s.spread, a); }
      u.image.value = a.texture; u.way.value.set(1 / a.width, 0); this.pass(s.spread, b);
      u.image.value = b.texture; u.way.value.set(0, 1 / a.height); this.pass(s.spread, a);
    }
    u.image.value = this.hdr.texture; u.airT.value = this.air.texture;
    u.bloomA.value = this.glow[0]!.texture; u.bloomB.value = this.glow[2]!.texture; u.bloomC.value = this.glow[4]!.texture;
    this.pass(s.develop, null);
  }
  dispose() {
    for (const t of [this.hdr, this.air, this.airB, ...this.glow, ...Object.values(this.shaders)]) t.dispose();
    this.quad.dispose(); this.sheet.dispose();
  }
}
