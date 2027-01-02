/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 (opening of a room) */
/** @spec docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @spec docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { closePicture, loadPicture, readyForCard } from './decodedPicture';

/**
 * One surface library per WebGL scene. A colour plate, its small-scale
 * relief and specular response share texel coordinates and a lifetime.
 * Surface data stays local to the renderer. No remote maps or analytics.
 */
// Registered finishes. Gain is linear and multiplies
// the local model tint. Slope is the bake scale for a missing normal.
const finishes = {
  'freight-steel':   { gain: 2.02, metal: 0.82, rough: 0.52, normal: 0.90, slope: 7.65 },
  'habitat-ceramic': { gain: 1.12, metal: 0.04, rough: 0.36, normal: 0.82, slope: 2.10 },
  'heat-shield':     { gain: 9.40, metal: 0.74, rough: 0.43, normal: 0.93, slope: 2.00 },
  'pad-concrete':    { gain: 1.48, metal: 0.02, rough: 0.78, normal: 0.98, slope: 2.15 },
  'combat-armour':   { gain: 6.30, metal: 0.86, rough: 0.47, normal: 0.92, slope: 2.80 },
  'road-asphalt':    { gain: 11.6, metal: 0.02, rough: 0.85, normal: 0.71, slope: 1.38 },
  // Painted for the debris fields. Only a view that draws debris asks for them.
  'debris/solar-cells':                { gain: 1.50, metal: 0.30, rough: 0.34, normal: 0.80, slope: 2.00 },
  'debris/cooled-slag':                { gain: 0.90, metal: 0.22, rough: 0.74, normal: 1.00, slope: 3.00 },
  'debris/burnt-nozzle':               { gain: 1.20, metal: 0.68, rough: 0.46, normal: 0.90, slope: 2.00 },
  'debris/scratched-corrugated-steel': { gain: 2.60, metal: 0.34, rough: 0.58, normal: 0.95, slope: 3.00 },
  'debris/torn-plating':               { gain: 2.00, metal: 0.30, rough: 0.55, normal: 0.90, slope: 2.00 },
} as const;
export type Finish = keyof typeof finishes;
export type Skin = 'ceramic' | 'service' | 'alloy' | 'glass' | 'mineral' | 'lamp' | Finish;
const maps = ['plating', 'service-panels', 'brushed-metal'] as const;
type Pattern = (typeof maps)[number] | 'cliff-basalt' | Finish;

function isFinish(key: string): key is Finish {
  return Object.hasOwn(finishes, key);
}

/** A map painted in its own colours is worn under white vertices. This linear
 * colour, its mean once lit by the gain, stands in until the map arrives, or
 * for good if it never does. */
const ownColour: Partial<Record<Finish, readonly [number, number, number]>> = {
  'debris/solar-cells': [0.065, 0.071, 0.081],
  'debris/cooled-slag': [0.085, 0.064, 0.050],
  'debris/burnt-nozzle': [0.176, 0.127, 0.105],
};

