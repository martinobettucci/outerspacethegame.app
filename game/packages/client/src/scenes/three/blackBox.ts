/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import * as T from 'three';

const TAU = Math.PI * 2;
const PERIOD = 2.8; // s: one soft flash per cycle (~0.36 Hz)
const RISE = 0.22;
const STILL = PERIOD * 0.45;
const ANTENNA = 0.62;
const ARC_R = 1.12;
const BAR_Z = 0.085;
const LED_Y = 0.113;
const LEDS = 11;

type Part = readonly [T.BufferGeometry, T.Matrix4, number];
interface Bit {
  u: T.Vector3;
  v: T.Vector3;
  axis: T.Vector3;
  r: number;
  w: number;
  p: number;
  q: number;
  s: number;
  k: number;
}

const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

const METAL_HEAD = /* glsl */ `
varying vec3 lO,lP,lN,lW,lV;
uniform float uF;
float lH(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float lNo(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(lH(i),lH(i+vec3(1,0,0)),f.x),mix(lH(i+vec3(0,1,0)),lH(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(lH(i+vec3(0,0,1)),lH(i+vec3(1,0,1)),f.x),mix(lH(i+vec3(0,1,1)),lH(i+vec3(1)),f.x),f.y),f.z);}
`;

const METAL_VERT = /* glsl */ `
lO=position; vec4 lq=vec4(position,1.); vec3 ln=objectNormal;
#ifdef USE_INSTANCING
lq=instanceMatrix*lq; ln=mat3(instanceMatrix)*ln;
#endif
lP=lq.xyz; lN=ln; lW=mat3(modelMatrix)*ln; lV=cameraPosition-(modelMatrix*lq).xyz;
`;

// Soot, brushing and micrometeorite pits, in object space so nothing swims.
const METAL_WEAR = /* glsl */ `
float lg=lNo(lO*38.), lb=lNo(lO*vec3(40.,700.,40.)), lp=smoothstep(.74,.8,lNo(lO*170.));
diffuseColor.rgb*=mix(.45,1.1,lg)*(.9+.2*lb)*(1.-.6*lp);
`;

// Hard sun key, sparse reflections, and 1/d line-light spill from both LED bars.
const METAL_LIGHT = /* glsl */ `
float lf=gl_FrontFacing?1.:-1., ls=1.-roughnessFactor;
vec3 n0=normalize(lN)*lf, nw=normalize(lW)*lf, rw=reflect(-normalize(lV),nw), sd=normalize(vec3(.55,.7,.46));
float sk=smoothstep(-.15,.9,rw.y)*.1+smoothstep(.82,.9,dot(rw,normalize(vec3(-.6,.35,.7))))*.35*ls;
float sun=max(dot(nw,sd),0.)*.35+pow(max(dot(rw,sd),0.),mix(8.,90.,ls))*1.4*ls, sp=0.;
for(int i=0;i<2;i++){
  vec3 a=vec3(clamp(lP.x,-.15,.15),.118,i==0?.085:-.085)-lP;
  float d=length(a)+.012; sp+=max(dot(n0,a)/d,0.)*.03/d;
}
totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.8,.88,1.)*sk+vec3(1.,.96,.9)*sun+vec3(1.,.38,.05)*sp*uF*5.);
`;

const LED_VERT = /* glsl */ `
attribute float aK; varying float vK; varying vec3 vO,vN,vV,vL;
void main(){
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
  vK=aK; vO=position; vN=mat3(modelMatrix)*normal; vV=cameraPosition-w.xyz;
  vL=transpose(mat3(modelMatrix))*vV;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const LED_FRAG = /* glsl */ `
