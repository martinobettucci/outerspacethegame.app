/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

const PERIOD = 48; // seconds; every rate below completes whole cycles in it, so the loop has no seam
const X = 0.41,
  BASE = 0.08;

const COMMON = `
uniform float uT,uHot; varying vec2 vP; varying vec4 vS;
const float L=2./3.,W=.1308997; // 32 noise cells per loop; one radian turn per loop
float h(vec2 p){p.y=mod(p.y,32.);vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.+5.)*.3+ns(p*4.+11.)*.15;}
float heat(){return smoothstep(.04,.45,uHot);}
float breath(float s){return 1.+.08*sin(uT*W*31.+s)+.05*sin(uT*W*53.+s*1.7);}
`;
const CARD = `${COMMON}
attribute vec4 aA,aB;
vec3 axis(int i){return i==0?vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])
  :vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);}
// The view-space depth bias clears the wall; under an orthographic camera it cannot shift the image.
vec4 place(vec3 o,vec2 q,vec3 up,float bias){float s=length(modelMatrix[1].xyz);
  vec4 w=modelMatrix*vec4(o,1.);w.xyz+=(axis(0)*q.x+up*q.y)*s;
  vec4 v=viewMatrix*w;v.z+=bias*s;return projectionMatrix*v;}
`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

const FIRE_V = `${CARD}void main(){
  vP=vec2(position.x*2.,position.y*1.44-.14);vS=vec4(aA.w,breath(aA.w),0.,0.);
  vec2 q=vP*aB.xy*vec2(mix(.7,1.,uHot),mix(.4,1.,uHot));
  gl_Position=place(aA.xyz,q,normalize(modelMatrix[1].xyz),.09);}`;
const FIRE_F = `${COMMON}void main(){
  float s=vS.x,y=clamp(vP.y,0.,1.);
  float n=fb(vec2(vP.x*1.2+s,vP.y*2.1-uT*3.*L)),m=ns(vec2(vP.x*3.4+s*1.7,vP.y*4.2-uT*4.*L));
  float x=vP.x+((n-.5)*1.1+.1*sin(uT*W*19.+s))*y; // displacement is zero at the root
  float f=(.58+.5*y)*(1.-y)-abs(x)-y*((1.-n)*.42+(m-.5)*.16);
  float body=smoothstep(0.,.34,f)*smoothstep(-.05,.12,vP.y),k=body*(1.-.6*y);
  vec3 c=mix(vec3(1.,.13,.012),vec3(1.,.5,.14),smoothstep(.15,.95,k))*body*(.5+2.1*k*k);
  vec2 e=vec2(vP.x*.9,(vP.y-.35)*1.4);
  float halo=exp(-2.5*dot(e,e))*(1.-smoothstep(1.2,2.,abs(vP.x)))*smoothstep(-.14,.1,vP.y)*(1.-smoothstep(.9,1.3,vP.y));
  gl_FragColor=vec4((c+vec3(1.,.25,.04)*halo*.1)*heat()*vS.y,body*.64*heat());${END}`;

const SMOKE_V = `${CARD}uniform vec3 uWind;
void main(){
  float c=uT*aB.z/${PERIOD}.+aA.w,a=fract(c),r=h(vec2(mod(floor(c),aB.z),aB.w));
  vec3 o=aA.xyz;
  o.y+=aB.y*a*(1.35-.35*a)*(1.-.78*length(uWind)*smoothstep(0.,.7,a));
  o.x+=.018*(sin(a*5.+r*6.283)-sin(r*6.283));
  o.xz+=uWind.xz*a*(.08+.54*a);
  vP=vec2(position.x,position.y*2.-1.);
  vS=vec4(a,r*20.+aB.w,smoothstep(0.,.18,a)*(1.-smoothstep(.4,1.,a)),0.);
  gl_Position=place(o,vP*aB.x*mix(.38,1.,sqrt(a)),axis(1),.1);}`;
const SMOKE_F = `${COMMON}void main(){
  float r=dot(vP,vP);if(r>1.)discard;
  vec2 p=vec2(vP.x*1.6+vS.y,vP.y*1.6-uT*L);
  float n=fb(p),q=fb(p+vec2(-.22,.3)); // second sample toward the key light gives self-shadowing
  float d=smoothstep(.25,.85,sqrt(1.-r)*.75+(n-.5)*1.1)*(1.-smoothstep(.55,1.,r));
  float lit=clamp(.5+(n-q)*1.6+vP.y*.25,0.,1.);
  vec3 c=mix(vec3(.018,.017,.018),vec3(.25,.234,.212),lit);
  c+=vec3(1.,.28,.05)*.45*heat()*pow(1.-vS.x,4.)*(1.-.5*lit);
  gl_FragColor=vec4(c,d*vS.z*.52*smoothstep(0.,.12,uHot));${END}`;

