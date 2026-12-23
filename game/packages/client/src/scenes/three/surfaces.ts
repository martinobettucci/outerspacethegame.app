/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';

/**
 * One surface library per WebGL scene. A colour plate, its small-scale
 * relief and specular response share texel coordinates and a lifetime.
 * Surface data stays local to the renderer. No remote maps or analytics.
 */
export type Skin = 'ceramic' | 'service' | 'alloy' | 'glass' | 'mineral' | 'lamp';
const maps = ['plating', 'service-panels', 'brushed-metal'] as const;
type Pattern = (typeof maps)[number] | 'cliff-basalt';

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
type Scan = Uint8ClampedArray;

/** Offsets on a 1024² sampling grid measured against colour edge gradients.
 * Red is +U. A scan can encode +V down despite requesting OpenGL. Correct
 * that before merging the measured slope into the normal. */
const registration = {
  'cliff-basalt': { heightY: 1, normalY: 0, center: [138, 129], vertical: -1 },
  plating: { heightY: 1, normalY: 1, center: [126, 128], vertical: 1 },
  'service-panels': { heightY: 0, normalY: 2, center: [127, 127], vertical: 1 },
  'brushed-metal': { heightY: 0, normalY: -1, center: [127, 131], vertical: -1 },
} as const;

/** Merge an authored bump map and an authored tangent normal explicitly.
 * MeshStandardMaterial ignores bumpMap if a tangent normalMap is present.
 * The height scan also drives local cavity, reflectance and paint wear.
 * Missing scans fall back independently so low bandwidth still gives relief. */
export function sampleMachining(data: Scan, n: number, kind: Pattern, bump?: Scan, tangent?: Scan) {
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
    load(''),
    load('-height').catch(() => undefined),
    load('-normal').catch(() => undefined),
  ]);
  const color = tiling(base, true);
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
    read(color),
    n,
    kind,
    height && read(height),
    tangent && read(tangent),
  );
  canvas.width = canvas.height = 1;
  tangent?.dispose();
  height?.dispose();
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
type Entry = { promise: Promise<Relief>; users: number; timer?: ReturnType<typeof setTimeout> };
const pool = new Map<Pattern, Entry>();
function acquire(kind: Pattern) {
  let entry = pool.get(kind);
  if (!entry) {
    entry = { promise: loadRelief(kind), users: 0 };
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
      (pack) => Object.values(pack).forEach((t) => t.dispose()),
      () => {},
    );
  }, 15_000);
}

/** Analytic HDR light stage. Large area strips appear in curved and bevelled
 * surfaces as the camera moves. PMREM is generated by the renderer. */
function reflectionProbe() {
  const w = 512,
    h = 256,
    pixels = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h;
      const panel = (cx: number, cy: number, sx: number, sy: number) => {
        const dx = Math.abs(u - cx);
        return Math.exp(-Math.pow(Math.min(dx, 1 - dx) / sx, 6) - Math.pow((v - cy) / sy, 6));
      };
      const studio =
        panel(0.36, 0.79, 0.135, 0.043) * 9 +
        panel(0.62, 0.67, 0.06, 0.021) * 12 +
        panel(0.625, 0.725, 0.063, 0.008) * 10;
      const door = panel(0.94, 0.57, 0.11, 0.14) * 2.6 + panel(0.12, 0.67, 0.095, 0.013) * 13;
      const sodium = panel(0.225, 0.52, 0.021, 0.17) * 8 + panel(0.69, 0.4, 0.06, 0.008) * 13;
      const level = 0.052 + Math.max(0, v - 0.5) * 0.51;
      const k = (y * w + x) * 4;
      pixels[k] = T.DataUtils.toHalfFloat(level * 0.62 + studio + door * 0.32 + sodium);
      pixels[k + 1] = T.DataUtils.toHalfFloat(level * 0.82 + studio * 0.92 + door * 0.69 + sodium * 0.42);
      pixels[k + 2] = T.DataUtils.toHalfFloat(level + studio * 0.83 + door + sodium * 0.12);
      pixels[k + 3] = T.DataUtils.toHalfFloat(1);
    }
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
  if (skin === 'glass') {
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
  readonly ready: Promise<void>;
  private patterns: readonly Pattern[];
  constructor(
    private scene: T.Scene,
    private invalidate: () => void = () => {},
    mineralSamples = false,
  ) {
    this.patterns = mineralSamples ? [...maps, 'cliff-basalt'] : maps;
    scene.environment = this.probe;
    scene.environmentIntensity = 0.62;
    const scuffs = new T.TextureLoader()
      .loadAsync('/generated/erosion.webp')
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
    this.ready = Promise.all([
      scuffs,
      ...this.patterns.map(async (key) => {
        const pack = await acquire(key).catch(() => undefined);
        if (!this.disposed && pack) this.plates.set(key, localRelief(pack));
      }),
    ]).then(() => {
      if (!this.disposed) {
        this.finish(scene);
        invalidate();
      }
    });
  }
  finish(root: T.Object3D) {
    if (this.disposed) return;
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.userData.skin) return;
      const kind = obj.userData.skin as Skin;
      const mat = obj.material as T.MeshStandardMaterial;
      if (kind === 'lamp' || kind === 'glass') return;
      const pack = this.plates.get(
        kind === 'service'
          ? 'service-panels'
          : kind === 'ceramic'
            ? 'plating'
            : kind === 'mineral'
              ? 'cliff-basalt'
              : 'brushed-metal',
      );
      if (!pack || mat.map === pack.color) return;
      mat.map = pack.color;
      mat.normalMap = pack.normal;
      mat.aoMap = mat.metalnessMap = mat.roughnessMap = pack.orm;
      mat.aoMapIntensity = 0.88;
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