uniform float uF; varying float vK; varying vec3 vO,vN,vV,vL;
void main(){
  vec3 n=normalize(vN),v=normalize(vV),l=normalize(vL),r=reflect(-v,n);
  float nv=max(dot(n,v),0.),fr=.04+.96*pow(1.-nv,5.),e=uF*vK;
  vec2 q=vO.xz-l.xz/max(l.y,.3)*vO.y*.6;               // emitter die seen through the lens
  float die=1.-smoothstep(.2,.55,max(abs(q.x),abs(q.y)));
  vec3 resin=vec3(.1,.028,.004)*(.35+.65*nv)+vec3(.09,.06,.02)*die;
  vec3 lit=mix(vec3(1.,.36,.03),vec3(1.,.78,.42),clamp(die*e+pow(nv,6.)*e*.5,0.,1.));
  float glint=pow(max(dot(r,normalize(vec3(.55,.7,.46))),0.),140.)*1.6;
  gl_FragColor=vec4(resin+lit*e*(.7+1.1*nv+1.6*die)+vec3(.5,.56,.65)*fr*.4+glint,1.);
  ${OUT}
}`;

// Capsule-shaped billboard halo around each bar, pulled toward the eye to avoid hull clipping.
const GLOW_VERT = /* glsl */ `
attribute vec2 aC; varying vec2 vQ; varying float vH;
void main(){
  float k=length(modelViewMatrix[0].xyz),g=.24*k;
  vec3 a=(modelViewMatrix*vec4(-.15,position.yz,1.)).xyz,b=(modelViewMatrix*vec4(.15,position.yz,1.)).xyz;
  vec3 c=(a+b)*.5; vec2 x=b.xy-a.xy; float len=length(x);
  vec2 d=len>1e-4?x/len:vec2(1.,0.),q=vec2(aC.x*(len*.5+g),aC.y*g);
  c.xy+=d*q.x+vec2(-d.y,d.x)*q.y; c-=normalize(c)*.16*k;
  vQ=q/g; vH=len*.5/g; gl_Position=projectionMatrix*vec4(c,1.);
}`;

const GLOW_FRAG = /* glsl */ `
uniform float uF; varying vec2 vQ; varying float vH;
void main(){
  float s=length(vec2(max(abs(vQ.x)-vH,0.),vQ.y)),k=max(1.-s,0.);
  float a=(k*k*.22+exp(-s*s*42.)*.5*k)*uF;
  gl_FragColor=vec4(mix(vec3(1.,.36,.04),vec3(1.,.72,.34),exp(-s*s*60.)),a);
  ${OUT}
}`;

const ARC_VERT = /* glsl */ `
varying vec2 vP;
void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// Arc i was emitted i cycles ago, so radius and heading stay continuous across wraps.
const ARC_FRAG = /* glsl */ `
uniform float uP; uniform vec4 uH; varying vec2 vP;
void main(){
  float r=length(vP),an=atan(vP.y,vP.x),px=fwidth(r),s=0.;
  for(int i=0;i<4;i++){
    float age=(uP+float(i))*.25,R=mix(.3,1.09,age),h=an-uH[i];
    h=atan(sin(h),cos(h));
    float e=(r-R)/max(.003+.004*age,px),behind=step(r,R);
    float m=(1.-smoothstep(.42,.62,abs(h)))*smoothstep(0.,.07,age)*pow(max(1.-age,0.),1.4);
    float tick=(1.-smoothstep(.06,.12,abs(fract(h/.104+.5)-.5)))*behind*step(R-.022,r)*.5;
    s+=m*(exp(-e*e)+behind*exp((r-R)*26.)*.16+tick);
  }
  gl_FragColor=vec4(1.,.46,.1,min(s*.32,.4));
  ${OUT}
}`;

const random = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T.Matrix4 =>
  new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);

/** Chamfered box with exact outer extents w, h, d. */
const slab = (w: number, h: number, d: number, b: number): T.BufferGeometry => {
  const x = w / 2 - b,
    y = h / 2 - b,
    depth = d - 2 * b,
    s = new T.Shape();
  s.moveTo(-x, -y);
  s.lineTo(x, -y);
  s.lineTo(x, y);
  s.lineTo(-x, y);
  return new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
};

const tube = (curve: T.Curve<T.Vector3>, segments: number, radius: number): T.BufferGeometry =>
  new T.TubeGeometry(curve, segments, radius, 7, false);

const bent = (points: T.Vector3[]): T.CatmullRomCurve3 =>
  new T.CatmullRomCurve3(points, false, 'catmullrom', 0.15);

