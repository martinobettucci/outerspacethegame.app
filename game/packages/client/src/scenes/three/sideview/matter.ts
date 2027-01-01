/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @spec docs/BACKLOG.md#O1-76 | docs/ASSET_PIPELINE.md §§10.1, 10.3 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { closePicture, loadPicture } from '../decodedPicture';
import { Kit } from './kit';

/** What a part is made of. The colour comes from the part, the rest from here.
 * `map` is a picture of `public/generated`, with its `-height` twin beside it, and
 * `tile` its size in metres. `phase` moves it along x, y and z. */
interface Recipe { map: string; tile: number; relief: number; metal: number; rough: number; sat: number; grime: number; chip: number; contrast: number; phase?: readonly [number, number, number] }
export const recipes = {
  concrete: { map: 'interiors/cast-concrete', tile: 6, relief: 0.8, metal: 0, rough: 0.86, sat: 0.3, grime: 0.7, chip: 0.25, contrast: 1.1 },
  /** Cast slabs of six metres: the painted joint runs through the middle of the tile. */
  floor: { map: 'interiors/cast-concrete', tile: 6, relief: 0.6, metal: 0, rough: 0.62, sat: 0.3, grime: 0.6, chip: 0, contrast: 1.1, phase: [0, 0, 0] },
  /** The cells sit under glass. Chips belong on the painted frame. */
  silicon: { map: 'brushed-metal', tile: 1.7, relief: 0.06, metal: 0.34, rough: 0.27, sat: 0.08, grime: 0.18, chip: 0, contrast: 0.32 },
  paint: { map: 'brushed-metal', tile: 1.7, relief: 0.3, metal: 0.25, rough: 0.5, sat: 0.1, grime: 0.6, chip: 1, contrast: 0.7 },
  steel: { map: 'brushed-metal', tile: 1.1, relief: 0.4, metal: 0.85, rough: 0.42, sat: 0.2, grime: 0.55, chip: 0.7, contrast: 0.9 },
  panel: { map: 'plating', tile: 5.5, relief: 1.2, metal: 0.12, rough: 0.6, sat: 0.4, grime: 0.8, chip: 0.6, contrast: 1 },
  machine: { map: 'service-panels', tile: 3.2, relief: 1.3, metal: 0.5, rough: 0.55, sat: 0.35, grime: 0.6, chip: 0.6, contrast: 0.85 },
  tiles: { map: 'heat-shield', tile: 3.4, relief: 0.9, metal: 0.6, rough: 0.5, sat: 0.4, grime: 0.5, chip: 0.5, contrast: 0.8 },
  rock: { map: 'cliff-basalt', tile: 6, relief: 2.4, metal: 0, rough: 0.92, sat: 0.5, grime: 0.5, chip: 0, contrast: 1 },
  rubber: { map: 'road-asphalt', tile: 0.7, relief: 0.4, metal: 0, rough: 0.82, sat: 0, grime: 0.5, chip: 0, contrast: 0.4 },
  cloth: { map: 'road-asphalt', tile: 0.5, relief: 0.6, metal: 0, rough: 0.93, sat: 0, grime: 0.35, chip: 0, contrast: 0.35 },
  /** Eight painted ribs lie on eight pressed ribs of the container: machines.ts. */
  container: { map: 'interiors/container-side', tile: 2.194, relief: 0.5, metal: 0.2, rough: 0.55, sat: 0.7, grime: 0.55, chip: 0.6, contrast: 1, phase: [0.044, 0, 0.094] },
  canvas: { map: 'interiors/canvas-cover', tile: 3, relief: 1, metal: 0, rough: 0.93, sat: 0, grime: 0.35, chip: 0, contrast: 1 },
  /** Cut section in the foreground: nearly black, its edges catch the light. */
  shade: { map: 'brushed-metal', tile: 2.4, relief: 0.35, metal: 0.45, rough: 0.52, sat: 0.1, grime: 0.6, chip: 0, contrast: 0.6 },
} satisfies Record<string, Recipe>;
export type Stuff = keyof typeof recipes | Glowing | 'glass' | 'mesh';
/** What shines by itself: the lamps of a room, the light behind a stock glass, a beacon that never
 * goes out, and the lamps that burn only while the room waits. */