const SPARK_V = `${CARD}void main(){
  float c=uT*aB.z/${PERIOD}.+aA.w,a=fract(c),k=mod(floor(c),aB.z);
  float r=h(vec2(k,aB.w)),q=h(vec2(k+57.,aB.w));
  vec3 o=aA.xyz;o.y+=aB.y*(.55+.45*r)*a*(1.5-.5*a);o.x+=(q-.5)*.06+.012*a*sin(a*9.+r*6.283);
  float size=max(aB.x,1.1/(abs(projectionMatrix[1][1])*540.)); // about one pixel minimum at 1080p
  vP=vec2(position.x,position.y*2.-1.);
  vS=vec4(a,smoothstep(0.,.12,a)*(1.-smoothstep(.5,1.,a))*smoothstep(.2,.45,r)*aB.x/size,0.,0.);
  gl_Position=place(o,vP*size*vec2(1.,2.2),axis(1),.1);}`;
const SPARK_F = `${COMMON}void main(){
  float g=max(0.,1.-dot(vP,vP));
  vec3 c=mix(vec3(1.,.55,.18),vec3(1.,.12,.015),vS.x)*3.2*g*g*vS.y*heat();
  gl_FragColor=vec4(c,0.);${END}`;

const SCAR_V = `${COMMON}void main(){vS=vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SCAR_F = `${COMMON}uniform vec4 uA,uB; // blast x, y, radius, noise seed
float blast(vec2 u,vec4 b,float n){vec2 d=u-b.xy;d.y*=d.y>0.?.62:1.15;return length(d)/b.z+(n-.5)*.9;}
float spill(vec4 b){vec3 q=vS.xyz-vec3(b.x,b.y+.05,.45);return exp(-dot(q,q)/(b.z*b.z*1.7))*breath(b.w);}
void main(){
  vec2 u=vec2(vS.x,vS.y-(vS.z-.414)); // wall and ground unfold into one continuous sheet
  float n=fb(u*9.+uA.w),m=fb(u*26.+uA.w+9.),c=ns(u*15.+uA.w+3.);
  float d=min(blast(u,uA,n),blast(u,uB,n)),e=d+(m-.5)*.35;
  float soot=(1.-smoothstep(.35,1.25,d))*(.72+.28*m),hole=1.-smoothstep(.3,.42,e);
  float crack=(1.-smoothstep(.02,.08,abs(c-.5)))*(1.-smoothstep(.5,1.1,d));
  float rim=smoothstep(.3,.42,e)*(1.-smoothstep(.42,.62,e));
  float edge=(1.-smoothstep(.32,.4,abs(vS.x)))*(1.-smoothstep(.5,.57,vS.z));
  float a=max(soot*.88,max(hole*.97,crack*.9))*edge;
  vec3 col=(mix(vec3(.022,.018,.016),vec3(.004),hole)+rim*m*.03)*a;
  col+=vec3(1.,.27,.045)*(spill(uA)+.7*spill(uB))*.5*heat()*(.65+.35*m)*(1.-.6*hole)*edge;
  col+=vec3(1.,.16,.02)*crack*(1.-smoothstep(.4,.9,d))*1.4*uHot*uHot*edge;
  gl_FragColor=vec4(col,a);${END}`;

const clamp = (v: number, lo: number, hi: number, bad: number): number =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : bad;

export function aftermath(
  seed: number,
  height: number,
  severity: number,
): {
  root: T.Group;
  tick(seconds: number, hot: number, still: boolean, wind?: T.Vector3): void;
} {
  let state = (seed * 9301 + 49297) | 0;
  const rnd = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const top = clamp(height, 0.2, 4, 0.8),
    sev = clamp(severity, 0, 1, 0.5),
    span = top - BASE;
  const fit = clamp(span / 0.6, 0.5, 1, 1),
    big = (0.6 + 0.4 * sev) * fit,
    small = (0.35 + 0.65 * sev) * fit;
  const ax = (rnd() - 0.5) * 0.24,
    dir = ax > 0 ? -1 : 1,
    bx = dir * (0.06 + 0.12 * rnd());
  const ay = BASE + Math.min(0.1, span * 0.3),
    by = BASE + span * 0.58;
  const ar = (0.15 + 0.1 * sev) * fit,
    br = (0.06 + 0.1 * sev) * fit;
  const root = new T.Group(),
    uT = { value: 0 },
    uHot = { value: 0 },
    uWind = { value: new T.Vector3() };
  root.name = 'aftermath';

  const add = (name: string, order: number, geometry: T.BufferGeometry, material: T.Material): T.Mesh => {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.renderOrder = order;
    root.add(mesh);
    return mesh;
  };
  const cards = (
    name: string,
    order: number,
    a: number[],
    b: number[],
    vertexShader: string,
    fragmentShader: string,
    premultipliedAlpha: boolean,
  ): T.Mesh => {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('aA', new T.InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(b), 4));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = a.length / 4;
    g.boundingSphere = new T.Sphere(new T.Vector3(0, (top + 0.7) / 2, 0.44), (top + 0.7) / 2 + 0.5);
    return add(
      name,
      order,
      g,
      new T.ShaderMaterial({
        uniforms: { uT, uHot, uWind },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        premultipliedAlpha,
      }),
    );
  };

  // Draw 1: wall and pavement scar; premultiplied output carries both soot and additive spill.
  const sg = new T.BufferGeometry(),
    z = X + 0.004,
    y = BASE + 0.004;
  sg.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        -0.4,
        BASE,
        z,
        0.4,
        BASE,
        z,
        0.4,
        top,
        z,
        -0.4,
        top,
        z,
        -0.4,
        y,
        0.57,
        0.4,
        y,
        0.57,
        0.4,
        y,
        X,
        -0.4,
        y,
        X,
      ],
      3,
    ),
  );
  sg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  add(
    'scar',
    1,
    sg,
    new T.ShaderMaterial({
      uniforms: {
        uT,
        uHot,
        uA: { value: new T.Vector4(ax, ay, ar, rnd() * 20) },
        uB: { value: new T.Vector4(bx, by, br, rnd() * 20) },
      },
      vertexShader: SCAR_V,
      fragmentShader: SCAR_F,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      premultipliedAlpha: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // Draw 2: every fractured piece merged into one scene-lit mesh.
  const src = new T.BoxGeometry(1, 1, 1).toNonIndexed().getAttribute('position'),
    pos: number[] = [],
    col: number[] = [];
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    p = new T.Vector3(),
    s = new T.Vector3();
  const chunk = (
    x: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    rx: number,
    ry: number,
    rz: number,
    rust = false,
  ): void => {
    const cut = Array.from({ length: 24 }, () => 1 - rnd() * 0.45),
      tone = rnd() < 0.25 ? 0.12 : 0.025 + rnd() * 0.05;
    m.compose(p.set(x, cy, cz), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz));
    for (let i = 0; i < src.count; i++) {
      const vx = src.getX(i),
        vy = src.getY(i),
        vz = src.getZ(i),
        c = ((vx > 0 ? 1 : 0) + (vy > 0 ? 2 : 0) + (vz > 0 ? 4 : 0)) * 3;
      p.set(vx * (cut[c] ?? 1), vy * (cut[c + 1] ?? 1), vz * (cut[c + 2] ?? 1)).applyMatrix4(m);
      pos.push(p.x, p.y, p.z);
      col.push(tone * (rust ? 1.6 : 1), tone * (rust ? 0.8 : 0.94), tone * (rust ? 0.55 : 0.88));
    }
  };
  for (let i = 0, n = 16 + Math.round(18 * sev); i < n; i++) {
    const w = 0.02 + 0.06 * (1 - i / n) * rnd(),
      x = clamp(ax + (rnd() + rnd() - 1) * 0.3, -0.36, 0.36, 0);
    const pile = Math.max(0, 1 - Math.abs(x - ax) / 0.3) * 0.035 * rnd();
    chunk(
      x,
      BASE + w * 0.28 + pile,
      0.44 + rnd() * 0.085,
      w,
      w * (0.5 + rnd() * 0.4),
      w * (0.6 + rnd() * 0.4),
      rnd() - 0.5,
      rnd() * 6.28,
      rnd() - 0.5,
    );
  }
  for (let i = -1; i < 2; i += 2)
    chunk(
      ax + i * (0.12 + rnd() * 0.05),
      BASE + 0.055,
      0.45,
      0.1,
      0.13,
      0.018,
      -0.35,
      0,
      i * 0.25 * rnd(),
    );
  for (let i = 0; i < 4; i++)
    chunk(
      ax + (rnd() - 0.5) * 0.16,
      ay + rnd() * 0.05,
      0.44,
      0.007,
      0.09,
      0.007,
      0.8 + rnd() * 0.5,
      0,
      rnd() - 0.5,
      true,
    );
  for (let i = 0; i < 16; i++) {
    const low = i < 10,
      t = (low ? i / 10 : (i - 10) / 6) * 6.283 + rnd() * 0.4,
      r = (low ? ar : br) * 0.42,
      w = (0.016 + rnd() * 0.022) * (low ? 1 : 0.8);
    chunk(
      (low ? ax : bx) + Math.cos(t) * r,
      clamp((low ? ay : by) + Math.sin(t) * r, BASE + 0.015, top - 0.02, ay),
      0.412,
      w,
      w * 1.4,
      w,
      rnd(),
      rnd(),
      t,
    );
  }
  const wg = new T.BufferGeometry();
  wg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  wg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  wg.computeVertexNormals();
  add(
    'wreck',
    0,
    wg,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }),
  ).receiveShadow = true;

  // Draws 3-5: smoke, flames, sparks. aA = origin + phase/seed; aB = size, rise, cycles per loop, seed.
  const sa: number[] = [],
    sb: number[] = [],
    fa: number[] = [],
    fbuf: number[] = [],
    ka: number[] = [],
    kb: number[] = [];
  for (let i = 0; i < 12; i++) {
    const low = i < 7;
    sa.push(
      low ? ax : bx,
      low ? ay + 0.16 * big : by + 0.12 * small,
      0.46,
      (low ? i / 7 : (i - 7) / 5) + rnd() * 0.04,
    );
    sb.push(
      (0.168 + 0.088 * sev) * Math.max(0.73, fit) * (low ? 1 : 0.86),
      (0.76 + 0.58 * sev + top * 0.38) * (low ? 1 : 0.86),
      low ? 10 : 9,
      rnd() * 31,
    );
  }
  const flame = (x: number, fy: number, fz: number, w: number, tall: number): void => {
    fa.push(x, fy, fz, rnd() * 20);
    fbuf.push(w * 1.35, tall * 1.7, 0, 0);
  };
  flame(ax - 0.045 * big, ay - 0.02, 0.44, 0.052 * big, 0.2 * big);
  flame(ax, ay - 0.02, 0.445, 0.075 * big, 0.3 * big);
  flame(ax + 0.05 * big, ay - 0.02, 0.45, 0.055 * big, 0.23 * big);
  flame(bx - 0.02 * small, by - 0.01, 0.44, 0.058 * small, 0.23 * small);
  flame(bx + 0.03 * small, by - 0.01, 0.445, 0.042 * small, 0.16 * small);
  flame(ax + dir * 0.13, BASE + 0.025, 0.49, 0.045 * small, 0.14 * small);
  // Sight lines over the parapet must work from any bearing. Anchor the
  // second plume above the damaged face inside the crown, clear of the street.
  const crown = Math.max(0.185, top * 0.69);
  for (let i = 0; i < 4; i++) {
    const width = 0.072 + 0.021 * rnd();
    flame(
      bx + (i - 1.5) * 0.064,
      crown - 0.016 * rnd(),
      0.18 + 0.04 * rnd(),
      width,
      (0.14 + 0.09 * rnd()) * big,
    );
    sa.push(bx, crown + 0.04, 0.19, i / 4);
    sb.push(0.17 + 0.02 * sev, 0.76 + 0.42 * sev, 14, rnd() * 31);
  }
  for (let i = 0, n = 12 + Math.round(14 * sev); i < n; i++) {
    const low = i % 5 < 3;
    ka.push(low ? ax : bx, (low ? ay : by) + 0.04, 0.45, rnd());
    kb.push(0.006, 0.3 + 0.3 * rnd(), 22 + Math.floor(rnd() * 17), rnd() * 31);
  }
  const smoke = cards('smoke', 2, sa, sb, SMOKE_V, SMOKE_F, false);
  const fire = cards('fire', 3, fa, fbuf, FIRE_V, FIRE_F, true),
    sparks = cards('sparks', 4, ka, kb, SPARK_V, SPARK_F, true);

  let clock = 3.7,
    lag = 0; // a composed pose if the very first frame is already reduced motion
  const tick = (seconds: number, hot: number, still: boolean, wind?: T.Vector3): void => {
    if (wind) uWind.value.copy(wind);
    else uWind.value.set(.36, 0, 0);
    const now = Number.isFinite(seconds) ? seconds : clock + lag;
    if (still) lag = now - clock;
    else clock = now - lag; // resuming continues from the frozen pose
    uT.value = ((clock % PERIOD) + PERIOD) % PERIOD;
    uHot.value = clamp(hot, 0, 1, 0);
    smoke.visible = uHot.value > 0;
    fire.visible = sparks.visible = uHot.value > 0.04; // heat() is already zero here
  };
  tick(clock, 0, true);
  return { root, tick };
}