/** Merges parts into one vertex-coloured, non-indexed geometry (one draw). */
const weld = (parts: readonly Part[]): T.BufferGeometry => {
  const p: number[] = [],
    n: number[] = [],
    c: number[] = [],
    tint = new T.Color();
  for (const [source, matrix, hex] of parts) {
    const g = (source.index ? source.toNonIndexed() : source).applyMatrix4(matrix);
    const P = g.getAttribute('position'),
      N = g.getAttribute('normal');
    tint.set(hex);
    for (let i = 0; i < P.count; i++) {
      p.push(P.getX(i), P.getY(i), P.getZ(i));
      n.push(N.getX(i), N.getY(i), N.getZ(i));
      c.push(tint.r, tint.g, tint.b);
    }
  }
  return new T.BufferGeometry()
    .setAttribute('position', new T.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    .setAttribute('color', new T.Float32BufferAttribute(c, 3));
};

function hullGeometry(rnd: () => number): T.BufferGeometry {
  const parts: Part[] = [
    [slab(0.4, 0.18, 0.26, 0.012), at(0, 0, 0), 0x8f3c17],
    [slab(0.38, 0.01, 0.24, 0.003), at(0, 0.092, 0), 0x3b3e41],
  ];
  for (const s of [-1, 1]) {
    parts.push([slab(0.012, 0.15, 0.23, 0.003), at(s * 0.214, 0, 0), 0x77736a]);
    parts.push([slab(0.36, 0.018, 0.036, 0.004), at(0, 0.104, s * BAR_Z), 0x1c1e20]);
    for (const z of [-1, 1])
      parts.push([slab(0.02, 0.19, 0.02, 0.004), at(s * 0.2, 0, z * 0.13), 0x4b4d50]);
    for (let i = 0; i < 5; i++) {
      parts.push([
        slab(0.005, 0.026, 0.1, 0.0012),
        at(s * (0.06 + i * 0.022), 0.106, 0, 0, 0, (rnd() - 0.5) * 0.25),
        0x55585b,
      ]);
    }
    for (let i = 0; i < 4; i++) {
      const x = -0.1425 + i * 0.095,
        z = 0.143 + rnd() * 0.006,
        tilt = (rnd() - 0.5) * 0.07;
      const tint = rnd() < 0.3 ? 0x5a4634 : rnd() < 0.5 ? 0x9a8f80 : 0x6f6a62;
      parts.push([
        slab(0.089, 0.15, 0.007, 0.002),
        at(x, (rnd() - 0.5) * 0.008, s * z, tilt, 0, tilt * 0.6),
        tint,
      ]);
      for (const y of [-1, 1]) {
        parts.push([slab(0.068, 0.012, 0.006, 0.002), at(x, y * 0.024, s * (z + 0.004), tilt), 0x494641]);
        for (const e of [-1, 1]) {
          parts.push([
            new T.CylinderGeometry(0.0045, 0.005, 0.006, 6),
            at(x + e * 0.036, y * 0.06, s * (z + 0.005), (s * Math.PI) / 2),
            0xa9a59c,
          ]);
        }
      }
    }
  }
  return weld(parts);
}

function antennaGeometry(rnd: () => number): T.BufferGeometry {
  const v = (x: number, y: number, z: number, j = 0): T.Vector3 =>
    new T.Vector3(x + (rnd() - 0.5) * j, y, z + (rnd() - 0.5) * j);
  const mast = bent([
    v(0, 0, 0),
    v(0, 0.16, 0),
    v(0.004, 0.25, 0.003),
    v(0.05, 0.33, -0.012, 0.03),
    v(0.022, 0.42, 0.02, 0.03),
    v(0.036, 0.5, 0.012, 0.03),
    v(0.1, 0.565, -0.01, 0.02),
    v(0.085, 0.615, -0.03, 0.02),
  ]);
  const helix = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * TAU * 5,
      r = 0.02 + (i / 40) * 0.006;
    return v(Math.cos(a) * r, 0.13 + i * 0.0021, Math.sin(a) * r, 0.002);
  });
  const root = mast.getPoint(0.55);
  const cable = bent([
    root,
    v(0.05, 0.04, 0.06, 0.03).add(root),
    v(0.09, 0.01, 0.09, 0.03).add(root),
    v(0.11, 0.06, 0.1).add(root),
  ]);
  const parts: Part[] = [
    [tube(mast, 72, 0.0065), at(0, 0, 0), 0x8d9092],
    [tube(new T.CatmullRomCurve3(helix), 120, 0.0022), at(0, 0, 0), 0x9c5a2c],
    [tube(cable, 28, 0.0028), at(0, 0, 0), 0x26211f],
    [new T.CylinderGeometry(0.026, 0.034, 0.03, 16), at(0, 0.112, 0), 0xb9b2a2],
  ];
  for (let i = 0; i < 4; i++) {
    const c = mast.getPoint(0.42 + i * 0.15),
      a = i * 0.55 + (rnd() - 0.5) * 0.6,
      len = 0.12 - i * 0.02;
    const arm = (s: number, bend: number): T.Vector3 =>
      new T.Vector3(c.x + Math.cos(a) * s, c.y + bend * (rnd() - 0.35), c.z + Math.sin(a) * s);
    const snapped = i === 1 ? 0.3 : 1; // one arm sheared off
    parts.push([
      tube(
        bent([
          arm(-len, 0.06),
          arm(-len * 0.45, 0.02),
          c,
          arm(len * 0.5 * snapped, 0.02),
          arm(len * snapped, 0.07),
        ]),
        26,
        0.0034,
      ),
      at(0, 0, 0),
      0xa3a5a6,
    ]);
    parts.push([new T.CylinderGeometry(0.0115, 0.0115, 0.017, 8), at(c.x, c.y, c.z), 0x4c4f52]);
  }
  const g = weld(parts);
  g.computeBoundingBox();
  const b = g.boundingBox;
  if (b) g.translate(0, -b.min.y, 0).scale(1, ANTENNA / (b.max.y - b.min.y), 1);
  g.computeBoundingBox();
  return g;
}