function tiling(tex: T.Texture, srgb = false) {
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.anisotropy = 4;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

type Relief = { color: T.Texture; normal: T.Texture; orm: T.Texture };
type Scan = ImageData['data'];

/** Offsets on a 1024² sampling grid measured against colour edge gradients.
 * Red is +U. A scan can encode +V down despite requesting OpenGL. Correct
 * that before merging the measured slope into the normal. */
const registration = {
  'cliff-basalt': { heightY: 1, normalY: 0, center: [138, 129], vertical: -1 },
  plating: { heightY: 1, normalY: 1, center: [126, 128], vertical: 1 },
  'service-panels': { heightY: 0, normalY: 2, center: [127, 127], vertical: 1 },
  'brushed-metal': { heightY: 0, normalY: -1, center: [127, 131], vertical: -1 },
} as const;

// Scoring, paint and absorbed oil have different optical and physical
// depths. Keep the registered slopes intact. Height controls occlusion
// and roughness, never the positions of hardpoints or articulated parts.
function registered(data: Scan, n: number, kind: Finish, bump?: Scan, tangent?: Scan) {
  const { rough, slope } = finishes[kind];
  const relief = tangent
    ? new Uint8Array(tangent.buffer, tangent.byteOffset, tangent.byteLength)
    : new Uint8Array(n * n * 4);
  const wear = new Uint8Array(n * n * 4);
  const heights = bump ?? data;
  for (let y = 0; y < n; y++) {
    const row = y * n, prev = ((y + n - 1) % n) * n, next = ((y + 1) % n) * n;
    for (let x = 0; x < n; x++) {
      const k = 4 * (row + x);
      const left = heights[4 * (row + ((x + n - 1) % n)) + 1]!;
      const right = heights[4 * (row + ((x + 1) % n)) + 1]!;
      const up = heights[4 * (prev + x) + 1]!, down = heights[4 * (next + x) + 1]!;
      if (!tangent) {
        const scale = (bump ? slope : 0.44) / 255;
        const dx = (left - right) * scale, dy = (down - up) * scale;
        const unit = 127 / Math.sqrt(1 + dx * dx + dy * dy);
        relief[k] = Math.round(128 + dx * unit);
        relief[k + 1] = Math.round(128 + dy * unit);
        relief[k + 2] = Math.round(128 + unit);
        relief[k + 3] = 255;
      }
      const h = bump ? bump[k + 1]! : 152;
      const cavity = bump ? (left + right + up + down) / 4 - h : 0;
      const r = data[k]!, g = data[k + 1]!, b = data[k + 2]!;
      const exposed = kind === 'freight-steel' ? 1 - (r - b) / 148
        : kind === 'combat-armour' ? (g - 100) / 58 : 1;
      const metal = Math.max(0, Math.min(1, exposed));
      const oil = kind === 'pad-concrete' ? Math.min(1, Math.max(0, (138 - g) / 55)) : 0;
      const polish = kind === 'combat-armour' || kind === 'freight-steel' ? metal * 28 : 0;
      wear[k] = 255 - Math.min(106, Math.max(0, cavity) * 3);
      wear[k + 1] = Math.min(255, rough * 255 + (152 - h) * 0.15 + Math.abs(cavity) - polish - oil * 58);
      wear[k + 2] = Math.round(76 + 179 * metal);
      wear[k + 3] = 255;
    }
  }
  return { relief, wear };
}

/** Merge an authored bump map and an authored tangent normal explicitly.
 * MeshStandardMaterial ignores bumpMap if a tangent normalMap is present.
 * The height scan also drives local cavity, reflectance and paint wear.
 * Missing scans fall back independently so low bandwidth still gives relief. */
export function sampleMachining(data: Scan, n: number, kind: Pattern, bump?: Scan, tangent?: Scan) {
  if (isFinish(kind)) return registered(data, n, kind, bump, tangent);
  const size = n * n,
    relief = new Uint8Array(size * 4),
    wear = new Uint8Array(size * 4);
  const height = new Float32Array(size);
  const light = kind === 'plating',
    brushed = kind === 'brushed-metal';
  const reg = registration[kind];
  const offsetH = Math.round((reg.heightY * n) / 1024) * n;
  const offsetN = Math.round((reg.normalY * n) / 1024) * n;
  for (let i = 0; i < size; i++) {
    const k = 4 * i;
    const value = (data[k]! * 2 + data[k + 1]! * 5 + data[k + 2]!) / 2040;
    const base = light ? (value - 0.46) * 2.1 : value;
    const surface = Math.min(1, Math.max(0, base));
    if (!bump) {
      height[i] = surface;
      continue;
    }
    const scan = bump[4 * ((i + offsetH) % size) + 1]! / 255;
    // Keep fine seams fixed to the painted plate. Do not let a change
    // of paint colour create a deep cut or a printed decal become armour.
    height[i] = scan * 0.76 + surface * 0.24;
  }
  const slope = bump ? (brushed ? 1.4 : light ? 2.45 : 1.55) : brushed ? 1.15 : light ? 6.2 : 2.55;
  for (let y = 0; y < n; y++) {
    const row = y * n,
      ym = ((y + n - 1) % n) * n,
      yp = ((y + 1) % n) * n;
    for (let x = 0; x < n; x++) {
      const i = row + x,
        k = i * 4;
      const up = height[ym + x]!,
        down = height[yp + x]!,
        l = height[row + ((x + n - 1) % n)]!,
        r = height[row + ((x + 1) % n)]!;
      let dx = slope * (l - r + 0.35 * (height[row + ((x + n - 3) % n)]! - height[row + ((x + 3) % n)]!));
      let dy =
        slope * (down - up + 0.35 * (height[((y + 3) % n) * n + x]! - height[((y + n - 3) % n) * n + x]!));
      if (tangent) {
        const sample =
          kind === 'cliff-basalt'
            ? (row + ((x + Math.round(n / 1024)) % n)) * 4
            : ((i + offsetN + size) % size) * 4;
        const nz = Math.max(0.48, tangent[sample + 2]! / 127.5 - 1);
        const nx = (tangent[sample]! - reg.center[0]) / (127.5 * nz);
        const ny = ((tangent[sample + 1]! - reg.center[1]) * reg.vertical) / (127.5 * nz);
        // Keep polishing grain on flat panels. Reject contradictory or
        // detached bevels where the normal drifts off the authored joint.
        const match = nx * dx + ny * dy;
        const gain = match < -0.008 ? 0.1 : match > 0.012 ? 0.92 : 0.45;
        dx += gain * nx;
        dy += gain * ny;
      }
      const norm = 127 / Math.sqrt(1 + dx * dx + dy * dy);
      relief[k] = Math.round(128 + dx * norm);
      relief[k + 1] = Math.round(128 + dy * norm);
      relief[k + 2] = Math.round(128 + norm);
      relief[k + 3] = 255;
      const concavity = (l + r + up + down) * 0.25 - height[i]!;
      const pit = Math.min(1, Math.abs(concavity) * 3.2);
      const rough =
        (kind === 'cliff-basalt' ? 0.64 : brushed ? 0.24 : light ? 0.35 : 0.43) +
        0.24 * (1 - height[i]!) +
        0.28 * pit;
      wear[k] = 255 - Math.min(104, Math.max(0, concavity) * 660);
      wear[k + 1] = Math.min(255, rough * 255);
      wear[k + 2] = 255 - pit * 96;
      wear[k + 3] = 255;
    }
  }
  return { relief, wear };
}

async function loadRelief(kind: Pattern): Promise<Relief> {
  const load = (suffix: string) =>
    new T.TextureLoader().loadAsync('/generated/' + kind + suffix + '.webp');
  const [base, height, tangent] = await Promise.all([
    load('').catch(() => undefined),
    load('-height').catch(() => undefined),
    load('-normal').catch(() => undefined),
  ]);
  if (!base) {
    height?.dispose();
    tangent?.dispose();
    throw new Error('Missing colour plate ' + kind);
  }
  const n = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const read = (map: T.Texture) => {
    ctx.drawImage(map.image, 0, 0, n, n);
    return ctx.getImageData(0, 0, n, n).data;
  };
  const { relief, wear } = sampleMachining(
    read(base),
    n,
    kind,
    height && read(height),
    tangent && read(tangent),
  );
  canvas.width = canvas.height = 1;
  tangent?.dispose();
  height?.dispose();
  const color = tiling(await readyForCard(base), true);
  const normal = new T.DataTexture(relief, n, n);
  const orm = new T.DataTexture(wear, n, n);
  normal.flipY = orm.flipY = true;
  const pack = { color, normal: tiling(normal), orm: tiling(orm) };
  for (const tex of Object.values(pack)) tex.userData.library = true;
  return pack;
}

/** Share decoded image data. Each view owns its GPU texture listeners.
 * A pooled Texture would keep every departed WebGLRenderer alive until
 * the last view closed the entire library. */
export function localRelief(pack: Relief): Relief {
  return { color: pack.color.clone(), normal: pack.normal.clone(), orm: pack.orm.clone() };
}

/** One CPU conversion for all concurrent views, including a flight bay
 * opened above the chart. Dispose after a short remount grace period. */
type Entry = { promise: Promise<Relief>; failed?: boolean; users: number; timer?: ReturnType<typeof setTimeout> };
const pool = new Map<Pattern, Entry>();
function acquire(kind: Pattern) {
  let entry = pool.get(kind);
  if (!entry || entry.failed) {
    // Release is counted by pattern, even for an acquisition that failed.
    // Carry existing views into the replacement and share one retry.
    clearTimeout(entry?.timer);
    const pending:Entry = { promise: loadRelief(kind), users: entry?.users ?? 0 };
    pending.promise.catch(() => { pending.failed = true; });
    entry = pending;
    pool.set(kind, entry);
  }
  clearTimeout(entry.timer);
  entry.users++;
  return entry.promise;
}
function release(kind: Pattern) {
  const entry = pool.get(kind);
  if (!entry || --entry.users > 0) return;
  entry.timer = setTimeout(() => {
    if (entry.users || pool.get(kind) !== entry) return;
    pool.delete(kind);
    void entry.promise.then(
      (pack) => Object.values(pack).forEach((t) => { t.dispose(); closePicture(t); }),
      () => {},
    );
  }, 15_000);
}

let studio: Uint16Array<ArrayBuffer> | undefined;
/** Light panels of the probe. Each one is a row profile times a column profile,
 * so the powers and exponentials are worked out once a row and once a column.
 * The values never change: the first view of the game pays for all of them. */
function studioLight(w: number, h: number) {
  if (studio) return studio;
  const pixels = (studio = new Uint16Array(w * h * 4)), half = T.DataUtils.toHalfFloat;
  const panel = (cx: number, cy: number, sx: number, sy: number) => ({
    row: Float64Array.from({ length: h }, (_, y) => Math.exp(-Math.pow((y / h - cy) / sy, 6))),
    column: Float64Array.from({ length: w }, (_, x) => { const d = Math.abs(x / w - cx); return Math.exp(-Math.pow(Math.min(d, 1 - d) / sx, 6)); }),
  });
  const a = panel(0.36, 0.79, 0.135, 0.043), b = panel(0.62, 0.67, 0.06, 0.021), c = panel(0.625, 0.725, 0.063, 0.008);
  const d = panel(0.94, 0.57, 0.11, 0.14), e = panel(0.12, 0.67, 0.095, 0.013), f = panel(0.225, 0.52, 0.021, 0.17), g = panel(0.69, 0.4, 0.06, 0.008);
  const one = half(1);
  for (let y = 0; y < h; y++) {
    const level = 0.052 + Math.max(0, y / h - 0.5) * 0.51;
    for (let x = 0; x < w; x++) {
      const white = a.row[y]! * a.column[x]! * 9 + b.row[y]! * b.column[x]! * 12 + c.row[y]! * c.column[x]! * 10;
      const door = d.row[y]! * d.column[x]! * 2.6 + e.row[y]! * e.column[x]! * 13;
      const sodium = f.row[y]! * f.column[x]! * 8 + g.row[y]! * g.column[x]! * 13;
      const k = (y * w + x) * 4;
      pixels[k] = half(level * 0.62 + white + door * 0.32 + sodium);
      pixels[k + 1] = half(level * 0.82 + white * 0.92 + door * 0.69 + sodium * 0.42);
      pixels[k + 2] = half(level + white * 0.83 + door + sodium * 0.12);
      pixels[k + 3] = one;
    }
  }
  return pixels;
}
/** Analytic HDR light stage. Large area strips appear in curved and bevelled
 * surfaces as the camera moves. PMREM is generated by the renderer. */
export function reflectionProbe() {
  const w = 512, h = 256, pixels = studioLight(w, h);
  const tex = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function paintSurface(mesh: T.Mesh, skin: Skin) {
  mesh.userData.skin = skin;
  if (skin === 'lamp') {
    const m = mesh.material as T.MeshBasicMaterial;
    m.color.setScalar(3.2);
    return;
  }
  const m = mesh.material as T.MeshStandardMaterial;
  if (isFinish(skin)) {
    m.metalness = finishes[skin].metal;
    m.roughness = finishes[skin].rough;
    const stand = ownColour[skin];
    if (stand) m.color.setRGB(...stand);
  } else if (skin === 'glass') {
    m.color.setRGB(0.065, 0.19, 0.28);
    m.metalness = 0.68;
    m.roughness = 0.105;
    m.envMapIntensity = 1.48;
    m.emissive.set(0x001820);
  } else {
    m.metalness = skin === 'mineral' ? 0.21 : skin === 'ceramic' ? 0.38 : 0.73;
    m.roughness = skin === 'alloy' ? 0.36 : 0.52;
  }
}

/** Materials are owned by the geometry. Only their immutable maps are shared. */
export class SurfaceLibrary {
  private disposed = false;
  private plates = new Map<Pattern, Relief>();
  private probe = reflectionProbe();
  private scuffs?: T.Texture;
  private baseReady = false;
  private patterns = new Set<Pattern>();
  private loads: Promise<void>[] = [];
  get ready() {
    return Promise.all(this.loads).then(() => {});
  }
  constructor(
    private scene: T.Scene,
    private invalidate: () => void = () => {},
    mineralSamples = false,
    studio = false,
  ) {
    for (const key of maps) this.patterns.add(key);
    if (mineralSamples) this.patterns.add('cliff-basalt');
    // The portrait baker calls render() synchronously after awaiting ready.
    if (studio) {
      for (const key of Object.keys(finishes))
        if (isFinish(key) && key !== 'road-asphalt' && !key.startsWith('debris/')) this.patterns.add(key);
    }
    scene.environment = this.probe;
    scene.environmentIntensity = 0.62;
    const scuffs = loadPicture('/generated/erosion.webp')
      .then((map) => {
        if (this.disposed) {
          map.dispose();
          return;
        }
        this.scuffs = tiling(map);
        map.userData.library = true;
      })
      .catch(() => {
        /* The underlying lathe and panel textures still work. */
      });
    this.loads.push(Promise.all([scuffs, ...Array.from(this.patterns, (key) => this.load(key))])
      .then(() => {
        this.baseReady = true;
        this.repaint();
      }));
    // A view such as the inspection table may already contain the model.
    this.finish(scene);
  }
  private async load(key: Pattern) {
    const pack = await acquire(key).catch(() => undefined);
    if (!this.disposed && pack) this.plates.set(key, localRelief(pack));
  }
  private repaint() {
    if (this.disposed) return;
    this.finish(this.scene);
    this.invalidate();
  }
  finish(root: T.Object3D) {
    if (this.disposed) return;
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.userData.skin) return;
      const kind = obj.userData.skin as Skin;
      const mat = obj.material as T.MeshStandardMaterial;
      if (kind === 'lamp' || kind === 'glass') return;
      const key: Pattern = isFinish(kind) ? kind
        : kind === 'service' ? 'service-panels'
        : kind === 'ceramic' ? 'plating'
        : kind === 'mineral' ? 'cliff-basalt' : 'brushed-metal';
      if ((isFinish(key) || obj.userData.sampled) && !this.patterns.has(key)) {
        // Acquire once per view and revisit only live objects on completion.
        // Never capture an outgoing model in the asynchronous callback.
        this.patterns.add(key);
        this.loads.push(this.load(key).then(() => this.repaint()));
      }
      // Legacy plates wait for the shared clear-coat abrasion image.
      if (!isFinish(key) && !this.baseReady) return;
      const pack = this.plates.get(key);
      if (!pack || mat.map === pack.color || (obj.userData.machined&&mat.normalMap===pack.normal)) return;
      if(!obj.userData.machined)mat.map = pack.color;
      mat.normalMap = pack.normal;
      mat.aoMap=pack.orm;
      if(!obj.userData.machined){
        mat.metalnessMap = mat.roughnessMap = pack.orm;
      }else{
        // A stamped alloy plate and a strip of lamp masks can share a mesh.
        // Keep the source response and the UV channel for both live masks.
        mat.normalScale.setScalar(kind==='service'?.62:.54);
        mat.aoMapIntensity=.55;
        mat.onBeforeCompile=(shader)=>{
          shader.uniforms.siteFinish={value:pack.color};
          shader.fragmentShader='uniform sampler2D siteFinish;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            vec3 grain=texture2D(siteFinish,vNormalMapUv).rgb;
            float relief=dot(grain,vec3(.2126,.7152,.0722));
            vec3 mill=clamp(mix(vec3(relief),grain,.29)*${kind==='service'?'3.45':'1.76'},vec3(.19),vec3(1.38));
            diffuseColor.rgb*=mix(vec3(1.),mill,.69);
          `);
        };
        mat.customProgramCacheKey=()=> 'machined-'+kind;
        mat.needsUpdate=true;
        return;
      }
      mat.aoMapIntensity = 0.88;
      if (isFinish(kind)) {
        const finish = finishes[kind];
        mat.normalScale.setScalar(finish.normal);
        if (ownColour[kind]) mat.color.setScalar(finish.gain);
        else mat.color.multiplyScalar(finish.gain);
        mat.roughness = 1;
        if (kind === 'freight-steel' && mat.vertexColors) {
          // The same rolled sheet carries every livery. Reveal the metal
          // under chips and keep cool paint from turning brown under ochre.
          mat.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
              float amber = smoothstep(.03, .44, vColor.r - vColor.b);
              float enamel = smoothstep(.05, .72, diffuseColor.r - diffuseColor.b);
              float value = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
              vec3 tint = mix(vec3(dot(vColor.rgb, vec3(.2126, .7152, .0722))), vColor.rgb, .88);
              vec3 painted = mix(vec3(value), diffuseColor.rgb, .21 * amber) * tint;
              diffuseColor.rgb = mix(.36 * diffuseColor.rgb, painted, enamel);
            `);
          };
        }
        mat.needsUpdate = true;
        return;
      }
      mat.normalScale.setScalar(kind === 'service' ? 0.79 : kind === 'mineral' ? 1.5 : 0.48);
      // One shared mask adds abrasion to the clear coat. The roughness
      // changes with the flecks where the unpainted substrate shows.
      const abrasion = this.scuffs;
      if (abrasion && kind !== 'mineral') {
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.abrasion = { value: abrasion };
          shader.fragmentShader =
            'uniform sampler2D abrasion;\n' +
            shader.fragmentShader
              .replace(
                '#include <color_fragment>',
                `
              #include <color_fragment>
              vec2 q=vMapUv*vec2(1.11,1.08)+vec2(.165,.405);
              float scuff=texture2D(abrasion,q).r;
              float chips=smoothstep(.22,.56,scuff);
              float dirt=texture2D(abrasion,.31*q.yx).r;
              diffuseColor.rgb*=clamp(1.17-dirt*1.35,.48,1.04);
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.32,.28),chips*.77);
            `,
              )
              .replace(
                '#include <roughnessmap_fragment>',
                `
              #include <roughnessmap_fragment>
              roughnessFactor=clamp(roughnessFactor+.52*(scuff-.18)-.15*chips,.18,.91);
            `,
              )
              .replace(
                '#include <metalnessmap_fragment>',
                `
              #include <metalnessmap_fragment>
              metalnessFactor=mix(metalnessFactor,.89,chips);
            `,
              );
        };
      }
      mat.roughness = kind === 'alloy' ? 0.95 : 1.04;
      mat.color.setScalar(
        kind === 'mineral' ? 6.94 : kind === 'service' ? 3.55 : kind === 'ceramic' ? 1.19 : 1.87,
      );
      mat.needsUpdate = true;
    });
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.environment = null;
    this.probe.dispose();
    this.scuffs?.dispose();
    for (const key of this.patterns) release(key);
    for (const entry of this.plates.values()) for (const map of Object.values(entry)) map.dispose();
    this.plates.clear();
  }
}