export const glowing = ['lamp', 'gauge', 'beacon', 'standby'] as const;
export type Glowing = (typeof glowing)[number];
const shines = (stuff: Stuff): stuff is Glowing => (glowing as readonly string[]).includes(stuff);

const NOISE = 256;
let grain: Uint8Array<ArrayBuffer> | undefined;
/** Always the same values: worked out for the first room, kept for the next ones. */
export function noiseData() {
  if (grain) return grain;
  const n = NOISE, data = new Uint8Array(n * n * 4), field = new Float32Array(n * n);
  let s = 77;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let ch = 0; ch < 4; ch++) {
    field.fill(0);
    let amp = 0.5;
    for (let cells = ch === 3 ? 32 : 4 << (ch & 1); cells <= 128; cells *= 2, amp *= 0.56) {
      const g = Float32Array.from({ length: cells * cells }, rnd);
      const ease = Float64Array.from({ length: n }, (_, x) => { const u = (x / n) * cells, f = u - Math.floor(u); return f ** 2 * (3 - 2 * f); });
      for (let y = 0; y < n; y++) {
        const j = Math.floor((y / n) * cells), low = j * cells, high = ((j + 1) % cells) * cells, fv = ease[y]!;
        for (let x = 0; x < n; x++) {
          const i = Math.floor((x / n) * cells), k = (i + 1) % cells, fu = ease[x]!;
          field[y * n + x]! += amp * ((g[low + i]! * (1 - fu) + g[low + k]! * fu) * (1 - fv) + (g[high + i]! * (1 - fu) + g[high + k]! * fu) * fv);
        }
      }
    }
    let lo = 9, hi = -9;
    for (const f of field) { if (f < lo) lo = f; if (f > hi) hi = f; }
    for (let i = 0; i < field.length; i++) data[i * 4 + ch] = (255 * (field[i]! - lo)) / (hi - lo);
  }
  return (grain = data);
}
/** Tiling noise, four independent octave stacks. It breaks every repeat. */
function noise() {
  const t = new T.DataTexture(noiseData(), NOISE, NOISE);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const head = `
varying vec3 vSpot; varying vec3 vFace; varying float vEdge; varying mat3 vFrame; varying vec3 vRoom;`;

/** The glowing matters of a room that nothing has lit or put out yet. */
export const UNLIT: Readonly<Record<Glowing, number>> = { lamp: 1, gauge: 1, beacon: 1, standby: 0 };
export class Matter {
  private made = new Map<string, T.Material>();
  private maps = new Map<string, Promise<T.Texture>>();
  readonly noise = noise();
  private blank = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  private waits: Promise<unknown>[] = [];
  /** Pictures that arrived and are not on the card yet. */
  readonly came: T.Texture[] = [];
  /** 0 in a dark building, 1 in service: drives the light caught by the cut frame. */
  readonly rim = { value: 1 };
  constructor() { this.blank.needsUpdate = true; }
  /** Lines painted on the floor: a rebuilt room brings its own. */
  private ink = { marks: { value: this.blank as T.Texture }, plan: { value: new T.Vector4(0, 0, 1, 1) } };
  private coming?: { map: T.Texture; box: [number, number, number, number] };
  /** The lines of the room that enters the picture. Until then the former floor keeps its own. */
  lay() {
    if (!this.coming) return;
    const { map, box } = this.coming, was = this.ink.marks.value;
    if (was !== this.blank && was !== map) was.dispose();
    this.ink.marks.value = map;
    this.ink.plan.value.set(...box);
    this.coming = undefined;
  }
  /** The room that was being built will not be shown. */
  drop() {
    if (this.coming && this.coming.map !== this.ink.marks.value) this.coming.map.dispose();
    this.coming = undefined;
  }
  owns(m: T.Material) { return [...this.made.values()].includes(m); }
  get ready() { return Promise.all(this.waits); }
  /** A picture of the game, shared by all the readings of this room. */
  map(name: string, srgb: boolean) {
    let p = this.maps.get(name);
    if (!p) {
      p = loadPicture('/generated/' + name + '.webp').then((t) => {
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
        t.anisotropy = 8;
        // Once on the card, the decoded copy is of no more use.
        t.onUpdate = () => closePicture(t);
        this.came.push(t);
        return t;
      });
      this.maps.set(name, p);
      this.waits.push(p.catch(() => undefined));
    }
    return p;
  }
  /** `marks` is a plan of painted lines, seen from above, laid over the floor. */
  of(stuff: Stuff, marks?: { map: T.Texture; box: [number, number, number, number] }): T.Material {
    const id = stuff + (marks ? '-marks' : '');
    if (marks) this.coming = marks;
    const known = this.made.get(id);
    if (known) return known;
    let m: T.Material;
    if (shines(stuff)) { m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); (m as T.MeshBasicMaterial).color.setScalar(this.glow[stuff]); }
    else if (stuff === 'glass') m = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.4, depthWrite: false });
    else if (stuff === 'mesh') m = this.wire();
    else m = this.solid(stuff, marks);
    m.name = id;
    this.made.set(id, m);
    return m;
  }
  /** How much of its colour each glowing matter keeps. Nothing is built again. */
  readonly glow: Record<Glowing, number> = { ...UNLIT };
  shine(part: Partial<Record<Glowing, number>>) {
    Object.assign(this.glow, part);
    for (const stuff of glowing) (this.made.get(stuff) as T.MeshBasicMaterial | undefined)?.color.setScalar(this.glow[stuff]);
  }
  /** Welded wire: a cut-out drawn from the position, without a picture. */
  private wire() {
    const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.5, metalness: 0.6, transparent: true, depthWrite: false });
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'varying vec3 vSpot;varying vec3 vFace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=position;vFace=normal;');
      s.fragmentShader = 'varying vec3 vSpot;varying vec3 vFace;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec3 af=abs(vFace);
        vec2 q=(af.x>.5?vSpot.zy:af.y>.5?vSpot.xz:vSpot.xy)*9.;
        vec2 w=max(fwidth(q),vec2(.001)), d=abs(fract(q)-.5);
        float bar=max(smoothstep(.5-.09-w.x,.5-.09+w.x*.5,d.x),smoothstep(.5-.09-w.y,.5-.09+w.y*.5,d.y));
        diffuseColor.a*=mix(bar,.16,smoothstep(.12,.5,max(w.x,w.y)));`);
    };
    return m;
  }
  /** Every solid matter is the same program. What tells them apart is read from
   * numbers, so that the card prepares one drawing and not one for each matter. */
  private solid(stuff: keyof typeof recipes, marks?: { map: T.Texture; box: [number, number, number, number] }) {
    const r: Recipe = recipes[stuff], fixed = (...x: number[]) => x.map((v) => +v.toFixed(3));
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: r.rough, metalness: r.metal });
    const u = {
      plate: { value: this.blank as T.Texture }, height: { value: this.blank as T.Texture }, grain: { value: this.noise },
      marks: this.ink.marks, plan: this.ink.plan, rim: this.rim,
      phase: { value: new T.Vector3().fromArray(fixed(...(r.phase ?? [0.137, 0.291, 0.137]))) },
      /** Tile in metres, step of a laid copy (none: every copy starts anywhere), second reading of the picture. */
      lay: { value: new T.Vector3().fromArray(fixed(r.tile, r.phase ? r.tile / 8 : 0, r.map.startsWith('interiors/') ? 0 : /^(panel|machine|tiles|shade)$/.test(stuff) ? 0.12 : 0.4)) },
      tone: { value: new T.Vector3().fromArray(fixed(r.sat, r.contrast, r.grime)) },
      wear: { value: new T.Vector2().fromArray(fixed(r.chip, r.chip * 0.75)) },
      bump: { value: new T.Vector2().fromArray(fixed(r.relief * 3.2, 0.35 + r.relief * 0.3)) },
      /** Painted lines, and the cut section that catches the light. */
      role: { value: new T.Vector2(marks ? 1 : 0, stuff === 'shade' ? 1 : 0) },
    };
    this.map(r.map, true).then((t) => { u.plate.value = t; }).catch(() => undefined);
    this.map(r.map + '-height', false).then((t) => { u.height.value = t; }).catch(() => undefined);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'attribute float edge; uniform vec3 lay;' + head + '\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vSpot=position; vFace=normal; vEdge=edge; vFrame=normalMatrix; vRoom=(modelMatrix*vec4(position,1.)).xyz;
        #ifdef USE_INSTANCING
          vFrame=normalMatrix*mat3(instanceMatrix);
          vRoom=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
          vSpot+=lay.y>0.?floor(fract(instanceMatrix[3].xyz*vec3(.37,0.,.53))*8.)*lay.y:fract(instanceMatrix[3].xyz*vec3(.37,.71,.53))*7.;
        #endif`);
      s.fragmentShader = 'uniform sampler2D plate,height,grain,marks; uniform vec4 plan; uniform float rim; uniform vec3 phase,lay,tone; uniform vec2 wear,bump,role;' + head + '\n' + s.fragmentShader
        .replace('#include <map_fragment>', `
        vec3 af=abs(vFace), tu, tv; vec2 st, wide, shift;
        if(af.x>af.y&&af.x>af.z){st=vSpot.zy;wide=vRoom.zy;tu=vec3(0.,0.,1.);tv=vec3(0.,1.,0.);shift=phase.zy;}
        else if(af.y>af.z){st=vSpot.xz;wide=vRoom.xz;tu=vec3(1.,0.,0.);tv=vec3(0.,0.,1.);shift=phase.xz;}
        else{st=vSpot.xy;wide=vRoom.xy;tu=vec3(1.,0.,0.);tv=vec3(0.,1.,0.);shift=phase.xy;}
        vec2 q=st/lay.x+shift;
        vec4 broad=texture2D(grain,wide*.031+.17), mid=texture2D(grain,wide*.19), fine=texture2D(grain,wide*.9);
        vec3 a0=texture2D(plate,q).rgb, mean=max(textureLod(plate,q,9.).rgb,vec3(.004)), a1=a0;
        if(lay.z>0.)a1=texture2D(plate,q.yx*.371+.4).rgb;
        vec3 ratio=mix(a0,a1,lay.z)/mean;
        ratio=mix(vec3(dot(ratio,vec3(.3333))),ratio,tone.x);
        ratio=clamp(mix(vec3(1.),ratio,tone.y),.25,1.9);
        diffuseColor.rgb*=ratio*(.82+.36*broad.r);
        float up=vFace.y, wall=1.-smoothstep(.3,.7,abs(up));
        float run=texture2D(grain,vec2(wide.x*.55,wide.y*.045)).g;
        float dirt=smoothstep(.42,.86,broad.g*.55+mid.r*.5)*.75+wall*smoothstep(.52,.8,run)*.6;
        dirt+=wall*(1.-smoothstep(.0,.9,vRoom.y+mid.g*.5-.2))*.7;
        dirt=clamp(dirt*tone.z,0.,.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.34,.29,.24),dirt);
        float chip=smoothstep(.5,.66,vEdge*(.36+.42*mid.b+.3*fine.a))*wear.x;
        chip=max(chip,smoothstep(.79,.86,mid.r*.55+fine.b*.5)*wear.y*(1.-step(.5,vEdge)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.24)*(.55+.8*fine.g),chip);
        float glossy=0.;
        if(role.x>.5){
          vec2 pq=(vRoom.xz-plan.xy)/plan.zw;
          vec4 ink=texture2D(marks,vec2(pq.x,1.-pq.y));
          float rub=smoothstep(.30,.52,mid.r*.4+fine.g*.36+broad.b*.26);
          ink.a*=mix(.16,.95,rub);
          // The painted joint stays legible from afar, and each slab is a little different.
          vec2 slab=q+.5; vec2 js=abs(fract(slab)-.5);
          vec2 jw=max(fwidth(slab),vec2(.0018));
          float joint=max(smoothstep(.5-.002-jw.x,.5-.001,js.x),smoothstep(.5-.002-jw.y,.5-.001,js.y));
          float tint=fract(sin(dot(floor(slab),vec2(12.99,78.23)))*4375.5);
          diffuseColor.rgb*=.86+.2*tint;
          float oil=smoothstep(.66,.83,broad.b*.5+mid.g*.55);
          diffuseColor.rgb*=1.-.55*oil;
          float path=(1.-smoothstep(1.2,2.7,abs(vRoom.z+4.4)))*(.4+.6*smoothstep(.35,.6,texture2D(grain,vec2(wide.x*.02,wide.y*1.1)).a));
          diffuseColor.rgb*=1.-.3*path;
          // The tint of the floor is applied after this: the paint must not take it.
          diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb*.5/max(vColor.rgb,vec3(.02)),ink.a);
          diffuseColor.rgb*=1.-.62*joint;
          glossy=clamp(.4*path+.6*oil+.2*tint-.12*ink.a,0.,.8);
        }`)
        .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor=roughness;
        roughnessFactor=clamp(roughnessFactor+(1.-ratio.g)*.35+dirt*.35-chip*.12-.27*glossy+(mid.a-.5)*.16,.2,1.);`)
        .replace('#include <metalnessmap_fragment>', `
        float metalnessFactor=mix(metalness*(1.-dirt*.8),.85,chip);`)
        .replace('#include <normal_fragment_maps>', `
        float px=max(1.6/1024.,.7*length(fwidth(q))), wx=max(.004,.7*length(fwidth(wide))*.9), ease=1.6/1024./px;
        float h0=texture2D(height,q).g, hu=texture2D(height,q+vec2(px,0.)).g, hv=texture2D(height,q+vec2(0.,px)).g;
        float g0=fine.g, gu=texture2D(grain,wide*.9+vec2(wx,0.)).g, gv=texture2D(grain,wide*.9+vec2(0.,wx)).g;
        vec2 slope=vec2(h0-hu,h0-hv)*ease*bump.x+vec2(g0-gu,g0-gv)*(.004/wx)*bump.y;
        normal=normalize(normal+(vFrame*(tu*slope.x+tv*slope.y))*(gl_FrontFacing?1.:-1.));`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif(role.x>.5){reflectedLight.indirectSpecular*=.3;reflectedLight.directSpecular*=.3;}')
        .replace('#include <emissivemap_fragment>', 'if(role.y>.5)totalEmissiveRadiance+=vEdge*rim*vec3(.62,.80,1.)*(.05+.16*smoothstep(.3,.7,mid.g))*(.35+.65*max(0.,vFace.y));');
    };
    m.customProgramCacheKey = () => 'side-matter';
    return m;
  }
  mesh(kit: Kit, name: string, marks?: { map: T.Texture; box: [number, number, number, number] }) {
    const group = new T.Group();
    group.name = name;
    for (const [stuff, geometry] of kit.geometries()) {
      const mesh = new T.Mesh(geometry, this.of(stuff, stuff === 'floor' ? marks : undefined));
      this.shade(mesh, stuff);
      group.add(mesh);
    }
    return group;
  }
  /** One small part for each way of drawing the shared matters. Shown to the card
   * before any model exists, so that it prepares them while the room is built. */
  samples() {
    const k = new Kit(), here = [new T.Matrix4()], group = new T.Group();
    for (const stuff of ['paint', 'lamp', 'glass'] as const) k.box(stuff, 0, [0, 0, 0], [1, 1, 1], { bevel: 0 });
    group.add(this.mesh(k, 'Plain'), this.copies(k, 'Copies', here), this.copies(k, 'Tinted copies', here, [0]));
    // The nearest parts of the cut frame are one flat colour.
    group.add(new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial()));
    return group;
  }
  /** Many copies of one kit. One draw for each matter it uses. */
  copies(kit: Kit, name: string, places: readonly T.Matrix4[], tints?: readonly number[]) {
    const group = new T.Group();
    group.name = name;
    if (!places.length) return group;
    for (const [stuff, geometry] of kit.geometries()) {
      const mesh = new T.InstancedMesh(geometry, this.of(stuff), places.length);
      places.forEach((p, i) => {
        mesh.setMatrixAt(i, p);
        if (tints && !shines(stuff)) mesh.setColorAt(i, new T.Color(tints[i]!));
      });
      this.shade(mesh, stuff);
      group.add(mesh);
    }
    return group;
  }
  private shade(mesh: T.Mesh, stuff: Stuff) {
    const solid = !shines(stuff) && stuff !== 'glass' && stuff !== 'mesh';
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    if (stuff === 'glass' || stuff === 'mesh') mesh.renderOrder = 3;
  }
  dispose() {
    for (const m of this.made.values()) m.dispose();
    for (const p of this.maps.values()) void p.then((t) => t.dispose(), () => undefined);
    this.drop();
    this.ink.marks.value.dispose();
    this.noise.dispose();
    this.blank.dispose();
  }
}