function pinGeometry(): T.BufferGeometry {
  const shaft = new T.CylinderGeometry(0.0035, 0.0035, 0.045, 7),
    p = shaft.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + p.getX(i) * 3); // shear fracture
  const g = shaft.toNonIndexed();
  g.computeVertexNormals();
  return weld([
    [g, at(0, 0, 0), 0xa2a4a5],
    [new T.CylinderGeometry(0.0075, 0.0065, 0.006, 6), at(0, -0.024, 0), 0x7d7f81],
  ]);
}

function foilGeometry(rnd: () => number): T.BufferGeometry {
  const plane = new T.PlaneGeometry(0.1, 0.045, 7, 3),
    p = plane.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      torn = Math.abs(x) > 0.045 || Math.abs(y) > 0.02 ? 1 : 0;
    p.setXYZ(
      i,
      x + y * 1.1 + torn * (rnd() - 0.5) * 0.014,
      y + x * 0.25 + torn * (rnd() - 0.5) * 0.018,
      (rnd() - 0.5) * 0.012 + Math.sin(x * 60) * 0.008,
    );
  }
  const g = plane.toNonIndexed();
  g.computeVertexNormals(); // faceted crinkles
  return weld([[g, at(0, 0, 0), 0xd0a052]]);
}

export function locator(seed: number): { root: T.Group; tick(t: number, still: boolean): void } {
  const rnd = random(seed),
    root = new T.Group();
  const uF = { value: 0 },
    uP = { value: 0 },
    uH = { value: new T.Vector4() };
  const heading = rnd() * TAU;

  const metal = (
    roughness: number,
    metalness: number,
    side: T.Side = T.FrontSide,
  ): T.MeshStandardMaterial => {
    const m = new T.MeshStandardMaterial({ roughness, metalness, side, vertexColors: true });
    m.onBeforeCompile = (s) => {
      s.uniforms.uF = uF;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 lO,lP,lN,lW,lV;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${METAL_VERT}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${METAL_HEAD}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${METAL_WEAR}`)
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+(lg-.5)*.35+(lb-.5)*.15,.08,1.);`,
        )
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${METAL_LIGHT}`);
    };
    return m;
  };
  const additive = (
    vertexShader: string,
    fragmentShader: string,
    uniforms: Record<string, T.IUniform>,
  ): T.ShaderMaterial =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
  const add = <M extends T.Mesh>(name: string, mesh: M, order = 0): M => {
    mesh.name = name;
    mesh.renderOrder = order;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    return mesh;
  };
  const swarm = (name: string, g: T.BufferGeometry, m: T.Material, count: number): T.InstancedMesh => {
    const s = add(name, new T.InstancedMesh(g, m, count));
    s.instanceMatrix.setUsage(T.DynamicDrawUsage);
    s.boundingSphere = new T.Sphere(new T.Vector3(), 1); // conservative for every t
    s.boundingBox = new T.Box3(new T.Vector3(-1, -ANTENNA, -1), new T.Vector3(1, ANTENNA, 1));
    return s;
  };
  const orbit = (lo: number, hi: number): Bit => {
    const a = rnd() * TAU,
      inc = (rnd() * 2 - 1) * 0.5,
      r = lo + (hi - lo) * rnd();
    return {
      u: new T.Vector3(Math.cos(a), 0, Math.sin(a)),
      v: new T.Vector3(-Math.sin(a) * Math.cos(inc), Math.sin(inc), Math.cos(a) * Math.cos(inc)),
      axis: new T.Vector3(rnd() - 0.5, rnd() + 0.2, rnd() - 0.5).normalize(),
      r,
      w: 0.03 * Math.pow(r, -1.5),
      p: rnd() * TAU,
      q: rnd() * TAU,
      s: (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.4),
      k: 0.6 + rnd() * 0.6,
    };
  };

  add('hull', new T.Mesh(hullGeometry(rnd), metal(0.52, 0.55)));
  add('antenna', new T.Mesh(antennaGeometry(rnd), metal(0.38, 0.8)));
  const pinBits = Array.from({ length: 14 }, () => orbit(0.36, 0.66));
  const foilBits = Array.from({ length: 12 }, () => orbit(0.46, 0.8));
  const pins = swarm('pins', pinGeometry(), metal(0.34, 0.85), pinBits.length);
  const foil = swarm('foil', foilGeometry(rnd), metal(0.24, 0.9, T.DoubleSide), foilBits.length);

  const pos = new T.Vector3(),
    rot = new T.Quaternion(),
    scl = new T.Vector3(),
    mat = new T.Matrix4();
  const dome = new T.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI / 2);
  const health = Float32Array.from({ length: LEDS * 2 }, () => (rnd() < 0.08 ? 0.04 : 0.8 + rnd() * 0.2));
  dome.setAttribute('aK', new T.InstancedBufferAttribute(health, 1));
  const leds = add(
    'leds',
    new T.InstancedMesh(
      dome,
      new T.ShaderMaterial({ vertexShader: LED_VERT, fragmentShader: LED_FRAG, uniforms: { uF } }),
      LEDS * 2,
    ),
  );
  scl.setScalar(0.0105);
  for (let i = 0; i < LEDS * 2; i++) {
    pos.set(-0.15 + (i % LEDS) * 0.03, LED_Y, i < LEDS ? BAR_Z : -BAR_Z);
    leds.setMatrixAt(i, mat.compose(pos, rot, scl));
  }

  const halo = new T.BufferGeometry(),
    hp: number[] = [],
    hc: number[] = [];
  for (const z of [BAR_Z, -BAR_Z]) {
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      hp.push(x * 0.15, LED_Y, z);
      hc.push(x, y);
    }
  }
  halo.setAttribute('position', new T.Float32BufferAttribute(hp, 3));
  halo.setAttribute('aC', new T.Float32BufferAttribute(hc, 2));
  halo.boundingSphere = new T.Sphere(new T.Vector3(), 0.6);
  add(
    'arcs',
    new T.Mesh(
      new T.RingGeometry(0.27, ARC_R, 96, 1).rotateX(-Math.PI / 2),
      additive(ARC_VERT, ARC_FRAG, { uP, uH }),
    ),
    1,
  );
  add('glow', new T.Mesh(halo, additive(GLOW_VERT, GLOW_FRAG, { uF })), 2);

  const place = (mesh: T.InstancedMesh, bits: readonly Bit[], t: number): void => {
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i];
      if (!b) continue;
      const a = (b.p + b.w * t) % TAU,
        r = b.r * (1 + 0.06 * Math.sin(2 * a + b.q));
      pos
        .copy(b.u)
        .multiplyScalar(Math.cos(a) * r)
        .addScaledVector(b.v, Math.sin(a) * r);
      rot.setFromAxisAngle(b.axis, (b.q + b.s * t) % TAU);
      mesh.setMatrixAt(i, mat.compose(pos, rot, scl.setScalar(b.k)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  const bearing = (cycle: number): number => (heading + cycle * 0.61) % TAU;

  const tick = (t: number, still: boolean): void => {
    const s = still || !Number.isFinite(t) ? STILL : t;
    const c = Math.floor(s / PERIOD),
      p = Math.max(0, s - c * PERIOD);
    uF.value = still
      ? 0.35
      : 0.05 +
        0.95 *
          T.MathUtils.smoothstep(p, 0, RISE) *
          Math.exp(-2.4 * Math.max(0, p - RISE)) *
          (1 - T.MathUtils.smoothstep(p, 1.6, PERIOD));
    uP.value = Math.min(p / PERIOD, 1);
    uH.value.set(bearing(c), bearing(c - 1), bearing(c - 2), bearing(c - 3));
    place(pins, pinBits, s);
    place(foil, foilBits, s);
  };
  tick(0, false);
  return { root, tick };
}
