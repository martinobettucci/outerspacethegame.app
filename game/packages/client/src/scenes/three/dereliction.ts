/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
type V3 = readonly [number, number, number];
interface Piece {
  side: number;
  a: number;
  v: number;
  py: number;
  yaw: number;
  order: number;
}
interface Batch {
  pos: number[];
  tint: number[];
  info: number[];
}
const LOOP = 120,
  TAU = Math.PI * 2,
  IN = 0.342,
  OUT = 0.45; // every rate is a whole number of cycles per LOOP
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [1, 1],
  [-1, 1],
] as const;
const TUBE = [
  [1, 0, -0.5, 0.9],
  [-0.5, 0.9, -0.5, -0.9],
  [-0.5, -0.9, 1, 0],
] as const;
const COMMON = `\n#define TAU 6.2831853\n#define LOOP ${LOOP}.\nuniform float uTime, uRepair;
float h1(float n){ n=fract(n*.1031); n*=n+33.33; n*=n+n; return fract(n); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f); float n=i.x+i.y*57.;
  return mix(mix(h1(n),h1(n+1.),f.x),mix(h1(n+57.),h1(n+58.),f.x),f.y); }\n`;
const OUTPUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const STAIN_VS = `attribute vec2 aUv; attribute vec4 aInfo; varying vec2 vUv, vP; varying vec4 vI;
void main(){ vUv=aUv; vP=position.xz; vI=aInfo; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const STAIN_FS = `${COMMON}varying vec2 vUv, vP; varying vec4 vI; // info: kind, phase, repair order, turns per LOOP
void main(){
  float left=1.-smoothstep(vI.z,min(vI.z+.2,1.),uRepair), a=TAU*(uTime*vI.w/LOOP+vI.y), r=length(vUv), alpha;
  vec2 drift=vec2(cos(a),sin(a)), q=vP*26.+vI.y*41.; vec3 col=vec3(.012,.010,.009);
  if(vI.x<.5){ // soot: the fine octave fades out before it becomes subpixel
    float s=mix(noise(q+drift*.6),noise(q*2.6-drift),.35*(1.-smoothstep(.2,.5,length(fwidth(q)))));
    alpha=smoothstep(.28,.72,s)*(1.-smoothstep(.35,1.,r))*.72*left;
  } else { // hydraulic fluid under a thin film; V points towards the orthographic camera
    vec3 V=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    float edge=(.62+.36*noise(q))*sqrt(left), cosT=sqrt(1.-(1.-V.y*V.y)/2.16), film=mix(180.,620.,noise(q*.7+drift*.5));
    vec3 bow=.5-.5*cos(2.*TAU*1.47*film*cosT/vec3(650.,532.,450.));
    float glint=smoothstep(.55,.85,noise(q*1.3+drift+V.xz*1.5)), fres=.03+.97*pow(1.-clamp(V.y,0.,1.),5.);
    col=vec3(.010,.008,.013)+vec3(.30,.38,.46)*fres+bow*(.05*smoothstep(edge-.45,edge,r)+.24*glint);
    alpha=(1.-smoothstep(edge-max(fwidth(r),.04),edge,r))*.88;
  }
  gl_FragColor=vec4(col,alpha);${OUTPUT}`;
const GLOW_VS = `${COMMON}attribute vec2 aUv; attribute vec4 aInfo; uniform vec4 uView; varying vec2 vUv; varying vec3 vCol;
void main(){ // info: kind (0 spark, 1 arc, 2 bulb, 3 light pool), phase, rank, cycles per LOOP
  float kind=aInfo.x, site=fract(dot(position,vec3(17.3,0.,31.7))), f=fract(uTime*48./LOOP+site);
  float gate=smoothstep(0.,.05,f)*(1.-smoothstep(.6,.72,f)), work=smoothstep(0.,.04,uRepair)*(1.-smoothstep(.55,1.,uRepair));
  float unit=length(modelMatrix[0].xyz), px=1./max(projectionMatrix[1][1]*uView.w*.5,1e-4);
  vec3 p=position; vec2 axis=vec2(1.,0.), size=vec2(0.); vUv=aUv;
  if(kind<.5){ // closed-form ballistic streak, re-rolled each life
    float c=uTime*aInfo.w/LOOP+aInfo.y, k=fract(c), id=mod(floor(c),aInfo.w), a=TAU*h1(id*1.7+aInfo.y*311.);
    float reach=.018+.028*h1(id+aInfo.y*719.), rise=.02+.05*h1(id*2.3+aInfo.y*503.);
    vec3 vel=vec3(cos(a)*reach,4.*rise*(1.-2.*k)-position.y,sin(a)*reach);
    p.xz+=vel.xz*k; p.y=position.y*(1.-k)+4.*rise*k*(1.-k);
    vec2 s=(modelViewMatrix*vec4(vel,0.)).xy; float len=length(s); if(len>1e-5) axis=s/len;
    size=vec2(max(.0045*unit,.6*px)); size.x+=len*.09;
    vCol=mix(vec3(9.,6.5,3.2),vec3(4.,.9,.12),k)*(1.-k*k)*gate*smoothstep(aInfo.z,aInfo.z+.2,work*1.2);
  } else if(kind<1.5){
    size=vec2(max(.012*unit,1.1*px)); vCol=vec3(5.,7.5,12.)*gate*work*(.45+.55*h1(floor(uTime*18.)+site*97.));
  } else { // backup lamp: three slow beats, then a dim standby until the next burst
    float g=fract(uTime*20./LOOP+aInfo.y), burst=smoothstep(0.,.03,g)*(1.-smoothstep(.55,.65,g));
    float lamp=(.08+.92*burst*(.5-.5*cos(TAU*5.*g)))*(.85+.15*sin(TAU*uTime*1.7))*(1.-smoothstep(.94,1.,uRepair));
    if(kind<2.5) size=vec2(max(.017*unit,1.5*px));
    vCol=(kind<2.5?vec3(8.,2.1,.12):vec3(1.1,.26,.015))*lamp;
  }
  vec4 v=modelViewMatrix*vec4(p,1.); vec2 o=aUv*size;
  v.xy+=axis*o.x+vec2(-axis.y,axis.x)*o.y; gl_Position=projectionMatrix*v; }`;
const GLOW_FS = `varying vec2 vUv; varying vec3 vCol;
void main(){ float m=max(1.-dot(vUv,vUv),0.); gl_FragColor=vec4(vCol*m*m,1.);${OUTPUT}`;
const batch = (): Batch => ({ pos: [], tint: [], info: [] });
const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
function stream(seed: number, salt: number): () => number {
  // mulberry32, one stream per debris family
  let s = (seed ^ ((seed % 1) * 4294967296) ^ Math.imul(salt, 0x9e3779b9)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function ring(side: number, along: number, across: number, y: number): V3 {
  // clamped to the permitted strip
  const a = T.MathUtils.clamp(along, -OUT, OUT),
    v = T.MathUtils.clamp(across, IN, OUT);
  return side === 0 ? [a, y, v] : side === 1 ? [v, y, -a] : side === 2 ? [-a, y, -v] : [-v, y, a];
}
function card(b: Batch, at: (u: number, w: number) => V3, info: readonly number[]): void {
  for (const [u, w] of CORNERS) {
    b.pos.push(...at(u, w));
    b.tint.push(u, w);
    b.info.push(...info);
  }
}
const decal = (b: Batch, p: Piece, la: number, lv: number, y: number, info: readonly number[]): void =>
  card(
    b,
    (u, w) => ring(p.side, T.MathUtils.clamp(p.a, la - OUT, OUT - la) + u * la, OUT - lv + w * lv, y),
    info,
  );
function mesh<M extends T.Material>(b: Batch, material: M, tintSize: 2 | 3): T.Mesh<T.BufferGeometry, M> {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
  g.setAttribute(tintSize === 3 ? 'color' : 'aUv', new T.Float32BufferAttribute(b.tint, tintSize));
  g.setAttribute('aInfo', new T.Float32BufferAttribute(b.info, 4));
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.1, 0), 0.75);
  return new T.Mesh(g, material);
}
export function dereliction(
  seed: number,
  severity: number,
): { root: T.Group; tick(seconds: number, repair: number, still: boolean): void } {
  const s = Number.isFinite(severity) ? T.MathUtils.clamp(severity, 0, 1) : 0,
    wound = stream(seed, 0)();
  const hull = batch(),
    stain = batch(),
    glow = batch(),
    n = (most: number): number => Math.ceil(most * s);
  const field = (salt: number, count: number, build: (p: Piece, r: () => number) => void): void => {
    const r = stream(seed, salt),
      phase = r();
    for (let i = 0; i < count; i++) {
      // golden-ratio spread, bunched around one seeded wound
      const g = (phase + i * 0.618034) % 1,
        u = (g + 0.11 * Math.sin(TAU * g) + wound) % 1;
      build(
        {
          side: Math.floor(u * 4),
          a: (((u * 4) % 1) - 0.5) * 0.84,
          v: 0.405,
          py: 0,
          yaw: 0,
          order: 0.08 + 0.68 * r(),
        },
        r,
      );
    }
  };
  const quad = (p: Piece, a: V3, b: V3, c: V3, d: V3, near: V3, far: V3): void => {
    const pivot = ring(p.side, p.a, p.v, p.py),
      cos = Math.cos(p.yaw),
      sin = Math.sin(p.yaw);
    for (const [q, tint] of [
      [a, near],
      [b, near],
      [c, far],
      [a, near],
      [c, far],
      [d, far],
    ] as const) {
      hull.pos.push(...ring(p.side, p.a + q[0] * cos - q[2] * sin, p.v + q[0] * sin + q[2] * cos, q[1]));
      hull.tint.push(...tint);
      hull.info.push(...pivot, p.order);
    }
  };
  const box = (
    p: Piece,
    l0: number,
    l1: number,
    y0: number,
    y1: number,
    w0: number,
    w1: number,
    lift: number,
    c0: V3,
    c1: V3,
  ): void => {
    const at = (l: number, y: number, w: number): V3 => [l, y + (lift * (l - l0)) / (l1 - l0), w];
    quad(p, at(l0, y1, w0), at(l0, y1, w1), at(l1, y1, w1), at(l1, y1, w0), c0, c1);
    for (const w of [w0, w1]) quad(p, at(l0, y0, w), at(l0, y1, w), at(l1, y1, w), at(l1, y0, w), c0, c1);
    for (const [l, c] of [
      [l0, c0],
      [l1, c1],
    ] as const)
      quad(p, at(l, y0, w0), at(l, y1, w0), at(l, y1, w1), at(l, y0, w1), c, c);
  };
  field(1, n(9), (p, r) => {
    // burnt plating: curled sheet, ragged edge, bright torn tip
    p.v = 0.4 + 0.015 * r();
    p.yaw = (r() - 0.5) * 0.5;
    const len = 0.08 + 0.06 * r(),
      half = 0.02 + 0.01 * r(),
      curl = 0.02 + 0.06 * r(),
      heat = r();
    const burnt: V3 = [0.05 + 0.05 * heat, 0.045 + 0.01 * heat, 0.05],
      raw: V3 = [0.42, 0.36 + 0.06 * heat, 0.33 + 0.1 * heat];
    let l = -len / 2,
      y = 0.005,
      w = half,
      c = burnt;
    for (let i = 1; i <= 4; i++) {
      const t = i / 4,
        l1 = (t - 0.5) * len,
        y1 = 0.005 + curl * t * t,
        w1 = half * (1 - 1.5 * t * r()),
        c1 = mix(burnt, raw, t * t * t);
      quad(p, [l, y, -half], [l, y, w], [l1, y1, w1], [l1, y1, -half], c, c1);
      l = l1;
      y = y1;
      w = w1;
      c = c1;
    }
  });
  field(2, n(4), (p, r) => {
    // snapped H-girder, which doubles as a welding site
    p.a *= 0.8;
    p.v = 0.392 + 0.01 * r();
    p.yaw = (r() - 0.5) * 0.3;
    const h = 0.065 + 0.04 * r(),
      lift = 0.05 * r(),
      rust: V3 = [0.15, 0.055, 0.028],
      cut: V3 = [0.36, 0.17, 0.08];
    box(p, -h, h, 0, 0.026, -0.014, -0.008, lift, rust, cut);
    box(p, -h, h * 0.6, 0, 0.026, 0.008, 0.014, lift * 0.8, rust, cut);
    box(p, -h, h * 0.8, 0.01, 0.014, -0.008, 0.008, lift * 0.9, rust, rust);
    const site = ring(p.side, p.a, p.v, 0.034 + lift / 2);
    for (let i = 0; i < 13; i++)
      card(glow, () => site, i === 12 ? [1, 0, 0, 1] : [0, r(), i / 12, 200 + Math.floor(140 * r())]);
  });
  field(3, n(6), (p, r) => {
    // severed cable: Bezier out of the wall, plunging to the kerb
    p.a *= 0.88;
    p.v = 0.35;
    p.py = 0.1 + 0.09 * r();
    const h = p.py,
      drift = (r() - 0.5) * 0.14,
      e = 0.0055,
      skin: V3 = r() < 0.5 ? [0.55, 0.13, 0.03] : [0.04, 0.24, 0.28];
    const at = (t: number, a: number, b: number, m = 2 * t * (1 - t), q = t * t): V3 => [
      (m * 0.3 + q) * drift + a * e,
      (1 - t) ** 2 * h + m * h * 1.1 + q * 0.009 + b * 0.6 * e,
      m * 0.075 + q * 0.09 + b * 0.8 * e,
    ];
    const tone = (t: number): V3 =>
      t > 0.99 ? [0.9, 0.42, 0.16] : mix([0.03, 0.025, 0.025], skin, Math.min(1, t * 2));
    for (let t = 0, i = 1; i <= 6; t = i++ / 6)
      for (const [a, b, c, d] of TUBE)
        quad(p, at(t, a, b), at(t, c, d), at(i / 6, c, d), at(i / 6, a, b), tone(t), tone(i / 6));
  });
  field(5, n(6), (p, r) =>
    decal(stain, p, 0.1 + 0.06 * r(), 0.054, 0.002, [0, r(), p.order, 9 + Math.floor(5 * r())]),
  );
  field(6, n(4), (p, r) =>
    decal(stain, p, 0.05 + 0.05 * r(), 0.028 + 0.01 * r(), 0.004, [
      1,
      r(),
      p.order,
      4 + Math.floor(4 * r()),
    ]),
  );
  field(7, s > 0.6 ? 2 : n(1), (p, r) => {
    // the lamp holds until the last 6% of the repair
    p.v = 0.41;
    p.a *= 0.8;
    p.order = 0.94;
    const phase = r();
    box(p, -0.014, 0.014, 0, 0.05, -0.014, 0.014, 0, [0.35, 0.2, 0.03], [0.12, 0.07, 0.02]);
    decal(glow, p, 0.1, 0.04, 0.006, [3, phase, 0, 1]);
    card(glow, () => ring(p.side, p.a, p.v, 0.066), [2, phase, 0, 1]);
  });
  const uniforms = {
    uTime: { value: 0 },
    uRepair: { value: 0 },
    uView: { value: new T.Vector4(0, 0, 1080, 1080) },
  };
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
    metalness: 0.35,
    roughness: 0.62,
  });
  metal.onBeforeCompile = (shader) => {
    // each piece shrinks into its own pivot when its turn comes
    shader.uniforms['uRepair'] = uniforms.uRepair;
    shader.vertexShader =
      'attribute vec4 aInfo;\nuniform float uRepair;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed=mix(aInfo.xyz,transformed,1.-smoothstep(aInfo.w,min(aInfo.w+.2,1.),uRepair));',
      );
  };
  const flat = {
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  };
  const solids = mesh(hull, metal, 3),
    stains = mesh(
      stain,
      new T.ShaderMaterial({ ...flat, vertexShader: STAIN_VS, fragmentShader: STAIN_FS }),
      2,
    );
  const lights = mesh(
    glow,
    new T.ShaderMaterial({
      ...flat,
      blending: T.AdditiveBlending,
      vertexShader: GLOW_VS,
      fragmentShader: GLOW_FS,
    }),
    2,
  );
  solids.receiveShadow = true;
  lights.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(uniforms.uView.value);
  };
  const root = new T.Group();
  root.add(solids, stains, lights);
  let primed = false;
  return {
    root,
    tick(seconds, repair, still) {
      if (Number.isFinite(repair)) uniforms.uRepair.value = T.MathUtils.clamp(repair, 0, 1);
      if ((!still || !primed) && Number.isFinite(seconds)) {
        uniforms.uTime.value = ((seconds % LOOP) + LOOP) % LOOP;
        primed = true;
      }
      solids.visible = stains.visible = lights.visible = s > 0 && uniforms.uRepair.value < 1;
    },
  };
}
